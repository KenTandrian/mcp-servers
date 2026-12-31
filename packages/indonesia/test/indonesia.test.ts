import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { checkMemoryRateLimit } from '../src/rate-limit.ts';
import {
  ALL_MODULES,
  DEFAULT_REMOTE_MODULES,
  INDONESIA_MCP_VERSION,
  parseModules,
} from '../src/server.ts';
import { handleHealthRequest, handleMcpRequest } from '../src/web.ts';

describe('parseModules', () => {
  it('defaults to all modules when omitted or empty', () => {
    assert.deepEqual(parseModules(undefined), [...ALL_MODULES]);
    assert.deepEqual(parseModules(''), [...ALL_MODULES]);
    assert.deepEqual(parseModules('   '), [...ALL_MODULES]);
  });

  it('filters valid modules and deduplicates', () => {
    assert.deepEqual(parseModules('transit, weather, transit, invalid'), ['transit', 'weather']);
  });

  it('falls back to all modules when all requested names are unknown', () => {
    assert.deepEqual(parseModules('foo,bar'), [...ALL_MODULES]);
  });
});

describe('handleHealthRequest', () => {
  it('keeps INDONESIA_MCP_VERSION in sync with package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    assert.equal(INDONESIA_MCP_VERSION, pkg.version);
  });

  it('keeps plugins/indonesia Agent Plugin manifests valid and version-synced', () => {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      version: string;
    };
    const plugin = JSON.parse(
      readFileSync(new URL('../../../plugins/indonesia/plugin.json', import.meta.url), 'utf8'),
    ) as Record<string, unknown>;
    const mcp = JSON.parse(
      readFileSync(new URL('../../../plugins/indonesia/mcp.json', import.meta.url), 'utf8'),
    ) as {
      $schema: string;
      mcpServers: Record<string, { type: string; url?: string }>;
    };

    assert.equal(plugin.$schema, 'https://agent-plugins.org/schemas/1.1.0/plugin.schema.json');
    assert.equal(plugin.name, 'indonesia');
    assert.equal(plugin.version, pkg.version);
    assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.1.0/mcp.schema.json');
    assert.equal(mcp.mcpServers.indonesia?.type, 'streamable-http');
    assert.equal(mcp.mcpServers.indonesia?.url, 'https://id-mcp.kentandrian.com/mcp');

    const iconPng = readFileSync(
      new URL('../../../plugins/indonesia/assets/icon.png', import.meta.url),
    );
    assert.equal(iconPng.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(iconPng.readUInt32BE(16), 512);
    assert.equal(iconPng.readUInt32BE(20), 512);
  });

  it('returns status JSON on /health with /mcp endpoint and modules list', async () => {
    const res = handleHealthRequest(new Request('https://id.kentandrian.com/health'));
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      status: string;
      endpoint: string;
      defaultModules: string[];
      allModules: string[];
    };
    assert.equal(body.status, 'ok');
    assert.equal(body.endpoint, 'https://id.kentandrian.com/mcp');
    assert.deepEqual(body.defaultModules, [...DEFAULT_REMOTE_MODULES]);
    assert.deepEqual(body.allModules, [...ALL_MODULES]);
  });

  it('returns HTML landing page on / for browsers and social crawlers (Accept: */*)', async () => {
    const res = handleHealthRequest(
      new Request('https://id-mcp.kentandrian.com/', {
        headers: { Accept: '*/*' },
      }),
    );
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') ?? '', /text\/html/);
    const html = await res.text();
    assert.match(html, /indonesia-mcp/);
    assert.match(html, /og:image/);
    assert.match(html, /https:\/\/id-mcp\.kentandrian\.com\/og\.png/);
  });

  it('returns 405 Method Not Allowed on GET /mcp for stateless Streamable HTTP', async () => {
    const res = await handleMcpRequest(
      new Request('https://id.kentandrian.com/mcp', { method: 'GET' }),
    );
    assert.equal(res.status, 405);
  });
});

describe('checkMemoryRateLimit', () => {
  it('allows up to limit requests and blocks subsequent ones until window resets', () => {
    const key = 'test-ip-1';
    const t0 = 1_700_000_000_000;
    assert.equal(checkMemoryRateLimit(key, 2, 60, t0).allowed, true);
    assert.equal(checkMemoryRateLimit(key, 2, 60, t0 + 100).allowed, true);
    const blocked = checkMemoryRateLimit(key, 2, 60, t0 + 200);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.equal(checkMemoryRateLimit(key, 2, 60, t0 + 61_000).allowed, true);
  });
});
