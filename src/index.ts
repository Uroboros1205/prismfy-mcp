import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";

import { PrismfyClient } from "./client.js";

export function createServer(client = new PrismfyClient()): McpServer {
  const server = new McpServer(
    { name: "prismfy-mcp", version: "0.1.0" },
    { instructions: "Use prismfy_search for web research. Use prismfy_quota only when the user asks about their plan or remaining searches." },
  );

  server.registerTool(
    "prismfy_search",
    {
      title: "Prismfy web search",
      description: "Search the web through Prismfy. Returns titles, URLs, snippets, source engines, and request metadata.",
      inputSchema: z.object({
        query: z.string().trim().min(1).max(500),
        engines: z.array(z.string().trim().min(1)).min(1).max(10).optional(),
        language: z.string().trim().min(2).max(16).optional(),
        timeRange: z.enum(["day", "week", "month", "year"]).optional(),
        domain: z.string().trim().min(1).max(255).optional(),
        page: z.number().int().min(1).max(20).optional(),
      }),
    },
    async (input) => {
      try {
        const response = await client.search(input);
        const structuredContent = {
          query: response.query,
          cached: response.cached,
          results: response.results,
          meta: response.meta,
        };
        return {
          content: [{ type: "text", text: JSON.stringify(structuredContent, null, 2) }],
          structuredContent,
        };
      } catch (error) {
        return { content: [{ type: "text", text: errorMessage(error) }], isError: true };
      }
    },
  );

  server.registerTool(
    "prismfy_quota",
    {
      title: "Prismfy quota",
      description: "Get the current Prismfy tier, used searches, remaining searches, and quota reset date.",
      inputSchema: z.object({}),
    },
    async () => {
      try {
        const quota = await client.quota();
        return { content: [{ type: "text", text: JSON.stringify(quota, null, 2) }], structuredContent: quota };
      } catch (error) {
        return { content: [{ type: "text", text: errorMessage(error) }], isError: true };
      }
    },
  );

  return server;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Unexpected Prismfy MCP error.";
}

if (import.meta.main) {
  // `serveStdio` passes its own request context to the factory. The Prismfy
  // client is process-scoped, so construct it explicitly rather than treating
  // that context as a client instance.
  void serveStdio(() => createServer());
  console.error("Prismfy MCP server running on stdio");
}
