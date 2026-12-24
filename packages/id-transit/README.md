# `@kentandrian/id-transit-mcp`

Zero-config MCP server for **live Indonesian public rail schedules, fares, and seat availability**.

Built to eliminate silent timetable hallucinations (stale Gapeka blog posts & SEO articles) when AI agents plan airport transfers and rail trips.

## Covered Operators

| Operator | ID | Coverage | Data Kind |
|---|---|---|---|
| **KA Bandara Soekarno-Hatta** | `basoetta` | BST, BPR, RW, DU, SUDB (BNI City), MRI, DPB | Live departures, fares & seat counts (`airport-train.kci.id`) |
| **KA Bandara Yogyakarta** | `yia` | YK (Tugu), WT (Wates), YIA | Live departures, fares & seat counts (`airport-train.kci.id`) |
| **KA Bandara Kualanamu (Medan)** | `kualanamu` | MDN (Medan), KNM (KNO), BIJ (Binjai), KBG, BAP, BTK, ARB, LBP | Live departures, fares & seat counts (`reservation.railink.co.id`) |
| **Whoosh (KCIC)** | `whoosh` | Halim (`IDHMA`), Padalarang (`IDPGA`), Tegalluar (`IDTLA`) | Live departures, dynamic class fares & seat availability (`ticket.kcic.co.id`) |
| **MRT Jakarta** | `mrtj` | All 13 North–South stations (Lebak Bulus ↔ Bundaran HI) | Official weekday/weekend timetable (`jakartamrt.co.id`) |
| **LRT Jakarta** | `lrtj` | All 11 stations (Pegangsaan Dua ↔ Manggarai) | Live fares & inter-station travel times + 10-min headway (`lrtjakarta.co.id`) |
| **LRT Jabodebek** | `lrt_jabodebek` | All 18 stations (Bekasi & Cibubur lines, incl. Dukuh Atas ↔ Halim) | GTFS timetable & station-to-station fares via Mobility Database (`mdb-3693`) |

## Tools

- `id_transit_list_operators` — List supported operators, data freshness kind, and official portals.
- `id_transit_resolve_station` — Resolve human names/aliases (`"BNI City"`, `"Soetta"`, `"CGK"`, `"Halim"`) to canonical operator station codes.
- `id_transit_get_departures` — Fetch live departures (`train_no`, `depart`, `arrive`, `duration_min`, `fare_idr`, `seats_available`) with mandatory `fetched_at`, `timezone`, `source`, and `booking_url` metadata.

## Fail-Loud Contract

If an upstream portal is unreachable or changes schema, `id_transit_get_departures` returns an explicit `isError: true` response with the official booking URL and instructs the agent **never** to fall back to web search.

## Usage

```json
{
  "mcpServers": {
    "id-transit": {
      "command": "npx",
      "args": ["-y", "@kentandrian/id-transit-mcp"]
    }
  }
}
```

## Data Attribution

- LRT Jabodebek GTFS data: ModaHub by PetakPeta (`modahub.petakpeta.com`) and © OpenStreetMap contributors, licensed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
