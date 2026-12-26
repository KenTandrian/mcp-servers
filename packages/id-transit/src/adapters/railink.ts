import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import { OPERATORS } from '../stations.js';
import type { Departure, DepartureResult, Station } from '../types.js';
import { computeDurationMin, formatHhmm } from './kci-airport.js';

const RAILINK_SCHEDULE_URL =
  'https://reservationsvc.railink.co.id/api/service/artsmidapp/middleware/schedule/arts_getschedule_ibook_queue';

// Public IBOOK client token embedded in reservation.railink.co.id frontend
const RAILINK_PUBLIC_TOKEN =
  'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJuYW1lIjoiSUJPT0siLCJjcmVhdGVkb24iOiIyMDE5LTExLTE0IDEzOjA4OjQ2In0.usU2bJ0H4RiDTaFnl7eaCsHgd07sVleaoSTTpF0glvg';

const departureCache = new TtlCache(60_000);

interface RailinkAllocation {
  seatavailable?: number;
  faretotamount?: number;
}

interface RailinkScheduleRow {
  noka?: string;
  trainname?: string;
  stopdeparture?: string;
  stoparrival?: string;
  allocationDatas?: RailinkAllocation[];
}

interface RailinkAvailabilityDay {
  scheduleDatas?: RailinkScheduleRow[];
}

interface RailinkResponse {
  status?: string;
  message?: string;
  response?: {
    availabilitydatalist?: RailinkAvailabilityDay[];
  };
}

export function isRailinkBookingWindowClosed(json: RailinkResponse): boolean {
  return json.status === '10' && !json.response?.availabilitydatalist;
}

function todayJakarta(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function parseRailinkDepartures(json: RailinkResponse): Departure[] {
  const days = json.response?.availabilitydatalist ?? [];
  const rows = days.flatMap((d) => d.scheduleDatas ?? []);

  const departures: Departure[] = rows.map((row) => {
    const depart = formatHhmm(row.stopdeparture);
    const arrive = formatHhmm(row.stoparrival);
    const allocs = row.allocationDatas ?? [];
    const fares = allocs
      .map((a) => a.faretotamount)
      .filter((n): n is number => typeof n === 'number' && n > 0);
    const seats = allocs
      .map((a) => a.seatavailable)
      .filter((n): n is number => typeof n === 'number');

    return {
      trainNo: row.noka,
      trainName: row.trainname,
      depart,
      arrive,
      durationMin: computeDurationMin(depart, arrive),
      fareIdr: fares.length > 0 ? Math.min(...fares) : undefined,
      seatsAvailable: seats.length > 0 ? seats.reduce((sum, n) => sum + n, 0) : undefined,
    };
  });

  departures.sort((a, b) => a.depart.localeCompare(b.depart));
  return departures;
}

export async function getKualanamuDepartures(
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const cacheKey = `kualanamu:${origin.code}:${destination.code}:${date}`;
  const cached = departureCache.get<DepartureResult>(cacheKey);
  if (cached) return cached;

  const url =
    `${RAILINK_SCHEDULE_URL}?org=${encodeURIComponent(origin.code)}` +
    `&des=${encodeURIComponent(destination.code)}` +
    `&date=${encodeURIComponent(date)}`;

  const res = await fetchWithRetry(
    url,
    {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/json',
        token: RAILINK_PUBLIC_TOKEN,
        Origin: 'https://reservation.railink.co.id',
        Referer: 'https://reservation.railink.co.id/',
      },
    },
    { timeoutMs: 15_000, maxAttempts: 2, label: 'Railink Kualanamu schedule' },
  );

  const json = (await res.json()) as RailinkResponse;
  if (isRailinkBookingWindowClosed(json)) {
    if (date === todayJakarta()) {
      const closedResult: DepartureResult = {
        operator: OPERATORS.kualanamu,
        origin,
        destination,
        date,
        timezone: 'Asia/Jakarta',
        fetchedAt: new Date().toISOString(),
        departures: [],
        note: `No remaining departures today — Railink's booking window for ${date} has closed (${json.message ?? 'status 10'}). Try querying tomorrow's date.`,
      };
      departureCache.set(cacheKey, closedResult);
      return closedResult;
    }
    throw new Error(
      `Railink schedule unavailable for ${date} (status 10: ${json.message ?? 'outside booking window'}). Railink publishes schedules within 7 days of departure.`,
    );
  }
  if (json.status && json.status !== '00' && !json.response?.availabilitydatalist) {
    throw new Error(
      `Railink returned status ${json.status}: ${json.message ?? 'No schedule data available'}`,
    );
  }

  const departures = parseRailinkDepartures(json);

  const result: DepartureResult = {
    operator: OPERATORS.kualanamu,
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
