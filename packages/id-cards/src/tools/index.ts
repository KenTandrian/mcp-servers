import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { compareCardsForSpend, DEFAULT_MILE_VALUE_IDR } from '../calculator.js';
import { CARDS, findCards } from '../data/cards.js';
import { resolveFxRateToIdr } from '../fx.js';
import { searchBankPromos } from '../promos/index.js';
import type { CardProfile } from '../types.js';

function formatIdr(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(Math.round(amount)).toLocaleString('id-ID')}`;
}

function formatCardDetail(card: CardProfile): string {
  const lines: string[] = [
    `**${card.name}** (\`${card.id}\`)`,
    `Issuer: ${card.issuer} | Type: \`${card.cardType}\` | Network: ${card.network} | Reward: \`${card.rewardType}\``,
    `Program: ${card.earn.rewardProgram}`,
  ];

  if (card.earn.idrPerMileDomestic || card.earn.idrPerMileOverseas) {
    lines.push(
      `Earn rate: Domestic ${card.earn.idrPerMileDomestic ? `Rp${card.earn.idrPerMileDomestic.toLocaleString('id-ID')}/mile` : 'N/A'} | Overseas ${card.earn.idrPerMileOverseas ? `Rp${card.earn.idrPerMileOverseas.toLocaleString('id-ID')}/mile` : 'N/A'}`,
    );
  }
  if (card.earn.idrPerMileByCurrency) {
    const accel = Object.entries(card.earn.idrPerMileByCurrency)
      .map(([c, r]) => `${c}: Rp${r.toLocaleString('id-ID')}/mile`)
      .join(', ');
    lines.push(`Accelerated currencies: ${accel}`);
  }
  if (card.earn.cashbackPctDomestic !== undefined) {
    lines.push(`Cashback: ${card.earn.cashbackPctDomestic}% base`);
  }
  lines.push(
    `Estimated FX fee: ~${card.fxFeePct}%${card.multiCurrencyWallets ? ' (0% in supported wallet currencies)' : ''}`,
  );
  if (card.multiCurrencyWallets) {
    lines.push(
      `Multi-currency wallets (${card.multiCurrencyWallets.length}): ${card.multiCurrencyWallets.join(', ')}`,
    );
  }
  lines.push(
    `Annual fee: ${card.annualFeeIdr === 0 ? 'Free (Rp0)' : formatIdr(card.annualFeeIdr)} — ${card.annualFeeNote}`,
  );
  lines.push('', 'Perks:', ...card.perks.map((p) => `- ${p}`));
  lines.push('', `Notes: ${card.notes}`);
  lines.push(`Source: ${card.sourceUrl} | Last verified: ${card.lastVerifiedAt}`);
  return lines.join('\n');
}

