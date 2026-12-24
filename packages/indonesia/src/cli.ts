#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createIndonesiaMcpServer, parseModules } from './server.js';

function getModulesFromArgs(): string | undefined {
  const arg = process.argv.find((a) => a.startsWith('--modules='));
  if (arg) return arg.slice('--modules='.length);
  const idx = process.argv.indexOf('--modules');
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return process.env.ID_MCP_MODULES;
}

const modules = parseModules(getModulesFromArgs());
const server = createIndonesiaMcpServer(modules);
const transport = new StdioServerTransport();
await server.connect(transport);
