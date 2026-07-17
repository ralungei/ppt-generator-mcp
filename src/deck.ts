import { log } from "./config.js";
import { saveDeck, loadDeck, uploadPptx } from "./storage.js";
import { designPresentation } from "./genai.js";
import { createPresentation, defaultTheme, validateTheme } from "./pptx.js";
import type { Deck, SlideContent, Theme } from "./types.js";

function generateId(): string {
  return `deck_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
}

async function generateAndUpload(deck: Deck): Promise<string> {
  const pptBuffer = await createPresentation(deck);
  const filename = `${deck.title.replace(/[^a-zA-Z0-9]/g, "_")}_${deck.id}.pptx`;
  return await uploadPptx(filename, pptBuffer);
}

export interface CreateDeckOptions {
  title: string;
  topic?: string;
  content?: string;
  slides?: SlideContent[];
  theme?: Partial<Theme>;
  language?: string;
}

export interface CreateDeckResult {
  deck_id: string;
  title: string;
  slideCount: number;
  downloadUrl: string;
}

export async function createDeck(options: CreateDeckOptions): Promise<CreateDeckResult> {
  const { title, topic, content, slides: initialSlides, theme: themeArg, language } = options;

  const deckId = generateId();
  let slides: SlideContent[] = [];
  let theme = defaultTheme;

  if (initialSlides && Array.isArray(initialSlides) && initialSlides.length > 0) {
    slides = initialSlides;
  } else if (topic) {
    const design = await designPresentation(title, topic, content || topic, language || "en");
    slides = design.slides;
    if (design.theme) theme = validateTheme(design.theme);
  } else {
    slides = [{ layout: "cover", title, subtitle: "Created with PPT Generator" }];
  }

  if (themeArg) {
    theme = {
      dark: { ...defaultTheme.dark, ...themeArg.dark },
      light: { ...defaultTheme.light, ...themeArg.light },
      accent: themeArg.accent || defaultTheme.accent
    };
  }

  const now = new Date().toISOString();
  const deck: Deck = { id: deckId, title, theme, slides, createdAt: now, updatedAt: now };

  await saveDeck(deck);
  const downloadUrl = await generateAndUpload(deck);
  await saveDeck(deck);

  log.info(`Created deck: ${deckId} with ${slides.length} slides`);

  return { deck_id: deckId, title, slideCount: slides.length, downloadUrl };
}

export async function getDeck(deckId: string): Promise<Deck | null> {
  return await loadDeck(deckId);
}

export interface AddSlideResult {
  deck_id: string;
  slideCount: number;
  position: number;
  downloadUrl: string;
}

export async function addSlide(deckId: string, slide: SlideContent, position?: number): Promise<AddSlideResult> {
  const deck = await loadDeck(deckId);
  if (!deck) throw new Error("Deck not found");

  const pos = typeof position === "number" ? position : deck.slides.length;
  deck.slides.splice(pos, 0, slide);
  deck.updatedAt = new Date().toISOString();

  await saveDeck(deck);
  const downloadUrl = await generateAndUpload(deck);
  await saveDeck(deck);

  log.info(`Added slide to ${deckId} at position ${pos}`);

  return { deck_id: deckId, slideCount: deck.slides.length, position: pos, downloadUrl };
}

export interface UpdateSlideResult {
  deck_id: string;
  slide_index: number;
  downloadUrl: string;
}

export async function updateSlide(deckId: string, slideIndex: number, updates: Partial<SlideContent>): Promise<UpdateSlideResult> {
  const deck = await loadDeck(deckId);
  if (!deck) throw new Error("Deck not found");
  if (slideIndex < 0 || slideIndex >= deck.slides.length) {
    throw new Error(`Invalid slide_index: ${slideIndex}`);
  }

  deck.slides[slideIndex] = { ...deck.slides[slideIndex], ...updates };
  deck.updatedAt = new Date().toISOString();

  await saveDeck(deck);
  const downloadUrl = await generateAndUpload(deck);
  await saveDeck(deck);

  log.info(`Updated slide ${slideIndex} in ${deckId}`);

  return { deck_id: deckId, slide_index: slideIndex, downloadUrl };
}

export interface DeleteSlideResult {
  deck_id: string;
  slideCount: number;
  downloadUrl: string;
}

export async function deleteSlide(deckId: string, slideIndex: number): Promise<DeleteSlideResult> {
  const deck = await loadDeck(deckId);
  if (!deck) throw new Error("Deck not found");
  if (slideIndex < 0 || slideIndex >= deck.slides.length) {
    throw new Error(`Invalid slide_index: ${slideIndex}`);
  }
  if (deck.slides.length <= 1) {
    throw new Error("Cannot delete last slide");
  }

  deck.slides.splice(slideIndex, 1);
  deck.updatedAt = new Date().toISOString();

  await saveDeck(deck);
  const downloadUrl = await generateAndUpload(deck);
  await saveDeck(deck);

  log.info(`Deleted slide ${slideIndex} from ${deckId}`);

  return { deck_id: deckId, slideCount: deck.slides.length, downloadUrl };
}

export interface ReorderSlidesResult {
  deck_id: string;
  new_order: number[];
  downloadUrl: string;
}

export async function reorderSlides(deckId: string, newOrder: number[]): Promise<ReorderSlidesResult> {
  const deck = await loadDeck(deckId);
  if (!deck) throw new Error("Deck not found");
  if (newOrder.length !== deck.slides.length) {
    throw new Error(`new_order length (${newOrder.length}) must match slides count (${deck.slides.length})`);
  }

  deck.slides = newOrder.map(i => deck.slides[i]);
  deck.updatedAt = new Date().toISOString();

  await saveDeck(deck);
  const downloadUrl = await generateAndUpload(deck);
  await saveDeck(deck);

  log.info(`Reordered slides in ${deckId}`);

  return { deck_id: deckId, new_order: newOrder, downloadUrl };
}
