import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  compareCardsForSpend,
  DEFAULT_MILE_VALUE_IDR,
  resolveEarnSchedule,
  todayJakarta,
} from '../calculator.ts';
import { CARDS, findCards } from '../data/cards.ts';
import { resolveFxRateToIdr } from '../fx.ts';
import { searchBankPromos } from '../promos/index.ts';
import type { CardProfile, EarnRateSpec } from '../types.ts';

const SPEND_CATEGORIES = [
  'general',
  'dining',
  'travel',
  'online',
  'supermarket',
  'utilities',
  'tax',
  'insurance',
  'hotel',
  'airfare',
  'ads',
] as const;

function formatIdr(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}Rp${Math.abs(Math.round(amount)).toLocaleString('id-ID')}`;
}

function formatEarnSummary(spec: EarnRateSpec): string {
  const parts: string[] = [];
  if (spec.idrPerMileDomestic || spec.idrPerMileOverseas) {
    parts.push(
      `Domestic ${spec.idrPerMileDomestic ? `Rp${spec.idrPerMileDomestic.toLocaleString('id-ID')}/mile` : 'N/A'} | Overseas ${spec.idrPerMileOverseas ? `Rp${spec.idrPerMileOverseas.toLocaleString('id-ID')}/mile` : 'N/A'}`,
    );
  }
  if (spec.pointsPerBlockDomestic || spec.pointsPerBlockOverseas) {
    const fmt = (b?: { points: number; perIdr: number; unitLabel?: string }) =>
      b ? `${b.points} ${b.unitLabel ?? 'pts'}/Rp${b.perIdr.toLocaleString('id-ID')}` : 'N/A';
    parts.push(
      `Domestic ${fmt(spec.pointsPerBlockDomestic)} | Overseas ${fmt(spec.pointsPerBlockOverseas)}`,
    );
  }
  if (spec.cashbackPctDomestic !== undefined) {
    parts.push(`${spec.cashbackPctDomestic}% base cashback`);
  }
  return parts.join('; ') || 'No direct spend rewards';
}

function formatCardDetail(card: CardProfile): string {
  const today = todayJakarta();
  const { active } = resolveEarnSchedule(card.earn, today);

  const lines: string[] = [
    `**${card.name}** (\`${card.id}\`)`,
    `Issuer: ${card.issuer} | Type: \`${card.cardType}\` | Network: ${card.network} | Reward: \`${card.rewardType}\``,
    `Program: ${card.rewardProgram}`,
  ];

  if (card.rewardValuation.type === 'fixed_currency') {
    lines.push(
      `Reward valuation: Fixed ${card.rewardValuation.currency} ${card.rewardValuation.valuePerPoint}/pt (valued via live BI ${card.rewardValuation.currency}/IDR rate)`,
    );
  } else if (card.rewardValuation.type === 'miles') {
    lines.push(
      `Reward valuation: Airline miles (default Rp${card.rewardValuation.defaultValueIdr.toLocaleString('id-ID')}/mile, overridable)`,
    );
  }

  lines.push(`Active earn rate (${today}): ${formatEarnSummary(active)}`);

  if (card.earn.length > 1) {
    lines.push('Dated earn schedule:');
    for (const entry of card.earn) {
      const period = entry.effectiveFrom
        ? entry.effectiveTo
          ? `${entry.effectiveFrom} to ${entry.effectiveTo}`
          : `From ${entry.effectiveFrom}`
        : 'Baseline';
      const note = entry.changeNote ? ` — ${entry.changeNote}` : '';
      lines.push(`- **${period}**: ${formatEarnSummary(entry)}${note}`);
    }
  }

  if (active.idrPerMileByCurrency) {
    const accel = Object.entries(active.idrPerMileByCurrency)
      .map(([c, r]) => `${c}: Rp${r.toLocaleString('id-ID')}/mile`)
      .join(', ');
    lines.push(`Accelerated currencies: ${accel}`);
  }

  if (active.bonuses && active.bonuses.length > 0) {
    lines.push('Bonus multipliers:');
    for (const b of active.bonuses) {
      const rate = b.pointsPerBlock
        ? `${b.pointsPerBlock.points} ${b.pointsPerBlock.unitLabel ?? 'pts'}/Rp${b.pointsPerBlock.perIdr.toLocaleString('id-ID')}`
        : b.idrPerMile
          ? `Rp${b.idrPerMile.toLocaleString('id-ID')}/mile`
          : b.cashbackPct
            ? `${b.cashbackPct}% cashback`
            : 'Bonus';
      lines.push(`- ${rate}${b.note ? ` — ${b.note}` : ''}`);
    }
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

  if (card.exclusions && card.exclusions.length > 0) {
    lines.push('', 'Exclusions & caveats:');
    for (const ex of card.exclusions) {
      const tags = [
        ex.effectiveFrom ? `from ${ex.effectiveFrom}` : undefined,
        ex.mccs?.length ? `MCC ${ex.mccs.join(', ')}` : undefined,
        ex.severity === 'warn' ? 'caveat' : '0x',
      ]
        .filter(Boolean)
        .join(' | ');
      lines.push(`- [${tags}] ${ex.note}`);
    }
  }

  lines.push('', 'Perks:', ...card.perks.map((p) => `- ${p}`));
  lines.push('', `Notes: ${card.notes}`);
  lines.push(`Source: ${card.sourceUrl} | Last verified: ${card.lastVerifiedAt}`);
  return lines.join('\n');
}

