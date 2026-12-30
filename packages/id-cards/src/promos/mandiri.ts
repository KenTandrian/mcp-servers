import { DEFAULT_USER_AGENT, fetchWithRetry, parseHtml, TtlCache } from '@kentandrian/mcp-core';
import type { BankPromo } from '../types.js';

const cache = new TtlCache(15 * 60_000, 4);

function cleanText(text: string): string {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseMandiriPromos(html: string): BankPromo[] {
  const promos: BankPromo[] = [];
  const seen = new Set<string>();
  const root = parseHtml(html);

  for (const card of root.querySelectorAll('.hoff_item')) {
    const link = card.querySelector('a[href^="https://www.mandirikartukredit.com/hot-offer/"]');
    const url = link?.getAttribute('href');
    if (!url || seen.has(url)) continue;
    seen.add(url);

    const ribbonTitle = card.querySelector('.ribbon--tittle')?.textContent ?? '';
    const ribbonText = card.querySelector('.ribbon--text')?.textContent ?? '';
    const highlight = [cleanText(ribbonTitle), cleanText(ribbonText)]
      .filter(Boolean)
      .join(' ')
      .trim();

    const merchantEl = card.querySelector('.hoff_merc_title');
    const firstBold = merchantEl?.querySelector('b');
    const merchantRaw = firstBold?.textContent ?? merchantEl?.textContent;
    const merchant = merchantRaw ? cleanText(merchantRaw) || undefined : undefined;

    const imgAlt = card.querySelector('img.lazyload')?.getAttribute('alt');
    const altTitle = imgAlt ? cleanText(imgAlt) || undefined : undefined;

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
