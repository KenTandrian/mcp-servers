import { CARDS, findCards } from './data/cards.js';
import type {
  CardProfile,
  CardType,
  CategoryBonusRule,
  EarnRateSpec,
  RewardValuation,
  SpendCategory,
  SpendComparisonRow,
} from './types.js';

/** Default approximate mid-market IDR reference rates when caller omits fxRateToIdr. */
export const DEFAULT_FX_TO_IDR: Record<string, number> = {
  IDR: 1,
  USD: 16_300,
  SGD: 12_100,
  EUR: 17_100,
  GBP: 20_500,
  JPY: 105,
  AUD: 10_300,
  MYR: 3_650,
  THB: 475,
  VND: 0.64,
  KRW: 11.4,
  HKD: 2_100,
  CNY: 2_240,
  TWD: 500,
};

export const DEFAULT_MILE_VALUE_IDR = 200;

const EEA_COUNTRIES = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IS',
  'IE',
  'IT',
  'LV',
  'LI',
  'LT',
  'LU',
  'MT',
  'NL',
  'NO',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
  'UK',
  'GB',
  'EU',
  'EEA',
  'EUROPE',
]);

const APAC_COUNTRIES = new Set([
  'ID',
  'SG',
  'MY',
  'TH',
  'VN',
  'PH',
  'JP',
  'KR',
  'HK',
  'TW',
  'CN',
  'AU',
  'NZ',
  'IN',
  'KH',
  'LA',
  'MM',
  'BN',
  'APAC',
  'ASEAN',
]);

export function todayJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

/** Expand a user-provided country or region string into canonical region tags. */
export function expandRegionTokens(region?: string): Set<string> {
  const out = new Set<string>();
  if (!region?.trim()) return out;
  const upper = region.trim().toUpperCase();
  out.add(upper);
  if (EEA_COUNTRIES.has(upper)) {
    out.add('EU');
    out.add('EEA');
  }
  if (APAC_COUNTRIES.has(upper)) {
    out.add('APAC');
  }
  return out;
}

export function resolveEarnSchedule(
  entries: EarnRateSpec[],
  spendDate: string,
): { active: EarnRateSpec; upcoming?: EarnRateSpec } {
  const activeCandidates = entries.filter(
    (e) =>
      (!e.effectiveFrom || e.effectiveFrom <= spendDate) &&
      (!e.effectiveTo || e.effectiveTo >= spendDate),
  );
  activeCandidates.sort((a, b) => (a.effectiveFrom ?? '').localeCompare(b.effectiveFrom ?? ''));
  const active = activeCandidates[activeCandidates.length - 1] ?? entries[0];

  const upcomingCandidates = entries
    .filter((e) => e.effectiveFrom && e.effectiveFrom > spendDate)
    .sort((a, b) => (a.effectiveFrom ?? '').localeCompare(b.effectiveFrom ?? ''));

  return {
    active,
    upcoming: upcomingCandidates[0],
  };
}

function ruleMatchesSpend(
  rule: {
    categories?: SpendCategory[];
    merchants?: string[];
    regions?: string[];
    foreignCurrencyOnly?: boolean;
  },
  ctx: {
    category: SpendCategory;
    merchantLower: string;
    regionTokens: Set<string>;
    isForeign: boolean;
  },
): boolean {
  if (rule.foreignCurrencyOnly && !ctx.isForeign) return false;
  if (rule.categories && rule.categories.length > 0 && !rule.categories.includes(ctx.category)) {
    return false;
  }
  if (rule.merchants && rule.merchants.length > 0) {
    if (!ctx.merchantLower) return false;
    const matched = rule.merchants.some((m) => ctx.merchantLower.includes(m.toLowerCase()));
    if (!matched) return false;
  }
  if (rule.regions && rule.regions.length > 0) {
    const matched = rule.regions.some((r) => ctx.regionTokens.has(r.toUpperCase()));
    if (!matched) return false;
  }
  return true;
}

function resolvePointValueIdr(
  valuation: RewardValuation,
  mileValueIdr: number,
  valuationFxRates: Record<string, number>,
): { valuePerPointIdr: number; label: string } {
  if (valuation.type === 'miles') {
    const val = mileValueIdr ?? valuation.defaultValueIdr;
    return { valuePerPointIdr: val, label: `Rp${val.toLocaleString('id-ID')}/mile` };
  }
  if (valuation.type === 'fixed_currency') {
    const fx =
      valuation.currency === 'IDR'
        ? 1
        : (valuationFxRates[valuation.currency] ?? DEFAULT_FX_TO_IDR[valuation.currency] ?? 1);
    const valuePerPointIdr = valuation.valuePerPoint * fx;
    const label =
      valuation.currency === 'IDR'
        ? `Rp${valuation.valuePerPoint.toLocaleString('id-ID')}/pt`
        : `${valuation.currency} ${valuation.valuePerPoint}/pt (~Rp${Math.round(valuePerPointIdr).toLocaleString('id-ID')}/pt)`;
    return { valuePerPointIdr, label };
  }
  return { valuePerPointIdr: 0, label: 'cashback' };
}

