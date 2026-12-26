import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerBiKursTools } from './bi-kurs.js';
import { registerBiRateTools } from './bi-rate.js';
import { registerCryptoTools } from './crypto.js';
import { registerGoldTools } from './gold.js';

export function registerIdFinanceTools(server: McpServer): void {
  registerBiKursTools(server);
  registerBiRateTools(server);
  registerCryptoTools(server);
  registerGoldTools(server);
}
