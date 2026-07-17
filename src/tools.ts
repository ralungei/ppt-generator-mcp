import { log } from "./config.js";
import * as deck from "./deck.js";
import type { SlideContent } from "./types.js";

const LAYOUTS_INFO = "Available layouts: cover, section, icon-point, icon-list, big-number, quote, image-text, comparison, three-icons, focus, timeline, process, stats-grid, pros-cons, agenda, team, gallery, full-image, chart, table, contact, closing";

const SLIDE_SCHEMA = {
  type: "object",
  description: `Slide object. ${LAYOUTS_INFO}. Common fields: layout (required), title, subtitle, text, bullets (array of strings), icon (iconify format like 'mdi:heart'), image (search term for Unsplash), background ('dark'|'light'|'accent'). Example: {"layout":"icon-point","title":"Hello World","text":"Welcome to the presentation","icon":"mdi:hand-wave"}`,
  properties: {
    layout: { type: "string", description: "Slide layout type (required). Use 'icon-point' for simple slides with title+text+icon, 'icon-list' for bullet points, 'cover' for title slides, 'section' for section dividers" },
    title: { type: "string", description: "Main title text" },
    subtitle: { type: "string", description: "Subtitle (for cover/closing)" },
    text: { type: "string", description: "Body text content" },
    bullets: { type: "array", items: { type: "string" }, description: "List of bullet points" },
    icon: { type: "string", description: "Iconify icon name (e.g. 'mdi:star', 'mdi:rocket', 'mdi:lightbulb')" },
    image: { type: "string", description: "Image search term for Unsplash (e.g. 'technology', 'nature')" },
    background: { type: "string", enum: ["dark", "light", "accent"], description: "Slide background style" }
  },
  required: ["layout"]
};

export const toolDefinitions = [
  {
    name: "create_deck",
    description: "Create a new PowerPoint presentation. Provide 'topic' to auto-generate slides with AI, or provide 'slides' array to create specific slides manually. Returns deck_id and download URL.",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", description: "Presentation title (required)" },
        topic: { type: "string", description: "Topic for AI to generate slides about (e.g. 'artificial intelligence', 'climate change'). If provided, AI will create a full presentation automatically" },
        content: { type: "string", description: "Additional details or key points for AI generation (optional, enhances the generated content)" },
        slides: { type: "array", items: SLIDE_SCHEMA, description: "Manual slides. Omit this if using 'topic' for AI generation" },
        language: { type: "string", enum: ["es", "en", "fr", "de", "pt", "it"], description: "Language for AI generation (default: en)" }
      },
      required: ["title"]
    }
  },
  {
    name: "get_deck",
    description: "Get full deck data including all slides. Use this to see current slides before modifying.",
    inputSchema: {
      type: "object",
      properties: { deck_id: { type: "string", description: "Deck ID returned from create_deck" } },
      required: ["deck_id"]
    }
  },
  {
    name: "add_slide",
    description: `Add a new slide to an existing deck. You MUST provide the 'slide' object with at least a 'layout' field. ${LAYOUTS_INFO}. Example: {"deck_id":"deck_123","slide":{"layout":"icon-point","title":"My Title","text":"My content"}}`,
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "Deck ID" },
        slide: SLIDE_SCHEMA,
        position: { type: "number", description: "Position to insert (0-based index, optional, defaults to end)" }
      },
      required: ["deck_id", "slide"]
    }
  },
  {
    name: "update_slide",
    description: "Update an existing slide. Provide only the fields you want to change. Example: {\"deck_id\":\"deck_123\",\"slide_index\":0,\"updates\":{\"title\":\"New Title\"}}",
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "Deck ID" },
        slide_index: { type: "number", description: "Slide index to update (0-based, first slide is 0)" },
        updates: {
          type: "object",
          description: "Fields to update. Only include fields you want to change. Example: {\"title\":\"New Title\",\"text\":\"New text\"}",
          properties: {
            title: { type: "string" },
            subtitle: { type: "string" },
            text: { type: "string" },
            bullets: { type: "array", items: { type: "string" } },
            icon: { type: "string" },
            image: { type: "string" },
            background: { type: "string", enum: ["dark", "light", "accent"] }
          }
        }
      },
      required: ["deck_id", "slide_index", "updates"]
    }
  },
  {
    name: "delete_slide",
    description: "Delete a slide from the deck. Cannot delete the last remaining slide.",
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "Deck ID" },
        slide_index: { type: "number", description: "Slide index to delete (0-based, first slide is 0)" }
      },
      required: ["deck_id", "slide_index"]
    }
  },
  {
    name: "reorder_slides",
    description: "Reorder slides in the deck. Provide new order as array of current indices. Example: [2,0,1] moves slide 2 to first position.",
    inputSchema: {
      type: "object",
      properties: {
        deck_id: { type: "string", description: "Deck ID" },
        new_order: { type: "array", items: { type: "number" }, description: "Array of slide indices in desired order. Length must match total slides." }
      },
      required: ["deck_id", "new_order"]
    }
  }
];

type ToolArgs = Record<string, unknown>;

function success(data: unknown) {
  return { content: [{ type: "text", text: JSON.stringify({ success: true, ...data as object }) }] };
}

function error(message: string) {
  return { content: [{ type: "text", text: JSON.stringify({ success: false, error: message }) }] };
}

export async function handleToolCall(name: string, args: ToolArgs): Promise<unknown> {
  try {
    switch (name) {
      case "create_deck": {
        const opts = args as unknown as deck.CreateDeckOptions;
        if (!opts.title) return error("Missing: title");
        const result = await deck.createDeck(opts);
        return success({ ...result, expiresIn: "7 days" });
      }

      case "get_deck": {
        const { deck_id } = args as { deck_id: string };
        if (!deck_id) return error("Missing: deck_id");
        const result = await deck.getDeck(deck_id);
        if (!result) return error("Deck not found");
        return success({ deck: result });
      }

      case "add_slide": {
        const { deck_id, slide, position } = args as { deck_id: string; slide: SlideContent; position?: number };
        if (!deck_id || !slide) return error("Missing: deck_id, slide");
        const result = await deck.addSlide(deck_id, slide, position);
        return success(result);
      }

      case "update_slide": {
        const { deck_id, slide_index, updates } = args as { deck_id: string; slide_index: number; updates: Partial<SlideContent> };
        if (!deck_id || typeof slide_index !== "number" || !updates) return error("Missing: deck_id, slide_index, updates");
        const result = await deck.updateSlide(deck_id, slide_index, updates);
        return success(result);
      }

      case "delete_slide": {
        const { deck_id, slide_index } = args as { deck_id: string; slide_index: number };
        if (!deck_id || typeof slide_index !== "number") return error("Missing: deck_id, slide_index");
        const result = await deck.deleteSlide(deck_id, slide_index);
        return success(result);
      }

      case "reorder_slides": {
        const { deck_id, new_order } = args as { deck_id: string; new_order: number[] };
        if (!deck_id || !Array.isArray(new_order)) return error("Missing: deck_id, new_order (array)");
        const result = await deck.reorderSlides(deck_id, new_order);
        return success(result);
      }

      default:
        return { content: [{ type: "text", text: JSON.stringify({ error: `Unknown tool: ${name}` }) }] };
    }
  } catch (err: unknown) {
    log.error("Tool error:", err);
    let message = "Unknown error";
    if (err instanceof Error) {
      message = err.message;
    } else if (typeof err === "string") {
      message = err;
    } else if (err && typeof err === "object") {
      message = (err as any).message || (err as any).body?.message || JSON.stringify(err);
    }
    return error(message);
  }
}
