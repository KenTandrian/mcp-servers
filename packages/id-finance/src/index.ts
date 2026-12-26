#!/usr/bin/env node
import { createRequire } from 'node:module';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerIdFinanceTools } from './tools/index.js';

const { version } = createRequire(import.meta.url)('../package.json') as { version: string };

const server = new McpServer({
  name: 'id-finance-mcp',
  version,
});

registerIdFinanceTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
