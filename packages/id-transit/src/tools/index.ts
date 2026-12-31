import { textResult } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getGtfsDepartures,
  getGtfsDeparturesByQuery,
  loadGtfsFeed,
  resolveGtfsStations,
} from '../adapters/gtfs.ts';
import { getKciAirportDepartures } from '../adapters/kci-airport.ts';
import { getLrtjDepartures } from '../adapters/lrtj.ts';
import { getMrtjDepartures } from '../adapters/mrtj.ts';
import { getKualanamuDepartures } from '../adapters/railink.ts';
import { getWhooshDepartures } from '../adapters/whoosh.ts';
import {
  findStationExactOrBest,
  KRL_STATION_ALIASES,
  LRT_PALEMBANG_ALIASES,
  OPERATORS,
  resolveStations,
  STATIONS,
} from '../stations.ts';
import type { DepartureResult, OperatorId, Station } from '../types.ts';

const LRT_JABODEBEK_GTFS_URL = 'https://files.mobilitydatabase.org/mdb-3693/latest.zip';
const KRL_JABODETABEK_GTFS_URL = 'https://modahub.petakpeta.com/gtfs/krl-jabodetabek.zip';
const LRT_PALEMBANG_GTFS_URL = 'https://files.mobilitydatabase.org/mdb-3642/latest.zip';

const OPERATOR_IDS = [
  'basoetta',
  'yia',
  'kualanamu',
  'whoosh',
  'mrtj',
  'lrtj',
  'lrt_jabodebek',
  'krl_jabodetabek',
  'lrt_palembang',
] as const;

