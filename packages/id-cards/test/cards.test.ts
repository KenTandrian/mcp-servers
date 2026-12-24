import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { compareCardsForSpend } from '../src/calculator.js';
import { CARDS, findCards } from '../src/data/cards.js';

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
