import { registerBmkgTools } from '@kentandrian/bmkg-mcp';
import { registerIdCardsTools } from '@kentandrian/id-cards-mcp';
import { registerIdFinanceTools } from '@kentandrian/id-finance-mcp';
import { registerIdNewsTools } from '@kentandrian/id-news-mcp';
import { registerIdTransitTools } from '@kentandrian/id-transit-mcp';
import { registerTokopediaTools } from '@kentandrian/tokopedia-mcp';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

export const ALL_MODULES = ['transit', 'weather', 'finance', 'news', 'cards', 'tokopedia'] as const;
export const DEFAULT_REMOTE_MODULES = ['transit', 'weather', 'finance', 'news', 'cards'] as const;
export type ModuleId = (typeof ALL_MODULES)[number];

const MODULE_SET = new Set<string>(ALL_MODULES);

export const INDONESIA_MCP_VERSION = '0.1.0';

export const INDONESIA_MCP_INSTRUCTIONS = [
  'All-in-one live Indonesian data server covering rail transit, BMKG weather/earthquakes, Bank Indonesia FX & crypto, news, and Tokopedia.',
  'Routing rules:',
  '- Indonesian rail schedules (KA Bandara Basoetta, YIA & Kualanamu/Medan, Whoosh KCIC, KRL Commuter Line Jabodetabek, MRT Jakarta, LRT Jakarta, LRT Jabodebek, LRT Palembang): ALWAYS use id_transit_resolve_station and id_transit_get_departures. NEVER fall back to web search for covered routes — if live data fails, surface the error and official booking URL.',
  '- Indonesian weather forecasts, earthquakes, and region codes: use BMKG tools (get_weather_forecast, get_latest_earthquake, get_recent_earthquakes, list_regions).',
  '- Official Bank Indonesia IDR exchange rates and IDR crypto tickers (Indodax, Pintu): use get_idr_exchange_rate, get_crypto_prices_idr, and compare_crypto_idr.',
  '- Indonesian news (CNBC Indonesia, Antara, Tempo): use get_latest_news, search_news, and list_news_sources.',
  '- Indonesian credit & multi-currency debit cards (miles, cashback, FX net-value comparison, live BCA/Mandiri/CIMB promos): use id_cards_list, id_cards_get, id_cards_compare_spend, and id_cards_search_promos.',
  '- Tokopedia product/shop/review lookup: use search_products, get_shop_info, get_product_reviews, etc.',
].join('\n');

export function parseModules(
  raw?: string | null,
  fallback: readonly ModuleId[] = ALL_MODULES,
): ModuleId[] {
  if (!raw?.trim()) return [...fallback];
  const requested = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ModuleId => MODULE_SET.has(s));
  return requested.length > 0 ? [...new Set(requested)] : [...fallback];
}

export function createIndonesiaMcpServer(modules: readonly ModuleId[] = ALL_MODULES): McpServer {
  const server = new McpServer(
    {
      name: 'indonesia-mcp',
      version: INDONESIA_MCP_VERSION,
    },
    {
      instructions: INDONESIA_MCP_INSTRUCTIONS,
    },
  );

  for (const mod of modules) {
    switch (mod) {
      case 'transit':
        registerIdTransitTools(server);
        break;
      case 'weather':
        registerBmkgTools(server);
        break;
      case 'finance':
        registerIdFinanceTools(server);
        break;
      case 'news':
        registerIdNewsTools(server);
        break;
      case 'cards':
        registerIdCardsTools(server);
        break;
      case 'tokopedia':
        registerTokopediaTools(server);
        break;
    }
  }

  return server;
}
