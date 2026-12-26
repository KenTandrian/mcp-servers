import type { CardProfile } from '../types.js';
import {
  BCA_VISA_MC_EXCLUSIONS,
  CIMB_NIAGA_EXCLUSIONS,
  DANAMON_EXCLUSIONS,
  DBS_EEA_EXCLUSION,
  MANDIRI_EXCLUSIONS,
  OCBC_90N_EXCLUSIONS,
  TAX_GOVT_EXCLUSION,
  UOB_EXCLUSIONS,
  UTILITIES_EXCLUSION,
} from './exclusions.js';

const VERIFIED_DATE = '2026-12-25';

const MILES_VALUATION = { type: 'miles', defaultValueIdr: 200 } as const;
const CASHBACK_VALUATION = { type: 'cashback' } as const;

export const CARDS: CardProfile[] = [
  // =========================================================================
  // CREDIT CARDS (16 curated top Indonesian cards)
  // =========================================================================
  {
    id: 'bca-sq-infinite',
    name: 'BCA Singapore Airlines KrisFlyer Visa Infinite',
    aliases: ['bca krisflyer infinite', 'bca sq infinite', 'sq infinite'],
    issuer: 'BCA',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'KrisFlyer Miles (auto-converted)',
    rewardValuation: MILES_VALUATION,
    earn: [
      { idrPerMileDomestic: 10_800, idrPerMileOverseas: 10_800 },
      {
        effectiveFrom: '2027-01-05',
        idrPerMileDomestic: 14_000,
        idrPerMileOverseas: 14_000,
        changeNote: 'BCA KrisFlyer Visa Infinite devaluation from Rp10.800 to Rp14.000/mile',
      },
    ],
    exclusions: BCA_VISA_MC_EXCLUSIONS,
    fxFeePct: 2.0,
    annualFeeIdr: 1_200_000,
    annualFeeNote: 'Often waivable with regular spend via Halo BCA.',
    perks: [
      'Direct auto-conversion to KrisFlyer miles',
      'Competitive BCA FX spread (~2%)',
      'Monthly bonus miles tier for Rp20M+ / Rp50M+ spend',
    ],
    notes:
      'Base earn rate Rp10.800/mile through 2027-01-04, devaluing to Rp14.000/mile on 2027-01-05.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/produk/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'bca-sq-signature',
    name: 'BCA Singapore Airlines KrisFlyer Visa Signature',
    aliases: ['bca krisflyer signature', 'bca sq signature', 'sq signature'],
    issuer: 'BCA',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'KrisFlyer Miles (auto-converted)',
    rewardValuation: MILES_VALUATION,
    earn: [
      { idrPerMileDomestic: 13_500, idrPerMileOverseas: 13_500 },
      {
        effectiveFrom: '2027-01-05',
        idrPerMileDomestic: 17_500,
        idrPerMileOverseas: 17_500,
        changeNote: 'BCA KrisFlyer Visa Signature devaluation from Rp13.500 to Rp17.500/mile',
      },
    ],
    exclusions: BCA_VISA_MC_EXCLUSIONS,
    fxFeePct: 2.0,
    annualFeeIdr: 500_000,
    annualFeeNote: 'Generally waivable with spend via Halo BCA.',
    perks: [
      'Direct KrisFlyer auto-conversion',
      'Low BCA FX spread (~2%)',
      'BCA dining & Starbucks promos',
    ],
    notes:
      'Entry-to-mid KrisFlyer card; Rp13.500/mile through 2027-01-04, devaluing to Rp17.500/mile on 2027-01-05.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/produk/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'bca-mastercard-world',
    name: 'BCA Mastercard World',
    aliases: ['bca world', 'mastercard world bca'],
    issuer: 'BCA',
    cardType: 'credit',
    network: 'Mastercard',
    rewardType: 'miles',
    rewardProgram: 'Reward BCA -> KrisFlyer / GarudaMiles',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 12_000, idrPerMileOverseas: 12_000 }],
    exclusions: BCA_VISA_MC_EXCLUSIONS,
    fxFeePct: 2.0,
    annualFeeIdr: 1_000_000,
    annualFeeNote: 'Waivable for BCA Solitaire/Prioritas or active spend.',
    perks: ['Flexible Reward BCA points', 'Low BCA FX spread', 'Airport lounge & travel insurance'],
    notes: 'Strong BCA all-rounder with flexible Reward BCA redemption.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/produk/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'bca-jcb-black',
    name: 'BCA JCB Black',
    aliases: ['bca jcb', 'jcb black', 'bca jcb black'],
    issuer: 'BCA',
    cardType: 'credit',
    network: 'JCB',
    rewardType: 'miles',
    rewardProgram: 'Reward BCA -> KrisFlyer / GarudaMiles',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 12_000, idrPerMileOverseas: 12_000 }],
    fxFeePct: 2.0,
    annualFeeIdr: 450_000,
    annualFeeNote: 'Waivable with regular spend via Halo BCA.',
    perks: [
      'Exempt from BCA Visa/Mastercard 10-MCC (utilities/tax) and Prudential insurance exclusions',
      'JCB international airport lounges (Japan, Singapore, Hawaii, etc.)',
      'Competitive BCA FX spread (~2%)',
    ],
    notes:
      'Key BCA workhorse for Prudential insurance, utilities, and tax payments excluded on BCA Visa/Mastercard.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/produk/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'bca-everyday',
    name: 'BCA Everyday Card',
    aliases: ['bca everyday', 'everyday card'],
    issuer: 'BCA',
    cardType: 'credit',
    network: 'BCA Card',
    rewardType: 'cashback',
    rewardProgram: 'Cashback (capped monthly)',
    rewardValuation: CASHBACK_VALUATION,
    earn: [
      {
        cashbackPctDomestic: 0.5,
        cashbackPctOverseas: 0.5,
        categoryCashbackPct: {
          supermarket: 5.0,
        },
      },
    ],
    fxFeePct: 2.5,
    annualFeeIdr: 125_000,
    annualFeeNote: 'Low annual fee, easily waivable.',
    perks: [
      '5% cashback at selected supermarkets (monthly cap applies)',
      '5% cashback at SPBU/fuel',
      'Exempt from BCA Visa/Mastercard MCC & Prudential exclusions (runs on BCA Card network)',
    ],
    notes: 'Best kept for domestic supermarket & fuel spend, not overseas travel.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/produk/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'uob-privi-miles',
    name: 'UOB PRIVI Miles',
    aliases: ['uob privi', 'privi miles', 'uob privi miles'],
    issuer: 'UOB',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'UOB Miles -> KrisFlyer / GarudaMiles / Asia Miles',
    rewardValuation: MILES_VALUATION,
    earn: [
      {
        idrPerMileDomestic: 10_000,
        idrPerMileOverseas: 10_000,
        idrPerMileByCurrency: {
          SGD: 4_500,
          MYR: 4_500,
          THB: 4_500,
          VND: 4_500,
        },
      },
    ],
    exclusions: UOB_EXCLUSIONS,
    fxFeePct: 3.0,
    annualFeeIdr: 1_000_000,
    annualFeeNote: 'Waivable with spend or points.',
    perks: [
      'Accelerated Rp4.500/mile in SGD, MYR, THB, and VND',
      'Flexible transfer to KrisFlyer, GarudaMiles, Asia Miles',
      'Airport lounge access',
    ],
    notes:
      'Standout card for ASEAN currency spend (SGD/MYR/THB/VND at ~Rp4.500/mile) where miles value easily outweighs the ~3% FX markup.',
    sourceUrl: 'https://www.uob.co.id/personal/kartu-kredit/uob-privi-miles.page',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'uob-zenith',
    name: 'UOB Zenith',
    aliases: ['zenith', 'uob zenith'],
    issuer: 'UOB',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'UOB Points -> KrisFlyer / GarudaMiles / Asia Miles',
    rewardValuation: MILES_VALUATION,
    earn: [
      {
        effectiveTo: '2026-01-08',
        idrPerMileDomestic: 7_500,
        idrPerMileOverseas: 7_500,
      },
      {
        effectiveFrom: '2026-01-09',
        idrPerMileDomestic: 8_805,
        idrPerMileOverseas: 8_805,
        changeNote:
          'Devalued Jan 9, 2026 from Rp7.500/mile (5 UOB pts) to Rp8.805/mile (5.87 UOB pts = 1 mile; 29,350 pts = 5,000 miles) flat across domestic and overseas spend.',
      },
    ],
    exclusions: UOB_EXCLUSIONS,
    fxFeePct: 3.0,
    annualFeeIdr: 3_500_000,
    annualFeeNote: 'High annual fee; usually offset by annual renewal bonus miles.',
    perks: [
      'Flat Rp8.805/mile earn rate (domestic & overseas) with no monthly earn cap',
      'DragonPass lounge visits & up to 5x/yr luxury airport transfers (3 domestic, 2 overseas)',
      'Annual bonus miles',
    ],
    notes:
      'High-tier UOB travel card (successor to Citi Prestige) with flat domestic & overseas earn and no monthly earn cap.',
    sourceUrl: 'https://www.uob.co.id/personal/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'cimb-world-all-accor',
    name: 'CIMB Niaga Mastercard World ALL Accor',
    aliases: ['cimb all accor', 'world all accor', 'cimb accor', 'all accor world'],
    issuer: 'CIMB Niaga',
    cardType: 'credit',
    network: 'Mastercard',
    rewardType: 'points',
    rewardProgram: 'ALL Accor Reward Points (2,000 pts = €40 fixed)',
    rewardValuation: { type: 'fixed_currency', currency: 'EUR', valuePerPoint: 0.02 },
    earn: [
      {
        pointsPerBlockDomestic: { points: 2.5, perIdr: 50_000, unitLabel: 'ALL pts' },
        pointsPerBlockOverseas: { points: 7.5, perIdr: 50_000, unitLabel: 'ALL pts' },
        bonuses: [
          {
            merchants: [
              'accor',
              'sofitel',
              'swissotel',
              'mercure',
              'ibis',
              'novotel',
              'pullman',
              'fairmont',
              'raffles',
              'mgallery',
            ],
            regions: ['APAC'],
            pointsPerBlock: { points: 7.5, perIdr: 50_000, unitLabel: 'ALL pts' },
            note: '7.5 ALL pts per Rp50.000 at Accor hotels in APAC (and on all foreign currency spend)',
          },
        ],
      },
    ],
    exclusions: CIMB_NIAGA_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 3_000_000,
    annualFeeNote:
      'Rp3.000.000/yr primary (Rp1.500.000 supplementary); waivable via Rp25M/2mo Year 1, Rp150M/yr or CIMB Preferred (Rp500M AUM) Year 2+.',
    perks: [
      'Fixed-value ALL Accor points (2,000 pts = €40; ~5.7%–6.0% gross return on FX & APAC Accor hotels)',
      'Still earns full base rate (2.5 ALL pts / Rp50k) on utilities, tax/government, and insurance (capped at 2x permanent credit limit/billing cycle)',
      'Bundled ALL Accor+ Explorer (30 Status Nights, 2 Stay Plus nights, 30% dining) after Rp10M / 3-month spend',
      'Note: Complimentary airport lounge access was removed effective 2026-01-01',
    ],
    notes:
      'Standout Indonesian hotel/FX card: 7.5 ALL pts / Rp50k on all foreign currency spend & APAC Accor properties, plus utilities/tax eligibility.',
    sourceUrl: 'https://www.cimbniaga.co.id/id/personal/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'cimb-jcb-ultimate',
    name: 'CIMB Niaga JCB Ultimate',
    aliases: ['cimb jcb', 'jcb ultimate', 'cimb niaga jcb ultimate'],
    issuer: 'CIMB Niaga',
    cardType: 'credit',
    network: 'JCB',
    rewardType: 'miles',
    rewardProgram: 'Poin Xtra -> KrisFlyer / GarudaMiles / Asia Miles',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 7_500, idrPerMileOverseas: 7_500 }],
    exclusions: CIMB_NIAGA_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 0,
    annualFeeNote: 'Free annual fee for life (subject to CIMB Niaga T&C).',
    perks: [
      'Free annual fee',
      'International JCB airport lounges (Japan, Singapore, Hawaii, etc.)',
      'Frequent Japan & dining cashback promos',
    ],
    notes:
      'Solid zero-annual-fee miles card at ~Rp7.500/KrisFlyer mile; especially strong in Japan.',
    sourceUrl: 'https://www.cimbniaga.co.id/id/personal/kartu-kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'ocbc-90n',
    name: 'OCBC 90°N',
    aliases: ['ocbc 90n', 'ocbc 90', '90n'],
    issuer: 'OCBC',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'Travel Miles (1:1 KrisFlyer / 1:1.05 GarudaMiles)',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 12_000, idrPerMileOverseas: 10_000 }],
    exclusions: OCBC_90N_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 1_000_000,
    annualFeeNote: 'First year free; waivable with OCBC Nyala/Premier or spend.',
    perks: [
      'No expiry on Travel Miles',
      'DragonPass airport lounge access',
      'Clean 1:1 KrisFlyer transfer',
    ],
    notes: 'Stable mid-tier miles card: Rp12.000/mile domestic, Rp10.000/mile overseas.',
    sourceUrl: 'https://www.ocbc.id/id/individu/kartu-kredit/ocbc-90n',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'mandiri-skyz',
    name: 'Mandiri Kartu Kredit Skyz',
    aliases: ['mandiri skyz', 'skyz'],
    issuer: 'Mandiri',
    cardType: 'credit',
    network: 'Mastercard',
    rewardType: 'miles',
    rewardProgram: 'Livin Poin -> GarudaMiles / KrisFlyer / AirAsia',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 15_000, idrPerMileOverseas: 7_500 }],
    exclusions: MANDIRI_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 500_000,
    annualFeeNote: 'Waivable with spend or Livin Poin.',
    perks: [
      '2x Livin Poin on overseas spend (~Rp7.500/mile)',
      'Strong Mandiri dining & travel promos',
    ],
    notes: 'Accessible Mandiri travel card with 2x overseas earn rate.',
    sourceUrl: 'https://www.mandirikartukredit.com/',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'mandiri-marriott-bonvoy',
    name: 'Mandiri Marriott Bonvoy Visa Signature',
    aliases: ['mandiri marriott', 'mandiri bonvoy', 'marriott bonvoy mandiri'],
    issuer: 'Mandiri',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'points',
    rewardProgram: 'Marriott Bonvoy Points',
    rewardValuation: { type: 'fixed_currency', currency: 'USD', valuePerPoint: 0.007 },
    earn: [
      {
        pointsPerBlockDomestic: { points: 3, perIdr: 20_000, unitLabel: 'Bonvoy pts' },
        pointsPerBlockOverseas: { points: 5, perIdr: 20_000, unitLabel: 'Bonvoy pts' },
        bonuses: [
          {
            categories: ['airfare'],
            pointsPerBlock: { points: 5, perIdr: 20_000, unitLabel: 'Bonvoy pts' },
            note: '5 Bonvoy pts per Rp20.000 on airfare spend',
          },
          {
            merchants: [
              'marriott',
              'sheraton',
              'westin',
              'ritz-carlton',
              'st regis',
              'jw marriott',
              'w hotel',
              'courtyard',
              'aloft',
              'moxy',
              'fairfield',
              'le meridien',
              'renaissance',
            ],
            pointsPerBlock: { points: 5, perIdr: 20_000, unitLabel: 'Bonvoy pts' },
            note: '5 Bonvoy pts per Rp20.000 at participating Marriott Bonvoy hotels',
          },
        ],
      },
    ],
    exclusions: MANDIRI_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 1_000_000,
    annualFeeNote: 'Check Mandiri welcome/annual spend waiver terms.',
    perks: [
      'Automatic Marriott Bonvoy Silver Elite status (does not grant 15 Elite Night Credits)',
      '5 Bonvoy pts / Rp20k on FX, airfare, and Marriott properties (3 pts / Rp20k domestic)',
      'Rp1 domestic airport merchant/lounge program (verify 2027 renewal)',
    ],
    notes:
      'Strong Marriott co-brand sidekick for airfare, Marriott stays, and overseas spend; excludes utilities and tax.',
    sourceUrl: 'https://www.mandirikartukredit.com/',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'mandiri-signature',
    name: 'Mandiri Visa Signature',
    aliases: ['mandiri signature', 'visa signature mandiri'],
    issuer: 'Mandiri',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'Livin Poin -> GarudaMiles / KrisFlyer',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 10_000, idrPerMileOverseas: 10_000 }],
    exclusions: MANDIRI_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 900_000,
    annualFeeNote: 'Waivable with spend or Livin Poin.',
    perks: [
      'Domestic airport lounge access',
      'Mandiri Signature dining promos',
      'Travel insurance',
    ],
    notes: 'Reliable mid-tier Mandiri card for domestic and lounge perks.',
    sourceUrl: 'https://www.mandirikartukredit.com/',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'danamon-jcb-precious',
    name: 'Danamon JCB Precious',
    aliases: ['danamon jcb', 'jcb precious', 'danamon precious'],
    issuer: 'Danamon',
    cardType: 'credit',
    network: 'JCB',
    rewardType: 'miles',
    rewardProgram: 'D-Point -> KrisFlyer / GarudaMiles / Asia Miles',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 10_000, idrPerMileOverseas: 8_333 }],
    exclusions: DANAMON_EXCLUSIONS,
    fxFeePct: 2.5,
    annualFeeIdr: 600_000,
    annualFeeNote: 'Waivable with spend.',
    perks: [
      'JCB international lounge access',
      'Strong Japan & dining promos',
      'Bonus points on dining/travel',
    ],
    notes: 'Popular mid-tier JCB card for Japan travel and dining.',
    sourceUrl: 'https://www.danamon.co.id/id/Personal/Kartu-Kredit',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'dbs-travel-signature',
    name: 'Digibank Travel Visa Signature',
    aliases: ['dbs travel', 'digibank travel', 'dbs visa signature'],
    issuer: 'DBS',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'Mileage DBS -> KrisFlyer / GarudaMiles / Asia Miles / Qantas',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 10_000, idrPerMileOverseas: 7_000 }],
    exclusions: [
      UTILITIES_EXCLUSION(
        'DBS',
        'https://www.dbs.id/digibank/id/id/kartu/kartu-digibank/digibank-travel-visa-signature',
      ),
      TAX_GOVT_EXCLUSION(
        'DBS',
        'https://www.dbs.id/digibank/id/id/kartu/kartu-digibank/digibank-travel-visa-signature',
      ),
      DBS_EEA_EXCLUSION,
    ],
    fxFeePct: 3.0,
    annualFeeIdr: 750_000,
    annualFeeNote: 'Waivable with spend.',
    perks: ['Mileage never expires', '4 airline transfer partners', 'Strong overseas earn rate'],
    notes:
      'Good overseas earn rate (~Rp7.000/mile), though ~3% FX markup reduces net gain and EEA/UK spend earns 0 miles.',
    sourceUrl:
      'https://www.dbs.id/digibank/id/id/kartu/kartu-digibank/digibank-travel-visa-signature',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'jenius-credit-card',
    name: 'Jenius Credit Card (d-Card)',
    aliases: ['jenius cc', 'jenius credit card', 'd-card'],
    issuer: 'SMBC Indonesia (Jenius)',
    cardType: 'credit',
    network: 'Visa',
    rewardType: 'miles',
    rewardProgram: 'Yay Points -> KrisFlyer / GarudaMiles / Traveloka',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 10_000, idrPerMileOverseas: 5_000 }],
    fxFeePct: 2.5,
    annualFeeIdr: 500_000,
    annualFeeNote: 'Often waivable via Jenius spend / tier.',
    perks: [
      'Double Yay Points on overseas spend or chosen category',
      'Instant in-app point conversion to KrisFlyer/GarudaMiles',
    ],
    notes:
      'Flexible digital-first credit card; double-points overseas (~Rp5.000/mile) makes it very competitive abroad.',
    sourceUrl: 'https://www.jenius.com/cards/credit-card',
    lastVerifiedAt: VERIFIED_DATE,
  },

  // =========================================================================
  // TRAVEL / MULTI-CURRENCY / REWARDS DEBIT CARDS (5 curated standout cards)
  // =========================================================================
  {
    id: 'bca-poket-valas',
    name: 'BCA Mastercard Debit (Poket Valas)',
    aliases: ['poket valas', 'bca poket valas', 'bca valas', 'bca debit'],
    issuer: 'BCA',
    cardType: 'debit',
    network: 'Mastercard',
    rewardType: 'fx_zero',
    rewardProgram: '0% FX conversion via Poket Valas (no miles/cashback)',
    rewardValuation: CASHBACK_VALUATION,
    earn: [{}],
    fxFeePct: 0.5,
    multiCurrencyWallets: [
      'USD',
      'SGD',
      'CNY',
      'EUR',
      'AUD',
      'JPY',
      'GBP',
      'HKD',
      'MYR',
      'THB',
      'CHF',
      'CAD',
      'DKK',
      'NZD',
      'SEK',
      'SAR',
      'KRW',
      'AED',
    ],
    annualFeeIdr: 0,
    annualFeeNote:
      'Included with Tahapan/Xpresi BCA Mastercard Debit (monthly account admin applies).',
    perks: [
      '18 foreign currency pockets via myBCA',
      '1:1 direct deduction (0% FX conversion fee) when spending in a funded pocket currency',
      'Competitive BCA e-Rate when buying FX in advance',
    ],
    notes:
      'Usually beats mid-tier credit cards on net cost for overseas spend in any of its 18 supported currencies because 0% FX conversion avoids 2–3% credit card markups.',
    sourceUrl: 'https://www.bca.co.id/id/Individu/layanan/e-banking/mybca/poket-valas',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'ocbc-global-wallet',
    name: 'OCBC Global Wallet Debit (Nyala / Premier)',
    aliases: ['ocbc global wallet', 'nyala debit', 'ocbc debit', 'global wallet'],
    issuer: 'OCBC',
    cardType: 'debit',
    network: 'Mastercard',
    rewardType: 'fx_zero',
    rewardProgram: '0% FX conversion via Global Wallet (no miles/cashback)',
    rewardValuation: CASHBACK_VALUATION,
    earn: [{}],
    fxFeePct: 0.5,
    multiCurrencyWallets: [
      'USD',
      'AUD',
      'SGD',
      'JPY',
      'EUR',
      'HKD',
      'CHF',
      'NZD',
      'CAD',
      'GBP',
      'CNY',
    ],
    annualFeeIdr: 0,
    annualFeeNote: 'Included with OCBC Nyala / Premier account.',
    perks: [
      '11 foreign currency wallets + IDR in one debit card',
      '0% FX conversion fee on direct deduction from funded currency wallet',
      'Direct overseas ATM withdrawal from matching currency wallet',
    ],
    notes: 'Top Indonesian multi-currency debit alternative alongside BCA Poket Valas.',
    sourceUrl: 'https://www.ocbc.id/id/individu/simpanan/nyala',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'jenius-m-card',
    name: 'Jenius m-Card (Multi-Currency)',
    aliases: ['jenius m-card', 'jenius debit', 'm-card'],
    issuer: 'SMBC Indonesia (Jenius)',
    cardType: 'debit',
    network: 'Visa',
    rewardType: 'fx_zero',
    rewardProgram: '0% FX conversion via linked Foreign Currency Wallet',
    rewardValuation: CASHBACK_VALUATION,
    earn: [{}],
    fxFeePct: 0.7,
    multiCurrencyWallets: ['USD', 'SGD', 'JPY', 'AUD', 'GBP', 'EUR', 'HKD', 'THB', 'CNY'],
    annualFeeIdr: 0,
    annualFeeNote: 'Feesible Rp10.000/month account fee (waivable with balance tier).',
    perks: [
      'Link m-Card directly to 9 foreign currency wallets in the Jenius app',
      '0% conversion markup when spending in linked currency',
      'Instant in-app FX buy/sell 24/7',
    ],
    notes: 'Remember to switch the active linked currency in the Jenius app before swiping abroad.',
    sourceUrl: 'https://www.jenius.com/en/cards',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'garuda-bludebit',
    name: 'Garuda x bluDebit Card',
    aliases: ['bludebit', 'garuda bludebit', 'blu debit', 'blu bca'],
    issuer: 'blu by BCA Digital',
    cardType: 'debit',
    network: 'Mastercard',
    rewardType: 'miles',
    rewardProgram: 'GarudaMiles (debit spend)',
    rewardValuation: MILES_VALUATION,
    earn: [{ idrPerMileDomestic: 20_000, idrPerMileOverseas: 20_000 }],
    fxFeePct: 2.0,
    annualFeeIdr: 0,
    annualFeeNote: 'No annual fee (bluAccount tier requirements for bluElite/bluRoyal perks).',
    perks: [
      'Rare Indonesian debit card that earns GarudaMiles on everyday spend',
      'Fast-track perks to GarudaMiles Gold for bluElite / bluRoyal tiers',
      'Zero credit-card debt / instant debit deduction',
    ],
    notes:
      'Great for domestic debit spenders collecting GarudaMiles; for FX spend, BCA Poket Valas saves more on markup.',
    sourceUrl: 'https://blubybcadigital.id/',
    lastVerifiedAt: VERIFIED_DATE,
  },
  {
    id: 'bank-jago-visa-debit',
    name: 'Bank Jago Visa Debit',
    aliases: ['jago debit', 'bank jago', 'jago visa'],
    issuer: 'Bank Jago',
    cardType: 'debit',
    network: 'Visa',
    rewardType: 'fx_zero',
    rewardProgram: 'Pocket-linked budgeting & competitive Visa FX rate',
    rewardValuation: CASHBACK_VALUATION,
    earn: [{}],
    fxFeePct: 1.0,
    annualFeeIdr: 0,
    annualFeeNote: 'No monthly admin fee.',
    perks: [
      'Link physical or digital Visa debit card to any dedicated Spending Pocket',
      'Instant card freeze & per-transaction spend limit controls',
      'Clean Visa FX rate with low markup for non-wallet currencies (e.g. VND, PHP, TWD)',
    ],
    notes:
      'Handy backup travel debit card for currencies not covered by Poket Valas / Global Wallet.',
    sourceUrl: 'https://www.jago.com/id/kartu-debit-jago',
    lastVerifiedAt: VERIFIED_DATE,
  },
];

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findCards(query: string): CardProfile[] {
  const q = normalize(query);
  if (!q) return [];

  const scored: Array<{ card: CardProfile; score: number }> = [];
  for (const card of CARDS) {
    const idNorm = normalize(card.id);
    const nameNorm = normalize(card.name);
    const aliasesNorm = card.aliases.map(normalize);

    let score = 0;
    if (idNorm === q || nameNorm === q || aliasesNorm.includes(q)) {
      score = 100;
    } else if (nameNorm.startsWith(q) || aliasesNorm.some((a) => a.startsWith(q))) {
      score = 80;
    } else if (nameNorm.includes(q) || aliasesNorm.some((a) => a.includes(q))) {
      score = 65;
    } else {
      const tokens = q.split(' ').filter((t) => t.length >= 2);
      if (
        tokens.length > 0 &&
        tokens.every(
          (t) =>
            nameNorm.includes(t) ||
            aliasesNorm.some((a) => a.includes(t)) ||
            normalize(card.issuer).includes(t),
        )
      ) {
        score = 50;
      }
    }

    if (score > 0) scored.push({ card, score });
  }

  return scored.sort((a, b) => b.score - a.score).map((s) => s.card);
}
