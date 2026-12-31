import { isValidXml, parseXml, textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchText, financeCache } from '../api.ts';

const BI_KURS_URL = 'https://www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursLokal3';

export interface BiKursRow {
  currency: string;
  unit: number;
  buy: number;
  sell: number;
  mid: number;
  date: string;
}

interface RawBiKursTable {
  mts_subkurslokal?: string;
  nil_subkurslokal?: string;
  beli_subkursasing?: string;
  beli_subkurslokal?: string;
  jual_subkursasing?: string;
  jual_subkurslokal?: string;
  tgl_subkurslokal?: string;
}

interface BiKursXmlDoc {
  DataSet?: {
    'diffgr:diffgram'?: {
      NewDataSet?: {
        Table?: RawBiKursTable[];
      };
    };
  };
  NewDataSet?: {
    Table?: RawBiKursTable[];
  };
}

function previewSnippet(body: string): string {
  return body.replace(/\s+/g, ' ').trim().slice(0, 100);
}

export function isBiKursXml(body: string): boolean {
  if (!isValidXml(body)) return false;
  const doc = parseXml<BiKursXmlDoc>(body);
  return Boolean(doc.DataSet || doc.NewDataSet);
}

/**
 * Parse Bank Indonesia `getSubKursLokal3` XML response into `BiKursRow` records.
 */
export function parseBiKursXml(xml: string): BiKursRow[] {
  if (!isValidXml(xml)) return [];

  const doc = parseXml<BiKursXmlDoc>(xml, { arrayTags: ['Table'] });
  const tables = doc.DataSet?.['diffgr:diffgram']?.NewDataSet?.Table ?? doc.NewDataSet?.Table ?? [];
  const rows: BiKursRow[] = [];

  for (const table of tables) {
    const currency = (table.mts_subkurslokal ?? '').trim();
    const unit = Number(table.nil_subkurslokal ?? '');
    const buy = Number(table.beli_subkursasing || table.beli_subkurslokal || '');
    const sell = Number(table.jual_subkursasing || table.jual_subkurslokal || '');
    const date = (table.tgl_subkurslokal ?? '').trim();

    if (!currency || !Number.isFinite(buy) || !Number.isFinite(sell) || !Number.isFinite(unit)) {
      continue;
    }

    rows.push({
      currency,
      unit: unit > 0 ? unit : 1,
      buy,
      sell,
      mid: (buy + sell) / 2,
      date: date.slice(0, 10),
    });
  }

  return rows;
}

function formatDateYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Format Bank Indonesia Kurs Transaksi rows into readable markdown.
 */
export function formatBiKurs(currency: string, rows: BiKursRow[]): string {
  if (rows.length === 0) {
    return `No Bank Indonesia exchange rate found for ${currency}.`;
  }

  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const latest = sorted[sorted.length - 1];
  const perUnitNote = latest.unit !== 1 ? ` (per ${latest.unit} ${latest.currency})` : '';
  const fmt = (n: number) =>
    `Rp${n.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const lines = [
    `Bank Indonesia Kurs Transaksi: **${latest.currency}/IDR**${perUnitNote}`,
    `Date: ${latest.date}`,
    `- Buy (Kurs Beli): ${fmt(latest.buy)}`,
    `- Sell (Kurs Jual): ${fmt(latest.sell)}`,
    `- Mid (Kurs Tengah): ${fmt(latest.mid)}`,
  ];

  if (sorted.length > 1) {
    lines.push('', 'Recent history:');
    for (const r of sorted.slice(-5).reverse()) {
      lines.push(`- ${r.date}: Buy ${fmt(r.buy)} | Sell ${fmt(r.sell)} | Mid ${fmt(r.mid)}`);
    }
  }

  return lines.join('\n');
}

async function fetchBiKursRows(
  code: string,
  startStr: string,
  endStr: string,
): Promise<BiKursRow[]> {
  const url = `${BI_KURS_URL}?mts=${encodeURIComponent(code)}&startdate=${startStr}&enddate=${endStr}`;
  const maxAttempts = 3;
  let lastWasNonXml = false;
  let lastSnippet = '';

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const body = await fetchText(url, `Bank Indonesia Kurs (${code})`);
    if (isBiKursXml(body)) {
      lastWasNonXml = false;
      const rows = parseBiKursXml(body);
      if (rows.length > 0 || attempt === maxAttempts) {
        return rows;
      }
    } else {
      lastWasNonXml = true;
      lastSnippet = previewSnippet(body);
    }

    if (attempt < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
    }
  }

  if (lastWasNonXml) {
    throw new Error(
      `Bank Indonesia Kurs API returned a non-XML response for ${code} after ${maxAttempts} attempts (upstream error or WAF block: ${lastSnippet}).`,
    );
  }
  return [];
}

export function registerBiKursTools(server: McpServer): void {
  server.tool(
    'get_idr_exchange_rate',
    'Get official Bank Indonesia (BI) daily Kurs Transaksi IDR exchange rate (buy, sell, mid) and recent business-day history for commercial/bookkeeping FX. Automatically looks back up to 14 days for weekends/holidays. For Indonesian tax/customs rates (Faktur Pajak, Bea Masuk, IMEI), use `get_kurs_pajak` instead.',
    {
      currency: z
        .string()
        .min(3)
        .max(3)
        .default('USD')
        .describe(
          '3-letter ISO-4217 currency code (e.g. "USD", "SGD", "EUR", "JPY", "AUD", "CNY"). Defaults to "USD".',
        ),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format')
        .optional()
        .describe(
          'Optional target date in YYYY-MM-DD format. Defaults to the latest available BI business day.',
        ),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ currency, date }) =>
      withErrorHandling(async () => {
        const code = currency.toUpperCase();
        const end = date ? new Date(`${date}T00:00:00Z`) : new Date();
        const start = new Date(end);
        start.setUTCDate(start.getUTCDate() - 14);

        const startStr = formatDateYmd(start);
        const endStr = formatDateYmd(end);
        const cacheKey = financeCache.key('bi_kurs', code, startStr, endStr);
        const cached = financeCache.get<string>(cacheKey);
        if (cached !== undefined) {
          return textResult(cached);
        }

        const rows = await fetchBiKursRows(code, startStr, endStr);
        const text = formatBiKurs(code, rows);
        if (rows.length > 0) {
          financeCache.set(cacheKey, text, 15 * 60_000);
        }

        return textResult(text);
      }),
  );
}
