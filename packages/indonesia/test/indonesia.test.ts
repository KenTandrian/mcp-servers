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
