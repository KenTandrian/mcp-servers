#!/usr/bin/env node
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerIdCardsTools } from './tools/index.js';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

const server = new McpServer(
  {
    name: 'id-cards-mcp',
    version,
  },
  {
    instructions:
      'Curated Indonesian credit cards and multi-currency/travel debit cards with deterministic miles, cashback, and FX net-value comparison. Use id_cards_compare_spend to rank credit vs. 0%-FX debit cards for domestic or overseas transactions.',
  },
);

registerIdCardsTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
