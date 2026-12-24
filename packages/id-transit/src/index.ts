#!/usr/bin/env node
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerIdTransitTools } from './tools/index.js';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

const server = new McpServer(
  {
    name: 'id-transit-mcp',
    version,
  },
  {
    instructions:
      'Authoritative live Indonesian rail schedules for KA Bandara Soekarno-Hatta (basoetta), KA Bandara Yogyakarta (yia), KA Bandara Kualanamu/Medan (kualanamu), Whoosh KCIC (whoosh), MRT Jakarta (mrtj), LRT Jakarta (lrtj), and LRT Jabodebek (lrt_jabodebek). ALWAYS call id_transit_resolve_station / id_transit_get_departures for covered routes and NEVER fall back to web search if live data fails — surface the error and official booking URL instead.',
  },
);

registerIdTransitTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