const READ_ONLY_LOCAL = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const READ_ONLY_REMOTE = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export function registerIdCardsTools(server: McpServer): void {
  server.registerTool(
    'id_cards_list',
    {
      title: 'List Indonesian Credit & Travel Debit Cards',
      description:
        'List curated Indonesian credit cards and multi-currency/travel debit cards (BCA, Mandiri, UOB, CIMB Niaga, OCBC, Danamon, DBS, Jenius, blu, Bank Jago) with optional filters. Returns card IDs, type, network, FX fee summary, and reward program. Use `id_cards_get` for full earn rates/exclusions or `id_cards_compare_spend` to rank cards for a specific purchase.',
      annotations: READ_ONLY_LOCAL,
      inputSchema: {
        cardType: z
          .enum(['credit', 'debit'])
          .optional()
          .describe('Filter by card type: "credit" or "debit"'),
        issuer: z
          .string()
          .optional()
          .describe(
            'Optional case-insensitive issuer filter (e.g. "BCA", "UOB", "OCBC", "Mandiri", "CIMB")',
          ),
        network: z
          .enum(['Visa', 'Mastercard', 'JCB', 'AMEX', 'BCA Card'])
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
            `- **${c.name}** (\`${c.id}\`) | ${c.cardType} · ${c.network} | ${fxNote} | ${c.rewardProgram}`,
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
        'Look up full earn rates (including dated devaluations/schedules), reward valuation, exclusions/MCC caveats, FX markup, multi-currency wallets, annual fee, and perks for one Indonesian credit or debit card. Use `id_cards_list` to browse available cards or `id_cards_compare_spend` to rank multiple cards for a transaction.',
      annotations: READ_ONLY_LOCAL,
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe(
            'Card name, alias, or ID (e.g. "BCA KrisFlyer Signature", "CIMB World ALL Accor", "Poket Valas")',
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
        'Deterministically rank Indonesian credit cards and multi-currency debit cards for a specific transaction (amount, currency, category, optional merchant/region/spendDate) by net value = estimated rewards value minus FX markup cost, applying live Bank Indonesia FX rates, fixed-currency hotel valuations, dated earn schedules, and bank exclusions.',
      annotations: READ_ONLY_REMOTE,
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
          .enum(SPEND_CATEGORIES)
          .optional()
          .describe('Spend category (default "general")'),
        merchant: z
          .string()
          .optional()
          .describe(
            'Optional merchant or brand hint for exclusions/bonuses (e.g. "Prudential", "Accor", "Mercure", "Marriott", "Meta Ads")',
          ),
        region: z
          .string()
          .optional()
          .describe('Optional ISO country or region code (e.g. "ID", "SG", "FR", "EU", "APAC")'),
        spendDate: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'spendDate must be YYYY-MM-DD')
          .optional()
          .describe(
            'Optional transaction date (YYYY-MM-DD, defaults to today WIB) for dated earn rates and upcoming devaluations.',
          ),
        fxRateToIdr: z
          .number()
          .positive()
          .optional()
          .describe(
            'Optional explicit exchange rate (1 unit of currency in IDR). Defaults to live Bank Indonesia Kurs Transaksi.',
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
          .describe(
            'Optional filter: ["credit"], ["debit"], or ["credit", "debit"] (default: both).',
          ),
        ownedCards: z
          .array(z.string())
          .optional()
          .describe(
            'Optional list of card names or IDs the user holds (e.g. ["BCA KrisFlyer Signature", "UOB PRIVI Miles", "Poket Valas"]) to rank only their wallet.',
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(25)
          .optional()
          .describe('Maximum number of ranked cards to display, 1–25 (default: 8).'),
      },
    },
    async ({
      amount,
      currency,
      category,
      merchant,
      region,
      spendDate,
      fxRateToIdr,
      mileValueIdr,
      cardTypes,
      ownedCards,
      limit,
    }) =>
      withErrorHandling(async () => {
        const [fx, eurFx, usdFx] = await Promise.all([
          resolveFxRateToIdr(currency, fxRateToIdr),
          resolveFxRateToIdr('EUR').catch(() => undefined),
          resolveFxRateToIdr('USD').catch(() => undefined),
        ]);

        const valuationFxRates: Record<string, number> = {};
        if (eurFx) valuationFxRates.EUR = eurFx.rate;
        if (usdFx) valuationFxRates.USD = usdFx.rate;

        const result = compareCardsForSpend({
          amount,
          currency,
          category,
          merchant,
          region,
          spendDate,
          fxRateToIdr: fx.rate,
          valuationFxRates,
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

        const metaParts = [
          `Category: \`${result.category}\``,
          result.merchant ? `Merchant: \`${result.merchant}\`` : undefined,
          result.region ? `Region: \`${result.region}\`` : undefined,
          `Date: \`${result.spendDate}\``,
          `Mile valuation: Rp${result.mileValueIdr.toLocaleString('id-ID')}/mile`,
        ].filter(Boolean);

        const shown = result.rows.slice(0, limit ?? 8);
        const lines: string[] = [
          `**Spend Comparison:** ${result.amount.toLocaleString('en-US')} ${result.currency}` +
            (result.currency !== 'IDR'
              ? ` (~${formatIdr(result.amountIdr)} @ ${result.fxRateUsed.toLocaleString('id-ID', { maximumFractionDigits: 2 })} IDR/${result.currency}${fxSourceTag})`
              : ''),
          metaParts.join(' | '),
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
          for (const w of row.warnings) {
            lines.push(`   - Warning: ${w}`);
          }
        });

        lines.push(
          '',
          '_Note: Curated card dataset (verified 2026-12-25). FX markups are estimates over mid-market rates; verify bank T&C and monthly caps before large purchases._',
        );

        return textResult(lines.join('\n'));
      }),
  );

  server.registerTool(
    'id_cards_search_promos',
    {
      title: 'Search Live Indonesian Bank Card Promos',
      description:
        'Fetch live credit/debit card promos from BCA (promo.bca.co.id), Bank Mandiri (mandirikartukredit.com/hot-offer), and CIMB Niaga (cimbniaga.co.id). Returns promo titles, bank, validity dates, and official URLs, optionally filtered by bank, BCA category, or merchant keyword. Use `id_cards_compare_spend` for base earn-rate vs. FX math.',
      annotations: READ_ONLY_REMOTE,
      inputSchema: {
        bank: z
          .enum(['bca', 'mandiri', 'cimb'])
          .optional()
          .describe('Optional bank filter: "bca", "mandiri", or "cimb" (defaults to all three).'),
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
          .describe(
            'BCA promo category (default: "fnb"). Applies only to BCA; ignored for Mandiri and CIMB.',
          ),
        query: z
          .string()
          .optional()
          .describe(
            'Optional case-insensitive merchant or keyword filter (e.g. "Boga", "GrabFood", "Tokopedia").',
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(30)
          .optional()
          .describe('Maximum promos to return, 1–30 (default: 15).'),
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
