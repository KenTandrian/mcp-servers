export type CardType = 'credit' | 'debit';
export type CardNetwork = 'Visa' | 'Mastercard' | 'JCB' | 'AMEX' | 'BCA Card';
export type RewardType = 'miles' | 'cashback' | 'points' | 'fx_zero';
export type SpendCategory =
  | 'general'
  | 'dining'
  | 'travel'
  | 'online'
  | 'supermarket'
  | 'utilities'
  | 'tax'
  | 'insurance'
  | 'hotel'
  | 'airfare'
  | 'ads';

export type RewardValuation =
  | { type: 'miles'; defaultValueIdr: number }
  | { type: 'fixed_currency'; currency: 'EUR' | 'USD' | 'IDR'; valuePerPoint: number }
  | { type: 'cashback' };

export interface PointsPerBlock {
  /** Points earned per `perIdr` spend increment (e.g. 7.5 ALL pts per Rp50.000). */
  points: number;
  perIdr: number;
  unitLabel?: string;
}

export interface CategoryBonusRule {
  categories?: SpendCategory[];
  /** Case-insensitive substring match against merchant hint (e.g. "accor", "marriott"). */
  merchants?: string[];
  /** Case-insensitive region/country match (e.g. "APAC", "EU", "SG"). */
  regions?: string[];
  /** If true, applies only to non-IDR foreign currency spend. */
  foreignCurrencyOnly?: boolean;
  /** Override base IDR-per-mile rate. */
  idrPerMile?: number;
  /** Override block-based points earn rate. */
  pointsPerBlock?: PointsPerBlock;
  /** Override percentage cashback. */
  cashbackPct?: number;
  note?: string;
}

export interface EarnExclusionRule {
  categories?: SpendCategory[];
  /** Case-insensitive substring match against merchant hint (e.g. "prudential", "qris"). */
  merchants?: string[];
  /** Case-insensitive region/country match (e.g. "EU", "EEA"). */
  regions?: string[];
  /** Optional MCC codes for transparency in card detail output. */
  mccs?: string[];
  /** ISO date (YYYY-MM-DD) when this exclusion takes effect (inclusive). */
  effectiveFrom?: string;
  /** Optional ISO date (YYYY-MM-DD) when this exclusion ends (inclusive). */
  effectiveTo?: string;
  /** 'exclude' zeroes rewards (default); 'warn' keeps rewards and surfaces a caveat. */
  severity?: 'exclude' | 'warn';
  note: string;
  sourceUrl?: string;
}

export interface EarnRateSpec {
  /** ISO date (YYYY-MM-DD) when this schedule takes effect (inclusive). Omit for baseline. */
  effectiveFrom?: string;
  /** Optional ISO date (YYYY-MM-DD) when a temporary schedule ends (inclusive). */
  effectiveTo?: string;
  /** Optional human note explaining a revision (e.g. devaluation or promo). */
  changeNote?: string;
  /** IDR spend required per 1 airline mile (lower is better). */
  idrPerMileDomestic?: number;
  idrPerMileOverseas?: number;
  /** Optional accelerated IDR/mile for specific foreign currencies (e.g. SGD/MYR/THB/VND). */
  idrPerMileByCurrency?: Record<string, number>;
  /** Block-based points earn (e.g. 2.5 ALL pts / Rp50k domestic, 7.5 / Rp50k FX). */
  pointsPerBlockDomestic?: PointsPerBlock;
  pointsPerBlockOverseas?: PointsPerBlock;
  /** Direct cashback percentage (e.g. 2 means 2%). */
  cashbackPctDomestic?: number;
  cashbackPctOverseas?: number;
  /** Optional category multiplier or override (percentage cashback). */
  categoryCashbackPct?: Partial<Record<SpendCategory, number>>;
  /** Optional category IDR/mile override. */
  categoryIdrPerMile?: Partial<Record<SpendCategory, number>>;
  /** Optional rich bonus rules matching category, merchant, region, or FX. */
  bonuses?: CategoryBonusRule[];
  /** Optional valuation override for this specific dated schedule. */
  valuationOverride?: RewardValuation;
}

export interface CardProfile {
  id: string;
  name: string;
  aliases: string[];
  issuer: string;
  cardType: CardType;
  network: CardNetwork;
  rewardType: RewardType;
  rewardProgram: string;
  rewardValuation: RewardValuation;
  /** Dated earn schedules; latest entry with effectiveFrom <= spendDate wins. */
  earn: EarnRateSpec[];
  exclusions?: EarnExclusionRule[];
  /** Estimated FX markup percentage over mid-market rate for foreign currency spend. */
  fxFeePct: number;
  /** Supported direct-deduction foreign currency wallets (0% FX conversion fee when funded). */
  multiCurrencyWallets?: string[];
  annualFeeIdr: number;
  annualFeeNote: string;
  perks: string[];
  notes: string;
  sourceUrl: string;
  lastVerifiedAt: string;
}

export interface SpendComparisonRow {
  card: CardProfile;
  amountIdr: number;
  milesEarned?: number;
  pointsEarned?: number;
  rewardsValueIdr: number;
  fxMarkupCostIdr: number;
  netValueIdr: number;
  netReturnPct: number;
  usedMultiCurrencyWallet: boolean;
  excluded: boolean;
  warnings: string[];
  earnExplanation: string;
}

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
