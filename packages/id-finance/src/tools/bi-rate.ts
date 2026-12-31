import { parseHtml, textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchText, financeCache } from '../api.ts';

const BI_RATE_URL = 'https://www.bi.go.id/id/statistik/indikator/bi-rate.aspx';

export interface BiRateEntry {
  dateLabel: string;
  ratePct: number;
}

function cleanCellText(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isBiRatePage(html: string): boolean {
  const root = parseHtml(html);
  if (!root.querySelector('table')) return false;
  const text = root.textContent;
  return /bi-rate/i.test(text) && /tanggal/i.test(text);
}

/**
 * Parse Bank Indonesia BI-Rate HTML table rows into structured entries (newest first).
 */
export function parseBiRateHtml(html: string): BiRateEntry[] {
  const entries: BiRateEntry[] = [];
  const root = parseHtml(html);

  for (const row of root.querySelectorAll('tr')) {
    const cells = row
      .querySelectorAll('td')
      .map((td) => cleanCellText(td.textContent))
      .filter((c) => c.length > 0);

    const rateIdx = cells.findIndex((c) => /^\d+(?:[.,]\d+)?\s*%$/.test(c));
    if (rateIdx < 1) continue;

    const ratePct = Number(cells[rateIdx].replace('%', '').replace(',', '.').trim());
    const dateLabel = cells[rateIdx - 1];
    if (!Number.isFinite(ratePct) || !dateLabel) continue;

    entries.push({ dateLabel, ratePct });
  }

  return entries;
}

/**
 * Format Bank Indonesia BI-Rate latest decision and recent history.
 */
export function formatBiRate(entries: BiRateEntry[], limit = 6): string {
  if (entries.length === 0) {
    return 'No Bank Indonesia BI-Rate entries found.';
  }

  const latest = entries[0];
  const prev = entries[1];
  let deltaNote = '';
  if (prev) {
    const diffBps = Math.round((latest.ratePct - prev.ratePct) * 100);
    if (diffBps === 0) deltaNote = ' (unchanged vs. prior month)';
    else deltaNote = ` (${diffBps > 0 ? '+' : ''}${diffBps} bps vs. ${prev.dateLabel})`;
  }

  const lines: string[] = [
    `Bank Indonesia Benchmark Interest Rate (**BI-Rate**)`,
    `- Current BI-Rate: **${latest.ratePct.toFixed(2)}%** as of ${latest.dateLabel}${deltaNote}`,
  ];

  const history = entries.slice(0, limit);
  if (history.length > 1) {
    lines.push('', `Recent Decisions (${history.length} meetings):`);
    for (const row of history) {
      lines.push(`- ${row.dateLabel}: **${row.ratePct.toFixed(2)}%**`);
    }
  }

  lines.push('', `Source: ${BI_RATE_URL}`);
  return lines.join('\n');
}

async function fetchBiRateEntries(): Promise<BiRateEntry[]> {
  const maxAttempts = 3;
  let lastWasWafOrError = false;
  let lastSnippet = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const html = await fetchText(BI_RATE_URL, 'Bank Indonesia BI-Rate');
    const parsed = parseBiRateHtml(html);
    if (parsed.length > 0) {
      return parsed;
    }

    lastWasWafOrError = !isBiRatePage(html);
    lastSnippet = html.replace(/\s+/g, ' ').trim().slice(0, 100);
    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }

  if (lastWasWafOrError) {
    throw new Error(
      `Bank Indonesia BI-Rate page returned a non-table response after ${maxAttempts} attempts (upstream error or WAF block: ${lastSnippet}).`,
    );
  }
  throw new Error('Could not parse BI-Rate table from bi.go.id');
}

export function registerBiRateTools(server: McpServer): void {
  server.tool(
    'get_bi_rate',
    'Get the current official Bank Indonesia benchmark monetary policy interest rate (BI-Rate), bps change vs. the prior decision, and recent monthly RDG meeting history. For Kemenkeu monthly tax penalty/refund interest rates (Tarif Bunga KUP), use `get_tax_interest_rates` instead.',
    {
      limit: z
        .number()
        .int()
        .min(1)
        .max(10)
        .default(6)
        .describe('Number of recent monthly RDG BI-Rate decisions to include, 1–10 (default: 6).'),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ limit }) =>
      withErrorHandling(async () => {
        const count = limit ?? 6;
        const entries = await financeCache.getOrSet(
          financeCache.key('bi-rate'),
          fetchBiRateEntries,
          60 * 60_000,
        );
        return textResult(formatBiRate(entries, count));
      }),
  );
}