export interface CompareSpendOptions {
  amount: number;
  currency: string;
  category?: SpendCategory;
  merchant?: string;
  region?: string;
  /** ISO date (YYYY-MM-DD) for evaluating dated earn schedules and exclusions. */
  spendDate?: string;
  /** Optional explicit exchange rate (1 unit of currency in IDR). */
  fxRateToIdr?: number;
  /** Live or reference FX rates for fixed_currency point valuations (e.g. { EUR: 19500, USD: 16800 }). */
  valuationFxRates?: Record<string, number>;
  /** Estimated IDR value per airline mile (default Rp200). */
  mileValueIdr?: number;
  cardTypes?: CardType[];
  ownedCards?: string[];
}

export interface CompareSpendResult {
  amount: number;
  currency: string;
  amountIdr: number;
  fxRateUsed: number;
  mileValueIdr: number;
  category: SpendCategory;
  merchant?: string;
  region?: string;
  spendDate: string;
  rows: SpendComparisonRow[];
}

export function resolveCardPool(cardTypes?: CardType[], ownedCards?: string[]): CardProfile[] {
  let pool = CARDS;
  if (ownedCards && ownedCards.length > 0) {
    const matched = new Map<string, CardProfile>();
    for (const q of ownedCards) {
      const best = findCards(q)[0];
      if (best) matched.set(best.id, best);
    }
    pool = [...matched.values()];
  }
  if (cardTypes && cardTypes.length > 0) {
    const allowed = new Set(cardTypes);
    pool = pool.filter((c) => allowed.has(c.cardType));
  }
  return pool;
}

