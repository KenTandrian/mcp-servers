import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';

export type PromoBank = 'bca' | 'mandiri';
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
  bank: 'BCA' | 'Mandiri';
  title: string;
  merchant?: string;
  highlight?: string;
  validUntil?: string;
  category?: string;
  url: string;
}

const promoCache = new TtlCache(15 * 60_000, 32);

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
  const banks: PromoBank[] = options.bank ? [options.bank] : ['bca', 'mandiri'];
  const warnings: string[] = [];

  const results = await Promise.all(
    banks.map(async (b) => {
      try {
        return b === 'bca' ? await fetchBcaPromos(category) : await fetchMandiriPromos();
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
