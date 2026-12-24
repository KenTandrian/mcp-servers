import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const EXPECTED_TOOLS = [
  'id_cards_list',
  'id_cards_get',
  'id_cards_compare_spend',
  'id_cards_search_promos',
];

function getText(result: Awaited<ReturnType<Client['callTool']>>): string {
  assert.notEqual(result.isError, true, `Unexpected tool error: ${JSON.stringify(result)}`);
  const content = result.content as Array<{ type: string; text?: string }>;
  assert.ok(content.length > 0 && content[0]?.type === 'text' && content[0].text);
  return content[0].text;
}

async function main(): Promise<void> {
  const transport = new StdioClientTransport({
    command: 'node',
    args: ['build/index.js'],
  });
  const client = new Client({ name: 'id-cards-smoke', version: '0.1.0' });

  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    for (const expected of EXPECTED_TOOLS) {
      assert.ok(names.includes(expected), `Missing tool: ${expected}`);
    }
    console.log(`tools/list OK (${names.length} tools)`);

    const list = getText(
      await client.callTool({ name: 'id_cards_list', arguments: { cardType: 'debit' } }),
    );
    assert.match(list, /Poket Valas/);
    console.log('id_cards_list OK');

    const detail = getText(
      await client.callTool({ name: 'id_cards_get', arguments: { query: 'UOB PRIVI Miles' } }),
    );
    assert.match(detail, /4\.500/);
    console.log('id_cards_get OK');

    const compare = getText(
      await client.callTool({
        name: 'id_cards_compare_spend',
        arguments: { amount: 50000, currency: 'JPY', limit: 5 },
      }),
    );
    assert.match(compare, /Spend Comparison/);
    console.log('id_cards_compare_spend OK');

    const promos = getText(
      await client.callTool({
        name: 'id_cards_search_promos',
        arguments: { category: 'fnb', limit: 6 },
      }),
    );
    assert.match(promos, /\[BCA\]/);
    assert.match(promos, /\[Mandiri\]/);
    assert.match(promos, /\[CIMB Niaga\]/);
    console.log('id_cards_search_promos live OK (BCA + Mandiri + CIMB Niaga)');
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
