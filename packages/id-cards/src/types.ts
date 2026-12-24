export type CardType = 'credit' | 'debit';
export type CardNetwork = 'Visa' | 'Mastercard' | 'JCB' | 'AMEX';
export type RewardType = 'miles' | 'cashback' | 'points' | 'fx_zero';
export type SpendCategory = 'general' | 'dining' | 'travel' | 'online' | 'supermarket';

export interface EarnRateSpec {
  /** IDR spend required per 1 airline mile (lower is better). */
  idrPerMileDomestic?: number;
  idrPerMileOverseas?: number;
  /** Optional accelerated IDR/mile for specific foreign currencies (e.g. SGD/MYR/THB/VND). */
  idrPerMileByCurrency?: Record<string, number>;
  /** Direct cashback percentage (e.g. 2 means 2%). */
  cashbackPctDomestic?: number;
  cashbackPctOverseas?: number;
  /** Optional category multiplier or override (percentage cashback). */
  categoryCashbackPct?: Partial<Record<SpendCategory, number>>;
  /** Optional category IDR/mile override. */
  categoryIdrPerMile?: Partial<Record<SpendCategory, number>>;
  rewardProgram: string;
}

export interface CardProfile {
  id: string;
  name: string;
  aliases: string[];
  issuer: string;
  cardType: CardType;
  network: CardNetwork;
  rewardType: RewardType;
  earn: EarnRateSpec;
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
  rewardsValueIdr: number;
  fxMarkupCostIdr: number;
  netValueIdr: number;
  netReturnPct: number;
  usedMultiCurrencyWallet: boolean;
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
