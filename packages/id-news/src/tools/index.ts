import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerNewsTools } from './news.js';

export function registerIdNewsTools(server: McpServer): void {
  registerNewsTools(server);
}
