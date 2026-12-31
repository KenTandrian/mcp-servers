import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const EXPECTED_TOOLS = [
  'id_transit_list_operators',
  'id_transit_resolve_station',
  'id_transit_get_departures',
];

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

async function main(): Promise<void> {
  const transport = new StdioClientTransport({
    command: 'node',
    args: ['build/index.js'],
  });
  const client = new Client({ name: 'id-transit-smoke', version: '0.1.0' });

  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    for (const expected of EXPECTED_TOOLS) {
      assert.ok(names.includes(expected), `Missing tool: ${expected}`);
    }
    console.log(`tools/list OK (${names.length} tools)`);

    const ops = getText(
      await client.callTool({ name: 'id_transit_list_operators', arguments: {} }),
    );
    assert.match(ops, /basoetta/);
    assert.match(ops, /whoosh/);
    console.log('id_transit_list_operators OK');

    const resolved = getText(
      await client.callTool({
        name: 'id_transit_resolve_station',
        arguments: { query: 'BNI City', operator: 'basoetta' },
      }),
    );
    assert.match(resolved, /\*\*SUDB\*\*/);
    console.log('id_transit_resolve_station OK');

    const date = tomorrowJakarta();

    const basoetta = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'basoetta',
          origin: 'BNI City',
          destination: 'Soetta',
          date,
          limit: 3,
        },
      }),
    );
    assert.match(basoetta, /SUDB.*BST/);
    assert.match(basoetta, /seats/);
    console.log('basoetta live OK');

    const yia = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: { operator: 'yia', origin: 'Tugu', destination: 'YIA', date, limit: 3 },
      }),
    );
    assert.match(yia, /YK.*YIA/);
    console.log('yia live OK');

    let kualanamuRes = await client.callTool({
      name: 'id_transit_get_departures',
      arguments: { operator: 'kualanamu', origin: 'Medan', destination: 'KNO', date, limit: 3 },
    });
    let kualanamuErrText =
      kualanamuRes.isError === true
        ? ((kualanamuRes.content as Array<{ text?: string }>)[0]?.text ?? '')
        : '';
    if (/status 10:/i.test(kualanamuErrText)) {
      const today = todayJakarta();
      console.warn(
        `Railink has not published ${date} yet (status 10); retrying kualanamu with today (${today})`,
      );
      kualanamuRes = await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'kualanamu',
          origin: 'Medan',
          destination: 'KNO',
          date: today,
          all_day: true,
          limit: 3,
        },
      });
      kualanamuErrText =
        kualanamuRes.isError === true
          ? ((kualanamuRes.content as Array<{ text?: string }>)[0]?.text ?? '')
          : '';
    }
    if (process.env.CI === 'true' && /HTTP 403/.test(kualanamuErrText)) {
      console.log('kualanamu skipped on CI runner (HTTP 403 geo-block; verified via smoke-remote)');
    } else {
      const kualanamu = getText(kualanamuRes);
      assert.match(kualanamu, /MDN.*KNM/);
      if (!/booking window.*closed/i.test(kualanamu)) {
        assert.match(kualanamu, /seats/);
      }
      console.log('kualanamu live OK');
    }

    const whoosh = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'whoosh',
          origin: 'Halim',
          destination: 'Padalarang',
          date,
          limit: 3,
        },
      }),
    );
    assert.match(whoosh, /IDHMA.*IDPGA/);
    assert.match(whoosh, /Train G/);
    console.log('whoosh live OK');

    const mrtj = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'mrtj',
          origin: 'Lebak Bulus',
          destination: 'Bundaran HI',
          date,
          after_time: '08:00',
          limit: 3,
        },
      }),
    );
    assert.match(mrtj, /LBB.*BHI/);
    console.log('mrtj live OK');

    const lrtj = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'lrtj',
          origin: 'Kelapa Gading',
          destination: 'Velodrome',
          date,
          after_time: '08:00',
          limit: 3,
        },
      }),
    );
    assert.match(lrtj, /KPG.*VEL/);
    assert.match(lrtj, /Rp5\.000/);
    console.log('lrtj live OK');

    const jabodebek = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'lrt_jabodebek',
          origin: 'Dukuh Atas',
          destination: 'Halim',
          date,
          after_time: '08:00',
          limit: 3,
        },
      }),
    );
    assert.match(jabodebek, /ST_DUKUH_ATAS.*ST_HALIM/);
    console.log('lrt_jabodebek live OK');

    const krlRes = await client.callTool({
      name: 'id_transit_get_departures',
      arguments: {
        operator: 'krl_jabodetabek',
        origin: 'Manggarai',
        destination: 'Jakarta Kota',
        date,
        after_time: '08:00',
        limit: 3,
      },
    });
    const krlErrText =
      krlRes.isError === true ? ((krlRes.content as Array<{ text?: string }>)[0]?.text ?? '') : '';
    if (process.env.CI === 'true' && /HTTP 403/.test(krlErrText)) {
      console.log('krl_jabodetabek skipped on CI runner (HTTP 403 WAF; verified via smoke-remote)');
    } else {
      const krl = getText(krlRes);
      assert.match(krl, /Manggarai.*Jakarta Kota/);
      assert.match(krl, /\*\*08:/);
      console.log('krl_jabodetabek live OK');
    }

    const palembang = getText(
      await client.callTool({
        name: 'id_transit_get_departures',
        arguments: {
          operator: 'lrt_palembang',
          origin: 'Ampera',
          destination: 'PLM',
          date,
          after_time: '08:00',
          limit: 3,
        },
      }),
    );
    assert.match(palembang, /Ampera.*Bandara/);
    console.log('lrt_palembang live OK');
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
