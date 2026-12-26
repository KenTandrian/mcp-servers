import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerBiKursTools } from './bi-kurs.js';
import { registerCryptoTools } from './crypto.js';
import { registerGoldTools } from './gold.js';

export function registerIdFinanceTools(server: McpServer): void {
  registerBiKursTools(server);
  registerCryptoTools(server);
  registerGoldTools(server);
}
