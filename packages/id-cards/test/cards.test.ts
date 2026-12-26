import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compareCardsForSpend } from '../src/calculator.js';
import { CARDS, findCards } from '../src/data/cards.js';
import { parseLatestBiMidRate } from '../src/fx.js';
import {
  interleavePromos,
  parseBcaPromos,
  parseCimbPromos,
  parseMandiriPromos,
} from '../src/promos/index.js';

describe('id-cards dataset & search', () => {
  it('contains both credit and debit cards with verification metadata', () => {
    const credit = CARDS.filter((c) => c.cardType === 'credit');
    const debit = CARDS.filter((c) => c.cardType === 'debit');
    assert.ok(credit.length >= 10);
    assert.ok(debit.length >= 5);
    for (const c of CARDS) {
      assert.ok(c.sourceUrl.startsWith('https://'));
      assert.match(c.lastVerifiedAt, /^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('resolves aliases for credit and debit cards', () => {
    assert.equal(findCards('Poket Valas')[0]?.id, 'bca-poket-valas');
    assert.equal(findCards('UOB PRIVI Miles')[0]?.id, 'uob-privi-miles');
    assert.equal(findCards('Garuda bluDebit')[0]?.id, 'garuda-bludebit');
  });

  it('applies UOB Zenith Jan 9, 2026 devaluation (Rp7,500 -> Rp8,805/mile flat)', () => {
    const pre = compareCardsForSpend({
      amount: 8_805_000,
      currency: 'IDR',
      category: 'general',
      spendDate: '2026-01-08',
      ownedCards: ['UOB Zenith'],
    }).rows[0];
    const post = compareCardsForSpend({
      amount: 8_805_000,
      currency: 'IDR',
      category: 'general',
      spendDate: '2026-01-09',
      ownedCards: ['UOB Zenith'],
    }).rows[0];
    assert.ok(pre && post);
    assert.equal(Math.round(pre.milesEarned ?? 0), 1174);
    assert.equal(Math.round(post.milesEarned ?? 0), 1000);
  });
});

describe('compareCardsForSpend', () => {
  it('ranks UOB PRIVI Miles top for SGD spend due to Rp4.500/mile ASEAN earn rate', () => {
    const res = compareCardsForSpend({
      amount: 1000,
      currency: 'SGD',
      ownedCards: ['UOB PRIVI Miles', 'BCA Poket Valas', 'OCBC 90N'],
    });
    assert.equal(res.rows[0]?.card.id, 'uob-privi-miles');
    assert.ok((res.rows[0]?.netValueIdr ?? 0) > 0);
  });

  it('ranks 0%-FX Poket Valas above mid-tier credit cards for JPY spend where FX markup exceeds miles', () => {
    const res = compareCardsForSpend({
      amount: 50_000,
      currency: 'JPY',
      ownedCards: ['BCA Poket Valas', 'BCA KrisFlyer Signature', 'OCBC 90N'],
    });
    assert.equal(res.rows[0]?.card.id, 'bca-poket-valas');
    assert.equal(res.rows[0]?.fxMarkupCostIdr, 0);
    assert.equal(res.rows[0]?.usedMultiCurrencyWallet, true);
  });

  it('applies supermarket cashback category rate for BCA Everyday domestic spend', () => {
    const res = compareCardsForSpend({
      amount: 1_000_000,
      currency: 'IDR',
      category: 'supermarket',
      ownedCards: ['BCA Everyday', 'BCA KrisFlyer Signature'],
    });
    assert.equal(res.rows[0]?.card.id, 'bca-everyday');
    assert.equal(res.rows[0]?.rewardsValueIdr, 50_000);
  });

  it('parses Bank Indonesia per-unit mid rate correctly (including 100-unit JPY)', () => {
    const xml =
      '<DataSet><diffgr:diffgram><NewDataSet>' +
      '<Table><mts_subkurslokal>JPY</mts_subkurslokal><nil_subkurslokal>100</nil_subkurslokal>' +
      '<beli_subkurslokal>10500</beli_subkurslokal><jual_subkurslokal>10700</jual_subkurslokal>' +
      '<tgl_subkurslokal>2026-12-23T00:00:00+07:00</tgl_subkurslokal></Table>' +
      '<Table><mts_subkurslokal>JPY</mts_subkurslokal><nil_subkurslokal>100</nil_subkurslokal>' +
      '<beli_subkurslokal>10600</beli_subkurslokal><jual_subkurslokal>10800</jual_subkurslokal>' +
      '<tgl_subkurslokal>2026-12-24T00:00:00+07:00</tgl_subkurslokal></Table>' +
      '</NewDataSet></diffgr:diffgram></DataSet>';
    const parsed = parseLatestBiMidRate(xml);
    assert.deepEqual(parsed, { ratePerUnit: 107, date: '2026-12-24' });
  });

  it('zeros rewards and warns on BCA Visa/MC Prudential insurance exclusion while BCA Everyday still earns', () => {
    const res = compareCardsForSpend({
      amount: 5_000_000,
      currency: 'IDR',
      category: 'insurance',
      merchant: 'Prudential',
      spendDate: '2026-12-25',
      ownedCards: ['BCA SQ Signature', 'BCA Everyday'],
    });
    const sq = res.rows.find((r) => r.card.id === 'bca-sq-signature');
    const everyday = res.rows.find((r) => r.card.id === 'bca-everyday');
    assert.equal(sq?.excluded, true);
    assert.equal(sq?.rewardsValueIdr, 0);
    assert.ok(sq?.warnings.some((w) => w.includes('2025-09-23')));
    assert.equal(everyday?.excluded, false);
    assert.ok((everyday?.rewardsValueIdr ?? 0) > 0);
  });

  it('applies dated BCA SQ devaluation on/after 2027-01-05 and warns before', () => {
    const before = compareCardsForSpend({
      amount: 14_000_000,
      currency: 'IDR',
      spendDate: '2026-12-25',
      ownedCards: ['BCA SQ Infinite'],
    });
    const after = compareCardsForSpend({
      amount: 14_000_000,
      currency: 'IDR',
      spendDate: '2027-01-05',
      ownedCards: ['BCA SQ Infinite'],
    });
    assert.equal(before.rows[0]?.milesEarned, Math.floor(14_000_000 / 10_800));
    assert.ok(before.rows[0]?.warnings.some((w) => w.includes('2027-01-05')));
    assert.equal(after.rows[0]?.milesEarned, 1_000);
    assert.equal(after.rows[0]?.warnings.length, 0);
  });

  it('excludes DBS Travel Signature in EEA when passed an EU country code like FR', () => {
    const res = compareCardsForSpend({
      amount: 500,
      currency: 'EUR',
      region: 'FR',
      ownedCards: ['Digibank Travel Visa Signature', 'UOB Zenith'],
    });
    const dbs = res.rows.find((r) => r.card.id === 'dbs-travel-signature');
    assert.equal(dbs?.excluded, true);
    assert.equal(dbs?.rewardsValueIdr, 0);
    assert.ok((dbs?.netValueIdr ?? 0) < 0);
  });

  it('acceptance #1: BCA SQ Visa Signature gets 0 on Prudential while BCA JCB Black & CIMB World ALL Accor earn', () => {
    const res = compareCardsForSpend({
      amount: 5_000_000,
      currency: 'IDR',
      category: 'insurance',
      merchant: 'Prudential',
      spendDate: '2026-12-25',
      ownedCards: ['BCA SQ Signature', 'BCA JCB Black', 'CIMB World ALL Accor'],
    });
    const sq = res.rows.find((r) => r.card.id === 'bca-sq-signature');
    const jcb = res.rows.find((r) => r.card.id === 'bca-jcb-black');
    const cimb = res.rows.find((r) => r.card.id === 'cimb-world-all-accor');
    assert.equal(sq?.excluded, true);
    assert.equal(sq?.rewardsValueIdr, 0);
    assert.equal(jcb?.excluded, false);
    assert.ok((jcb?.rewardsValueIdr ?? 0) > 0);
    assert.equal(cimb?.excluded, false);
    assert.ok((cimb?.rewardsValueIdr ?? 0) > 0);
  });

  it('acceptance #2: CIMB World ALL Accor beats Mandiri/DBS/OCBC on utilities where they earn 0', () => {
    const res = compareCardsForSpend({
      amount: 2_000_000,
      currency: 'IDR',
      category: 'utilities',
      ownedCards: ['CIMB World ALL Accor', 'Mandiri Signature', 'DBS Travel Signature', 'OCBC 90N'],
    });
    assert.equal(res.rows[0]?.card.id, 'cimb-world-all-accor');
    assert.ok((res.rows[0]?.rewardsValueIdr ?? 0) > 0);
    for (const id of ['mandiri-signature', 'dbs-travel-signature', 'ocbc-90n']) {
      const row = res.rows.find((r) => r.card.id === id);
      assert.equal(row?.excluded, true);
      assert.equal(row?.rewardsValueIdr, 0);
    }
  });

  it('acceptance #3: CIMB World ALL Accor values 7.5 ALL pts / Rp50k at €0.02 × live EUR/IDR on SGD Mercure APAC', () => {
    const res = compareCardsForSpend({
      amount: 1_000,
      currency: 'SGD',
      category: 'hotel',
      merchant: 'Mercure',
      region: 'APAC',
      fxRateToIdr: 14_000,
      valuationFxRates: { EUR: 19_500 },
      ownedCards: ['CIMB World ALL Accor'],
    });
    const row = res.rows[0];
    // 14,000,000 / 50,000 = 280 blocks * 7.5 = 2,100 ALL pts * €0.02 * 19,500 = Rp819,000
    assert.equal(row?.pointsEarned, 2_100);
    assert.equal(row?.rewardsValueIdr, 819_000);
    assert.equal(row?.fxMarkupCostIdr, 350_000);
    assert.equal(row?.netValueIdr, 469_000);
  });

  it('excludes Paper.id, QRIS, and cicilan on CIMB Niaga credit cards', () => {
    for (const merchant of ['Paper.id', 'QRIS', 'Cicilan 0%']) {
      const res = compareCardsForSpend({
        amount: 3_000_000,
        currency: 'IDR',
        merchant,
        ownedCards: ['CIMB World ALL Accor'],
      });
      assert.equal(res.rows[0]?.excluded, true, `Expected ${merchant} to be excluded`);
      assert.equal(res.rows[0]?.rewardsValueIdr, 0);
    }
  });

  it('excludes utilities and tax on UOB and Danamon, and excludes insurance on Danamon', () => {
    const util = compareCardsForSpend({
      amount: 2_000_000,
      currency: 'IDR',
      category: 'utilities',
      ownedCards: ['CIMB World ALL Accor', 'UOB Zenith', 'Danamon JCB Precious'],
    });
    assert.equal(util.rows[0]?.card.id, 'cimb-world-all-accor');
    assert.equal(util.rows.find((r) => r.card.id === 'uob-zenith')?.excluded, true);
    assert.equal(util.rows.find((r) => r.card.id === 'danamon-jcb-precious')?.excluded, true);

    const ins = compareCardsForSpend({
      amount: 5_000_000,
      currency: 'IDR',
      category: 'insurance',
      ownedCards: ['Danamon JCB Precious', 'CIMB World ALL Accor'],
    });
    assert.equal(ins.rows.find((r) => r.card.id === 'danamon-jcb-precious')?.excluded, true);
    assert.equal(ins.rows.find((r) => r.card.id === 'cimb-world-all-accor')?.excluded, false);
  });
});

describe('bank promo HTML parsers', () => {
  it('parses BCA promo cards from SSR HTML', () => {
    const html =
      '<div class="promo_cardPromo__info__G7JDv"><div class="mb-auto">' +
      '<h3 class="promo_cardPromo__title__bBTRL"><a href="/id/all/2026/12/23/19/Bonte-Cafe">Bonte Cafe - Instant Cashback Rp15 Ribu</a></h3>' +
      '</div><span class="promo_cardPromo__date__0zyfG"><div>Berlaku Hingga 31 Des 2026</div></span></div>';
    const promos = parseBcaPromos(html, 'fnb');
    assert.equal(promos.length, 1);
    assert.equal(promos[0]?.bank, 'BCA');
    assert.equal(promos[0]?.title, 'Bonte Cafe - Instant Cashback Rp15 Ribu');
    assert.equal(promos[0]?.validUntil, 'Berlaku Hingga 31 Des 2026');
    assert.equal(promos[0]?.url, 'https://promo.bca.co.id/id/all/2026/12/23/19/Bonte-Cafe');
  });

  it('parses Mandiri hot-offer cards without duplicating responsive desktop/mobile merchant labels', () => {
    const html =
      '<div class="col pull-down-20 hoff_item">' +
      '<a href="https://www.mandirikartukredit.com/hot-offer/promo-boga-group-hemat-20">' +
      '<span class="ribbon--tittle">Hemat </span><span class="ribbon--text">20%</span>' +
      '<h4 class="color-blue hoff_merc_title">' +
      '<b class=" d-none d-lg-block">Boga Group</b>' +
      '<b class="d-lg-none">Boga Group</b>' +
      '</h4></a></div>';
    const promos = parseMandiriPromos(html);
    assert.equal(promos.length, 1);
    assert.equal(promos[0]?.bank, 'Mandiri');
    assert.equal(promos[0]?.merchant, 'Boga Group');
    assert.equal(promos[0]?.title, 'Boga Group — Hemat 20%');
  });

  it('parses CIMB Niaga public promo JSON responses', () => {
    const payload = {
      data: [
        {
          promo_slug: 'bonus-minuman-di-starbucks',
          merchant_name: 'Starbucks',
          date_to: '2027-03-31 00:00:00',
          active: true,
          del: false,
          title_id: 'Bonus Minuman di Starbucks',
          promo_categories: [{ category_name: 'Promo Personal' }],
          promo_sub_categories: [{ sub_cat_name: 'Dining' }],
        },
        {
          promo_slug: 'inactive-promo',
          active: false,
          title_id: 'Should be skipped',
        },
      ],
    };
    const promos = parseCimbPromos(payload);
    assert.equal(promos.length, 1);
    assert.equal(promos[0]?.bank, 'CIMB Niaga');
    assert.equal(promos[0]?.title, 'Bonus Minuman di Starbucks');
    assert.equal(promos[0]?.validUntil, 'Berlaku s/d 2027-03-31');
    assert.equal(promos[0]?.category, 'Dining');
    assert.equal(
      promos[0]?.url,
      'https://www.cimbniaga.co.id/id/promotion/personal/detail/bonus-minuman-di-starbucks',
    );
  });

  it('interleaves promos across banks so small limits surface both BCA and Mandiri', () => {
    const bca = [1, 2, 3, 4].map((n) => ({
      bank: 'BCA' as const,
      title: `BCA ${n}`,
      url: `https://promo.bca.co.id/${n}`,
    }));
    const mandiri = [1, 2].map((n) => ({
      bank: 'Mandiri' as const,
      title: `Mandiri ${n}`,
      url: `https://www.mandirikartukredit.com/hot-offer/${n}`,
    }));
    const merged = interleavePromos([bca, mandiri]).slice(0, 4);
    assert.deepEqual(
      merged.map((p) => p.title),
      ['BCA 1', 'Mandiri 1', 'BCA 2', 'Mandiri 2'],
    );
  });
});
