import pptxgenjs from "pptxgenjs";
const pptxgen = pptxgenjs as any;
import { config, log } from "./config.js";
import { RedwoodTheme, getFontFamily } from "./theme-redwood.js";
import type { Deck, SlideContent, Theme, ThemeColors } from "./types.js";

// ============================================================================
// DEFAULT THEME
// ============================================================================

export const defaultTheme: Theme = {
  dark: { bg: "0D0D0D", cardBg: "1A1A1A", text: "FFFFFF", subtle: "999999" },
  light: { bg: "F5F5F5", cardBg: "EEEEEE", text: "1A1A1A", subtle: "666666" },
  accent: RedwoodTheme.brand.oracleRed
};

// ============================================================================
// THEME VALIDATION
// ============================================================================

function isLightColor(hex: string): boolean {
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 > 128;
}

export function validateTheme(theme: Theme): Theme {
  const darkBgLight = isLightColor(theme.dark.bg || "0D0D0D");
  const darkTextLight = isLightColor(theme.dark.text || "FFFFFF");
  const lightBgLight = isLightColor(theme.light.bg || "F5F5F5");
  const lightTextLight = isLightColor(theme.light.text || "1A1A1A");

  return {
    dark: {
      bg: darkBgLight ? defaultTheme.dark.bg : (theme.dark.bg || defaultTheme.dark.bg),
      cardBg: theme.dark.cardBg || defaultTheme.dark.cardBg,
      text: !darkTextLight ? defaultTheme.dark.text : (theme.dark.text || defaultTheme.dark.text),
      subtle: theme.dark.subtle || defaultTheme.dark.subtle
    },
    light: {
      bg: !lightBgLight ? defaultTheme.light.bg : (theme.light.bg || defaultTheme.light.bg),
      cardBg: theme.light.cardBg || defaultTheme.light.cardBg,
      text: lightTextLight ? defaultTheme.light.text : (theme.light.text || defaultTheme.light.text),
      subtle: theme.light.subtle || defaultTheme.light.subtle
    },
    accent: theme.accent || defaultTheme.accent
  };
}

// ============================================================================
// ASSET FETCHING (Icons & Images)
// ============================================================================

const iconCache = new Map<string, string>();

