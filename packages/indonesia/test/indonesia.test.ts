import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ALL_MODULES, DEFAULT_REMOTE_MODULES, parseModules } from '../src/server.js';
import { handleHealthRequest, handleMcpRequest } from '../src/web.js';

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
  it('returns status JSON with /mcp endpoint and modules list', async () => {
    const res = handleHealthRequest(new Request('https://id.kentandrian.com/'));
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

  it('returns 405 Method Not Allowed on GET /mcp for stateless Streamable HTTP', async () => {
    const res = await handleMcpRequest(
      new Request('https://id.kentandrian.com/mcp', { method: 'GET' }),
    );
    assert.equal(res.status, 405);
  });
});
