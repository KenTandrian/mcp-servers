# `@kentandrian/indonesia-mcp`

**One zero-config MCP server for living in Indonesia** — available as a **Remote Streamable HTTP MCP** (1 URL, zero install) or local stdio CLI.

## Included Modules (21 Tools)

| Module | What it provides | Tools |
| --- | --- | --- |
| `transit` | Live KA Bandara (Basoetta & YIA), Whoosh KCIC, MRT Jakarta, LRT Jakarta schedules, fares & seats | 3 |
| `weather` | Official BMKG weather forecasts, earthquake alerts, and Indonesian region codes | 4 |
| `finance` | Bank Indonesia official IDR exchange rates (Kurs Transaksi) and live IDR crypto prices | 3 |
| `news` | Latest & searchable Indonesian news from CNBC Indonesia, Antara, and Tempo | 3 |
| `tokopedia` | Tokopedia product search, shops, reviews, and categories *(unofficial)* | 8 |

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
