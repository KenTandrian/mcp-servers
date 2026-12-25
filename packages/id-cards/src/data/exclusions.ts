import type { EarnExclusionRule } from '../types.js';

const BCA_EXCLUSION_URL = 'https://www.bca.co.id/id/Individu/produk/kartu-kredit';

/**
 * Official BCA Visa & Mastercard reward exclusions (BCA Card, JCB Black,
 * UnionPay, Visa Corporate, and Amex Platinum are exempt).
 */
export const BCA_VISA_MC_EXCLUSIONS: EarnExclusionRule[] = [
  {
    categories: ['utilities'],
    mccs: ['4900'],
    effectiveFrom: '2024-08-12',
    severity: 'exclude',
    note: 'BCA Visa/Mastercard earns 0x Reward BCA / KrisFlyer miles on utilities (MCC 4900: electricity, water, gas).',
    sourceUrl: BCA_EXCLUSION_URL,
  },
  {
    categories: ['tax'],
    mccs: ['9211', '9222', '9223', '9311', '9399', '9402', '9405'],
    effectiveFrom: '2024-08-12',
    severity: 'exclude',
    note: 'BCA Visa/Mastercard earns 0x Reward BCA / KrisFlyer miles on government, tax, immigration, BPJS, court, and postal payments (MCC 9211–9405).',
    sourceUrl: BCA_EXCLUSION_URL,
  },
  {
    categories: ['insurance'],
    merchants: ['prudential'],
    effectiveFrom: '2025-09-23',
    severity: 'exclude',
    note: 'BCA Visa/Mastercard earns 0x Reward BCA / KrisFlyer miles on Prudential insurance payments (effective 2025-09-23; BCA Card, JCB Black, UnionPay & Amex Platinum still earn).',
    sourceUrl: BCA_EXCLUSION_URL,
  },
  {
    merchants: ['qris'],
    severity: 'exclude',
    note: 'QRIS transactions paid via BCA Credit Card (KKI) in myBCA do not earn Reward BCA / miles.',
    sourceUrl: BCA_EXCLUSION_URL,
  },
];

export const UTILITIES_EXCLUSION = (issuer: string, sourceUrl: string): EarnExclusionRule => ({
  categories: ['utilities'],
  mccs: ['4900'],
  severity: 'exclude',
  note: `${issuer} excludes utility bill payments (MCC 4900) from base points/miles earning.`,
  sourceUrl,
});

export const TAX_GOVT_EXCLUSION = (issuer: string, sourceUrl: string): EarnExclusionRule => ({
  categories: ['tax'],
  mccs: ['9311', '9399'],
  severity: 'exclude',
  note: `${issuer} excludes tax and government service payments (MCC 9311/9399) from points/miles earning.`,
  sourceUrl,
});

export const DBS_EEA_EXCLUSION: EarnExclusionRule = {
  regions: ['EU', 'EEA'],
  severity: 'exclude',
  note: 'Digibank Travel Visa Signature excludes European Economic Area (EEA/UK) transactions from earning Digibank Mileage.',
  sourceUrl:
    'https://www.dbs.id/digibank/id/id/kartu/kartu-digibank/digibank-travel-visa-signature',
};

export const OCBC_ADS_CAVEAT: EarnExclusionRule = {
  categories: ['ads'],
  merchants: ['meta ads', 'facebook ads'],
  severity: 'warn',
  note: 'Verify OCBC 90°N T&C for digital ad spend (MCC 7311 / bill-pay conduits may be excluded from Travel Miles).',
  sourceUrl: 'https://www.ocbc.id/id/individu/kartu-kredit/ocbc-90n',
};

const MANDIRI_URL = 'https://www.mandirikartukredit.com/';
const UOB_URL = 'https://www.uob.co.id/personal/kartu-kredit';
const DANAMON_URL = 'https://www.danamon.co.id/id/Personal/Kartu-Kredit';
const OCBC_90N_URL = 'https://www.ocbc.id/id/individu/kartu-kredit/ocbc-90n';

