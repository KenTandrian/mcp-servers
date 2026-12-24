import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerEarthquakeTools } from './earthquake.js';
import { registerWeatherTools } from './weather.js';
import { registerWilayahTools } from './wilayah.js';

export function registerBmkgTools(server: McpServer): void {
  registerEarthquakeTools(server);
  registerWeatherTools(server);
  registerWilayahTools(server);
}
