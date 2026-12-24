import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import { OPERATORS } from '../stations.js';
import type { Departure, DepartureResult, Station } from '../types.js';

const MRTJ_STATIONS_URL =
  'https://beweb-dev.jakartamrt.co.id/middleware/api/datum?filters[field][slug]=stasiun&locale=id';

const stationDataCache = new TtlCache(15 * 60_000);

interface MrtjScheduleObject {
  weekdaysEnd?: string;
  weekendsEnd?: string;
  weekdaysStart?: string;
  weekendsStart?: string;
}

interface MrtjStationDatum {
  id: number;
  name: string;
  object?: {
    schedule?: MrtjScheduleObject;
  };
}

interface MrtjDatumResponse {
  data?: MrtjStationDatum[];
}

export function isWeekendJakarta(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return utcDay === 0 || utcDay === 6;
}

export function parseSemicolonTimes(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(';')
    .map((s) => s.trim())
    .filter((s) => /^\d{2}:\d{2}(:\d{2})?$/.test(s))
    .map((s) => s.slice(0, 5));
}

async function fetchMrtjStations(): Promise<MrtjStationDatum[]> {
  const cached = stationDataCache.get<MrtjStationDatum[]>('stations');
  if (cached) return cached;

  const res = await fetchWithRetry(
    MRTJ_STATIONS_URL,
    {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/json',
        'X-Platform': 'mrt',
      },
    },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'MRT Jakarta stations API' },
  );

  const json = (await res.json()) as MrtjDatumResponse;
  const rows = json.data ?? [];
  if (rows.length === 0) {
    throw new Error('MRT Jakarta API returned empty station dataset.');
  }

  stationDataCache.set('stations', rows);
  return rows;
}

export async function getMrtjDepartures(
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const rows = await fetchMrtjStations();
  const originRow = rows.find((r) => r.id === origin.externalId);
  if (!originRow?.object?.schedule) {
    throw new Error(`MRT Jakarta schedule not found for station ${origin.name} (${origin.code}).`);
  }

  const goingNorth = destination.order > origin.order; // Toward Bundaran HI
  const weekend = isWeekendJakarta(date);
  const schedule = originRow.object.schedule;

  const rawTimes = goingNorth
    ? weekend
      ? schedule.weekendsEnd
      : schedule.weekdaysEnd
    : weekend
      ? schedule.weekendsStart
      : schedule.weekdaysStart;

  const times = parseSemicolonTimes(rawTimes);
  const stops = Math.abs(destination.order - origin.order);
  const estDurationMin = Math.max(2, Math.round(stops * 2.5));
  const directionLabel = goingNorth ? 'Toward Bundaran HI' : 'Toward Lebak Bulus';

  const departures: Departure[] = times.map((depart) => {
    const [h, m] = depart.split(':').map(Number);
    const totalMin = h * 60 + m + estDurationMin;
    const ah = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
    const am = String(totalMin % 60).padStart(2, '0');
    return {
      trainName: `MRT Ratangga (${directionLabel})`,
      depart,
      arrive: `${ah}:${am}`,
      durationMin: estDurationMin,
    };
  });

  return {
    operator: OPERATORS.mrtj,
    origin,
    destination,
    date,
    timezone: 'Asia/Jakarta',
    fetchedAt: new Date().toISOString(),
    departures,
    note: `${weekend ? 'Weekend/Holiday' : 'Weekday'} official timetable (${directionLabel}). Arrival time is estimated (~2.5 min/stop across ${stops} stops); standard MRTJ fare is Rp3.000–Rp14.000 depending on distance.`,
  };
}