export function registerIdCardsTools(server: McpServer): void {
  server.registerTool(
    'id_cards_list',
    {
      title: 'List Indonesian Credit & Travel Debit Cards',
      description:
        'List curated Indonesian credit cards and multi-currency/travel debit cards (BCA, Mandiri, UOB, CIMB Niaga, OCBC, Danamon, DBS, Jenius, blu, Bank Jago) with optional filters.',
      inputSchema: {
        cardType: z
          .enum(['credit', 'debit'])
          .optional()
          .describe('Filter by card type: "credit" or "debit"'),
        issuer: z
          .string()
          .optional()
          .describe(
            'Optional case-insensitive issuer filter (e.g. "BCA", "UOB", "OCBC", "Mandiri")',
          ),
        network: z
          .enum(['Visa', 'Mastercard', 'JCB', 'AMEX'])
          .optional()
          .describe('Optional card network filter'),
        rewardType: z
          .enum(['miles', 'cashback', 'points', 'fx_zero'])
          .optional()
          .describe('Optional reward focus filter'),
        multiCurrencyOnly: z
          .boolean()
          .optional()
          .describe('When true, only return multi-currency wallet debit cards'),
      },
    },
    async ({ cardType, issuer, network, rewardType, multiCurrencyOnly }) =>
      withErrorHandling(async () => {
        let list = CARDS;
        if (cardType) list = list.filter((c) => c.cardType === cardType);
        if (issuer) {
          const q = issuer.toLowerCase();
          list = list.filter((c) => c.issuer.toLowerCase().includes(q));
        }
        if (network) list = list.filter((c) => c.network === network);
        if (rewardType) list = list.filter((c) => c.rewardType === rewardType);
        if (multiCurrencyOnly) list = list.filter((c) => Boolean(c.multiCurrencyWallets?.length));

        if (list.length === 0) {
          return textResult('No Indonesian cards matched those filters.');
        }

        const lines = [`Indonesian Cards (${list.length} matched):`, ''];
        for (const c of list) {
          const fxNote = c.multiCurrencyWallets
            ? `0% FX in ${c.multiCurrencyWallets.length} wallets`
            : `~${c.fxFeePct}% FX`;
          lines.push(
            `- **${c.name}** (\`${c.id}\`) | ${c.cardType} · ${c.network} | ${fxNote} | ${c.earn.rewardProgram}`,
          );
        }
        return textResult(lines.join('\n'));
      }),
  );

  server.registerTool(
    'id_cards_get',
    {
      title: 'Get Indonesian Card Details',
      description:
        'Look up full earn rates, FX markup, multi-currency wallets, annual fee, perks, and verification date for an Indonesian credit or debit card.',
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe(
            'Card name, alias, or ID (e.g. "BCA KrisFlyer Infinite", "UOB PRIVI Miles", "Poket Valas")',
          ),
      },
    },
    async ({ query }) =>
      withErrorHandling(async () => {
        const matches = findCards(query);
        if (matches.length === 0) {
          return textResult(
            `No card matched "${query}". Call id_cards_list to see all covered Indonesian credit and debit cards.`,
          );
        }
        const best = matches[0];
        if (!best) return textResult(`No card matched "${query}".`);
        const extra =
          matches.length > 1
            ? `\n\nOther matches: ${matches
                .slice(1, 4)
                .map((m) => `${m.name} (\`${m.id}\`)`)
                .join(', ')}`
            : '';
        return textResult(`${formatCardDetail(best)}${extra}`);
      }),
  );

  server.registerTool(
    'id_cards_compare_spend',
    {
      title: 'Compare Indonesian Cards for a Spend',
      description:
        'Deterministically rank Indonesian credit cards and multi-currency debit cards for a specific transaction (amount, currency, category) by net value = estimated rewards value minus FX markup cost. Pass ownedCards to compare only cards the user already holds.',
      inputSchema: {
        amount: z
          .number()
          .positive()
          .describe(
            'Spend amount in the specified currency (e.g. 50000 for 50,000 JPY or 5000000 for Rp5M)',
          ),
        currency: z
          .string()
          .min(3)
          .max(3)
          .default('IDR')
          .describe('3-letter ISO currency code (e.g. "IDR", "JPY", "SGD", "USD", "VND", "EUR")'),
        category: z
          .enum(['general', 'dining', 'travel', 'online', 'supermarket'])
          .optional()
          .describe('Spend category (default "general")'),
        fxRateToIdr: z
          .number()
          .positive()
          .optional()
          .describe(
            'Optional exchange rate (1 unit of currency in IDR). Recommended: pass live BI Kurs for exact math.',
          ),
        mileValueIdr: z
          .number()
          .positive()
          .optional()
          .describe(
            `Estimated value per airline mile in IDR (default Rp${DEFAULT_MILE_VALUE_IDR})`,
          ),
        cardTypes: z
          .array(z.enum(['credit', 'debit']))
          .optional()
          .describe('Filter to ["credit"], ["debit"], or both (default both)'),
        ownedCards: z
          .array(z.string())
          .optional()
          .describe('Optional list of card names/IDs the user holds to compare only their wallet'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(25)
          .optional()
          .describe('Max cards to display (default 8)'),
      },
    },
    async ({
      amount,
      currency,
      category,
      fxRateToIdr,
      mileValueIdr,
      cardTypes,
      ownedCards,
      limit,
    }) =>
      withErrorHandling(async () => {
        const fx = await resolveFxRateToIdr(currency, fxRateToIdr);
        const result = compareCardsForSpend({
          amount,
          currency,
          category,
          fxRateToIdr: fx.rate,
          mileValueIdr,
          cardTypes,
          ownedCards,
        });

        if (result.rows.length === 0) {
          return textResult('No matching cards found to compare. Check ownedCards or cardTypes.');
        }

        const fxSourceTag =
          fx.source === 'bi_live'
            ? `, live BI${fx.date ? ` ${fx.date}` : ''}`
            : fx.source === 'fallback'
              ? ', fallback estimate'
              : '';

        const shown = result.rows.slice(0, limit ?? 8);
        const lines: string[] = [
          `**Spend Comparison:** ${result.amount.toLocaleString('en-US')} ${result.currency}` +
            (result.currency !== 'IDR'
              ? ` (~${formatIdr(result.amountIdr)} @ ${result.fxRateUsed.toLocaleString('id-ID', { maximumFractionDigits: 2 })} IDR/${result.currency}${fxSourceTag})`
              : ''),
          `Category: \`${result.category}\` | Mile valuation: Rp${result.mileValueIdr.toLocaleString('id-ID')}/mile`,
          'Ranking by **net value = estimated rewards − FX markup**:',
          '',
        ];

        shown.forEach((row, idx) => {
          const sign = row.netValueIdr >= 0 ? '+' : '';
          lines.push(
            `${idx + 1}. **${row.card.name}** (\`${row.card.cardType}\`) — Net **${sign}${formatIdr(row.netValueIdr)}** (${sign}${row.netReturnPct}%)`,
          );
          lines.push(
            `   Rewards: ${formatIdr(row.rewardsValueIdr)} (${row.earnExplanation}) | FX cost: ${formatIdr(row.fxMarkupCostIdr)}`,
          );
        });

        lines.push(
          '',
          '_Note: Curated card dataset (verified 2026-12-24). FX markups are estimates over mid-market rates; verify bank T&C and monthly caps before large purchases._',
        );

        return textResult(lines.join('\n'));
      }),
  );

  server.registerTool(
    'id_cards_search_promos',
    {
      title: 'Search Live Indonesian Bank Card Promos',
      description:
        'Fetch live credit/debit card promos from BCA (promo.bca.co.id), Bank Mandiri (mandirikartukredit.com/hot-offer), and CIMB Niaga (cimbniaga.co.id), optionally filtered by bank, BCA category (fnb, travel, lifestyle, shopping, ecommerce, groceries, entertainment, gadget), or keyword.',
      inputSchema: {
        bank: z
          .enum(['bca', 'mandiri', 'cimb'])
          .optional()
          .describe('Optional bank filter: "bca", "mandiri", or "cimb" (defaults to all three)'),
        category: z
          .enum([
            'fnb',
            'travel',
            'lifestyle',
            'shopping',
            'ecommerce',
            'groceries',
            'entertainment',
            'gadget',
          ])
          .optional()
          .describe('BCA promo category (default "fnb")'),
        query: z
          .string()
          .optional()
          .describe('Optional merchant or keyword filter (e.g. "Boga", "GrabFood", "Tokopedia")'),
        limit: z
          .number()
          .int()
          .min(1)
          .max(30)
          .optional()
          .describe('Maximum promos to return (default 15)'),
      },
    },
    async ({ bank, category, query, limit }) =>
      withErrorHandling(async () => {
        const { promos, warnings, fetchedAt } = await searchBankPromos({
          bank,
          category,
          query,
          limit,
        });

        const lines: string[] = [
          `**Live Indonesian Bank Card Promos**${query ? ` (query: "${query}")` : ''}`,
          `Fetched at: \`${fetchedAt}\``,
          '',
        ];

        if (promos.length === 0) {
          lines.push('No matching live promos found right now.');
        } else {
          for (const p of promos) {
            const meta = [p.validUntil, p.category ? `category: ${p.category}` : undefined]
              .filter(Boolean)
              .join(' | ');
            lines.push(`- **[${p.bank}] ${p.title}**${meta ? ` (${meta})` : ''}\n  ${p.url}`);
          }
        }

        if (warnings.length > 0) {
          lines.push('', `Warnings: ${warnings.join('; ')}`);
        }

        return textResult(lines.join('\n'));
      }),
  );
}
