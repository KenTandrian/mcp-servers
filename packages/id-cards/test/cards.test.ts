import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compareCardsForSpend } from '../src/calculator.js';
import { CARDS, findCards } from '../src/data/cards.js';
import { parseBcaPromos, parseMandiriPromos } from '../src/promos.js';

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

  it('parses Mandiri hot-offer cards from SSR HTML', () => {
    const html =
      '<div class="col pull-down-20 hoff_item">' +
      '<a href="https://www.mandirikartukredit.com/hot-offer/promo-boga-group-hemat-20">' +
      '<span class="ribbon--tittle">Hemat </span><span class="ribbon--text">20%</span>' +
      '<h4 class="color-blue hoff_merc_title">Boga Group</h4></a></div>';
    const promos = parseMandiriPromos(html);
    assert.equal(promos.length, 1);
    assert.equal(promos[0]?.bank, 'Mandiri');
    assert.equal(promos[0]?.title, 'Boga Group — Hemat 20%');
  });
});
