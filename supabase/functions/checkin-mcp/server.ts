import { McpServer } from "npm:@modelcontextprotocol/sdk@1.29.0/server/mcp.js";
import { instructions, prompts } from "./prompts.ts";
import { tools } from "./tools/index.ts";
import type { Tool, ToolContext } from "./tools/shared.ts";

export function createServer(ctx: ToolContext, list: Tool[] = tools) {
  const server = new McpServer(
    { name: "checkin-mcp", version: "1.0.0" },
    { instructions },
  );
  for (const tool of list) {
    server.registerTool(tool.name, tool.config, (args: unknown) =>
      tool.handler(args, ctx),
    );
  }
  for (const { name, title, description, text } of prompts) {
    server.registerPrompt(name, { title, description }, () => ({
      messages: [{ role: "user", content: { type: "text", text } }],
    }));
  }
  return server;
}
