import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { bmkgCache, fetchText } from '../api.js';

const BMKG_NOWCAST_RSS_URL = 'https://www.bmkg.go.id/alerts/nowcast/id';

export interface WeatherWarning {
  title: string;
  description: string;
  pubDate: string;
  link: string;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

/**
 * Parse BMKG Peringatan Dini Cuaca (CAP Nowcast RSS) items.
 */
export function parseNowcastRss(xml: string): WeatherWarning[] {
  const items: WeatherWarning[] = [];
  const itemMatches = xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi);
  for (const match of itemMatches) {
    const block = match[1];
    const title = extractTag(block, 'title');
    if (!title) continue;
    items.push({
      title,
      description: extractTag(block, 'description'),
      pubDate: extractTag(block, 'pubDate'),
      link: extractTag(block, 'link'),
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
    'Get active BMKG Peringatan Dini Cuaca (extreme weather / heavy rain / thunderstorm nowcast alerts) across Indonesia, optionally filtered by province or area name.',
    {
      province: z
        .string()
        .min(1)
        .optional()
        .describe(
          'Optional province or area filter (e.g. "Jakarta", "Sumatera Utara", "Jawa Barat", "Bali")',
        ),
      limit: z
        .number()
        .int()
        .min(1)
        .max(40)
        .default(15)
        .describe('Maximum number of active warnings to return (default: 15, max: 40)'),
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
