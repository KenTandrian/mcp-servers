import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerNewsTools } from './news.ts';

export function registerIdNewsTools(server: McpServer): void {
  registerNewsTools(server);
}