export function todayJakarta(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function nowTimeJakarta(now = new Date()): string {
  const raw = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return raw.startsWith('24:') ? `00:${raw.slice(3)}` : raw;
}

export function resolveEffectiveAfterTime(
  targetDate: string,
  afterTime?: string,
  allDay = false,
  now = new Date(),
): string | undefined {
  if (afterTime) return afterTime;
  if (allDay) return undefined;
  if (targetDate === todayJakarta(now)) return nowTimeJakarta(now);
  return undefined;
}

export function formatIdr(amount: number): string {
  return `Rp${amount.toLocaleString('id-ID')}`;
}

const ALL_STOPS_CORRIDOR_OPERATORS = new Set<OperatorId>(['mrtj', 'lrtj']);

export function getCorridorIntermediateStops(
  operator: OperatorId,
  origin: Station,
  destination: Station,
): string[] | undefined {
  if (!ALL_STOPS_CORRIDOR_OPERATORS.has(operator)) return undefined;
  const forward = origin.order < destination.order;
  const min = Math.min(origin.order, destination.order);
  const max = Math.max(origin.order, destination.order);
  const stops = STATIONS.filter(
    (s) => s.operator === operator && s.order > min && s.order < max,
  ).sort((a, b) => (forward ? a.order - b.order : b.order - a.order));
  return stops.map((s) => s.name);
}

function formatStopsSummary(stops: string[]): string {
  if (stops.length === 0) return '0 intermediate stops (non-stop)';
  const label = stops.length === 1 ? '1 intermediate stop' : `${stops.length} intermediate stops`;
  return `${label}: ${stops.join(' -> ')}`;
}

export function formatDepartureResult(
  result: DepartureResult,
  afterTime?: string,
  limit = 15,
): string {
  const filtered = afterTime
    ? result.departures.filter((d) => d.depart >= afterTime)
    : result.departures;
  const shown = filtered.slice(0, limit);

  // Deduplicate identical per-departure intermediate stops into a single header line.
  const departureStopLists = shown
    .map((d) => d.intermediateStops)
    .filter((s): s is string[] => s !== undefined);
  const allShownHaveStops = shown.length > 0 && departureStopLists.length === shown.length;
  const uniqueStopSignatures = new Set(departureStopLists.map((s) => s.join('|')));
  const sharedStops =
    result.corridorStops ??
    (allShownHaveStops && uniqueStopSignatures.size === 1 ? departureStopLists[0] : undefined);
  const showPerRowStops = !sharedStops && departureStopLists.length > 0;

  const lines: string[] = [
    `**${result.operator.name}**`,
    `Route: **${result.origin.name} (${result.origin.code}) -> ${result.destination.name} (${result.destination.code})**`,
    `Date: ${result.date} (${result.timezone})${afterTime ? ` | After: ${afterTime}` : ''}`,
    `Data kind: \`${result.operator.dataKind}\` | Fetched at: \`${result.fetchedAt}\``,
    `Source: ${result.operator.sourceUrl}`,
    `Official booking/info: ${result.operator.bookingUrl}`,
  ];

  if (sharedStops !== undefined) {
    lines.push(`Stops: ${formatStopsSummary(sharedStops)}`);
  }

  if (result.note) {
    lines.push(`Note: ${result.note}`);
  }

  lines.push('');

  if (shown.length === 0) {
    lines.push(
      `No departures found for ${result.date}${afterTime ? ` at or after ${afterTime}` : ''}. Verify on ${result.operator.bookingUrl} — do NOT guess or fall back to web search.`,
    );
    return lines.join('\n');
  }

  for (const d of shown) {
    const parts: string[] = [`- **${d.depart}**`];
    if (d.arrive) parts[0] += ` -> **${d.arrive}**`;
    if (d.durationMin !== undefined) parts.push(`${d.durationMin} min`);
    if (d.trainNo) parts.push(`Train ${d.trainNo}`);
    else if (d.trainName) parts.push(d.trainName);
    if (d.fareIdr !== undefined) parts.push(formatIdr(d.fareIdr));
    if (d.seatsAvailable !== undefined) {
      parts.push(
        typeof d.seatsAvailable === 'number' ? `${d.seatsAvailable} seats` : d.seatsAvailable,
      );
    }
    if (showPerRowStops && d.intermediateStops !== undefined) {
      parts.push(formatStopsSummary(d.intermediateStops));
    }
    lines.push(parts.join(' | '));
  }

  if (filtered.length > shown.length) {
    lines.push(
      `\nShowing ${shown.length} of ${filtered.length} matching departures (use \`after_time\` or \`limit\` to narrow).`,
    );
  }

  return lines.join('\n');
}

async function fetchOperatorDepartures(
  operator: OperatorId,
  originQuery: string,
  destinationQuery: string,
  date: string,
): Promise<DepartureResult> {
  if (operator === 'krl_jabodetabek') {
    return getGtfsDeparturesByQuery(
      OPERATORS.krl_jabodetabek,
      KRL_JABODETABEK_GTFS_URL,
      originQuery,
      destinationQuery,
      date,
      KRL_STATION_ALIASES,
    );
  }
  if (operator === 'lrt_palembang') {
    return getGtfsDeparturesByQuery(
      OPERATORS.lrt_palembang,
      LRT_PALEMBANG_GTFS_URL,
      originQuery,
      destinationQuery,
      date,
      LRT_PALEMBANG_ALIASES,
    );
  }

  const origin = findStationExactOrBest(originQuery, operator);
  if (!origin) {
    throw new Error(
      `Unknown origin station "${originQuery}" for operator "${operator}". Call id_transit_resolve_station first.`,
    );
  }
  const destination = findStationExactOrBest(destinationQuery, operator);
  if (!destination) {
    throw new Error(
      `Unknown destination station "${destinationQuery}" for operator "${operator}". Call id_transit_resolve_station first.`,
    );
  }
  if (origin.code === destination.code) {
    throw new Error(
      `Origin and destination resolved to the same station: ${origin.name} (${origin.code}).`,
    );
  }

  switch (operator) {
    case 'basoetta':
    case 'yia':
      return getKciAirportDepartures(operator, origin, destination, date);
    case 'kualanamu':
      return getKualanamuDepartures(origin, destination, date);
    case 'whoosh':
      return getWhooshDepartures(origin, destination, date);
    case 'mrtj': {
      const res = await getMrtjDepartures(origin, destination, date);
      return { ...res, corridorStops: getCorridorIntermediateStops('mrtj', origin, destination) };
    }
    case 'lrtj': {
      const res = await getLrtjDepartures(origin, destination, date);
      return { ...res, corridorStops: getCorridorIntermediateStops('lrtj', origin, destination) };
    }
    case 'lrt_jabodebek':
      return getGtfsDepartures(
        OPERATORS.lrt_jabodebek,
        LRT_JABODEBEK_GTFS_URL,
        origin,
        destination,
        date,
      );
  }
}

const READ_ONLY_LOCAL = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

const READ_ONLY_REMOTE = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: true,
} as const;