export function evaluateCardForSpend(
  card: CardProfile,
  amountIdr: number,
  currency: string,
  category: SpendCategory,
  mileValueIdr: number,
  extra?: {
    merchant?: string;
    region?: string;
    spendDate?: string;
    valuationFxRates?: Record<string, number>;
  },
): SpendComparisonRow {
  const cur = currency.toUpperCase();
  const isForeign = cur !== 'IDR';
  const spendDate = extra?.spendDate ?? todayJakarta();
  const merchantLower = extra?.merchant?.trim().toLowerCase() ?? '';
  const regionTokens = expandRegionTokens(extra?.region);
  const valuationFxRates = extra?.valuationFxRates ?? {};

  const hasMatchingWallet = isForeign && Boolean(card.multiCurrencyWallets?.includes(cur));
  const effectiveFxFeePct = !isForeign ? 0 : hasMatchingWallet ? 0 : card.fxFeePct;
  const fxMarkupCostIdr = Math.round((amountIdr * effectiveFxFeePct) / 100);

  const { active: earn, upcoming } = resolveEarnSchedule(card.earn, spendDate);
  const valuation = earn.valuationOverride ?? card.rewardValuation;
  const warnings: string[] = [];

  if (upcoming?.effectiveFrom) {
    const summary = upcoming.changeNote ?? `Earn schedule changes on ${upcoming.effectiveFrom}`;
    warnings.push(`Upcoming (${upcoming.effectiveFrom}): ${summary}`);
  }

  // Evaluate exclusions
  let excluded = false;
  const matchCtx = { category, merchantLower, regionTokens, isForeign };
  for (const rule of card.exclusions ?? []) {
    if (!ruleMatchesSpend(rule, matchCtx)) continue;
    const isActive =
      (!rule.effectiveFrom || rule.effectiveFrom <= spendDate) &&
      (!rule.effectiveTo || rule.effectiveTo >= spendDate);
    if (!isActive) {
      if (rule.effectiveFrom && rule.effectiveFrom > spendDate) {
        warnings.push(`Upcoming exclusion (${rule.effectiveFrom}): ${rule.note}`);
      }
      continue;
    }

    if ((rule.severity ?? 'exclude') === 'exclude') {
      excluded = true;
      const dateTag = rule.effectiveFrom ? ` (effective ${rule.effectiveFrom})` : '';
      warnings.push(`Excluded (0x)${dateTag}: ${rule.note}`);
    } else {
      warnings.push(`Caveat: ${rule.note}`);
    }
  }

  let milesEarned: number | undefined;
  let pointsEarned: number | undefined;
  let rewardsValueIdr = 0;
  let earnExplanation = card.rewardProgram;

  if (excluded) {
    rewardsValueIdr = 0;
    earnExplanation = 'Excluded (0x points/miles)';
  } else {
    // Check rich bonus rules first (category / merchant / region / FX)
    const matchedBonus: CategoryBonusRule | undefined = (earn.bonuses ?? []).find((b) =>
      ruleMatchesSpend(b, matchCtx),
    );

    const catCashback = matchedBonus?.cashbackPct ?? earn.categoryCashbackPct?.[category];
    const baseCashback = isForeign ? earn.cashbackPctOverseas : earn.cashbackPctDomestic;
    const cashbackPct = catCashback ?? baseCashback;

    if (cashbackPct !== undefined && cashbackPct > 0) {
      rewardsValueIdr = Math.round((amountIdr * cashbackPct) / 100);
      earnExplanation = `${cashbackPct}% cashback`;
    } else {
      const blockSpec =
        matchedBonus?.pointsPerBlock ??
        (isForeign ? earn.pointsPerBlockOverseas : earn.pointsPerBlockDomestic);

      if (blockSpec && blockSpec.perIdr > 0 && blockSpec.points > 0) {
        const blocks = Math.floor(amountIdr / blockSpec.perIdr);
        pointsEarned = Number((blocks * blockSpec.points).toFixed(2));
        const { valuePerPointIdr, label } = resolvePointValueIdr(
          valuation,
          mileValueIdr,
          valuationFxRates,
        );
        rewardsValueIdr = Math.round(pointsEarned * valuePerPointIdr);
        const unit = blockSpec.unitLabel ?? 'pts';
        earnExplanation = `${blockSpec.points} ${unit}/Rp${blockSpec.perIdr.toLocaleString('id-ID')} (${pointsEarned.toLocaleString('id-ID')} ${unit} @ ${label})`;
      } else {
        const byCurrency = isForeign ? earn.idrPerMileByCurrency?.[cur] : undefined;
        const byCategory = matchedBonus?.idrPerMile ?? earn.categoryIdrPerMile?.[category];
        const baseRate = isForeign ? earn.idrPerMileOverseas : earn.idrPerMileDomestic;
        const idrPerMile = byCurrency ?? byCategory ?? baseRate;

        if (idrPerMile && idrPerMile > 0) {
          milesEarned = Math.floor(amountIdr / idrPerMile);
          const { valuePerPointIdr } = resolvePointValueIdr(
            valuation,
            mileValueIdr,
            valuationFxRates,
          );
          rewardsValueIdr = Math.round(milesEarned * valuePerPointIdr);
          earnExplanation = `Rp${idrPerMile.toLocaleString('id-ID')}/mile (${milesEarned.toLocaleString('id-ID')} miles)`;
        } else if (hasMatchingWallet) {
          earnExplanation = `0% FX conversion via ${cur} wallet`;
        } else if (isForeign) {
          earnExplanation = `~${effectiveFxFeePct}% FX spread (no miles)`;
        } else {
          earnExplanation = 'No direct spend rewards';
        }
      }
    }
  }

  const netValueIdr = rewardsValueIdr - fxMarkupCostIdr;
  const netReturnPct = amountIdr > 0 ? Number(((netValueIdr / amountIdr) * 100).toFixed(2)) : 0;

  return {
    card,
    amountIdr,
    milesEarned,
    pointsEarned,
    rewardsValueIdr,
    fxMarkupCostIdr,
    netValueIdr,
    netReturnPct,
    usedMultiCurrencyWallet: hasMatchingWallet,
    excluded,
    warnings,
    earnExplanation,
  };
}

export function compareCardsForSpend(options: CompareSpendOptions): CompareSpendResult {
  const cur = options.currency.toUpperCase();
  const fxRateUsed = options.fxRateToIdr ?? DEFAULT_FX_TO_IDR[cur];
  if (!fxRateUsed || fxRateUsed <= 0) {
    throw new Error(
      `Unsupported currency "${cur}" without an explicit fxRateToIdr. Call get_idr_exchange_rate first and pass fxRateToIdr.`,
    );
  }

  const category = options.category ?? 'general';
  const mileValueIdr = options.mileValueIdr ?? DEFAULT_MILE_VALUE_IDR;
  const spendDate = options.spendDate ?? todayJakarta();
  const amountIdr = Math.round(options.amount * fxRateUsed);
  const pool = resolveCardPool(options.cardTypes, options.ownedCards);

  const rows = pool
    .map((card) =>
      evaluateCardForSpend(card, amountIdr, cur, category, mileValueIdr, {
        merchant: options.merchant,
        region: options.region,
        spendDate,
        valuationFxRates: options.valuationFxRates,
      }),
    )
    .sort((a, b) => b.netValueIdr - a.netValueIdr || a.fxMarkupCostIdr - b.fxMarkupCostIdr);

  return {
    amount: options.amount,
    currency: cur,
    amountIdr,
    fxRateUsed,
    mileValueIdr,
    category,
    merchant: options.merchant,
    region: options.region,
    spendDate,
    rows,
  };
}
