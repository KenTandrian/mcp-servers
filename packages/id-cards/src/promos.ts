import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';

export type PromoBank = 'bca' | 'mandiri' | 'cimb';
export type PromoCategory =
  | 'fnb'
  | 'travel'
  | 'lifestyle'
  | 'shopping'
  | 'ecommerce'
  | 'groceries'
  | 'entertainment'
  | 'gadget';

export interface BankPromo {
  bank: 'BCA' | 'Mandiri' | 'CIMB Niaga';
  title: string;
  merchant?: string;
  highlight?: string;
  validUntil?: string;
  category?: string;
  url: string;
}

const promoCache = new TtlCache(15 * 60_000, 64);
const cimbKeyCache = new TtlCache(60 * 60_000, 4);

function decodeEntities(raw: string): string {
  return raw
    .replaceAll('&amp;', '&')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&nbsp;', ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, ' '));
}

export function parseBcaPromos(html: string, category: string): BankPromo[] {
  const promos: BankPromo[] = [];
  const seen = new Set<string>();
  const cardRe = /<div class="promo_cardPromo__info[^"]*"[^>]*>([\s\S]*?)<\/span><\/div>/g;

  for (const match of html.matchAll(cardRe)) {
    const block = match[1] ?? '';
    const linkMatch = block.match(/<a[^>]+href="(\/id\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!linkMatch?.[1] || !linkMatch[2]) continue;

    const url = `https://promo.bca.co.id${linkMatch[1]}`;
    if (seen.has(url)) continue;
    seen.add(url);

    const title = stripTags(linkMatch[2]);
    const dateMatch = block.match(/Berlaku[^<]{2,60}/i);
    const validUntil = dateMatch ? decodeEntities(dateMatch[0]) : undefined;

    if (title) {
      promos.push({
        bank: 'BCA',
        title,
        validUntil,
        category,
        url,
      });
    }
  }

  return promos;
}

export function parseMandiriPromos(html: string): BankPromo[] {
  const promos: BankPromo[] = [];
  const seen = new Set<string>();
  const chunks = html.split(/class="[^"]*\bhoff_item\b[^"]*"/);

  for (let i = 1; i < chunks.length; i++) {
    const block = chunks[i] ?? '';
    const hrefMatch = block.match(
      /href="(https:\/\/www\.mandirikartukredit\.com\/hot-offer\/[^"]+)"/,
    );
    if (!hrefMatch?.[1]) continue;
    const url = hrefMatch[1];
    if (seen.has(url)) continue;
    seen.add(url);

    const ribbonTitle = block.match(/class="ribbon--tittle"[^>]*>([\s\S]*?)<\/span>/);
    const ribbonText = block.match(/class="ribbon--text"[^>]*>([\s\S]*?)<\/span>/);
    const highlight = [
      ribbonTitle ? stripTags(ribbonTitle[1]) : '',
      ribbonText ? stripTags(ribbonText[1]) : '',
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    const merchantMatch = block.match(/class="[^"]*hoff_merc_title[^"]*"[^>]*>([\s\S]*?)<\/h4>/);
    const merchantRaw = merchantMatch?.[1];
    const firstBold = merchantRaw?.match(/<b[^>]*>([\s\S]*?)<\/b>/i);
    const merchant = merchantRaw ? stripTags(firstBold?.[1] ?? merchantRaw) : undefined;

    const altMatch = block.match(/class="img-fluid lazyload"[^>]*alt="([^"]+)"/);
    const altTitle = altMatch ? decodeEntities(altMatch[1]) : undefined;

    const slugFallback = url.split('/').pop()?.replaceAll('-', ' ') ?? 'Mandiri Promo';
    const title =
      merchant && highlight ? `${merchant} — ${highlight}` : altTitle || merchant || slugFallback;

    promos.push({
      bank: 'Mandiri',
      title,
      merchant,
      highlight: highlight || undefined,
      url,
    });
  }

  return promos;
}

async function fetchBcaPromos(category: PromoCategory): Promise<BankPromo[]> {
  const key = `bca:${category}`;
  const cached = promoCache.get<BankPromo[]>(key);
  if (cached) return cached;

  const url = `https://promo.bca.co.id/id/all/c/${category}`;
  const res = await fetchWithRetry(
    url,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: `BCA Promo (${category})` },
  );
  const promos = parseBcaPromos(await res.text(), category);
  promoCache.set(key, promos);
  return promos;
}

async function fetchMandiriPromos(): Promise<BankPromo[]> {
  const key = 'mandiri:hot-offer';
  const cached = promoCache.get<BankPromo[]>(key);
  if (cached) return cached;

  const url = 'https://www.mandirikartukredit.com/hot-offer';
  const res = await fetchWithRetry(
    url,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'Mandiri Hot Offer' },
  );
  const promos = parseMandiriPromos(await res.text());
  promoCache.set(key, promos);
  return promos;
}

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
  const cached = cimbKeyCache.get<string>('key');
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
  cimbKeyCache.set('key', match[1]);
  return match[1];
}

async function fetchCimbPromos(query?: string): Promise<BankPromo[]> {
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

export function interleavePromos(groups: BankPromo[][]): BankPromo[] {
  const out: BankPromo[] = [];
  const maxLen = groups.reduce((max, g) => Math.max(max, g.length), 0);
  for (let i = 0; i < maxLen; i++) {
    for (const group of groups) {
      const item = group[i];
      if (item) out.push(item);
    }
  }
  return out;
}

export async function searchBankPromos(options: {
  bank?: PromoBank;
  category?: PromoCategory;
  query?: string;
  limit?: number;
}): Promise<{ promos: BankPromo[]; warnings: string[]; fetchedAt: string }> {
  const category = options.category ?? 'fnb';
  const banks: PromoBank[] = options.bank ? [options.bank] : ['bca', 'mandiri', 'cimb'];
  const warnings: string[] = [];

  const results = await Promise.all(
    banks.map(async (b) => {
      try {
        if (b === 'bca') return await fetchBcaPromos(category);
        if (b === 'mandiri') return await fetchMandiriPromos();
        return await fetchCimbPromos(options.query);
      } catch (err) {
        warnings.push(
          `${b.toUpperCase()} promo fetch failed: ${err instanceof Error ? err.message : String(err)}`,
        );
        return [];
      }
    }),
  );

  const q = options.query?.trim().toLowerCase();
  const filteredGroups = q
    ? results.map((group) =>
        group.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            (p.merchant?.toLowerCase().includes(q) ?? false) ||
            (p.highlight?.toLowerCase().includes(q) ?? false) ||
            p.url.toLowerCase().includes(q),
        ),
      )
    : results;

  const promos = interleavePromos(filteredGroups);

  return {
    promos: promos.slice(0, options.limit ?? 15),
    warnings,
    fetchedAt: new Date().toISOString(),
  };
}
