import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerCategoryTools } from './category.ts';
import { registerFilterTools } from './filters.ts';
import { registerReviewTools } from './reviews.ts';
import { registerSearchTools } from './search.ts';
import { registerShopTools } from './shop.ts';

export function registerTokopediaTools(server: McpServer): void {
  registerSearchTools(server);
  registerFilterTools(server);
  registerShopTools(server);
  registerReviewTools(server);
  registerCategoryTools(server);
}
