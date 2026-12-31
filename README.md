# mcp-servers

[![CI](https://github.com/KenTandrian/mcp-servers/actions/workflows/ci.yml/badge.svg)](https://github.com/KenTandrian/mcp-servers/actions/workflows/ci.yml)
[![Indonesia MCP connector – tool definition quality and endpoint health on Glama](https://glama.ai/mcp/connectors/io.github.KenTandrian/indonesia-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.KenTandrian/indonesia-mcp)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)

Zero-config [Model Context Protocol](https://modelcontextprotocol.io) servers for Indonesian everyday services — weather, earthquakes, news, exchange rates, crypto prices, and e-commerce. No API keys, no accounts: add one line to your MCP client and go.

## Servers

| Package | Version | Description | Tools |
| --- | --- | --- | --- |
| [`@kentandrian/indonesia-mcp`](./packages/indonesia) | [![npm](https://img.shields.io/npm/v/@kentandrian/indonesia-mcp)](https://www.npmjs.com/package/@kentandrian/indonesia-mcp) | All-in-one Remote Streamable HTTP + stdio flagship combining all Indonesian modules | 30 |
| [`@kentandrian/bmkg-mcp`](./packages/bmkg) | [![npm](https://img.shields.io/npm/v/@kentandrian/bmkg-mcp)](https://www.npmjs.com/package/@kentandrian/bmkg-mcp) | BMKG weather forecasts, severe weather warnings, earthquake alerts, and region lookup | 5 |
| [`@kentandrian/id-cards-mcp`](./packages/id-cards) | [![npm](https://img.shields.io/npm/v/@kentandrian/id-cards-mcp)](https://www.npmjs.com/package/@kentandrian/id-cards-mcp) | Indonesian credit & multi-currency debit cards calculator + live BCA/Mandiri/CIMB promos | 4 |
| [`@kentandrian/id-news-mcp`](./packages/id-news) | [![npm](https://img.shields.io/npm/v/@kentandrian/id-news-mcp)](https://www.npmjs.com/package/@kentandrian/id-news-mcp) | Latest and searchable news from CNBC Indonesia, Antara, and Tempo | 3 |
| [`@kentandrian/id-finance-mcp`](./packages/id-finance) | [![npm](https://img.shields.io/npm/v/@kentandrian/id-finance-mcp)](https://www.npmjs.com/package/@kentandrian/id-finance-mcp) | Bank Indonesia IDR FX rates & BI-Rate, Kemenkeu Kurs Pajak & KUP Tarif Bunga, Pegadaian gold, and live IDR crypto (Indodax, Pintu) | 7 |
| [`@kentandrian/id-transit-mcp`](./packages/id-transit) | [![npm](https://img.shields.io/npm/v/@kentandrian/id-transit-mcp)](https://www.npmjs.com/package/@kentandrian/id-transit-mcp) | Live rail schedules, fares, and seat availability across 9 Indonesian rail operators | 3 |
| [`@kentandrian/tokopedia-mcp`](./packages/tokopedia) | [![npm](https://img.shields.io/npm/v/@kentandrian/tokopedia-mcp)](https://www.npmjs.com/package/@kentandrian/tokopedia-mcp) | Tokopedia product search, shops, reviews, and categories *(unofficial)* | 8 |

Each package README lists its tools and parameters.

## Quick start

### Option 1: Hosted Remote MCP (recommended — zero install, no API keys)

Add one URL to your MCP client (Claude, Cursor, Antigravity, etc.):

```json
{
  "mcpServers": {
    "indonesia": {
      "serverUrl": "https://id-mcp.kentandrian.com/mcp"
    }
  }
}
```

Covers **transit** (9 rail operators), **weather** (BMKG forecasts, warnings & earthquakes), **finance** (BI Kurs, BI-Rate, Kemenkeu Kurs Pajak & Tarif Bunga, Pegadaian gold & crypto), **news**, and **cards** (22 tools) in one server. Pass `?modules=transit,weather` to load a subset.

### Option 2: Standalone local stdio servers

Requires **Node.js 22+**. Useful if you only want a single domain or want Tokopedia search (which blocks cloud datacenter IPs):

```json
{
  "mcpServers": {
    "bmkg": { "command": "npx", "args": ["-y", "@kentandrian/bmkg-mcp"] },
    "id-news": { "command": "npx", "args": ["-y", "@kentandrian/id-news-mcp"] },
    "id-finance": { "command": "npx", "args": ["-y", "@kentandrian/id-finance-mcp"] },
    "id-transit": { "command": "npx", "args": ["-y", "@kentandrian/id-transit-mcp"] },
    "tokopedia": { "command": "npx", "args": ["-y", "@kentandrian/tokopedia-mcp"] }
  }
}
```

Then ask things like *"Next KA Bandara from BNI City to Soetta tomorrow afternoon"*, *"Any earthquakes in Indonesia today?"*, or *"What's the BI USD/IDR rate?"*

### Option 3: Portable Agent Plugins (`agent-plugins.org`)

Ready-to-load [Agent Plugins 1.1.0](https://agent-plugins.org) bundles live under [`plugins/`](./plugins):

- [`plugins/indonesia`](./plugins/indonesia) — zero-install remote Streamable HTTP plugin (`https://id-mcp.kentandrian.com/mcp`, 22 tools) + SVG/PNG icons.
- [`plugins/tokopedia`](./plugins/tokopedia) — local stdio plugin (`npx -y @kentandrian/tokopedia-mcp`) + `tokopedia-shopping` product-vetting skill.

## Design

- **LLM-friendly output** — concise, bounded text responses with clear tool and parameter descriptions.
- **Resilient upstreams** — shared [`@kentandrian/mcp-core`](./packages/core) provides timeouts, retry with exponential backoff (honoring `Retry-After`), and TTL caching.
- **Tested against reality** — unit tests for parsers and formatters, plus live stdio smoke tests that exercise every tool against the real upstream.
- **Supply-chain hygiene** — releases are built in GitHub Actions, published via npm Trusted Publishing with provenance, and gated behind maintainer 2FA approval.

> [!WARNING]
> `tokopedia-mcp` is **unofficial** and not affiliated with Tokopedia. It uses an undocumented web gateway that may change or break without notice. Use it responsibly and in accordance with Tokopedia's terms of service.

## Development

```bash
pnpm install
pnpm lint
pnpm build
pnpm typecheck
pnpm test:unit
pnpm test:smoke   # live upstream calls
```

```
packages/
  core/         shared HTTP, cache, and MCP helpers (@kentandrian/mcp-core)
  indonesia/    unified Remote Streamable HTTP + stdio flagship
  bmkg/         weather, earthquakes, regions
  id-cards/     credit & multi-currency debit cards calculator
  id-news/      news RSS digest
  id-finance/   exchange rates and crypto prices
  id-transit/   live rail schedules, fares, and seat availability
  tokopedia/    e-commerce search (unofficial)
plugins/
  indonesia/    Agent Plugins 1.1.0 remote HTTP bundle
  tokopedia/    Agent Plugins 1.1.0 stdio bundle + shopping skill
```

### Releasing

Packages are versioned independently (no lockstep repo tags):

1. Bump `version` in each changed `package.json` and its matching `server.json` (CI fails on mismatch), then push to `main`.
2. Trigger the **Release** workflow via `workflow_dispatch` (or push a `release/*` tag) — it builds, tests, and stages only unpublished package versions on npm via Trusted Publishing (OIDC).
3. Approve the staged release with 2FA (`npm stage approve <id>`).
4. Trigger the **Publish to MCP Registry** workflow via `workflow_dispatch` to sync new versions to the official MCP Registry.

## License

[MIT](./LICENSE) © Kenrick Tandrian
