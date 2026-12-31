import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const EXPECTED_TOOLS = [
  'get_idr_exchange_rate',
  'get_bi_rate',
  'get_kurs_pajak',
  'get_tax_interest_rates',
  'get_crypto_prices_idr',
  'compare_crypto_idr',
  'get_gold_price_idr',
];

function extractRawText(result: Awaited<ReturnType<Client['callTool']>>): string {
  const content = result.content as Array<{ type: string; text?: string }>;
  return content[0]?.text ?? '';
}

function isBiWafBlock(result: Awaited<ReturnType<Client['callTool']>>): boolean {
  if (result.isError !== true) return false;
  const text = extractRawText(result);
  return /non-XML response|non-table response|WAF block|HTTP 403|ECONNRESET/i.test(text);
}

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
  const client = new Client({ name: 'id-finance-smoke', version: '0.1.0' });

  await client.connect(transport);
  try {
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name);
    for (const expected of EXPECTED_TOOLS) {
      assert.ok(names.includes(expected), `Missing tool: ${expected}`);
    }
    console.log(`tools/list OK (${names.length} tools)`);

    const fxResult = await client.callTool({
      name: 'get_idr_exchange_rate',
      arguments: { currency: 'USD' },
    });
    if (process.env.CI === 'true' && isBiWafBlock(fxResult)) {
      console.warn(
        `SKIP get_idr_exchange_rate on CI runner (bi.go.id WAF-blocked runner IP; verified by live Vercel sin1 smoke): ${extractRawText(fxResult)}`,
      );
    } else {
      const fxText = getText(fxResult);
      assert.match(fxText, /Bank Indonesia Kurs Transaksi: \*\*USD\/IDR\*\*/);
      console.log('get_idr_exchange_rate OK');
    }

    const cryptoText = getText(
      await client.callTool({
        name: 'get_crypto_prices_idr',
        arguments: { exchange: 'all', symbols: ['BTC', 'ETH'], limit: 10 },
      }),
    );
    assert.match(cryptoText, /BTC\/IDR/);
    console.log('get_crypto_prices_idr OK');

    const cmpText = getText(
      await client.callTool({
        name: 'compare_crypto_idr',
        arguments: { symbol: 'BTC' },
      }),
    );
    assert.match(cmpText, /BTC\/IDR\*\* Exchange Comparison/);
    console.log('compare_crypto_idr OK');

    const goldText = getText(
      await client.callTool({
        name: 'get_gold_price_idr',
        arguments: { grams: 2 },
      }),
    );
    assert.match(goldText, /Pegadaian Tabungan Emas Gold Price/);
    assert.match(goldText, /For \*\*2 g\*\*:/);
    console.log('get_gold_price_idr OK');

    const kursPajakText = getText(
      await client.callTool({
        name: 'get_kurs_pajak',
        arguments: { currency: 'USD', amount: 100 },
      }),
    );
    assert.match(kursPajakText, /Kementerian Keuangan Kurs Pajak: \*\*USD\/IDR\*\*/);
    assert.match(kursPajakText, /Converted \*\*100 USD\*\*:/);
    console.log('get_kurs_pajak OK');

    const taxInterestText = getText(
      await client.callTool({
        name: 'get_tax_interest_rates',
        arguments: { underpaid_idr: 20_000_000, months_late: 3 },
      }),
    );
    assert.match(taxInterestText, /Tarif Bunga KUP/);
    assert.match(taxInterestText, /Sanksi Administrasi/);
    console.log('get_tax_interest_rates OK');

    const biRateResult = await client.callTool({
      name: 'get_bi_rate',
      arguments: { limit: 3 },
    });
    if (process.env.CI === 'true' && isBiWafBlock(biRateResult)) {
      console.warn(
        `SKIP get_bi_rate on CI runner (bi.go.id WAF-blocked runner IP; verified by live Vercel sin1 smoke): ${extractRawText(biRateResult)}`,
      );
    } else {
      const biRateText = getText(biRateResult);
      assert.match(biRateText, /Current BI-Rate: \*\*\d+\.\d{2}%\*\*/);
      console.log('get_bi_rate OK');
    }
  } finally {
    await client.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
