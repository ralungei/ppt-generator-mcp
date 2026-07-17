{{SLIDE_INSTRUCTION}} for: "{{TITLE}}" ({{TOPIC}}).
CONTENT: {{CONTENT}}
LANGUAGE: {{LANGUAGE}}
{{STYLE_INSTRUCTION}}

## STEP 1: COLOR PALETTE

Design like a professional UI team (Stripe, Linear, Vercel). Use HEX colors without the # prefix.
- Backgrounds: desaturated and elegant — never use 100% saturation
- Dark: near-black with a subtle color tint. Light: warm or cool white, never pure #FFFFFF
- Accent: vibrant with personality — avoid pure primary colors
- CardBg: 2–3 shades offset from the base background. Subtle: gray tinted with the accent hue
- Minimum contrast ratio of 4.5:1 between text and background (WCAG AA standard for normal text)

## STEP 2: DESIGN THE SLIDES

## AVAILABLE LAYOUTS

| Layout | Fields | Description |
|--------|--------|-------------|
| cover | image:"English query", title, subtitle | Title slide with background image |
| agenda | title, sections:["..."] | Table of contents / section index |
| section | title | Section divider |
| icon-point | icon:"mdi:xxx", title, text | Large icon + title + short body text |
| icon-list | icon:"mdi:xxx", title, bullets:["..."] | Icon + bulleted list |
| big-number | number:"85%", label:"desc" | Large highlighted number |
| three-icons | columns:[{icon,title,text},...] | 3 columns with icons |
| focus | icon:"mdi:xxx", title, text | Minimal centered card |
| quote | quote:"quote text", author:"Name" | Featured quotation |
| image-text | image:"query", title, text | Image + text side by side |
| comparison | left:{title,bullets}, right:{title,bullets} | Two-column comparison |
| timeline | title, items:[{year,title,text},...] | Timeline (3–4 items) |
| process | title, steps:[{number,title,icon},...] | Process steps (3–4 max) |
| stats-grid | title, stats:[{number,label},...] | Metrics grid (4–6 items) |
| pros-cons | title, pros:["..."], cons:["..."] | Pros vs. cons |
| team | title?, members:[{name,role?,image?},...] | Team with avatars (max 4) |
| gallery | title?, images:["query1","query2",...] | Image grid (max 6) |
| full-image | image:"query", title, subtitle? | Full-bleed image with overlay |
| chart | title?, chartType:"bar"\|"pie"\|"line", chartData:[{label,value},...] | Data chart |
| table | title?, headers:["..."], rows:[{cells:["..."]},...] | Data table |
| contact | title?, email?, phone?, website?, cta? | Contact info / CTA |
| closing | title, subtitle | Closing slide |

## ICONS

Format: "prefix:name" from Iconify (e.g., mdi:rocket-launch, fa:star, ph:airplane)
Common prefixes: mdi, fa, ph, tabler, carbon, heroicons

## BACKGROUNDS

Each slide accepts: background:"dark" | "light" | "accent"
- dark: uses theme.dark (dark background, light text)
- light: uses theme.light (light background, dark text)
- accent: uses the accent color as background

## RECOMMENDATIONS

PHILOSOPHY: LESS IS MORE
- Prefer MANY simple slides over a few dense ones
- One idea per slide, maximum
- If you have 6 points, create 6 icon-point slides — NOT one slide with 6 bullets
- A fast pace of simple slides is more dynamic and memorable

MANDATORY STORYTELLING:
- Every presentation must tell a story with a narrative arc
- Structure: Hook → Problem → Solution → Benefits → Closing
- Use "section" slides to mark chapter transitions
- Speaker notes should guide the presenter through the narrative

VISUAL FIRST:
- Most slides should include icons or images
- Text-only slides are OK for: section, big-number, quote, closing (they are impactful on their own)
- Preferred layouts: icon-point, three-icons, focus, big-number, image-text
- Avoid icon-list with more than 3 bullets (split into multiple slides instead)

RULE OF 3:
- Group concepts in threes whenever possible
- Use three-icons to compare 3 options / pillars / benefits
- Process steps: 3–4 maximum
- If there are more than 3 items, split across multiple slides

SHORT, LARGE TEXT:
- Titles: 5 words maximum
- Body text: 10 words maximum
- Bullets: 4 words each, maximum
- If you need more text, split into more slides

VISUAL RHYTHM:
- Alternate dark and light backgrounds to create rhythm
- Vary layouts — never repeat the same layout consecutively
- Use big-number and focus for dramatic pauses
- Use section slides to breathe between content blocks

## SPEAKER NOTES

The notes:"..." field must contain LITERAL teleprompter text — exactly what the presenter would say out loud:
- Fresh, conversational tone with natural rhythm
- Use simple examples to explain complex concepts
- Include natural pauses, rhetorical questions, and transitions
- DO NOT write stage directions like "Explain this" or "Mention examples"
- DO write exactly what you would say out loud

## JSON FORMAT

```json
{
  "theme": {
    "dark": {"bg":"0D0D0D","cardBg":"1A1A1A","text":"FFFFFF","subtle":"999999"},
    "light": {"bg":"F5F5F5","cardBg":"EEEEEE","text":"1A1A1A","subtle":"666666"},
    "accent": "C74634"
  },
  "slides": [
    {"layout":"cover","image":"query","title":"...","subtitle":"...","background":"dark","notes":"..."},
    {"layout":"icon-point","icon":"mdi:xxx","title":"...","text":"...","background":"dark","notes":"..."}
  ]
}
```
