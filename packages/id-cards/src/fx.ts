import {
  DEFAULT_USER_AGENT,
  fetchWithRetry,
  isValidXml,
  parseXml,
  TtlCache,
} from '@kentandrian/mcp-core';
import { DEFAULT_FX_TO_IDR } from './calculator.js';

const BI_KURS_URL = 'https://www.bi.go.id/biwebservice/wskursbi.asmx/getSubKursLokal3';
const fxCache = new TtlCache(30 * 60_000, 32);

export interface ResolvedFxRate {
  rate: number;
  source: 'idr' | 'explicit' | 'bi_live' | 'fallback';
  date?: string;
}

interface RawBiKursTable {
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

export function parseLatestBiMidRate(
  xml: string,
): { ratePerUnit: number; date: string } | undefined {
  if (!isValidXml(xml)) return undefined;

  const doc = parseXml<BiKursXmlDoc>(xml, { arrayTags: ['Table'] });
  const tables = doc.DataSet?.['diffgr:diffgram']?.NewDataSet?.Table ?? doc.NewDataSet?.Table ?? [];
  let latest: { ratePerUnit: number; date: string } | undefined;

  for (const table of tables) {
    const unitRaw = Number(table.nil_subkurslokal ?? '');
    const buy = Number(table.beli_subkursasing || table.beli_subkurslokal || '');
    const sell = Number(table.jual_subkursasing || table.jual_subkurslokal || '');
    const date = (table.tgl_subkurslokal ?? '').trim().slice(0, 10);

    if (!Number.isFinite(buy) || !Number.isFinite(sell) || buy <= 0 || sell <= 0) continue;
    const unit = Number.isFinite(unitRaw) && unitRaw > 0 ? unitRaw : 1;
    const ratePerUnit = (buy + sell) / 2 / unit;

    if (!latest || date >= latest.date) {
      latest = { ratePerUnit, date };
    }
  }

  return latest;
}

export async function fetchLiveBiMidRate(
  currency: string,
): Promise<{ ratePerUnit: number; date: string } | undefined> {
  const code = currency.toUpperCase();
  const cached = fxCache.get<{ ratePerUnit: number; date: string }>(code);
  if (cached) return cached;

  const end = new Date();
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 14);

  const url =
    `${BI_KURS_URL}?mts=${encodeURIComponent(code)}` +
    `&startdate=${start.toISOString().slice(0, 10)}` +
    `&enddate=${end.toISOString().slice(0, 10)}`;

  const res = await fetchWithRetry(
    url,
    {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/xml, text/xml, */*',
      },
    },
    { timeoutMs: 5_000, maxAttempts: 1, label: `BI Kurs (${code})` },
  );

  const parsed = parseLatestBiMidRate(await res.text());
  if (parsed) {
    fxCache.set(code, parsed);
  }
  return parsed;
}

export async function resolveFxRateToIdr(
  currency: string,
  explicitRate?: number,
): Promise<ResolvedFxRate> {
  const cur = currency.toUpperCase();
  if (cur === 'IDR') return { rate: 1, source: 'idr' };
  if (explicitRate !== undefined) return { rate: explicitRate, source: 'explicit' };

  try {
    const live = await fetchLiveBiMidRate(cur);
    if (live && live.ratePerUnit > 0) {
      return { rate: live.ratePerUnit, source: 'bi_live', date: live.date };
    }
  } catch {
    // Fall through to static reference estimate below.
  }

  const fallback = DEFAULT_FX_TO_IDR[cur];
  if (fallback && fallback > 0) {
    return { rate: fallback, source: 'fallback' };
  }

  throw new Error(
    `Unsupported currency "${cur}" (not found in Bank Indonesia Kurs Transaksi). Pass an explicit fxRateToIdr.`,
  );
}