export function registerIdTransitTools(server: McpServer): void {
  server.registerTool(
    'id_transit_list_operators',
    {
      title: 'List Indonesian Transit Operators',
      description:
        'List all 9 supported Indonesian rail/transit operators (KA Bandara Basoetta, KA Bandara YIA, KA Bandara Kualanamu/Medan, Whoosh KCIC, MRT Jakarta, LRT Jakarta, LRT Jabodebek, KRL Commuter Line Jabodetabek, LRT Palembang/Sumsel), returning operator IDs, regions, live vs. GTFS data coverage, and official booking URLs. Call once if unsure which `operator` ID to pass to `id_transit_get_departures`.',
      inputSchema: {},
      annotations: READ_ONLY_LOCAL,
    },
    async () => {
      const lines = ['Supported Indonesian Transit Operators:', ''];
      for (const op of Object.values(OPERATORS)) {
        lines.push(
          `- **${op.id}** — ${op.name} (${op.region})\n  - Data kind: \`${op.dataKind}\`\n  - ${op.notes}\n  - Official portal: ${op.bookingUrl}`,
        );
      }
      return textResult(lines.join('\n'));
    },
  );

  server.registerTool(
    'id_transit_resolve_station',
    {
      title: 'Resolve Indonesian Transit Station',
      description:
        'Resolve human station names or aliases (e.g. "BNI City", "Soetta", "CGK", "Halim", "Padalarang", "Bundaran HI", "Tugu") to canonical operator station codes and official portals. Optional helper — `id_transit_get_departures` already accepts common station names and aliases directly; use this to disambiguate codes or see which operators serve a station.',
      inputSchema: {
        query: z
          .string()
          .min(1)
          .describe('Station name, alias, or code (e.g. "BNI City", "Soetta", "Halim", "SUDB")'),
        operator: z
          .enum(OPERATOR_IDS)
          .optional()
          .describe(
            'Optional operator filter: basoetta, yia, kualanamu, whoosh, mrtj, lrtj, lrt_jabodebek, krl_jabodetabek, or lrt_palembang',
          ),
      },
      annotations: READ_ONLY_REMOTE,
    },
    async ({ query, operator }) => {
      let matches =
        operator === 'krl_jabodetabek' || operator === 'lrt_palembang'
          ? []
          : resolveStations(query, operator);
      if (!operator || operator === 'krl_jabodetabek') {
        try {
          const feed = await loadGtfsFeed(KRL_JABODETABEK_GTFS_URL);
          const krlMatches = resolveGtfsStations(
            feed,
            'krl_jabodetabek',
            query,
            KRL_STATION_ALIASES,
          );
          matches = [...matches, ...krlMatches];
        } catch {
          if (operator === 'krl_jabodetabek') {
            return textResult(
              `Could not load KRL Jabodetabek station list from ${OPERATORS.krl_jabodetabek.sourceUrl}. Check ${OPERATORS.krl_jabodetabek.bookingUrl}.`,
            );
          }
        }
      }
      if (!operator || operator === 'lrt_palembang') {
        try {
          const feed = await loadGtfsFeed(LRT_PALEMBANG_GTFS_URL);
          const plmMatches = resolveGtfsStations(
            feed,
            'lrt_palembang',
            query,
            LRT_PALEMBANG_ALIASES,
          );
          matches = [...matches, ...plmMatches];
        } catch {
          if (operator === 'lrt_palembang') {
            return textResult(
              `Could not load LRT Palembang station list from ${OPERATORS.lrt_palembang.sourceUrl}. Check ${OPERATORS.lrt_palembang.bookingUrl}.`,
            );
          }
        }
      }
      if (matches.length === 0) {
        return textResult(
          `No matching station found for "${query}"${operator ? ` under operator "${operator}"` : ''}. Call id_transit_list_operators to see supported networks.`,
        );
      }
      const lines = [`Matching stations for "${query}":`, ''];
      for (const s of matches.slice(0, 10)) {
        const op = OPERATORS[s.operator];
        lines.push(
          `- **${s.code}** — ${s.name} (\`${s.operator}\` | ${op.name}) | Portal: ${op.bookingUrl}`,
        );
      }
      return textResult(lines.join('\n'));
    },
  );

  server.registerTool(
    'id_transit_get_departures',
    {
      title: 'Get Live Indonesian Train Departures',
      description:
        'Fetch live, authoritative departures, travel durations, fares, and seat availability for KA Bandara Soekarno-Hatta (basoetta), KA Bandara Yogyakarta (yia), KA Bandara Kualanamu/Medan (kualanamu), Whoosh high-speed rail (whoosh), MRT Jakarta (mrtj), LRT Jakarta (lrtj), LRT Jabodebek (lrt_jabodebek), KRL Commuter Line Jabodetabek (krl_jabodetabek), and LRT Palembang/Sumsel (lrt_palembang). ALWAYS use this tool instead of web search for covered routes. If this tool returns an error, surface the error and official booking URL — NEVER guess or fall back to web search.',
      inputSchema: {
        operator: z
          .enum(OPERATOR_IDS)
          .describe(
            'Transit operator: basoetta, yia, kualanamu, whoosh, mrtj, lrtj, lrt_jabodebek, krl_jabodetabek, or lrt_palembang',
          ),
        origin: z
          .string()
          .min(1)
          .describe('Origin station code or name (e.g. "SUDB", "BNI City", "Halim", "LBB")'),
        destination: z
          .string()
          .min(1)
          .describe('Destination station code or name (e.g. "BST", "Soetta", "Padalarang", "BHI")'),
        date: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
          .optional()
          .describe(
            'Travel date in YYYY-MM-DD (Asia/Jakarta). Defaults to today. Note: Railink/KA Bandara publishes schedules up to ~7 days ahead.',
          ),
        after_time: z
          .string()
          .regex(/^\d{2}:\d{2}$/, 'Time must be HH:MM (24h)')
          .optional()
          .describe(
            'Only show departures at or after HH:MM (24-hour WIB, e.g. "14:00"). When querying today and omitted, defaults to current WIB time unless all_day is true.',
          ),
        all_day: z
          .boolean()
          .optional()
          .describe(
            'Set true to show the full day timetable (including earlier trains) when querying today without after_time.',
          ),
        limit: z
          .number()
          .int()
          .min(1)
          .max(50)
          .optional()
          .describe('Maximum number of departures to return (default 15, max 50)'),
      },
      annotations: READ_ONLY_REMOTE,
    },
    async ({ operator, origin, destination, date, after_time, all_day, limit }) => {
      const targetDate = date ?? todayJakarta();
      const effectiveAfterTime = resolveEffectiveAfterTime(targetDate, after_time, all_day);
      try {
        const result = await fetchOperatorDepartures(operator, origin, destination, targetDate);
        return textResult(formatDepartureResult(result, effectiveAfterTime, limit ?? 15));
      } catch (err) {
        const op = OPERATORS[operator];
        const msg = err instanceof Error ? err.message : String(err);
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: [
                `Live schedule unavailable for ${op.name} (${origin} -> ${destination} on ${targetDate}).`,
                `Reason: ${msg}`,
                `Official booking portal: ${op.bookingUrl}`,
                'IMPORTANT: Do NOT guess departure times or fall back to web search (stale Gapeka/blog timetables can cause missed trains or flights). Direct the user to the official portal above.',
              ].join('\n'),
            },
          ],
        };
      }
    },
  );
}
