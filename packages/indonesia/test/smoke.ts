import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createIndonesiaHttpServer } from '../src/http.js';

function getText(result: Awaited<ReturnType<Client['callTool']>>): string {
  assert.notEqual(result.isError, true, `Unexpected tool error: ${JSON.stringify(result)}`);
  const content = result.content as Array<{ type: string; text?: string }>;
  assert.ok(content.length > 0 && content[0]?.type === 'text' && content[0].text);
  return content[0].text;
}

async function main(): Promise<void> {
  const httpServer = createIndonesiaHttpServer();
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health endpoint
    const healthRes = await fetch(`${baseUrl}/`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; endpoint: string };
    assert.equal(health.status, 'ok');
    console.log('GET / health OK');

    // 2. Default remote MCP over Streamable HTTP (transit, weather, finance, news -> 13 tools)
    const fullClient = new Client({ name: 'indonesia-smoke-full', version: '0.1.0' });
    const fullTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
    await fullClient.connect(fullTransport);
    try {
      const { tools } = await fullClient.listTools();
      assert.equal(tools.length, 13, `Expected 13 default remote tools, got ${tools.length}`);
      console.log(`Streamable HTTP /mcp OK (${tools.length} tools)`);

      const resolved = getText(
        await fullClient.callTool({
          name: 'id_transit_resolve_station',
          arguments: { query: 'BNI City', operator: 'basoetta' },
        }),
      );
      assert.match(resolved, /\*\*SUDB\*\*/);
      console.log('id_transit_resolve_station over HTTP OK');

      const eq = getText(
        await fullClient.callTool({ name: 'get_latest_earthquake', arguments: {} }),
      );
      assert.match(eq, /Latest BMKG Earthquake/);
      console.log('get_latest_earthquake over HTTP OK');
    } finally {
      await fullClient.close();
    }

    // 3. Module-filtered MCP (?modules=transit,weather -> 7 tools)
    const filteredClient = new Client({ name: 'indonesia-smoke-filtered', version: '0.1.0' });
    const filteredTransport = new StreamableHTTPClientTransport(
      new URL(`${baseUrl}/mcp?modules=transit,weather`),
    );
    await filteredClient.connect(filteredTransport);
    try {
      const { tools } = await filteredClient.listTools();
      assert.equal(tools.length, 7, `Expected 7 filtered tools, got ${tools.length}`);
      console.log(`Streamable HTTP /mcp?modules=transit,weather OK (${tools.length} tools)`);
    } finally {
      await filteredClient.close();
    }
  } finally {
    await new Promise<void>((resolve, reject) =>
      httpServer.close((err) => (err ? reject(err) : resolve())),
    );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
