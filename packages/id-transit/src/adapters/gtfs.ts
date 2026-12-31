import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import { strFromU8, unzipSync } from 'fflate';
import { scoreStationList } from '../stations.ts';
import type { Departure, DepartureResult, OperatorId, OperatorInfo, Station } from '../types.ts';
import { computeDurationMin } from './kci-airport.ts';

const feedCache = new TtlCache(6 * 60 * 60_000, 16);

export interface GtfsCalendarRow {
  serviceId: string;
  days: [boolean, boolean, boolean, boolean, boolean, boolean, boolean]; // Sun..Sat
  startDate: string;
  endDate: string;
}

export interface GtfsTripStop {
  stopId: string;
  seq: number;
  depart: string;
  arrive: string;
}

export interface GtfsTrip {
  tripId: string;
  routeId: string;
  serviceId: string;
  headsign: string;
  stops: Map<string, GtfsTripStop>;
}

export interface ParsedGtfsFeed {
  publisher?: string;
  version?: string;
  stops: Map<string, string>;
  routes: Map<string, string>;
  calendars: Map<string, GtfsCalendarRow>;
  trips: GtfsTrip[];
  /** Keyed by `${originStopId}|${destStopId}` -> sorted unique IDR fares */
  fares: Map<string, number[]>;
}

/**
 * Extract UTF-8 text files from a GTFS ZIP archive using fflate (skipping unneeded entries).
 */
export function extractZipTextFiles(buf: Buffer, wanted?: Set<string>): Map<string, string> {
  const entries = unzipSync(buf, {
    filter: wanted
      ? (file) => {
          const baseName = file.name.split('/').pop() ?? file.name;
          return wanted.has(baseName);
        }
      : undefined,
  });

  const files = new Map<string, string>();
  for (const [name, data] of Object.entries(entries)) {
    const baseName = name.split('/').pop() ?? name;
    files.set(baseName, strFromU8(data));
  }
  return files;
}

/**
 * RFC-4180 CSV parser returning objects keyed by trimmed header names.
 */
export function parseCsv(text: string): Array<Record<string, string>> {
  const clean = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      // Handle CRLF in '\n' branch.
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.length > 0)) rows.push(row);
  }

  const header = rows[0]?.map((h) => h.trim()) ?? [];
  if (header.length === 0) return [];

  const result: Array<Record<string, string>> = [];
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    if (!cells) continue;
    const obj: Record<string, string> = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = (cells[c] ?? '').trim();
    }
    result.push(obj);
  }
  return result;
}

