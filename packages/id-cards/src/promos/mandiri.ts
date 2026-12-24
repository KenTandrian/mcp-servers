import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import type { BankPromo } from '../types.js';
import { decodeEntities, stripTags } from './html.js';

const cache = new TtlCache(15 * 60_000, 4);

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

export async function fetchMandiriPromos(): Promise<BankPromo[]> {
  const key = 'mandiri:hot-offer';
  const cached = cache.get<BankPromo[]>(key);
  if (cached) return cached;

  const url = 'https://www.mandirikartukredit.com/hot-offer';
  const res = await fetchWithRetry(
    url,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'Mandiri Hot Offer' },
  );
  const promos = parseMandiriPromos(await res.text());
  cache.set(key, promos);
  return promos;
}
