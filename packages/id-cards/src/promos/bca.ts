import { DEFAULT_USER_AGENT, fetchWithRetry, parseHtml, TtlCache } from '@kentandrian/mcp-core';
import type { BankPromo, PromoCategory } from '../types.js';

const cache = new TtlCache(15 * 60_000, 16);

function cleanText(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseBcaPromos(html: string, category: string): BankPromo[] {
  const promos: BankPromo[] = [];
  const seen = new Set<string>();
  const root = parseHtml(html);

  for (const card of root.querySelectorAll('div[class*="promo_cardPromo__info"]')) {
    const link = card.querySelector('a[href^="/id/"]');
    const href = link?.getAttribute('href');
    if (!link || !href) continue;

    const url = `https://promo.bca.co.id${href}`;
    if (seen.has(url)) continue;
    seen.add(url);

    const title = cleanText(link.textContent);
    const dateEl = card.querySelector('[class*="promo_cardPromo__date"]');
    const dateText = dateEl ? cleanText(dateEl.textContent) : undefined;
    const validUntil =
      dateText ||
      card.textContent
        .match(/Berlaku[^\n]{2,60}/i)?.[0]
        ?.replace(/\s+/g, ' ')
        .trim();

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
