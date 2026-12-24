import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import { OPERATORS } from '../stations.js';
import type { Departure, DepartureResult, Station } from '../types.js';

const KCI_BASE_URL = 'https://airport-train.kci.id';
const DEFAULT_ACTION_ID = '60d6cc16a3fdc004a61f55aa16c450f80f968c4e7e';

let sessionCache = new TtlCache(25 * 60_000);
let actionCache = new TtlCache(6 * 60 * 60_000);
const departureCache = new TtlCache(60_000);

interface KciFareItem {
  totamount?: number;
  basicfare?: number;
  avail?: number;
  subclasscode?: string;
}

interface KciScheduleRow {
  noka?: string;
  trainname?: string;
  departure?: string;
  arrival?: string;
  arriveadd?: number;
  avail?: number;
  fareLists?: KciFareItem[];
}

interface KciScheduleResponse {
  status?: string;
  message?: string;
  data?: KciScheduleRow[];
}

export function formatHhmm(raw?: string): string {
  if (!raw || raw.length < 4) return raw ?? '';
  return `${raw.slice(0, 2)}:${raw.slice(2, 4)}`;
}

export function computeDurationMin(
  departHhmm: string,
  arriveHhmm: string,
  dayOffset = 0,
): number | undefined {
  const [dh, dm] = departHhmm.split(':').map(Number);
  const [ah, am] = arriveHhmm.split(':').map(Number);
  if ([dh, dm, ah, am].some((n) => Number.isNaN(n))) return undefined;
  let diff = ah * 60 + am - (dh * 60 + dm) + dayOffset * 1440;
  if (diff < 0) diff += 1440;
  return diff;
}

export function parseRscPayload(body: string): KciScheduleResponse {
  for (const line of body.split('\n')) {
    const trimmed = line.trim();
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) continue;
    const jsonPart = trimmed.slice(colonIdx + 1);
    if (!jsonPart.startsWith('{')) continue;
    try {
      const parsed = JSON.parse(jsonPart) as KciScheduleResponse;
      if (parsed && (Array.isArray(parsed.data) || typeof parsed.status === 'string')) {
        return parsed;
      }
    } catch {
      // Ignore non-JSON RSC flight lines.
    }
  }
  throw new Error('Could not parse schedule payload from KCI airport train response.');
}

