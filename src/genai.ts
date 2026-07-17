import * as oci from "oci-sdk";
import * as genai from "oci-generativeaiinference";
import * as fs from "fs";
import * as path from "path";
import { config, projectRoot, log } from "./config.js";
import type { AIDesignResponse } from "./types.js";

async function createAuthProvider(): Promise<oci.common.AuthenticationDetailsProvider> {
  if (config.useResourcePrincipal) {
    return oci.common.ResourcePrincipalAuthenticationDetailsProvider.builder();
  }
  return new oci.common.ConfigFileAuthenticationDetailsProvider(
    config.ociConfigFile,
    config.ociConfigProfile
  );
}

async function createClient(): Promise<genai.GenerativeAiInferenceClient> {
  const provider = await createAuthProvider();
  const clientConfig: oci.common.ClientConfiguration = {
    retryConfiguration: {
      terminationStrategy: new oci.common.MaxTimeTerminationStrategy(300000)
    }
  };
  const client = new genai.GenerativeAiInferenceClient({
    authenticationDetailsProvider: provider
  }, clientConfig);
  client.endpoint = config.genaiEndpoint;
  return client;
}

const promptTemplatePath = path.join(projectRoot, "src", "prompt-design.md");
let promptTemplate = "";
try {
  promptTemplate = fs.readFileSync(promptTemplatePath, "utf8");
} catch {
  log.error("Could not load prompt-design.md");
}

export async function testConnection(): Promise<string> {
  const client = await createClient();

  const response = await client.chat({
    chatDetails: {
      compartmentId: config.compartmentId,
      servingMode: { servingType: "ON_DEMAND", modelId: config.modelId } as genai.models.OnDemandServingMode,
      chatRequest: {
        apiFormat: "GENERIC",
        messages: [{ role: "USER", content: [{ type: "TEXT", text: "Say 'Hello!'" }] }],
        maxCompletionTokens: 50,
        temperature: 0.7,
      } as unknown as genai.models.GenericChatRequest,
    },
  });

  if (!response || !("chatResult" in response)) return "No response";

  const chatResult = (response as genai.responses.ChatResponse).chatResult;
  const chatResponse = chatResult.chatResponse as genai.models.GenericChatResponse;
  const content = chatResponse.choices?.[0]?.message?.content?.[0];

  return content && "text" in content
    ? (content as genai.models.TextContent).text || "No text"
    : "No response text";
}

const LANGUAGE_NAMES: Record<string, string> = {
  es: "español",
  en: "English",
  fr: "français",
  de: "Deutsch",
  pt: "português",
  it: "italiano"
};

export async function designPresentation(
  title: string,
  topic: string,
  content: string,
  language: string = "en",
  slideCount?: number,
  style?: string
): Promise<AIDesignResponse> {
  const client = await createClient();

  const slideInstruction = slideCount
    ? `Design exactly ${slideCount} slides`
    : `Design between 8 and 15 slides (no more than 15 to avoid timeouts)`;

  const styleInstruction = style ? `\nREQUESTED STYLE: ${style}` : "";

  const prompt = promptTemplate
    .replace("{{SLIDE_INSTRUCTION}}", slideInstruction)
    .replace("{{TITLE}}", title)
    .replace("{{TOPIC}}", topic)
    .replace("{{CONTENT}}", content)
    .replace("{{LANGUAGE}}", LANGUAGE_NAMES[language] || language)
    .replace("{{STYLE_INSTRUCTION}}", styleInstruction) +
    "\n\nRespond ONLY with valid JSON, no markdown or explanations.";

  log.info("Designing presentation...");

  const response = await client.chat({
    chatDetails: {
      compartmentId: config.compartmentId,
      servingMode: { servingType: "ON_DEMAND", modelId: config.modelId } as genai.models.OnDemandServingMode,
      chatRequest: {
        apiFormat: "GENERIC",
        messages: [{ role: "USER", content: [{ type: "TEXT", text: prompt }] }],
        maxCompletionTokens: 6000,
        temperature: 0.7,
      } as unknown as genai.models.GenericChatRequest,
    },
  });

  if (!response || !("chatResult" in response)) {
    throw new Error("No response from AI");
  }

  const chatResult = (response as genai.responses.ChatResponse).chatResult;
  const chatResponse = chatResult.chatResponse as genai.models.GenericChatResponse;
  const responseContent = chatResponse.choices?.[0]?.message?.content?.[0];

  if (!responseContent || !("text" in responseContent)) {
    throw new Error("No text in AI response");
  }

  let jsonText = ((responseContent as genai.models.TextContent).text || "").trim();
  jsonText = jsonText
    .replace(/^```json\s*/, "")
    .replace(/^```\s*/, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    const design = JSON.parse(jsonText);
    log.info(`Designed ${design.slides?.length || 0} slides`);
    return design;
  } catch {
    log.error("Failed to parse AI response:", jsonText.substring(0, 300));
    throw new Error("Failed to parse AI response");
  }
}
