import type { BankPromo, PromoBank, PromoCategory } from '../types.js';
import { fetchBcaPromos, parseBcaPromos } from './bca.js';
import { fetchCimbPromos, parseCimbPromos } from './cimb.js';
import { fetchMandiriPromos, parseMandiriPromos } from './mandiri.js';

export { parseBcaPromos, parseCimbPromos, parseMandiriPromos };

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
