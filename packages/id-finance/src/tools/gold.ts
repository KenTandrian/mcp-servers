import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchJson, financeCache } from '../api.ts';

const PEGADAIAN_GOLD_URL = 'https://sahabat.pegadaian.co.id/gold/prices/savings';

export interface PegadaianGoldData {
  tglBerlaku: string;
  hargaJual: number;
  hargaBeli: number;
  unit: string;
  percentageChangeHargaJual?: number;
  percentageChangeHargaBeli?: number;
}

interface PegadaianGoldResponse {
  responseCode?: string;
  responseDesc?: string;
  data?: PegadaianGoldData;
}

function fmtIdr(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

/**
 * Format Pegadaian Tabungan Emas buy/buyback gold prices in IDR.
 */
export function formatGoldPrice(data: PegadaianGoldData, grams = 1): string {
  const unitGrams = Number(data.unit) || 0.01;
  const buyPerGram = data.hargaJual / unitGrams;
  const buybackPerGram = data.hargaBeli / unitGrams;
  const spreadPerGram = buyPerGram - buybackPerGram;
  const spreadPct = buyPerGram > 0 ? (spreadPerGram / buyPerGram) * 100 : 0;

  const lines: string[] = [
    `Pegadaian Tabungan Emas Gold Price (Effective: ${data.tglBerlaku})`,
    `- Buy (Harga Jual Pegadaian): **${fmtIdr(buyPerGram)} / gram** (${fmtIdr(data.hargaJual)} / ${unitGrams}g)`,
    `- Buyback (Harga Beli Pegadaian): **${fmtIdr(buybackPerGram)} / gram** (${fmtIdr(data.hargaBeli)} / ${unitGrams}g)`,
    `- Spread: ${fmtIdr(spreadPerGram)} / gram (${spreadPct.toFixed(2)}%)`,
  ];

  if (grams !== 1) {
    lines.push(
      '',
      `For **${grams} g**:`,
      `- Buy total: **${fmtIdr(buyPerGram * grams)}**`,
      `- Buyback total: **${fmtIdr(buybackPerGram * grams)}**`,
    );
  }

  lines.push('', 'Source: https://sahabat.pegadaian.co.id/');
  return lines.join('\n');
}

export function registerGoldTools(server: McpServer): void {
  server.tool(
    'get_gold_price_idr',
    'Get live Indonesian gold buy (harga beli) and buyback (harga jual) prices in IDR per gram from Pegadaian Tabungan Emas (official Sahabat Pegadaian API), including buy-buyback spread %, last-updated date, and optional total IDR value for a specified weight in grams.',
    {
      grams: z
        .number()
        .min(0.01)
        .max(10_000)
        .default(1)
        .describe(
          'Gold weight in grams to calculate total buy and buyback IDR values, 0.01–10000 (default: 1).',
        ),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ grams }) =>
      withErrorHandling(async () => {
        const weight = grams ?? 1;
        const data = await financeCache.getOrSet(
          financeCache.key('pegadaian-gold'),
          async () => {
            const res = await fetchJson<PegadaianGoldResponse>(
              PEGADAIAN_GOLD_URL,
              'Pegadaian gold price',
            );
            if (!res.data || typeof res.data.hargaJual !== 'number') {
              throw new Error(
                `Unexpected Pegadaian response: ${res.responseDesc ?? 'missing price data'}`,
              );
            }
            return res.data;
          },
          15 * 60_000,
        );
        return textResult(formatGoldPrice(data, weight));
      }),
  );
}
