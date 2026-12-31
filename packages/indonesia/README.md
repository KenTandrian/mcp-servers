# `@kentandrian/indonesia-mcp`

[![Indonesia MCP connector – tool definition quality and endpoint health on Glama](https://glama.ai/mcp/connectors/io.github.KenTandrian/indonesia-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.KenTandrian/indonesia-mcp)

**Make your AI actually useful in Indonesia.** One zero-config MCP server — available as a hosted **Remote Streamable HTTP MCP** (`https://id-mcp.kentandrian.com/mcp`) or local stdio CLI.

## Included Modules (30 Tools Total — 22 Default Remote)

| Module | What it provides | Tools |
| --- | --- | --- |
| `transit` | 9 live rail operators: KA Bandara (CGK, YIA, KNO), Whoosh KCIC, KRL Jabodetabek, MRT & LRT Jakarta, LRT Jabodebek, LRT Palembang | 3 |
| `weather` | Official BMKG 3-day weather forecasts (1-step city or ADM4 lookup), severe weather warnings, earthquake alerts, and region lookup | 5 |
| `finance` | Bank Indonesia official IDR FX rates (Kurs Transaksi) & BI-Rate, Kemenkeu weekly Kurs Pajak & monthly KUP Tarif Bunga, Pegadaian Tabungan Emas gold prices, and live IDR crypto prices (Indodax & Pintu) | 7 |
| `news` | Latest & searchable Indonesian news from CNBC Indonesia, Antara, and Tempo | 3 |
| `cards` | 21 Indonesian credit & multi-currency debit cards — live BI FX vs. rewards calculator, bank exclusions, dated devaluations & live BCA/Mandiri/CIMB promos | 4 |
| `tokopedia` | Tokopedia product search, shops, reviews, and categories *(local stdio or `?modules=...,tokopedia`)* | 8 |

## Quick Start (Remote MCP — Streamable HTTP)

Point your MCP client at your deployed `/mcp` endpoint (no Node.js, no `npx`, no API keys):

```json
{
  "mcpServers": {
    "indonesia": {
      "serverUrl": "https://id-mcp.kentandrian.com/mcp"
    }
  }
}
```

### Filter Modules (Optional)

Pass `?modules=` to load only the toolsets you want (smaller context window):

```text
https://id-mcp.kentandrian.com/mcp?modules=transit,weather,finance,news
```

## Local Stdio CLI

```json
{
  "mcpServers": {
    "indonesia": {
      "command": "npx",
      "args": ["-y", "@kentandrian/indonesia-mcp", "--modules=transit,weather,finance,news"]
    }
  }
}
```

## Self-Hosting / Vercel

Deploy `packages/indonesia` as a Vercel project (configured in `vercel.json` with `regions: ["sin1"]` for low latency to Jakarta upstreams), or run locally over HTTP:

```bash
pnpm --filter @kentandrian/indonesia-mcp start:http
# Listening on http://127.0.0.1:3000/mcp
```
