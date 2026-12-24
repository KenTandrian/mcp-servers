import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import type { BankPromo } from '../types.js';

const promoCache = new TtlCache(15 * 60_000, 32);
const keyCache = new TtlCache(60 * 60_000, 4);

interface CimbPromoItem {
  promo_slug?: string;
  merchant_name?: string;
  date_to?: string;
  active?: boolean;
  del?: boolean;
  title_id?: string;
  title_en?: string;
  discount?: number;
  promo_categories?: Array<{ category_name?: string }>;
  promo_sub_categories?: Array<{ sub_cat_name?: string }>;
}

export function parseCimbPromos(payload: unknown): BankPromo[] {
  const rawItems: CimbPromoItem[] = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as { data?: unknown } | null)?.data)
      ? ((payload as { data: CimbPromoItem[] }).data ?? [])
      : [];

  const promos: BankPromo[] = [];
  const seen = new Set<string>();

  for (const item of rawItems) {
    if (!item || item.active === false || item.del === true) continue;
    const slug = item.promo_slug?.trim();
    const title = (item.title_id || item.title_en || '').trim();
    if (!slug || !title) continue;

    const catName = item.promo_categories?.[0]?.category_name?.toLowerCase() ?? '';
    const segment = catName.includes('preferred')
      ? 'preferred'
      : catName.includes('private')
        ? 'private'
        : 'personal';
    const url = `https://www.cimbniaga.co.id/id/promotion/${segment}/detail/${encodeURIComponent(slug)}`;
    if (seen.has(url)) continue;
    seen.add(url);

    const dateOnly = item.date_to?.slice(0, 10);
    const validUntil =
      dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(dateOnly) ? `Berlaku s/d ${dateOnly}` : undefined;
    const subCat = item.promo_sub_categories?.[0]?.sub_cat_name?.trim();
    const merchant = item.merchant_name?.trim() || undefined;

    promos.push({
      bank: 'CIMB Niaga',
      title,
      merchant,
      highlight:
        typeof item.discount === 'number' && item.discount > 0 ? `${item.discount}%` : undefined,
      validUntil,
      category: subCat,
      url,
    });
  }

  return promos;
}

async function getCimbPromoApiKey(): Promise<string> {
  const cached = keyCache.get<string>('key');
  if (cached) return cached;

  const res = await fetchWithRetry(
    'https://www.cimbniaga.co.id/id/personal/promo',
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'CIMB Promo Page' },
  );
  const html = await res.text();
  const match = html.match(/headerPromoApiKey\s*=\s*['"]([^'"]+)['"]/);
  if (!match?.[1]) {
    throw new Error('Could not discover CIMB Niaga public promo API key from promo page');
  }
  keyCache.set('key', match[1]);
  return match[1];
}

export async function fetchCimbPromos(query?: string): Promise<BankPromo[]> {
  const q = query?.trim() ?? '';
  const key = `cimb:${q.toLowerCase() || 'latest'}`;
  const cached = promoCache.get<BankPromo[]>(key);
  if (cached) return cached;

  const apiKey = await getCimbPromoApiKey();
  const params = new URLSearchParams({ size: '20', page: '1' });
  if (q) params.set('search', q);

  const res = await fetchWithRetry(
    `https://www.cimbniaga.co.id/api/v1/public/promos?${params.toString()}`,
    {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        'Content-Type': 'application/json',
        'X-Api-Key': apiKey,
      },
    },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'CIMB Niaga Promos API' },
  );
  const promos = parseCimbPromos(await res.json());
  promoCache.set(key, promos);
  return promos;
}
