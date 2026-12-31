import { parseHtml, textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchText, financeCache } from '../api.ts';

const TARIF_BUNGA_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/tarif-bunga';

export interface TaxInterestTier {
  kind: 'sanksi' | 'imbalan';
  articles: string;
  ratePct: number;
  rawRate: string;
}

export interface TaxInterestSnapshot {
  decree?: string;
  effectivePeriod?: string;
  tiers: TaxInterestTier[];
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parsePct(raw: string): number {
  const match = raw.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (!match?.[1]) return Number.NaN;
  return Number(match[1].replace(',', '.'));
}

/**
 * Parse Kementerian Keuangan monthly Tarif Bunga Sanksi & Imbalan Bunga HTML page.
 */
export function parseTaxInterestHtml(html: string): TaxInterestSnapshot {
  const root = parseHtml(html);
  const fullText = cleanText(root.textContent);

  const decree = fullText.match(/KMK\s+Nomor\s+[^\s]+/i)?.[0];
  const periodMatch = fullText.match(
    /Tanggal\s+berlaku:\s*([0-9]{1,2}\s+\w+\s+\d{4}\s*-\s*[0-9]{1,2}\s+\w+\s+\d{4})/i,
  );
  const effectivePeriod = periodMatch?.[1]?.trim();

  const tiers: TaxInterestTier[] = [];
  const tables = root.querySelectorAll('table');

  for (let tableIdx = 0; tableIdx < tables.length; tableIdx++) {
    const table = tables[tableIdx];
    const tableText = cleanText(table.textContent);
    const isImbalanTable = /Pasal\s+11\s+ayat\s*\(3\)|17B|27B/i.test(tableText);

    for (const row of table.querySelectorAll('tr')) {
      const cells = row
        .querySelectorAll('td')
        .map((c) => cleanText(c.textContent))
        .filter((c) => c.length > 0);
      if (cells.length < 2) continue;

      const rateIdx = cells.findIndex((c) => /\d+(?:[.,]\d+)?\s*%/.test(c));
      if (rateIdx < 1) continue;

      const rawRate = cells[rateIdx];
      const ratePct = parsePct(rawRate);
      const articles = cells[rateIdx - 1];
      if (!Number.isFinite(ratePct) || !articles) continue;

      const kind: 'sanksi' | 'imbalan' =
        isImbalanTable || /Pasal\s+11\s+ayat\s*\(3\)|17B|27B/i.test(articles)
          ? 'imbalan'
          : 'sanksi';

      tiers.push({ kind, articles, ratePct, rawRate });
    }
  }

  return { decree, effectivePeriod, tiers };
}

function fmtIdr(amount: number): string {
  return `Rp${Math.round(amount).toLocaleString('id-ID')}`;
}

/**
 * Format Kemenkeu monthly tax interest rates with optional penalty estimation.
 */
export function formatTaxInterestRates(
  snapshot: TaxInterestSnapshot,
  underpaidIdr?: number,
  monthsLate?: number,
): string {
  if (snapshot.tiers.length === 0) {
    return 'No Kementerian Keuangan Tarif Bunga Sanksi Pajak data found for the requested date.';
  }

  const meta: string[] = [];
  if (snapshot.decree) meta.push(snapshot.decree);
  if (snapshot.effectivePeriod) meta.push(`Valid: ${snapshot.effectivePeriod}`);

  const sanksi = snapshot.tiers.filter((t) => t.kind === 'sanksi');
  const imbalan = snapshot.tiers.filter((t) => t.kind === 'imbalan');

  const lines: string[] = ['Kementerian Keuangan Monthly Tax Interest Rates (**Tarif Bunga KUP**)'];
  if (meta.length > 0) lines.push(meta.join(' | '));

  const effectiveMonths =
    monthsLate !== undefined ? Math.min(24, Math.max(1, monthsLate)) : undefined;
  const showEstimate = underpaidIdr !== undefined && underpaidIdr > 0;
  const calcMonths = effectiveMonths ?? 1;

  if (sanksi.length > 0) {
    lines.push('', 'Administrative Penalty Rates (**Sanksi Administrasi**, per month):');
    for (const tier of sanksi) {
      let line = `- **${tier.ratePct.toFixed(2)}%/month** — ${tier.articles}`;
      if (showEstimate) {
        const est = underpaidIdr * (tier.ratePct / 100) * calcMonths;
        line += ` → est. **${fmtIdr(est)}** (${calcMonths} mo on ${fmtIdr(underpaidIdr)})`;
      }
      lines.push(line);
    }
  }

  if (imbalan.length > 0) {
    lines.push('', 'Taxpayer Refund Interest (**Imbalan Bunga**, per month):');
    for (const tier of imbalan) {
      lines.push(`- **${tier.ratePct.toFixed(2)}%/month** — ${tier.articles}`);
    }
  }

  if (monthsLate !== undefined && monthsLate > 24) {
    lines.push(
      '',
      'Note: Under UU HPP, monthly KUP interest penalties are capped at **24 months**.',
    );
  }
  lines.push('', `Source: ${TARIF_BUNGA_URL}`);
  return lines.join('\n');
}

export function registerTaxInterestTools(server: McpServer): void {
  server.tool(
    'get_tax_interest_rates',
    'Get official Kementerian Keuangan (Kemenkeu) monthly Tarif Bunga Sanksi Administrasi (UU KUP late-payment/underpayment interest penalty rates for Pasal 8, 9, 13, 14, 19) and Imbalan Bunga (refund interest). Supports historical months and optional penalty estimation.',
    {
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format')
        .optional()
        .describe(
          'Optional target date (YYYY-MM-DD) for historical monthly KMK lookup. Defaults to current month.',
        ),
      underpaid_idr: z
        .number()
        .positive()
        .optional()
        .describe(
          'Optional underpaid/late tax principal in IDR to estimate interest penalty across each KUP tier.',
        ),
      months_late: z
        .number()
        .int()
        .min(1)
        .max(60)
        .optional()
        .describe(
          'Optional number of late months for penalty estimation (default: 1; statutory UU HPP cap is 24 months).',
        ),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ date, underpaid_idr, months_late }) =>
      withErrorHandling(async () => {
        const targetDate = date ?? '';
        const cacheKey = financeCache.key(
          'tarif-bunga',
          targetDate ? targetDate.slice(0, 7) : 'current',
        );
        const snapshot = await financeCache.getOrSet(
          cacheKey,
          async () => {
            const url = targetDate
              ? `${TARIF_BUNGA_URL}?date=${encodeURIComponent(targetDate)}`
              : TARIF_BUNGA_URL;
            const html = await fetchText(url, 'Kemenkeu Tarif Bunga Sanksi Pajak');
            const parsed = parseTaxInterestHtml(html);
            if (parsed.tiers.length === 0) {
              throw new Error('Could not parse Tarif Bunga table from fiskal.kemenkeu.go.id');
            }
            return parsed;
          },
          60 * 60_000,
        );

        return textResult(formatTaxInterestRates(snapshot, underpaid_idr, months_late));
      }),
  );
}
