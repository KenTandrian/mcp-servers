import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerBiKursTools } from './bi-kurs.ts';
import { registerBiRateTools } from './bi-rate.ts';
import { registerCryptoTools } from './crypto.ts';
import { registerGoldTools } from './gold.ts';
import { registerKursPajakTools } from './kurs-pajak.ts';
import { registerTaxInterestTools } from './tax-interest.ts';

export function registerIdFinanceTools(server: McpServer): void {
  registerBiKursTools(server);
  registerBiRateTools(server);
  registerCryptoTools(server);
  registerGoldTools(server);
  registerKursPajakTools(server);
  registerTaxInterestTools(server);
}
