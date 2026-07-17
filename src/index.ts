#!/usr/bin/env node

import { createServer, IncomingMessage, ServerResponse } from "http";
import { config, validateConfig, log } from "./config.js";
import { testConnection } from "./genai.js";
import { toolDefinitions, handleToolCall } from "./tools.js";

validateConfig();

function jsonResponse(res: ServerResponse, status: number, data: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function jsonRpcResponse(id: unknown, result: unknown) {
  return { jsonrpc: "2.0", result, id };
}

function jsonRpcError(id: unknown, code: number, message: string) {
  return { jsonrpc: "2.0", error: { code, message }, id };
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Accept, x-api-key");

  if (req.method === "OPTIONS") {
    res.writeHead(200);
    res.end();
    return;
  }

  if (config.apiKey) {
    const key = req.headers["x-api-key"];
    const isHealth = (req.url || "").startsWith("/health");
    if (!isHealth && key !== config.apiKey) {
      jsonResponse(res, 401, { error: "Unauthorized" });
      return;
    }
  }

  const url = new URL(req.url || "", `http://localhost:${config.port}`);

  if (url.pathname === "/health") {
    jsonResponse(res, 200, { status: "ok", service: "ppt-generator-mcp" });
    return;
  }

  if (url.pathname === "/test-genai") {
    try {
      const response = await testConnection();
      jsonResponse(res, 200, { status: "ok", response });
    } catch (error) {
      jsonResponse(res, 500, { status: "error", error: error instanceof Error ? error.message : "Unknown" });
    }
    return;
  }

  if (url.pathname === "/mcp" && req.method === "POST") {
    let body = "";
    req.on("data", chunk => body += chunk.toString());
    await new Promise<void>(resolve => req.on("end", resolve));

    let parsed: { method?: string; params?: Record<string, unknown>; id?: unknown };
    try {
      parsed = JSON.parse(body);
    } catch {
      jsonResponse(res, 400, jsonRpcError(null, -32700, "Parse error"));
      return;
    }

    const { method, params, id } = parsed;

    try {
      switch (method) {
        case "initialize":
          jsonResponse(res, 200, jsonRpcResponse(id, {
            protocolVersion: (params?.protocolVersion as string) || "2024-11-05",
            capabilities: { tools: {} },
            serverInfo: { name: "ppt-generator-mcp", version: "4.0.0" }
          }));
          return;

        case "tools/list":
          jsonResponse(res, 200, jsonRpcResponse(id, { tools: toolDefinitions }));
          return;

        case "tools/call":
          const toolName = params?.name as string;
          const toolArgs = (params?.arguments || {}) as Record<string, unknown>;
          const result = await handleToolCall(toolName, toolArgs);
          jsonResponse(res, 200, jsonRpcResponse(id, result));
          return;

        case "notifications/initialized":
          res.writeHead(204);
          res.end();
          return;

        default:
          jsonResponse(res, 200, jsonRpcError(id, -32601, `Method not found: ${method}`));
          return;
      }
    } catch (error) {
      jsonResponse(res, 200, jsonRpcError(id, -32603, error instanceof Error ? error.message : "Internal error"));
    }
    return;
  }

  jsonResponse(res, 404, { error: "Not found" });
}

const server = createServer(handleRequest);

server.listen(config.port, () => {
  log.info(`PPT Generator MCP v4.0 - http://localhost:${config.port}`);
  log.info(`  MCP: http://localhost:${config.port}/mcp`);
  log.info(`  Health: http://localhost:${config.port}/health`);
});
