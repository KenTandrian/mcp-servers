import { DEFAULT_USER_AGENT, fetchWithRetry, parseHtml, TtlCache } from '@kentandrian/mcp-core';
import { OPERATORS } from '../stations.js';
import type { Departure, DepartureResult, Station } from '../types.js';

const LRTJ_SCHEDULE_URL = 'https://www.lrtjakarta.co.id/jadwal.html';
const lrtjCache = new TtlCache(15 * 60_000);

interface LrtjRelation {
  code: string;
  name: string;
  price?: string;
  travel_time?: number;
}

interface LrtjStationRow {
  code: string;
  name: string;
  updated_at?: string;
  relations?: LrtjRelation[];
}

export function extractLrtjStations(html: string): LrtjStationRow[] {
  const nextData = parseHtml(html).querySelector('script#__NEXT_DATA__')?.textContent;
  if (!nextData) {
    throw new Error('Could not locate __NEXT_DATA__ on LRT Jakarta schedule page.');
  }
  const parsed = JSON.parse(nextData) as {
    props?: { pageProps?: { stations?: LrtjStationRow[] } };
  };
  const stations = parsed.props?.pageProps?.stations ?? [];
  if (stations.length === 0) {
    throw new Error('LRT Jakarta __NEXT_DATA__ contained no stations.');
  }
  return stations;
}

async function fetchLrtjStations(): Promise<LrtjStationRow[]> {
  const cached = lrtjCache.get<LrtjStationRow[]>('stations');
  if (cached) return cached;

  const res = await fetchWithRetry(
    LRTJ_SCHEDULE_URL,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'LRT Jakarta schedule page' },
  );

  const stations = extractLrtjStations(await res.text());
  lrtjCache.set('stations', stations);
  return stations;
}

export async function getLrtjDepartures(
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const stations = await fetchLrtjStations();
  const originRow = stations.find((s) => s.code === origin.code);
  const rel = originRow?.relations?.find((r) => r.code === destination.code);

  if (!originRow || !rel) {
    throw new Error(
      `LRT Jakarta route ${origin.code} -> ${destination.code} was not found in live station data.`,
    );
  }

  const fareIdr = rel.price ? Math.round(Number(rel.price)) : 5000;
  const durationMin = typeof rel.travel_time === 'number' ? rel.travel_time : undefined;

  // LRT Jakarta operates on a uniform 10-minute headway from 05:30 to 23:00 WIB.
  const departures: Departure[] = [];
  for (let min = 5 * 60 + 30; min <= 23 * 60; min += 10) {
    const dh = String(Math.floor(min / 60)).padStart(2, '0');
    const dm = String(min % 60).padStart(2, '0');
    let arrive: string | undefined;
    if (durationMin !== undefined) {
      const arrMin = min + durationMin;
      const ah = String(Math.floor(arrMin / 60) % 24).padStart(2, '0');
      const am = String(arrMin % 60).padStart(2, '0');
      arrive = `${ah}:${am}`;
    }
    departures.push({
      trainName: 'LRT Jakarta',
      depart: `${dh}:${dm}`,
      arrive,
      durationMin,
      fareIdr,
    });
  }

  return {
    operator: OPERATORS.lrtj,
    origin,
    destination,
    date,
    timezone: 'Asia/Jakarta',
    fetchedAt: new Date().toISOString(),
    departures,
    note: `Fare (Rp${fareIdr.toLocaleString('id-ID')}) and travel time (${durationMin ?? '?'} min) fetched live from lrtjakarta.co.id. Departures reflect LRT Jakarta's 10-minute headway (05:30–23:00 WIB).`,
  };
}
