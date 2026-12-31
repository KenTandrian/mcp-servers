import { parseHtml, textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { fetchText, financeCache } from '../api.ts';

const KURS_PAJAK_URL = 'https://fiskal.kemenkeu.go.id/informasi-publik/kurs-pajak';

export interface KursPajakRate {
  code: string;
  name: string;
  unit: number;
  rateIdr: number;
  changeIdr?: number;
}

export interface KursPajakSnapshot {
  decree?: string;
  effectivePeriod?: string;
  rates: KursPajakRate[];
}

function parseIdNumber(raw: string): number {
  const normalized = raw
    .replace(/\./g, '')
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');
  return Number(normalized);
}

function cleanText(raw: string): string {
  return raw
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Parse Kementerian Keuangan weekly Kurs Pajak HTML page into structured rates.
 */
export function parseKursPajakHtml(html: string): KursPajakSnapshot {
  const root = parseHtml(html);
  const fullText = cleanText(root.textContent);

  const decree = fullText.match(/KMK\s+Nomor\s+[^\s]+/i)?.[0];
  const periodMatch = fullText.match(
    /Tanggal\s+berlaku:\s*([0-9]{1,2}\s+\w+\s+\d{4}\s*-\s*[0-9]{1,2}\s+\w+\s+\d{4})/i,
  );
  const effectivePeriod = periodMatch?.[1]?.trim();

  const rates: KursPajakRate[] = [];
  for (const row of root.querySelectorAll('table tr')) {
    const cells = row.querySelectorAll('td');
    if (cells.length < 3) continue;

    const currencyCell = cells[1];
    const hiddenName = currencyCell.querySelector('.hidden-xs')?.textContent;
    const rawLabel = cleanText(hiddenName || currencyCell.textContent);
    const codeMatch = rawLabel.match(/\(([A-Z]{3})\)/);
    const code = codeMatch?.[1];
    if (!code) continue;

    const name = rawLabel.replace(/\s*\([A-Z]{3}\).*$/, '').trim();
    const rateIdr = parseIdNumber(cleanText(cells[2].textContent));
    if (!Number.isFinite(rateIdr) || rateIdr <= 0) continue;

    const changeRaw = cells[3] ? cleanText(cells[3].textContent) : '';
    const changeParsed = changeRaw ? parseIdNumber(changeRaw) : Number.NaN;
    const changeIdr = Number.isFinite(changeParsed) ? changeParsed : undefined;

    // Kemenkeu quotes JPY per 100 yen; all other 24 currencies are quoted per 1 unit.
    const unit = code === 'JPY' ? 100 : 1;

    rates.push({ code, name, unit, rateIdr, changeIdr });
  }

  return { decree, effectivePeriod, rates };
}

function fmtIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/**
 * Format Kemenkeu Kurs Pajak snapshot (single currency or all 25 currencies, with optional conversion).
 */
export function formatKursPajak(
  snapshot: KursPajakSnapshot,
  currency?: string,
  amount?: number,
): string {
  if (snapshot.rates.length === 0) {
    return 'No Kementerian Keuangan Kurs Pajak data found for the requested date.';
  }

  const meta: string[] = [];
  if (snapshot.decree) meta.push(snapshot.decree);
  if (snapshot.effectivePeriod) meta.push(`Valid: ${snapshot.effectivePeriod}`);
  const metaLine = meta.length > 0 ? meta.join(' | ') : undefined;

  if (currency) {
    const code = currency.toUpperCase();
    const entry = snapshot.rates.find((r) => r.code === code);
    if (!entry) {
      const available = snapshot.rates.map((r) => r.code).join(', ');
      return `Currency "${code}" is not listed in Kementerian Keuangan Kurs Pajak. Available codes (${snapshot.rates.length}): ${available}.`;
    }

    const unitLabel = entry.unit !== 1 ? ` (per ${entry.unit} ${entry.code})` : '';
    const delta =
      entry.changeIdr !== undefined
        ? ` (${entry.changeIdr > 0 ? '+' : ''}${fmtIdr(entry.changeIdr)} vs. prior week)`
        : '';
    const lines: string[] = [
      `Kementerian Keuangan Kurs Pajak: **${entry.code}/IDR** — ${entry.name}${unitLabel}`,
    ];
    if (metaLine) lines.push(metaLine);
    lines.push(`- Tax Rate (Kurs Pajak): **${fmtIdr(entry.rateIdr)}**${delta}`);
    if (entry.unit !== 1) {
      lines.push(
        `- Per 1 ${entry.code}: Rp${(entry.rateIdr / entry.unit).toLocaleString('id-ID', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`,
      );
    }
    if (amount !== undefined && amount > 0) {
      const converted = (amount / entry.unit) * entry.rateIdr;
      lines.push(
        `- Converted **${amount.toLocaleString('en-US')} ${entry.code}**: **${fmtIdr(converted)}**`,
      );
    }
    lines.push(
      '',
      'Note: Official Kemenkeu weekly tax/customs rate (Faktur Pajak, PPN/PPh Impor, Bea Masuk, IMEI, SPT) — distinct from Bank Indonesia daily Kurs Transaksi.',
      `Source: ${KURS_PAJAK_URL}`,
    );
    return lines.join('\n');
  }

  const lines: string[] = [`Kementerian Keuangan Kurs Pajak (${snapshot.rates.length} currencies)`];
  if (metaLine) lines.push(metaLine);
  lines.push('');
  for (const r of snapshot.rates) {
    const unitNote = r.unit !== 1 ? ` (per ${r.unit})` : '';
    const delta =
      r.changeIdr !== undefined
        ? ` (${r.changeIdr > 0 ? '+' : ''}${r.changeIdr.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`
        : '';
    lines.push(`- **${r.code}** (${r.name})${unitNote}: ${fmtIdr(r.rateIdr)}${delta}`);
  }
  lines.push('', `Source: ${KURS_PAJAK_URL}`);
  return lines.join('\n');
}

export function registerKursPajakTools(server: McpServer): void {
  server.tool(
    'get_kurs_pajak',
    'Get official Kementerian Keuangan (Kemenkeu) weekly Kurs Pajak (tax & customs exchange rate, valid Wed–Tue) for Faktur Pajak, PPN/PPh Impor, Bea Masuk, IMEI registration, and SPT reporting. Supports historical dates and optional amount conversion. Distinct from Bank Indonesia daily Kurs Transaksi.',
    {
      currency: z
        .string()
        .min(3)
        .max(3)
        .optional()
        .describe(
          'Optional 3-letter ISO currency code (e.g. "USD", "SGD", "JPY", "EUR", "CNY"). Omit to list all 25 currencies.',
        ),
      date: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD date format')
        .optional()
        .describe(
          'Optional target date (YYYY-MM-DD) for historical Kurs Pajak lookup. Defaults to current week.',
        ),
      amount: z
        .number()
        .positive()
        .optional()
        .describe(
          'Optional foreign-currency amount to convert to IDR using the official Kurs Pajak (requires currency).',
        ),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ currency, date, amount }) =>
      withErrorHandling(async () => {
        const targetDate = date ?? '';
        const cacheKey = financeCache.key('kurs-pajak', targetDate || 'current');
        const snapshot = await financeCache.getOrSet(
          cacheKey,
          async () => {
            const url = targetDate
              ? `${KURS_PAJAK_URL}?date=${encodeURIComponent(targetDate)}`
              : KURS_PAJAK_URL;
            const html = await fetchText(url, 'Kemenkeu Kurs Pajak');
            const parsed = parseKursPajakHtml(html);
            if (parsed.rates.length === 0) {
              throw new Error('Could not parse Kurs Pajak table from fiskal.kemenkeu.go.id');
            }
            return parsed;
          },
          60 * 60_000,
        );

        return textResult(formatKursPajak(snapshot, currency, amount));
      }),
  );
}
