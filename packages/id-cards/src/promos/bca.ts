import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import type { BankPromo, PromoCategory } from '../types.js';
import { decodeEntities, stripTags } from './html.js';

const cache = new TtlCache(15 * 60_000, 16);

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

export async function fetchBcaPromos(category: PromoCategory): Promise<BankPromo[]> {
  const key = `bca:${category}`;
  const cached = cache.get<BankPromo[]>(key);
  if (cached) return cached;

  const url = `https://promo.bca.co.id/id/all/c/${category}`;
  const res = await fetchWithRetry(
    url,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: `BCA Promo (${category})` },
  );
  const promos = parseBcaPromos(await res.text(), category);
  cache.set(key, promos);
  return promos;
}
