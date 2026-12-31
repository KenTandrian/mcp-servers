import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createIndonesiaHttpServer } from '../src/http.ts';

function getText(result: Awaited<ReturnType<Client['callTool']>>): string {
  assert.notEqual(result.isError, true, `Unexpected tool error: ${JSON.stringify(result)}`);
  const content = result.content as Array<{ type: string; text?: string }>;
  assert.ok(content.length > 0 && content[0]?.type === 'text' && content[0].text);
  return content[0].text;
}

function jakartaDateOffset(days: number): string {
  const d = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function todayJakarta(): string {
  return jakartaDateOffset(0);
}

function tomorrowJakarta(): string {
  return jakartaDateOffset(1);
}

async function runSuite(baseUrl: string): Promise<void> {
  // 1. Health endpoint & HTML landing page
  const healthRes = await fetch(`${baseUrl}/health`);
  assert.equal(healthRes.status, 200);
  const health = (await healthRes.json()) as { status: string; endpoint: string };
  assert.equal(health.status, 'ok');
  console.log(`GET ${baseUrl}/health OK`);

  const htmlRes = await fetch(`${baseUrl}/`, { headers: { Accept: 'text/html' } });
  assert.equal(htmlRes.status, 200);
  assert.match(htmlRes.headers.get('content-type') ?? '', /text\/html/);
  console.log(`GET ${baseUrl}/ HTML OK`);

  // 2. Stateless Streamable HTTP spec: GET /mcp returns 405
  const getMcpRes = await fetch(`${baseUrl}/mcp`, {
    headers: { Accept: 'text/event-stream' },
  });
  assert.equal(getMcpRes.status, 405, `Expected 405 on GET /mcp, got ${getMcpRes.status}`);
  console.log('GET /mcp -> 405 OK');

  // 3. Default remote MCP over Streamable HTTP (transit, weather, finance, news, cards -> 22 tools)
  const fullClient = new Client({ name: 'indonesia-smoke-full', version: '0.1.0' });
  const fullTransport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`));
  await fullClient.connect(fullTransport);
  try {
    const { tools } = await fullClient.listTools();
    assert.equal(tools.length, 22, `Expected 22 default remote tools, got ${tools.length}`);
    for (const tool of tools) {
      assert.equal(
        tool.annotations?.readOnlyHint,
        true,
        `Expected readOnlyHint: true on tool ${tool.name}`,
      );
    }
    console.log(`Streamable HTTP /mcp OK (${tools.length} tools, all readOnlyHint: true)`);

    const resolved = getText(
      await fullClient.callTool({
        name: 'id_transit_resolve_station',
        arguments: { query: 'BNI City', operator: 'basoetta' },
      }),
    );
    assert.match(resolved, /\*\*SUDB\*\*/);
    console.log('id_transit_resolve_station over HTTP OK');

    const date = tomorrowJakarta();
    const basoetta = getText(
      await fullClient.callTool({
        name: 'id_transit_get_departures',
        arguments: { operator: 'basoetta', origin: 'SUDB', destination: 'BST', date, limit: 2 },
      }),
    );
    assert.match(basoetta, /SUDB.*BST/);
    console.log('id_transit_get_departures (basoetta) over HTTP OK');

    if (process.env.MCP_URL) {
      let kualanamuRes = await fullClient.callTool({
        name: 'id_transit_get_departures',
        arguments: { operator: 'kualanamu', origin: 'Medan', destination: 'KNO', date, limit: 2 },
      });
      const kualanamuErr =
        kualanamuRes.isError === true
          ? ((kualanamuRes.content as Array<{ text?: string }>)[0]?.text ?? '')
          : '';
      if (/status 10:/i.test(kualanamuErr)) {
        const today = todayJakarta();
        console.warn(
          `Railink has not published ${date} yet (status 10); retrying kualanamu with today (${today})`,
        );
        kualanamuRes = await fullClient.callTool({
          name: 'id_transit_get_departures',
          arguments: {
            operator: 'kualanamu',
            origin: 'Medan',
            destination: 'KNO',
            date: today,
            all_day: true,
            limit: 2,
          },
        });
      }
      const kualanamu = getText(kualanamuRes);
      assert.match(kualanamu, /MDN.*KNM/);
      console.log('id_transit_get_departures (kualanamu) over remote HTTP OK');

      const krl = getText(
        await fullClient.callTool({
          name: 'id_transit_get_departures',
          arguments: {
            operator: 'krl_jabodetabek',
            origin: 'Manggarai',
            destination: 'Jakarta Kota',
            date,
            after_time: '08:00',
            limit: 2,
          },
        }),
      );
      assert.match(krl, /Manggarai.*Jakarta Kota/);
      console.log('id_transit_get_departures (krl_jabodetabek) over remote HTTP OK');
    }

    const eq = getText(await fullClient.callTool({ name: 'get_latest_earthquake', arguments: {} }));
    assert.match(eq, /Latest BMKG Earthquake/);
    console.log('get_latest_earthquake over HTTP OK');

    const isRemote = Boolean(process.env.MCP_URL);
    const fxResult = await fullClient.callTool({
      name: 'get_idr_exchange_rate',
      arguments: { currency: 'USD' },
    });
    const fxRaw = (fxResult.content as Array<{ type: string; text?: string }>)[0]?.text ?? '';
    if (
      process.env.CI === 'true' &&
      !isRemote &&
      fxResult.isError === true &&
      /non-XML response|non-table response|WAF block|HTTP 403|ECONNRESET/i.test(fxRaw)
    ) {
      console.warn(
        `SKIP get_idr_exchange_rate on local CI runner (bi.go.id WAF-blocked runner IP; verified by live Vercel sin1 smoke): ${fxRaw}`,
      );
    } else {
      const fx = getText(fxResult);
      assert.match(fx, /USD\/IDR/);
      console.log('get_idr_exchange_rate over HTTP OK');
    }

    if (isRemote) {
      const biRate = getText(
        await fullClient.callTool({ name: 'get_bi_rate', arguments: { limit: 3 } }),
      );
      assert.match(biRate, /Current BI-Rate: \*\*\d+\.\d{2}%\*\*/);
      console.log('get_bi_rate over remote HTTP OK');
    }

    const kursPajak = getText(
      await fullClient.callTool({
        name: 'get_kurs_pajak',
        arguments: { currency: 'USD' },
      }),
    );
    assert.match(kursPajak, /Kementerian Keuangan Kurs Pajak: \*\*USD\/IDR\*\*/);
    console.log('get_kurs_pajak over HTTP OK');

    const taxInterest = getText(
      await fullClient.callTool({
        name: 'get_tax_interest_rates',
        arguments: {},
      }),
    );
    assert.match(taxInterest, /Tarif Bunga KUP/);
    console.log('get_tax_interest_rates over HTTP OK');

    const cards = getText(
      await fullClient.callTool({
        name: 'id_cards_compare_spend',
        arguments: { amount: 50000, currency: 'JPY', limit: 3 },
      }),
    );
    assert.match(cards, /Spend Comparison/);
    console.log('id_cards_compare_spend over HTTP OK');
  } finally {
    await fullClient.close();
  }

  // 4. Module-filtered MCP (?modules=transit,weather -> 8 tools)
  const filteredClient = new Client({ name: 'indonesia-smoke-filtered', version: '0.1.0' });
  const filteredTransport = new StreamableHTTPClientTransport(
    new URL(`${baseUrl}/mcp?modules=transit,weather`),
  );
  await filteredClient.connect(filteredTransport);
  try {
    const { tools } = await filteredClient.listTools();
    assert.equal(tools.length, 8, `Expected 8 filtered tools, got ${tools.length}`);
    console.log(`Streamable HTTP /mcp?modules=transit,weather OK (${tools.length} tools)`);
  } finally {
    await filteredClient.close();
  }
}

async function main(): Promise<void> {
  const remoteUrl = process.env.MCP_URL?.replace(/\/+$/, '');
  if (remoteUrl) {
    await runSuite(remoteUrl);
    return;
  }

  const httpServer = createIndonesiaHttpServer();
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address() as AddressInfo;
  try {
    await runSuite(`http://127.0.0.1:${port}`);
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
