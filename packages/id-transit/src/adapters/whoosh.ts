import { DEFAULT_USER_AGENT, fetchWithRetry, TtlCache } from '@kentandrian/mcp-core';
import { OPERATORS } from '../stations.js';
import type { Departure, DepartureResult, FareOption, Station } from '../types.js';

const KCIC_QUERY_URL = 'https://ticket.kcic.co.id/ticket/ticketCache/query';
const departureCache = new TtlCache(60_000);

const SEAT_CLASS_MAP: Record<string, string> = {
  '9': 'First Class',
  M: 'Business Class',
  O: 'Premium Economy',
};

const TICKET_FLAG_MAP: Record<string, string> = {
  '0': 'Sold out',
  '1': 'Limited',
  '2': 'Available',
};

interface KcicPriceEntry {
  seatType?: string;
  ticketNumFlag?: string;
  mulCurrencyPriceData?: {
    '360'?: {
      ticketPrice?: number;
      excutePrice?: number;
    };
  };
}

interface KcicTrainRow {
  trainCode?: string;
  startTime?: string;
  arriveTime?: string;
  travelTime?: string;
  lowestPrice?: { '360'?: number };
  priceData?: KcicPriceEntry[];
}

interface KcicQueryResponse {
  returnState?: number;
  errorMessage?: string;
  data?: KcicTrainRow[];
}

export function parseWhooshTravelMinutes(travelTime?: string): number | undefined {
  if (!travelTime) return undefined;
  const parts = travelTime.split(',').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return undefined;
  return parts[0] * 1440 + parts[1] * 60 + parts[2];
}

function formatHhmm(raw?: string): string {
  if (!raw || raw.length < 4) return raw ?? '';
  return `${raw.slice(0, 2)}:${raw.slice(2, 4)}`;
}

export async function getWhooshDepartures(
  origin: Station,
  destination: Station,
  date: string,
): Promise<DepartureResult> {
  const cacheKey = `whoosh:${origin.code}:${destination.code}:${date}`;
  const cached = departureCache.get<DepartureResult>(cacheKey);
  if (cached) return cached;

  const compactDate = date.replaceAll('-', '');
  const url =
    `${KCIC_QUERY_URL}?trainDate=${encodeURIComponent(compactDate)}` +
    `&fromStationTelecode=${encodeURIComponent(origin.code)}` +
    `&toStationTelecode=${encodeURIComponent(destination.code)}` +
    '&sortord=1&ticketFlag=0&startTimeInterval=00:00-24:00';

  const res = await fetchWithRetry(
    url,
    {
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/json, text/plain, */*',
        platform: 'web',
        salemode: 'E',
        versionno: 'v1.0',
        appversion: '1.2.002',
        appversioncode: '35',
        languagecode: 'en_US',
        deviceid: '00000000',
        Referer: 'https://ticket.kcic.co.id/webTrade/',
      },
    },
    { timeoutMs: 15_000, maxAttempts: 2, label: 'KCIC Whoosh schedule' },
  );

  const json = (await res.json()) as KcicQueryResponse;
  if (json.returnState !== 0) {
    throw new Error(
      `KCIC returned state ${String(json.returnState)}: ${json.errorMessage ?? 'No schedule data available'}`,
    );
  }

  const departures: Departure[] = (json.data ?? []).map((row) => {
    const fareOptions: FareOption[] = (row.priceData ?? []).map((p) => {
      const seatClass = SEAT_CLASS_MAP[p.seatType ?? ''] ?? `Class ${p.seatType ?? '?'}`;
      const price =
        p.mulCurrencyPriceData?.['360']?.excutePrice ??
        p.mulCurrencyPriceData?.['360']?.ticketPrice ??
        0;
      const availability = TICKET_FLAG_MAP[p.ticketNumFlag ?? ''] ?? 'Unknown';
      return {
        seatClass,
        fareIdr: Math.round(price),
        availability,
      };
    });

    const availableClasses = fareOptions
      .filter((f) => f.availability !== 'Sold out')
      .map((f) => `${f.seatClass} (${f.availability})`);

    const lowest =
      typeof row.lowestPrice?.['360'] === 'number'
        ? Math.round(row.lowestPrice['360'])
        : fareOptions.length > 0
          ? Math.min(...fareOptions.map((f) => f.fareIdr))
          : undefined;

    return {
      trainNo: row.trainCode,
      trainName: 'Whoosh',
      depart: formatHhmm(row.startTime),
      arrive: formatHhmm(row.arriveTime),
      durationMin: parseWhooshTravelMinutes(row.travelTime),
      fareIdr: lowest,
      seatsAvailable: availableClasses.length > 0 ? availableClasses.join(', ') : 'Sold out',
      fareOptions,
    };
  });

  departures.sort((a, b) => a.depart.localeCompare(b.depart));

  const hasPadalarang = origin.code === 'IDPGA' || destination.code === 'IDPGA';

  const result: DepartureResult = {
    operator: OPERATORS.whoosh,
    origin,
    destination,
    date,
    timezone: 'Asia/Jakarta',
    fetchedAt: new Date().toISOString(),
    departures,
    note: hasPadalarang
      ? 'Padalarang transfer: Free integrated KA Feeder connects Padalarang <-> Bandung Station (~18–20 min, synchronized with Whoosh arrivals/departures; boarding closes 5 min before departure).'
      : undefined,
  };

  departureCache.set(cacheKey, result);
  return result;
}
