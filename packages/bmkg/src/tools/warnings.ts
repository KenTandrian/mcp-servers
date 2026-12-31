import { htmlToText, parseXml, textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { bmkgCache, fetchText } from '../api.ts';

const BMKG_NOWCAST_RSS_URL = 'https://www.bmkg.go.id/alerts/nowcast/id';

export interface WeatherWarning {
  title: string;
  description: string;
  pubDate: string;
  link: string;
}

interface RawRssItem {
  title?: string;
  description?: string;
  pubDate?: string;
  link?: string;
}

interface NowcastRssDoc {
  rss?: {
    channel?: {
      item?: RawRssItem[];
    };
  };
}

function cleanText(raw: unknown): string {
  return typeof raw === 'string' ? htmlToText(raw) : '';
}

/**
 * Parse BMKG Peringatan Dini Cuaca (CAP Nowcast RSS) items.
 */
export function parseNowcastRss(xml: string): WeatherWarning[] {
  const doc = parseXml<NowcastRssDoc>(xml, { arrayTags: ['item'] });
  const rawItems = doc.rss?.channel?.item ?? [];
  const items: WeatherWarning[] = [];

  for (const raw of rawItems) {
    const title = cleanText(raw.title);
    if (!title) continue;
    items.push({
      title,
      description: cleanText(raw.description),
      pubDate: cleanText(raw.pubDate),
      link: cleanText(raw.link),
    });
  }
  return items;
}

/**
 * Format active BMKG extreme weather warnings, optionally filtered by province or area keyword.
 */
export function formatWeatherWarnings(
  warnings: WeatherWarning[],
  province?: string,
  limit = 15,
): string {
  const query = province?.trim().toLowerCase();
  const filtered = query
    ? warnings.filter(
        (w) => w.title.toLowerCase().includes(query) || w.description.toLowerCase().includes(query),
      )
    : warnings;

  if (filtered.length === 0) {
    return query
      ? `No active BMKG extreme weather warnings matching "${province}".`
      : 'No active BMKG extreme weather warnings right now.';
  }

  const shown = filtered.slice(0, limit);
  const header = query
    ? `Active BMKG Weather Warnings matching "${province}" (${shown.length} of ${filtered.length}):`
    : `Active BMKG Extreme Weather Warnings (${shown.length} of ${filtered.length}):`;

  const lines: string[] = [header, 'Source: https://www.bmkg.go.id/alerts/nowcast/id'];

  shown.forEach((w, idx) => {
    lines.push('', `${idx + 1}. **${w.title}**`);
    if (w.pubDate) lines.push(`   Issued: ${w.pubDate}`);
    if (w.description) lines.push(`   ${w.description}`);
    if (w.link) lines.push(`   CAP XML: ${w.link}`);
  });

  return lines.join('\n');
}

export function registerWarningTools(server: McpServer): void {
  server.tool(
    'get_weather_warnings',
    'Get active BMKG Peringatan Dini Cuaca (extreme weather, heavy rain, lightning, and strong wind nowcast alerts) across Indonesia, optionally filtered by province or area keyword. Returns alert title, issued timestamp, affected districts/description, and CAP XML link, or a clear notice if no alerts are active. Use `get_weather_forecast` for 3-day forecasts.',
    {
      province: z
        .string()
        .min(1)
        .optional()
        .describe(
          'Optional case-insensitive province or area filter (e.g. "Jakarta", "Sumatera Utara", "Jawa Barat", "Bali"). Omit to list all active alerts nationwide.',
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(40)
        .default(15)
        .describe('Maximum number of active warnings to return, 1–40 (default: 15).'),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ province, limit }) =>
      withErrorHandling(async () => {
        const warnings = await bmkgCache.getOrSet(
          bmkgCache.key('weather-warnings'),
          async () => {
            const xml = await fetchText(BMKG_NOWCAST_RSS_URL, 'BMKG nowcast warnings');
            return parseNowcastRss(xml);
          },
          5 * 60_000,
        );
        return textResult(formatWeatherWarnings(warnings, province, limit ?? 15));
      }),
  );
}
