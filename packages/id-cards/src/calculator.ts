import { CARDS, findCards } from './data/cards.js';
import type { CardProfile, CardType, SpendCategory, SpendComparisonRow } from './types.js';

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

export interface CompareSpendOptions {
  amount: number;
  currency: string;
  category?: SpendCategory;
  /** Optional explicit exchange rate (1 unit of currency in IDR). */
  fxRateToIdr?: number;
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
): SpendComparisonRow {
  const cur = currency.toUpperCase();
  const isForeign = cur !== 'IDR';
  const hasMatchingWallet = isForeign && Boolean(card.multiCurrencyWallets?.includes(cur));

  // FX markup cost: 0 for domestic IDR or funded multi-currency wallet
  const effectiveFxFeePct = !isForeign ? 0 : hasMatchingWallet ? 0 : card.fxFeePct;
  const fxMarkupCostIdr = Math.round((amountIdr * effectiveFxFeePct) / 100);

  let milesEarned: number | undefined;
  let rewardsValueIdr = 0;
  let earnExplanation = card.earn.rewardProgram;

  // 1. Check cashback cards first
  const catCashback = card.earn.categoryCashbackPct?.[category];
  const baseCashback = isForeign ? card.earn.cashbackPctOverseas : card.earn.cashbackPctDomestic;
  const cashbackPct = catCashback ?? baseCashback;

  if (cashbackPct !== undefined && cashbackPct > 0) {
    rewardsValueIdr = Math.round((amountIdr * cashbackPct) / 100);
    earnExplanation = `${cashbackPct}% cashback`;
  } else {
    // 2. Check miles cards
    const byCurrency = isForeign ? card.earn.idrPerMileByCurrency?.[cur] : undefined;
    const byCategory = card.earn.categoryIdrPerMile?.[category];
    const baseRate = isForeign ? card.earn.idrPerMileOverseas : card.earn.idrPerMileDomestic;
    const idrPerMile = byCurrency ?? byCategory ?? baseRate;

    if (idrPerMile && idrPerMile > 0) {
      milesEarned = Math.floor(amountIdr / idrPerMile);
      rewardsValueIdr = Math.round(milesEarned * mileValueIdr);
      earnExplanation = `Rp${idrPerMile.toLocaleString('id-ID')}/mile (${milesEarned.toLocaleString('id-ID')} miles)`;
    } else if (hasMatchingWallet) {
      earnExplanation = `0% FX conversion via ${cur} wallet`;
    } else if (isForeign) {
      earnExplanation = `~${effectiveFxFeePct}% FX spread (no miles)`;
    } else {
      earnExplanation = 'No direct spend rewards';
    }
  }

  const netValueIdr = rewardsValueIdr - fxMarkupCostIdr;
  const netReturnPct = amountIdr > 0 ? Number(((netValueIdr / amountIdr) * 100).toFixed(2)) : 0;

  return {
    card,
    amountIdr,
    milesEarned,
    rewardsValueIdr,
    fxMarkupCostIdr,
    netValueIdr,
    netReturnPct,
    usedMultiCurrencyWallet: hasMatchingWallet,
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
  const amountIdr = Math.round(options.amount * fxRateUsed);
  const pool = resolveCardPool(options.cardTypes, options.ownedCards);

  const rows = pool
    .map((card) => evaluateCardForSpend(card, amountIdr, cur, category, mileValueIdr))
    .sort((a, b) => b.netValueIdr - a.netValueIdr || a.fxMarkupCostIdr - b.fxMarkupCostIdr);

  return {
    amount: options.amount,
    currency: cur,
    amountIdr,
    fxRateUsed,
    mileValueIdr,
    category,
    rows,
  };
}