function normalizeGtfsTime(raw: string): string {
  const parts = raw.split(':');
  if (parts.length < 2) return raw;
  const h = Number(parts[0]) % 24;
  return `${String(h).padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
}

export function parseGtfsFeed(files: Map<string, string>): ParsedGtfsFeed {
  const feedInfo = parseCsv(files.get('feed_info.txt') ?? '')[0];
  const routes = new Map<string, string>();
  for (const r of parseCsv(files.get('routes.txt') ?? '')) {
    const label = r.route_short_name || r.route_long_name || r.route_id;
    if (r.route_id) routes.set(r.route_id, label);
  }

  const calendars = new Map<string, GtfsCalendarRow>();
  for (const c of parseCsv(files.get('calendar.txt') ?? '')) {
    if (!c.service_id) continue;
    calendars.set(c.service_id, {
      serviceId: c.service_id,
      days: [
        c.sunday === '1',
        c.monday === '1',
        c.tuesday === '1',
        c.wednesday === '1',
        c.thursday === '1',
        c.friday === '1',
        c.saturday === '1',
      ],
      startDate: c.start_date ?? '',
      endDate: c.end_date ?? '',
    });
  }

  const tripMap = new Map<string, GtfsTrip>();
  for (const t of parseCsv(files.get('trips.txt') ?? '')) {
    if (!t.trip_id) continue;
    tripMap.set(t.trip_id, {
      tripId: t.trip_id,
      routeId: t.route_id ?? '',
      serviceId: t.service_id ?? '',
      headsign: t.trip_headsign ?? '',
      stops: new Map(),
    });
  }

  const usedStopIds = new Set<string>();
  for (const st of parseCsv(files.get('stop_times.txt') ?? '')) {
    const trip = tripMap.get(st.trip_id);
    if (!trip || !st.stop_id) continue;
    usedStopIds.add(st.stop_id);
    trip.stops.set(st.stop_id, {
      stopId: st.stop_id,
      seq: Number(st.stop_sequence ?? 0),
      depart: normalizeGtfsTime(st.departure_time ?? ''),
      arrive: normalizeGtfsTime(st.arrival_time ?? ''),
    });
  }

  const stops = new Map<string, string>();
  for (const s of parseCsv(files.get('stops.txt') ?? '')) {
    if (!s.stop_id || !s.stop_name) continue;
    if (s.location_type && s.location_type !== '0') continue;
    if (usedStopIds.size > 0 && !usedStopIds.has(s.stop_id)) continue;
    stops.set(s.stop_id, s.stop_name);
  }

  const farePrices = new Map<string, number>();
  for (const fa of parseCsv(files.get('fare_attributes.txt') ?? '')) {
    const price = Number(fa.price);
    if (fa.fare_id && Number.isFinite(price) && price > 0) {
      farePrices.set(fa.fare_id, Math.round(price));
    }
  }

  const fares = new Map<string, number[]>();
  for (const fr of parseCsv(files.get('fare_rules.txt') ?? '')) {
    if (!fr.origin_id || !fr.destination_id || !fr.fare_id) continue;
    const price = farePrices.get(fr.fare_id);
    if (price === undefined) continue;
    const key = `${fr.origin_id}|${fr.destination_id}`;
    const list = fares.get(key) ?? [];
    if (!list.includes(price)) {
      list.push(price);
      list.sort((a, b) => a - b);
      fares.set(key, list);
    }
  }

  return {
    publisher: feedInfo?.feed_publisher_name,
    version: feedInfo?.feed_version,
    stops,
    routes,
    calendars,
    trips: [...tripMap.values()],
    fares,
  };
}

export function resolveGtfsStations(
  feed: ParsedGtfsFeed,
  operator: OperatorId,
  query: string,
  aliasesByName: Record<string, string[]> = {},
): Station[] {
  let order = 1;
  const pool: Station[] = [];
  for (const [stopId, stopName] of feed.stops) {
    pool.push({
      operator,
      code: stopId,
      name: stopName,
      aliases: aliasesByName[stopName.toLowerCase()] ?? [],
      order: order++,
    });
  }
  return scoreStationList(query, pool);
}

export function isServiceActiveOnDate(cal: GtfsCalendarRow, dateStr: string): boolean {
  const compact = dateStr.replaceAll('-', '');
  if (cal.startDate && compact < cal.startDate) return false;
  if (cal.endDate && compact > cal.endDate) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return cal.days[dow] === true;
}

export function queryGtfsDepartures(
  feed: ParsedGtfsFeed,
  originStopId: string,
  destStopId: string,
  date: string,
): { departures: Departure[]; fareRange?: number[] } {
  const activeServices = new Set<string>();
  for (const cal of feed.calendars.values()) {
    if (isServiceActiveOnDate(cal, date)) activeServices.add(cal.serviceId);
  }

  const fareRange = feed.fares.get(`${originStopId}|${destStopId}`);
  const minFare = fareRange?.[0];

  const departures: Departure[] = [];
  for (const trip of feed.trips) {
    if (activeServices.size > 0 && !activeServices.has(trip.serviceId)) continue;
    const orig = trip.stops.get(originStopId);
    const dest = trip.stops.get(destStopId);
    if (!orig || !dest || orig.seq >= dest.seq) continue;

    const routeName = feed.routes.get(trip.routeId) ?? trip.routeId;
    const intermediateStops = [...trip.stops.values()]
      .filter((s) => s.seq > orig.seq && s.seq < dest.seq)
      .sort((a, b) => a.seq - b.seq)
      .map((s) => feed.stops.get(s.stopId) ?? s.stopId);

    departures.push({
      trainName: trip.headsign ? `${routeName} -> ${trip.headsign}` : routeName,
      depart: orig.depart,
      arrive: dest.arrive,
      durationMin: computeDurationMin(orig.depart, dest.arrive),
      fareIdr: minFare,
      intermediateStops,
    });
  }

  departures.sort((a, b) => a.depart.localeCompare(b.depart));
  return { departures, fareRange };
}

const WANTED_GTFS_FILES = new Set([
  'feed_info.txt',
  'stops.txt',
  'routes.txt',
  'calendar.txt',
  'trips.txt',
  'stop_times.txt',
  'fare_attributes.txt',
  'fare_rules.txt',
]);

export async function loadGtfsFeed(zipUrl: string): Promise<ParsedGtfsFeed> {
  const cached = feedCache.get<ParsedGtfsFeed>(zipUrl);
  if (cached) return cached;

  const res = await fetchWithRetry(
    zipUrl,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 20_000, maxAttempts: 2, label: `GTFS feed (${zipUrl})` },
  );
  const buf = Buffer.from(await res.arrayBuffer());
  const files = extractZipTextFiles(buf, WANTED_GTFS_FILES);
  const parsed = parseGtfsFeed(files);
  feedCache.set(zipUrl, parsed);
  return parsed;
}

export async function getGtfsDepartures(
  operator: OperatorInfo,
  zipUrl: string,
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const feed = await loadGtfsFeed(zipUrl);
  return buildGtfsDepartureResult(operator, feed, origin, destination, date);
}

export async function getGtfsDeparturesByQuery(
  operator: OperatorInfo,
  zipUrl: string,
  originQuery: string,
  destinationQuery: string,
  date: string,
  aliasesByName: Record<string, string[]> = {},
): Promise<DepartureResult> {
  const feed = await loadGtfsFeed(zipUrl);
  const origin = resolveGtfsStations(feed, operator.id, originQuery, aliasesByName)[0];
  if (!origin) {
    throw new Error(
      `Unknown origin station "${originQuery}" for operator "${operator.id}". Call id_transit_resolve_station first.`,
    );
  }
  const destination = resolveGtfsStations(feed, operator.id, destinationQuery, aliasesByName)[0];
  if (!destination) {
    throw new Error(
      `Unknown destination station "${destinationQuery}" for operator "${operator.id}". Call id_transit_resolve_station first.`,
    );
  }
  if (origin.code === destination.code) {
    throw new Error(
      `Origin and destination resolved to the same station: ${origin.name} (${origin.code}).`,
    );
  }
  return buildGtfsDepartureResult(operator, feed, origin, destination, date);
}

function buildGtfsDepartureResult(
  operator: OperatorInfo,
  feed: ParsedGtfsFeed,
  origin: Station,
  destination: Station,
  date: string,
): DepartureResult {
  const { departures, fareRange } = queryGtfsDepartures(feed, origin.code, destination.code, date);

  const noteParts: string[] = [];
  if (operator.notes) noteParts.push(operator.notes);
  if (feed.version) noteParts.push(`GTFS feed version: ${feed.version}`);
  if (fareRange && fareRange.length > 1) {
    noteParts.push(
      `Fare range (off-peak to peak): Rp${fareRange[0].toLocaleString('id-ID')}–Rp${fareRange[fareRange.length - 1].toLocaleString('id-ID')}`,
    );
  }

  return {
    operator,
    origin,
    destination,
    date,
    timezone: 'Asia/Jakarta',
    fetchedAt: new Date().toISOString(),
    departures,
    note: noteParts.length > 0 ? noteParts.join(' | ') : undefined,
  };
}
