import { textResult, withErrorHandling } from '@kentandrian/mcp-core';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { bmkgCache, fetchJson } from '../api.ts';
import { resolveCityAdm4 } from '../data/cities.ts';

const BMKG_WEATHER_URL = 'https://api.bmkg.go.id/publik/prakiraan-cuaca';

export interface WeatherLocation {
  adm1: string;
  adm2: string;
  adm3: string;
  adm4: string;
  desa: string;
  kecamatan: string;
  kotkab: string;
  provinsi: string;
  lat: number;
  lon: number;
  timezone: string;
}

export interface WeatherForecastSlot {
  local_datetime: string;
  t: number;
  hu: number;
  weather_desc: string;
  weather_desc_en: string;
  wd: string;
  ws: number;
  tcc: number;
  tp?: number;
}

interface WeatherResponse {
  data?: Array<{
    lokasi: WeatherLocation;
    cuaca: WeatherForecastSlot[][];
  }>;
}

/**
 * Format BMKG 3-hourly weather forecast slots into readable markdown.
 */
export function formatWeatherForecast(
  lokasi: WeatherLocation,
  cuacaDays: WeatherForecastSlot[][],
  maxDays = 3,
): string {
  const days = cuacaDays.slice(0, maxDays);
  if (days.length === 0) {
    return `No forecast slots available for ${lokasi.desa} (${lokasi.adm4}).`;
  }

  const lines: string[] = [
    `Weather Forecast: **${lokasi.desa}, ${lokasi.kecamatan}, ${lokasi.kotkab}, ${lokasi.provinsi}**`,
    `ADM4: ${lokasi.adm4} | Coordinates: ${lokasi.lat}, ${lokasi.lon} | Timezone: ${lokasi.timezone}`,
  ];

  days.forEach((slots, dayIdx) => {
    lines.push('', `### Day ${dayIdx + 1}`);
    for (const s of slots) {
      const desc = s.weather_desc_en ? `${s.weather_desc} (${s.weather_desc_en})` : s.weather_desc;
      const rain = typeof s.tp === 'number' && Number.isFinite(s.tp) ? ` | Rain: ${s.tp} mm` : '';
      lines.push(
        `- ${s.local_datetime}: ${desc} | ${s.t}°C | Humidity: ${s.hu}% | Wind: ${s.wd} ${s.ws} km/h${rain}`,
      );
    }
  });

  return lines.join('\n');
}

export function registerWeatherTools(server: McpServer): void {
  server.tool(
    'get_weather_forecast',
    'Get official BMKG 3-day, 3-hourly weather forecast (temperature °C, humidity %, wind direction/speed km/h, rainfall mm, Indonesian/English sky conditions) for an Indonesian city or village. Pass `city` for instant 1-step lookup of major cities (no need to call `list_regions` first), or `adm4` for a specific village/kelurahan. Use `get_weather_warnings` for live severe weather alerts.',
    {
      adm4: z
        .string()
        .regex(/^\d{2}\.\d{2}\.\d{2}\.\d{4}$/, 'Expected ADM4 code format like "31.71.03.1001"')
        .optional()
        .describe(
          'Indonesian ADM4 village/kelurahan code in XX.XX.XX.XXXX format (e.g. "31.71.03.1001"). Takes precedence over `city` if both are provided.',
        ),
      city: z
        .string()
        .min(1)
        .optional()
        .describe(
          'Major Indonesian city or area name for 1-step lookup (e.g. "Medan", "Jakarta Selatan", "Bandung", "Bali", "Surabaya", "Yogyakarta"). Ignored if `adm4` is provided.',
        ),
      days: z
        .number()
        .int()
        .min(1)
        .max(3)
        .default(2)
        .describe('Number of forecast days to include, 1–3 (default: 2).'),
    },
    { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    async ({ adm4, city, days }) =>
      withErrorHandling(async () => {
        let resolvedAdm4 = adm4;
        if (!resolvedAdm4) {
          if (!city) {
            return textResult(
              'Please provide either `city` (e.g. "Medan", "Jakarta Selatan", "Bali") or `adm4` (e.g. "31.71.03.1001"). Use list_regions to find ADM4 codes for smaller towns.',
            );
          }
          const match = resolveCityAdm4(city);
          if (!match) {
            return textResult(
              `No built-in city default found for "${city}". Use list_regions (provinces -> regencies -> districts -> villages) to look up its ADM4 code, then call get_weather_forecast with \`adm4\`.`,
            );
          }
          resolvedAdm4 = match.adm4;
        }

        const maxDays = days ?? 2;
        const text = await bmkgCache.getOrSet(
          bmkgCache.key('weather', resolvedAdm4, maxDays),
          async () => {
            const url = `${BMKG_WEATHER_URL}?adm4=${encodeURIComponent(resolvedAdm4)}`;
            const res = await fetchJson<WeatherResponse>(url, `BMKG weather (${resolvedAdm4})`);
            const entry = res.data?.[0];
            if (!entry) {
              return `No weather forecast found for ADM4 code "${resolvedAdm4}".`;
            }
            return formatWeatherForecast(entry.lokasi, entry.cuaca ?? [], maxDays);
          },
          15 * 60_000,
        );
        return textResult(text);
      }),
  );
}
