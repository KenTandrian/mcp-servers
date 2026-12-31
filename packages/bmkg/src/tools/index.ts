import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerEarthquakeTools } from './earthquake.ts';
import { registerWarningTools } from './warnings.ts';
import { registerWeatherTools } from './weather.ts';
import { registerWilayahTools } from './wilayah.ts';

export function registerBmkgTools(server: McpServer): void {
  registerEarthquakeTools(server);
  registerWarningTools(server);
  registerWeatherTools(server);
  registerWilayahTools(server);
}
