# `@kentandrian/id-cards-mcp`

Zero-config MCP server for **Indonesian credit cards and travel/multi-currency debit cards**, with deterministic net-value math (`rewards − FX markup`).

## Coverage

- **13 Indonesian credit cards:** BCA KrisFlyer Infinite/Signature, BCA Mastercard World, BCA Everyday, UOB PRIVI Miles, UOB Zenith, CIMB Niaga JCB Ultimate, OCBC 90°N, Mandiri Skyz, Mandiri Visa Signature, Danamon JCB Precious, DBS Travel Visa Signature, Jenius Credit Card.
- **5 travel / multi-currency / rewards debit cards:** BCA Poket Valas (18 currencies), OCBC Global Wallet (11 currencies), Jenius m-Card (9 currencies), Garuda x bluDebit, Bank Jago Visa Debit.

## Tools

- `id_cards_list` — Filter cards by `cardType` (`credit`/`debit`), `issuer`, `network`, `rewardType`, or `multiCurrencyOnly`.
- `id_cards_get` — Full earn rates, FX markup, multi-currency wallets, annual fee, perks, and `lastVerifiedAt`.
- `id_cards_compare_spend` — Deterministically rank credit and debit cards for a specific transaction (`amount`, `currency`, `category`, optional `ownedCards`) by **net value = estimated rewards − FX markup**.
- `id_cards_search_promos` — Live promo search from `promo.bca.co.id` and `mandirikartukredit.com/hot-offer` filtered by bank, category, or merchant keyword.

## Usage

```json
{
  "mcpServers": {
    "id-cards": {
      "command": "npx",
      "args": ["-y", "@kentandrian/id-cards-mcp"]
    }
  }
}
```
