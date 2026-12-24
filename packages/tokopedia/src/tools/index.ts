import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerCategoryTools } from './category.js';
import { registerFilterTools } from './filters.js';
import { registerReviewTools } from './reviews.js';
import { registerSearchTools } from './search.js';
import { registerShopTools } from './shop.js';

export function registerTokopediaTools(server: McpServer): void {
  registerSearchTools(server);
  registerFilterTools(server);
  registerShopTools(server);
  registerReviewTools(server);
  registerCategoryTools(server);
}