export const MANDIRI_EXCLUSIONS: EarnExclusionRule[] = [
  UTILITIES_EXCLUSION('Mandiri', MANDIRI_URL),
  TAX_GOVT_EXCLUSION('Mandiri', MANDIRI_URL),
  {
    merchants: ['paper.id', 'paperid', 'onlinepajak'],
    severity: 'exclude',
    note: 'Bank Mandiri excludes business invoicing & online tax platforms (Paper.id, OnlinePajak) from Livin Poin.',
    sourceUrl: MANDIRI_URL,
  },
  {
    merchants: ['cicilan', 'installment', 'power installment', 'power buy'],
    severity: 'exclude',
    note: 'Bank Mandiri excludes/reverses Livin Poin on retail spend converted to installments (Power Installment / Power Buy).',
    sourceUrl: MANDIRI_URL,
  },
  {
    merchants: ['qris'],
    severity: 'warn',
    note: "QRIS Livin' funded by Mandiri Credit Card earns a heavily reduced rate (1 Livin'poin per Rp100.000).",
    sourceUrl: MANDIRI_URL,
  },
  {
    categories: ['insurance'],
    merchants: ['axa'],
    severity: 'warn',
    note: "AXA / Power Bills insurance earns a heavily reduced rate (1 Livin'poin per Rp100.000) on Mandiri Credit Cards.",
    sourceUrl: MANDIRI_URL,
  },
];

export const UOB_EXCLUSIONS: EarnExclusionRule[] = [
  {
    categories: ['utilities'],
    mccs: ['4900'],
    severity: 'exclude',
    note: 'UOB Indonesia excludes utility payments (MCC 4900: electricity, water, gas, Telkom, XL) from UOB Points / Miles.',
    sourceUrl: UOB_URL,
  },
  {
    categories: ['tax'],
    mccs: ['9211', '9222', '9311', '9399'],
    severity: 'exclude',
    note: 'UOB Indonesia excludes tax, government, immigration, and BPJS payments (MCC 9211–9399) from UOB Points / Miles.',
    sourceUrl: UOB_URL,
  },
  {
    merchants: ['cicilan', 'installment', 'payanything'],
    severity: 'exclude',
    note: 'UOB Indonesia excludes installment conversions and UOB PayAnything from earning UOB Points / Miles.',
    sourceUrl: UOB_URL,
  },
];

export const DANAMON_EXCLUSIONS: EarnExclusionRule[] = [
  UTILITIES_EXCLUSION('Danamon', DANAMON_URL),
  TAX_GOVT_EXCLUSION('Danamon', DANAMON_URL),
  {
    categories: ['insurance'],
    severity: 'exclude',
    note: 'Bank Danamon excludes insurance payments from earning D-Point.',
    sourceUrl: DANAMON_URL,
  },
  {
    merchants: ['qris'],
    severity: 'exclude',
    note: 'Bank Danamon excludes QRIS transactions from earning D-Point.',
    sourceUrl: DANAMON_URL,
  },
  {
    merchants: ['cicilan', 'installment', 'my own installment'],
    severity: 'exclude',
    note: 'Bank Danamon excludes transactions converted to installments (My Own Installment) from D-Point.',
    sourceUrl: DANAMON_URL,
  },
];

export const OCBC_90N_EXCLUSIONS: EarnExclusionRule[] = [
  UTILITIES_EXCLUSION('OCBC', OCBC_90N_URL),
  TAX_GOVT_EXCLUSION('OCBC', OCBC_90N_URL),
  {
    merchants: ['cicilan', 'installment'],
    severity: 'exclude',
    note: 'OCBC 90°N excludes/reverses Travel Miles on retail transactions converted to installments.',
    sourceUrl: OCBC_90N_URL,
  },
  OCBC_ADS_CAVEAT,
];

const CIMB_URL = 'https://www.cimbniaga.co.id/id/personal/kartu-kredit';

/**
 * Official CIMB Niaga credit card exclusions (Poin Xtra / ALL Reward Points).
 * Utilities, taxes/government, and insurance still earn base points, though
 * individual promo campaigns may exclude them from campaign spend targets.
 */
export const CIMB_NIAGA_EXCLUSIONS: EarnExclusionRule[] = [
  {
    merchants: ['qris'],
    severity: 'exclude',
    note: 'CIMB Niaga excludes QRIS transactions funded by Credit Card (via OCTO) from earning Poin Xtra / ALL Reward Points.',
    sourceUrl: CIMB_URL,
  },
  {
    merchants: ['paper.id', 'paperid'],
    severity: 'exclude',
    note: 'CIMB Niaga excludes business invoice platforms (such as Paper.id) from earning Poin Xtra / ALL Reward Points.',
    sourceUrl: CIMB_URL,
  },
  {
    merchants: ['cicilan', 'installment'],
    severity: 'exclude',
    note: 'CIMB Niaga excludes retail transactions converted into monthly installments (cicilan) from earning points.',
    sourceUrl: CIMB_URL,
  },
];