async function fetchIcon(name: string, size = 120, color = "C74634", retries = 2): Promise<string | null> {
  if (!name) return null;

  const cacheKey = `${name}-${size}-${color}`;
  if (iconCache.has(cacheKey)) return iconCache.get(cacheKey)!;

  try {
    const [prefix, iconName] = name.split(":");
    if (!prefix || !iconName) return null;

    const url = `https://api.iconify.design/${prefix}/${iconName}.svg?width=${size}&height=${size}&color=%23${color}`;
    const response = await fetch(url);

    if (!response.ok) {
      if (retries > 0) {
        await new Promise(r => setTimeout(r, 500));
        return fetchIcon(name, size, color, retries - 1);
      }
      if (name !== "mdi:star") return fetchIcon("mdi:star", size, color, 0);
      return null;
    }

    const svgText = await response.text();
    const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svgText).toString("base64")}`;
    iconCache.set(cacheKey, dataUrl);
    return dataUrl;
  } catch {
    if (retries > 0) return fetchIcon(name, size, color, retries - 1);
    if (name !== "mdi:star") return fetchIcon("mdi:star", size, color, 0);
    return null;
  }
}

async function fetchFromUnsplash(query: string): Promise<string | null> {
  if (!config.unsplashKey) return null;
  try {
    const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
    const response = await fetch(url, {
      headers: { Authorization: `Client-ID ${config.unsplashKey}` }
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.results?.[0]?.urls?.regular) return null;
    const imageResponse = await fetch(data.results[0].urls.regular);
    const imageBuffer = await imageResponse.arrayBuffer();
    return `data:image/jpeg;base64,${Buffer.from(imageBuffer).toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchFromPexels(query: string): Promise<string | null> {
  if (!config.pexelsKey) return null;
  try {
    const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=1&orientation=landscape`;
    const response = await fetch(url, {
      headers: { Authorization: config.pexelsKey }
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.photos?.[0]?.src?.large) return null;
    const imageResponse = await fetch(data.photos[0].src.large);
    const imageBuffer = await imageResponse.arrayBuffer();
    return `data:image/jpeg;base64,${Buffer.from(imageBuffer).toString("base64")}`;
  } catch {
    return null;
  }
}

async function fetchImage(query: string): Promise<string | null> {
  if (!query) return null;
  const image = await fetchFromUnsplash(query);
  if (image) return image;
  return await fetchFromPexels(query);
}

async function getOrFetchImage(searchTerm: string | undefined, cache: Record<string, string>): Promise<string | null> {
  if (!searchTerm) return null;
  if (cache[searchTerm]) return cache[searchTerm];
  const data = await fetchImage(searchTerm);
  if (data) cache[searchTerm] = data;
  return data;
}

// ============================================================================
// HELPERS
// ============================================================================

function safe(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "object" && val !== null && "text" in val) return String((val as { text: unknown }).text);
  return String(val);
}

function safeArray(arr: unknown): string[] {
  if (!arr || !Array.isArray(arr)) return [];
  return arr.map(item => safe(item)).filter(s => s.length > 0);
}

function fitFontSize(text: string, maxWidth: number, baseSize: number, minSize = 10): number {
  const charsPerInch = maxWidth / 0.08;
  const idealSize = (charsPerInch / text.length) * 12;
  return Math.max(minSize, Math.min(baseSize, Math.floor(idealSize)));
}

type ColorSet = ThemeColors & { accent: string };

function getColors(bg: string | undefined, theme: Theme): ColorSet {
  const colors = {
    dark: { ...theme.dark, accent: theme.accent },
    light: { ...theme.light, accent: theme.accent },
    accent: { bg: theme.accent, cardBg: theme.accent, text: "FFFFFF", subtle: "FFCCCC", accent: "FFFFFF" }
  };

  if (bg === "accent") return colors.accent;
  if (bg === "light") return colors.light;
  return colors.dark;
}

// ============================================================================
// SLIDE RENDERERS
// ============================================================================

type SlideRenderer = (s: any, slide: SlideContent, c: ColorSet, font: string, theme: Theme, cache: Record<string, string>) => Promise<void>;

const renderers: Record<string, SlideRenderer> = {
  async cover(s, slide, c, font, theme, cache) {
    const imgData = await getOrFetchImage(slide.image, cache);
    if (imgData) {
      s.addImage({ data: imgData, x: 0, y: 0, w: "100%", h: "100%", sizing: { type: "cover", w: 10, h: 5.63 } });
      s.addShape("rect", { x: 0, y: 0, w: "100%", h: "100%", fill: { color: "000000", transparency: 55 } });
    }
    const titleLen = safe(slide.title).length;
    const titleSize = titleLen > 30 ? 36 : titleLen > 20 ? 42 : 48;
    s.addText(safe(slide.title), { x: 0.5, y: 1.8, w: 9, h: 1.4, fontSize: titleSize, fontFace: font, bold: true, align: "center", valign: "middle", color: "FFFFFF", fit: "shrink" });
    s.addShape("rect", { x: 3.5, y: 3.3, w: 3, h: 0.04, fill: { color: c.accent } });
    if (slide.subtitle) {
      s.addText(safe(slide.subtitle), { x: 0.5, y: 3.5, w: 9, h: 0.6, fontSize: 22, fontFace: font, align: "center", color: "CCCCCC" });
    }
  },

  async section(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 2.2, w: 9, h: 1.2, fontSize: 44, fontFace: font, bold: true, align: "center", color: c.text });
    s.addShape("rect", { x: 4, y: 3.5, w: 2, h: 0.05, fill: { color: c.accent } });
  },

  async "icon-point"(s, slide, c, font) {
    const bg = slide.background;
    const iconData = await fetchIcon(slide.icon || "mdi:star", 120, bg === "light" ? c.accent : "FFFFFF");
    if (iconData) s.addImage({ data: iconData, x: 4.1, y: 0.8, w: 1.8, h: 1.8 });
    s.addText(safe(slide.title), { x: 0.5, y: 2.7, w: 9, h: 0.8, fontSize: 32, fontFace: font, bold: true, align: "center", valign: "bottom", color: c.text });
    if (slide.text) {
      s.addText(safe(slide.text), { x: 0.5, y: 3.55, w: 9, h: 0.6, fontSize: 20, fontFace: font, align: "center", valign: "top", color: c.subtle });
    }
  },

  async "icon-list"(s, slide, c, font) {
    const bg = slide.background;
    const iconData = await fetchIcon(slide.icon || "mdi:star", 80, bg === "light" ? c.accent : "FFFFFF");
    if (iconData) s.addImage({ data: iconData, x: 0.6, y: 1.0, w: 1.2, h: 1.2 });
    s.addText(safe(slide.title), { x: 2, y: 1.0, w: 7.5, h: 0.7, fontSize: 26, fontFace: font, bold: true, color: c.text });
    const bullets = safeArray(slide.bullets);
    if (bullets.length > 0) {
      const bulletText = bullets.map((b, i) => ({
        text: b,
        options: { bullet: { code: "2022", color: c.accent }, fontSize: 18, color: c.text, fontFace: font, paraSpaceBefore: i === 0 ? 0 : 16 }
      }));
      s.addText(bulletText, { x: 2, y: 1.9, w: 7.5, h: 3.2, valign: "top" });
    }
  },

  async "big-number"(s, slide, c, font) {
    const bg = slide.background;
    s.addText(safe(slide.number), { x: 0.5, y: 1.2, w: 9, h: 2, fontSize: 96, fontFace: font, bold: true, align: "center", valign: "middle", color: bg === "accent" ? "FFFFFF" : c.accent });
    s.addShape("rect", { x: 3.5, y: 3.4, w: 3, h: 0.04, fill: { color: bg === "accent" ? "FFFFFF" : c.accent, transparency: 40 } });
    if (slide.label) {
      s.addText(safe(slide.label), { x: 0.5, y: 3.6, w: 9, h: 1, fontSize: 22, fontFace: font, align: "center", color: c.text });
    }
  },

  async "three-icons"(s, slide, c, font) {
    const cols = slide.columns || [];
    const colWidth = 2.8;
    const gap = 0.4;
    const totalWidth = 3 * colWidth + 2 * gap;
    const startX = (10 - totalWidth) / 2;

    for (let i = 0; i < 3; i++) {
      const col = cols[i] || { icon: "mdi:star", title: "", text: "" };
      const x = startX + i * (colWidth + gap);
      s.addShape("roundRect", { x, y: 0.6, w: colWidth, h: 4.4, fill: { color: c.cardBg }, rectRadius: 0.15 });
      const iconData = await fetchIcon(col.icon || "mdi:star", 80, c.accent);
      if (iconData) s.addImage({ data: iconData, x: x + (colWidth - 1) / 2, y: 1.0, w: 1, h: 1 });
      const titleText = safe(col.title);
      const titleSize = fitFontSize(titleText, colWidth - 0.3, 18, 12);
      s.addText(titleText, { x: x + 0.15, y: 2.2, w: colWidth - 0.3, h: 0.7, fontSize: titleSize, fontFace: font, bold: true, align: "center", color: c.text });
      if (col.text) {
        const textContent = safe(col.text);
        const textSize = fitFontSize(textContent, colWidth - 0.3, 14, 10);
        s.addText(textContent, { x: x + 0.15, y: 2.9, w: colWidth - 0.3, h: 1.8, fontSize: textSize, fontFace: font, align: "center", color: c.subtle });
      }
    }
  },

  async focus(s, slide, c, font) {
    s.addShape("roundRect", { x: 2, y: 0.8, w: 6, h: 4, fill: { color: c.cardBg }, rectRadius: 0.3 });
    const iconData = await fetchIcon(slide.icon || "mdi:star", 100, c.accent);
    if (iconData) s.addImage({ data: iconData, x: 4.25, y: 1.2, w: 1.5, h: 1.5 });
    s.addText(safe(slide.title), { x: 2.3, y: 2.8, w: 5.4, h: 0.8, fontSize: 28, fontFace: font, bold: true, align: "center", color: c.text });
    if (slide.text) {
      s.addText(safe(slide.text), { x: 2.3, y: 3.6, w: 5.4, h: 0.8, fontSize: 16, fontFace: font, align: "center", color: c.subtle });
    }
  },

  async quote(s, slide, c, font) {
    const bg = slide.background;
    s.addText('"', { x: 0.8, y: 0.6, w: 1, h: 1.2, fontSize: 100, fontFace: "Georgia", color: bg === "light" ? "EEEEEE" : "333333" });
    s.addText(safe(slide.quote), { x: 1.2, y: 1.5, w: 7.6, h: 2.2, fontSize: 24, fontFace: font, italic: true, color: c.text, valign: "middle" });
    if (slide.author) {
      s.addShape("rect", { x: 1.2, y: 3.9, w: 1.5, h: 0.03, fill: { color: c.accent } });
      s.addText(`— ${safe(slide.author)}`, { x: 1.2, y: 4.1, w: 7.6, h: 0.5, fontSize: 16, fontFace: font, bold: true, color: c.subtle });
    }
  },

  async "image-text"(s, slide, c, font, theme, cache) {
    const imgData = await getOrFetchImage(slide.image, cache);
    if (imgData) {
      s.addImage({ data: imgData, x: 0, y: 0, w: 5, h: 5.63, sizing: { type: "cover", w: 5, h: 5.63 } });
    } else {
      s.addShape("rect", { x: 0, y: 0, w: 5, h: 5.63, fill: { color: "1A1A1A" } });
    }
    s.addText(safe(slide.title), { x: 5.3, y: 1.5, w: 4.4, h: 0.9, fontSize: 26, fontFace: font, bold: true, color: c.text });
    s.addShape("rect", { x: 5.3, y: 2.5, w: 1.2, h: 0.04, fill: { color: c.accent } });
    if (slide.text) {
      s.addText(safe(slide.text), { x: 5.3, y: 2.8, w: 4.4, h: 2.2, fontSize: 16, fontFace: font, color: c.subtle, valign: "top" });
    }
  },

  async comparison(s, slide, c, font) {
    s.addShape("rect", { x: 4.95, y: 0.4, w: 0.1, h: 4.8, fill: { color: c.accent, transparency: 60 } });
    if (slide.left) {
      s.addText(safe(slide.left.title), { x: 0.4, y: 0.5, w: 4.3, h: 0.7, fontSize: 22, fontFace: font, bold: true, color: c.text, align: "center" });
      const leftBullets = safeArray(slide.left.bullets);
      if (leftBullets.length > 0) {
        const bulletText = leftBullets.map((b, i) => ({
          text: b,
          options: { bullet: { code: "2022", color: c.accent }, fontSize: 16, color: c.text, fontFace: font, paraSpaceBefore: i === 0 ? 0 : 16 }
        }));
        s.addText(bulletText, { x: 0.4, y: 1.4, w: 4.3, h: 3.5, valign: "top" });
      }
    }
    if (slide.right) {
      s.addText(safe(slide.right.title), { x: 5.3, y: 0.5, w: 4.3, h: 0.7, fontSize: 22, fontFace: font, bold: true, color: c.text, align: "center" });
      const rightBullets = safeArray(slide.right.bullets);
      if (rightBullets.length > 0) {
        const bulletText = rightBullets.map((b, i) => ({
          text: b,
          options: { bullet: { code: "2022", color: c.accent }, fontSize: 16, color: c.text, fontFace: font, paraSpaceBefore: i === 0 ? 0 : 16 }
        }));
        s.addText(bulletText, { x: 5.3, y: 1.4, w: 4.3, h: 3.5, valign: "top" });
      }
    }
  },

  async agenda(s, slide, c, font) {
    if (slide.title) s.addText(safe(slide.title), { x: 0.5, y: 0.4, w: 9, h: 0.8, fontSize: 32, fontFace: font, bold: true, color: c.text });
    const sections = safeArray(slide.sections).slice(0, 10);
    if (sections.length > 0) {
      const cleanSections = sections.map(sec => sec.replace(/^\d+[\.\)\-\:]\s*/, "").trim());
      if (sections.length > 5) {
        const mid = Math.ceil(sections.length / 2);
        const leftItems = cleanSections.slice(0, mid);
        const rightItems = cleanSections.slice(mid);
        const fontSize = sections.length > 8 ? 16 : 18;
        const leftText = leftItems.map((sec, i) => ({
          text: `${i + 1}. ${sec}`,
          options: { fontSize, color: c.text, fontFace: font, breakLine: true, paraSpaceBefore: i === 0 ? 0 : 10 }
        }));
        s.addText(leftText, { x: 0.8, y: 1.4, w: 4.2, h: 3.8, valign: "top" });
        s.addShape("rect", { x: 0.5, y: 1.35, w: 0.06, h: leftItems.length * 0.5, fill: { color: c.accent } });
        const rightText = rightItems.map((sec, i) => ({
          text: `${mid + i + 1}. ${sec}`,
          options: { fontSize, color: c.text, fontFace: font, breakLine: true, paraSpaceBefore: i === 0 ? 0 : 10 }
        }));
        s.addText(rightText, { x: 5.3, y: 1.4, w: 4.2, h: 3.8, valign: "top" });
        s.addShape("rect", { x: 5.0, y: 1.35, w: 0.06, h: rightItems.length * 0.5, fill: { color: c.accent } });
      } else {
        const fontSize = sections.length > 4 ? 18 : 20;
        const sectionText = cleanSections.map((sec, i) => ({
          text: `${i + 1}. ${sec}`,
          options: { fontSize, color: c.text, fontFace: font, breakLine: true, paraSpaceBefore: i === 0 ? 0 : 12 }
        }));
        s.addText(sectionText, { x: 1, y: 1.4, w: 8, h: 3.8, valign: "top" });
        s.addShape("rect", { x: 0.5, y: 1.35, w: 0.08, h: sections.length * 0.55, fill: { color: c.accent } });
      }
    }
  },

  async timeline(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    const items = slide.items || [];
    const itemWidth = 2.2;
    const totalWidth = items.length * itemWidth;
    const startX = (10 - totalWidth) / 2;
    s.addShape("rect", { x: startX, y: 2.3, w: totalWidth, h: 0.04, fill: { color: c.accent } });
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const x = startX + i * itemWidth + itemWidth / 2;
      s.addShape("ellipse", { x: x - 0.15, y: 2.15, w: 0.3, h: 0.3, fill: { color: c.accent } });
      if (item.year) s.addText(safe(item.year), { x: x - 1, y: 1.4, w: 2, h: 0.5, fontSize: 14, fontFace: font, bold: true, color: c.accent, align: "center" });
      s.addText(safe(item.title), { x: x - 1, y: 2.6, w: 2, h: 0.6, fontSize: 16, fontFace: font, bold: true, color: c.text, align: "center" });
      if (item.text) s.addText(safe(item.text), { x: x - 1, y: 3.2, w: 2, h: 1.2, fontSize: 12, fontFace: font, color: c.subtle, align: "center" });
    }
  },

  async process(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    const steps = (slide.steps || []).slice(0, 4);
    const arrowWidth = 0.4;
    const availableWidth = 9.2;
    const stepWidth = (availableWidth - (steps.length - 1) * arrowWidth) / steps.length;
    const totalWidth = steps.length * stepWidth + (steps.length - 1) * arrowWidth;
    const startX = (10 - totalWidth) / 2;
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const x = startX + i * (stepWidth + arrowWidth);
      s.addShape("roundRect", { x, y: 1.2, w: stepWidth, h: 3.6, fill: { color: c.cardBg }, rectRadius: 0.12 });
      const circleSize = stepWidth < 2 ? 0.55 : 0.7;
      s.addShape("ellipse", { x: x + stepWidth / 2 - circleSize / 2, y: 1.5, w: circleSize, h: circleSize, fill: { color: c.accent } });
      s.addText(step.number || String(i + 1), { x: x + stepWidth / 2 - circleSize / 2, y: 1.5, w: circleSize, h: circleSize, fontSize: stepWidth < 2 ? 14 : 18, fontFace: font, bold: true, color: "FFFFFF", align: "center", valign: "middle" });
      const iconSize = stepWidth < 2 ? 0.6 : 0.8;
      const iconData = await fetchIcon(step.icon || "mdi:star", 50, c.accent);
      if (iconData) s.addImage({ data: iconData, x: x + stepWidth / 2 - iconSize / 2, y: 2.3, w: iconSize, h: iconSize });
      const stepTitle = safe(step.title);
      const stepTitleSize = fitFontSize(stepTitle, stepWidth - 0.1, stepWidth < 2 ? 12 : 14, 9);
      s.addText(stepTitle, { x: x + 0.05, y: 3.2, w: stepWidth - 0.1, h: 0.8, fontSize: stepTitleSize, fontFace: font, bold: true, color: c.text, align: "center", valign: "top" });
      if (i < steps.length - 1) {
        s.addText("→", { x: x + stepWidth, y: 2.5, w: arrowWidth, h: 0.8, fontSize: 24, fontFace: font, color: c.accent, align: "center", valign: "middle" });
      }
    }
  },

  async "stats-grid"(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    const stats = (slide.stats || []).slice(0, 6);
    const cols = stats.length <= 2 ? 2 : stats.length <= 4 ? 2 : 3;
    const rows = Math.ceil(stats.length / cols);
    const cellW = cols === 3 ? 2.8 : 4;
    const cellH = rows > 2 ? 1.5 : 1.8;
    const totalW = cols * cellW + (cols - 1) * 0.3;
    const totalH = rows * cellH;
    const startX = (10 - totalW) / 2;
    const startY = 1.1 + (4 - totalH) / 2;
    const numSize = rows > 2 ? 28 : 36;
    for (let i = 0; i < stats.length; i++) {
      const stat = stats[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (cellW + 0.3);
      const y = startY + row * cellH;
      s.addText(safe(stat.number), { x, y, w: cellW, h: cellH * 0.55, fontSize: numSize, fontFace: font, bold: true, color: c.accent, align: "center", valign: "bottom" });
      const labelText = safe(stat.label);
      const labelSize = fitFontSize(labelText, cellW - 0.2, 13, 9);
      s.addText(labelText, { x: x + 0.1, y: y + cellH * 0.55, w: cellW - 0.2, h: cellH * 0.45, fontSize: labelSize, fontFace: font, color: c.text, align: "center", valign: "top" });
    }
  },

  async "pros-cons"(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    s.addShape("rect", { x: 4.95, y: 1.1, w: 0.1, h: 4, fill: { color: c.subtle, transparency: 70 } });
    const pros = safeArray(slide.pros);
    if (pros.length > 0) {
      const proText = pros.map((p, i) => ({
        text: p,
        options: { bullet: { code: "2713", color: "4CAF50" }, fontSize: 15, color: c.text, fontFace: font, paraSpaceBefore: i === 0 ? 0 : 12 }
      }));
      s.addText(proText, { x: 0.6, y: 1.9, w: 4, h: 3, valign: "top" });
    }
    const cons = safeArray(slide.cons);
    if (cons.length > 0) {
      const conText = cons.map((con, i) => ({
        text: con,
        options: { bullet: { code: "2717", color: "F44336" }, fontSize: 15, color: c.text, fontFace: font, paraSpaceBefore: i === 0 ? 0 : 12 }
      }));
      s.addText(conText, { x: 5.3, y: 1.9, w: 4, h: 3, valign: "top" });
    }
  },

  async team(s, slide, c, font, theme, cache) {
    if (slide.title) s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    const members = (slide.members || []).slice(0, 4);
    const memberWidth = 2.2;
    const memberGap = 0.3;
    const totalMemberWidth = members.length * memberWidth + (members.length - 1) * memberGap;
    const memberStartX = (10 - totalMemberWidth) / 2;
    for (let i = 0; i < members.length; i++) {
      const member = members[i];
      const x = memberStartX + i * (memberWidth + memberGap);
      s.addShape("ellipse", { x: x + memberWidth / 2 - 0.7, y: 1.2, w: 1.4, h: 1.4, fill: { color: c.cardBg } });
      if (member.image) {
        const imgData = await getOrFetchImage(member.image, cache);
        if (imgData) s.addImage({ data: imgData, x: x + memberWidth / 2 - 0.65, y: 1.25, w: 1.3, h: 1.3, sizing: { type: "cover", w: 1.3, h: 1.3 } });
      }
      s.addText(safe(member.name), { x, y: 2.8, w: memberWidth, h: 0.5, fontSize: 16, fontFace: font, bold: true, color: c.text, align: "center" });
      if (member.role) {
        s.addText(safe(member.role), { x, y: 3.3, w: memberWidth, h: 0.4, fontSize: 12, fontFace: font, color: c.subtle, align: "center" });
      }
    }
  },

  async gallery(s, slide, c, font, theme, cache) {
    if (slide.title) {
      s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.6, fontSize: 26, fontFace: font, bold: true, color: c.text });
    }
    const images = (slide.images || []).slice(0, 6);
    const cols = images.length <= 2 ? 2 : images.length <= 4 ? 2 : 3;
    const rows = Math.ceil(images.length / cols);
    const imgW = cols === 3 ? 2.8 : 4.2;
    const imgH = rows === 1 ? 3.6 : 1.7;
    const gapX = 0.35;
    const gapY = 0.35;
    const totalW = cols * imgW + (cols - 1) * gapX;
    const startX = (10 - totalW) / 2;
    const startY = slide.title ? 1.1 : 0.8;
    for (let i = 0; i < images.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = startX + col * (imgW + gapX);
      const y = startY + row * (imgH + gapY);
      const imgData = await getOrFetchImage(images[i], cache);
      if (imgData) {
        s.addShape("roundRect", { x: x - 0.08, y: y - 0.08, w: imgW + 0.16, h: imgH + 0.16, fill: { color: c.cardBg }, rectRadius: 0.12 });
        s.addImage({ data: imgData, x, y, w: imgW, h: imgH, sizing: { type: "cover", w: imgW, h: imgH } });
      } else {
        s.addShape("roundRect", { x, y, w: imgW, h: imgH, fill: { color: c.cardBg }, rectRadius: 0.12 });
      }
    }
  },

  async "full-image"(s, slide, c, font, theme, cache) {
    const imgData = await getOrFetchImage(slide.image, cache);
    if (imgData) {
      s.addImage({ data: imgData, x: 0, y: 0, w: "100%", h: "100%", sizing: { type: "cover", w: 10, h: 5.63 } });
    }
    s.addShape("rect", { x: 0, y: 0, w: "100%", h: "100%", fill: { color: "000000", transparency: 50 } });
    s.addText(safe(slide.title), { x: 0.5, y: 1.8, w: 9, h: 1.2, fontSize: 44, fontFace: font, bold: true, align: "center", color: "FFFFFF" });
    if (slide.text) {
      s.addText(safe(slide.text), { x: 1, y: 3.2, w: 8, h: 1, fontSize: 20, fontFace: font, align: "center", color: "DDDDDD" });
    }
  },

  async chart(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.7, fontSize: 28, fontFace: font, bold: true, color: c.text });
    const chartData = slide.chartData || [];
    const chartType = slide.chartType || "bar";
    if (chartData.length > 0) {
      const labels = chartData.map(d => d.label);
      const values = chartData.map(d => d.value);
      const chartTypeMap: Record<string, string> = { bar: "bar", pie: "pie", line: "line" };
      s.addChart(chartTypeMap[chartType] || "bar", [{ name: "Data", labels, values }], {
        x: 1, y: 1.2, w: 8, h: 4,
        showLegend: false, showTitle: false, barDir: "bar",
        chartColors: [c.accent, c.subtle, c.cardBg, "666666", "888888"],
        dataBorder: { pt: 0, color: "FFFFFF" },
        dataLabelColor: c.text, catAxisLabelColor: c.text, valAxisLabelColor: c.text,
        catGridLine: { style: "none" }, valGridLine: { color: c.cardBg, style: "dash" }
      });
    }
  },

  async table(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 0.3, w: 9, h: 0.6, fontSize: 26, fontFace: font, bold: true, color: c.text });
    const headers = slide.headers || [];
    const rows = slide.rows || [];
    if (headers.length > 0) {
      const tableData: string[][] = [headers];
      rows.forEach(row => tableData.push(row.cells || []));
      s.addTable(tableData, {
        x: 0.5, y: 1.1, w: 9, h: 4,
        fontFace: font, fontSize: 12, color: c.text,
        border: { pt: 0.5, color: c.subtle },
        fill: { color: c.bg },
        colW: Array(headers.length).fill(9 / headers.length),
        rowH: 0.5, valign: "middle", align: "center",
        firstRow: { fill: { color: c.accent }, color: "FFFFFF", bold: true }
      } as any);
    }
  },

  async contact(s, slide, c, font) {
    if (slide.title) s.addText(safe(slide.title), { x: 0.5, y: 0.8, w: 9, h: 0.9, fontSize: 36, fontFace: font, bold: true, align: "center", color: c.text });
    let yPos = 2.0;
    if (slide.cta) {
      s.addText(safe(slide.cta), { x: 1, y: yPos, w: 8, h: 0.6, fontSize: 20, fontFace: font, align: "center", color: c.subtle });
      yPos += 0.8;
    }
    const contactItems: { icon: string; text: string }[] = [];
    if (slide.email) contactItems.push({ icon: "mdi:email", text: slide.email });
    if (slide.phone) contactItems.push({ icon: "mdi:phone", text: slide.phone });
    if (slide.website) contactItems.push({ icon: "mdi:web", text: slide.website });
    for (const item of contactItems) {
      const iconData = await fetchIcon(item.icon, 40, c.accent);
      if (iconData) s.addImage({ data: iconData, x: 3, y: yPos, w: 0.5, h: 0.5 });
      s.addText(item.text, { x: 3.7, y: yPos + 0.05, w: 4, h: 0.5, fontSize: 16, fontFace: font, color: c.text });
      yPos += 0.7;
    }
  },

  async closing(s, slide, c, font) {
    s.addText(safe(slide.title), { x: 0.5, y: 2, w: 9, h: 1.2, fontSize: 40, fontFace: font, bold: true, align: "center", color: "FFFFFF" });
    s.addShape("rect", { x: 3.5, y: 3.3, w: 3, h: 0.05, fill: { color: c.accent } });
    if (slide.subtitle) {
      s.addText(safe(slide.subtitle), { x: 0.5, y: 3.55, w: 9, h: 0.7, fontSize: 18, fontFace: font, align: "center", color: "999999" });
    }
  }
};

// ============================================================================
// MAIN CREATION FUNCTION
// ============================================================================

export async function createPresentation(deck: Deck): Promise<Buffer> {
  const { title, slides, theme = defaultTheme } = deck;
  if (!deck.imageCache) deck.imageCache = {};
  const cache = deck.imageCache;

  const pptx = new pptxgen();
  const font = getFontFamily();

  pptx.title = safe(title);
  pptx.author = "PPT Generator MCP";
  pptx.company = "Oracle";
  pptx.layout = "LAYOUT_16x9";

  log.info(`Using theme - accent: ${theme.accent}, dark bg: ${theme.dark.bg}, light bg: ${theme.light.bg}`);

  for (let slideIndex = 0; slideIndex < slides.length; slideIndex++) {
    const slide = slides[slideIndex];
    const s = pptx.addSlide();
    const layout = slide.layout || "icon-point";

    const bg: "dark" | "light" | "accent" =
      (slide.background === "light" || slide.background === "accent") ? slide.background : "dark";
    const c = getColors(bg, theme);

    s.bkgd = c.bg || theme.dark.bg;

    if (layout !== "cover") {
      s.addShape("rect", { x: 0, y: 0, w: "100%", h: 0.05, fill: { color: c.accent } });
    }

    const renderer = renderers[layout];
    if (renderer) {
      await renderer(s, slide, c, font, theme, cache);
    } else {
      s.bkgd = theme.dark.bg;
      if (slide.title) s.addText(safe(slide.title), { x: 0.5, y: 2, w: 9, h: 1.5, fontSize: 36, fontFace: font, bold: true, align: "center", color: "FFFFFF" });
    }

    if (slide.notes) {
      s.addNotes(safe(slide.notes));
    }

    if (layout !== "cover" && layout !== "closing") {
      const progress = `${slideIndex + 1} / ${slides.length}`;
      s.addText(progress, { x: 8.5, y: 5.2, w: 1.2, h: 0.3, fontSize: 10, fontFace: font, color: c.subtle, align: "right" });
    }

    if (["section", "focus", "big-number"].includes(layout)) {
      s.addShape("ellipse", { x: -0.3, y: 4.8, w: 1, h: 1, fill: { color: c.accent, transparency: 85 } });
      s.addShape("ellipse", { x: 9.3, y: -0.4, w: 0.8, h: 0.8, fill: { color: c.accent, transparency: 90 } });
    }

    if (!s.bkgd || s.bkgd === "FFFFFF" || s.bkgd === "ffffff") {
      s.bkgd = "0D0D0D";
    }
  }

  return await pptx.write({ outputType: "nodebuffer" }) as Buffer;
}