async function getAnonymousCookie(): Promise<string> {
  const cached = sessionCache.get<string>('cookie');
  if (cached) return cached;

  const res = await fetchWithRetry(
    `${KCI_BASE_URL}/`,
    { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
    { timeoutMs: 12_000, maxAttempts: 2, label: 'KCI airport train portal' },
  );

  const setCookies =
    typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : (res.headers.get('set-cookie')?.split(/,(?=\s*[^;]+=)/) ?? []);

  const cookieHeader = setCookies
    .map((c) => c.split(';')[0]?.trim())
    .filter(Boolean)
    .join('; ');

  if (!cookieHeader.includes('accessToken=')) {
    throw new Error('KCI portal did not return an anonymous accessToken cookie.');
  }

  sessionCache.set('cookie', cookieHeader);
  return cookieHeader;
}

async function discoverGetServicesActionId(): Promise<string> {
  const cached = actionCache.get<string>('getServices');
  if (cached) return cached;

  try {
    const html = await (
      await fetchWithRetry(
        `${KCI_BASE_URL}/train-schedule`,
        { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
        { timeoutMs: 12_000, maxAttempts: 2, label: 'KCI train-schedule page' },
      )
    ).text();

    const chunks = [...new Set(html.match(/\/_next\/static\/chunks\/[^"'\s]+\.js/g) ?? [])];
    for (const chunk of chunks) {
      const js = await (
        await fetchWithRetry(
          `${KCI_BASE_URL}${chunk}`,
          { headers: { 'User-Agent': DEFAULT_USER_AGENT } },
          { timeoutMs: 10_000, maxAttempts: 1, label: 'KCI schedule bundle' },
        )
      ).text();
      const match = js.match(
        /createServerReference\)\("([a-f0-9]{32,64})"[^)]{0,120}"getServices"\)/,
      );
      if (match?.[1]) {
        actionCache.set('getServices', match[1]);
        return match[1];
      }
    }
  } catch {
    // Fall back to last known action hash.
  }

  actionCache.set('getServices', DEFAULT_ACTION_ID, 30 * 60_000);
  return DEFAULT_ACTION_ID;
}

async function queryKciRaw(
  origin: Station,
  destination: Station,
  date: string,
  regionCode: 'JABO' | 'YOGYA',
  actionId: string,
  cookie: string,
): Promise<KciScheduleResponse> {
  const res = await fetchWithRetry(
    `${KCI_BASE_URL}/train-schedule`,
    {
      method: 'POST',
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'text/x-component',
        'Content-Type': 'text/plain;charset=UTF-8',
        'next-action': actionId,
        Origin: KCI_BASE_URL,
        Referer: `${KCI_BASE_URL}/train-schedule`,
        Cookie: cookie,
      },
      body: JSON.stringify([
        {
          staorigincode: origin.code,
          stadestinationcode: destination.code,
          tripdate: date,
          passengercount: 1,
          staoriginname: origin.name.toLowerCase(),
          staoriginstation: origin.name.toLowerCase(),
          stadestinationname: destination.name.toLowerCase(),
          stadestinationstation: destination.name.toLowerCase(),
          staregioncode: regionCode,
        },
        { arrival: [], depart: [] },
      ]),
    },
    { timeoutMs: 15_000, maxAttempts: 2, label: 'KCI train-schedule action' },
  );

  const body = await res.text();
  return parseRscPayload(body);
}

export async function getKciAirportDepartures(
  operatorId: 'basoetta' | 'yia',
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const cacheKey = `${operatorId}:${origin.code}:${destination.code}:${date}`;
  const cached = departureCache.get<DepartureResult>(cacheKey);
  if (cached) return cached;

  const regionCode = operatorId === 'basoetta' ? 'JABO' : 'YOGYA';
  let cookie = await getAnonymousCookie();
  let actionId = await discoverGetServicesActionId();
  let payload: KciScheduleResponse;

  try {
    payload = await queryKciRaw(origin, destination, date, regionCode, actionId, cookie);
  } catch {
    // Next.js redeploy or expired cookie: reset caches once and retry.
    sessionCache = new TtlCache(25 * 60_000);
    actionCache = new TtlCache(6 * 60 * 60_000);
    cookie = await getAnonymousCookie();
    actionId = await discoverGetServicesActionId();
    payload = await queryKciRaw(origin, destination, date, regionCode, actionId, cookie);
  }

  if (payload.status && payload.status !== '00' && (!payload.data || payload.data.length === 0)) {
    throw new Error(`KCI returned status ${payload.status}: ${payload.message ?? 'Unknown error'}`);
  }

  const departures: Departure[] = (payload.data ?? []).map((row) => {
    const depart = formatHhmm(row.departure);
    const arrive = formatHhmm(row.arrival);
    const fares = (row.fareLists ?? [])
      .map((f) => f.totamount ?? f.basicfare)
      .filter((n): n is number => typeof n === 'number' && n > 0);
    const fareIdr = fares.length > 0 ? Math.min(...fares) : undefined;

    return {
      trainNo: row.noka,
      trainName: row.trainname,
      depart,
      arrive,
      durationMin: computeDurationMin(depart, arrive, row.arriveadd ?? 0),
      fareIdr,
      seatsAvailable: typeof row.avail === 'number' ? row.avail : undefined,
    };
  });

  departures.sort((a, b) => a.depart.localeCompare(b.depart));

  const result: DepartureResult = {
    operator: OPERATORS[operatorId],
    origin,
    destination,
    date,
    timezone: 'Asia/Jakarta',
    fetchedAt: new Date().toISOString(),
    departures,
  };

  departureCache.set(cacheKey, result);
  return result;
}
