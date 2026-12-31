import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatBiKurs, isBiKursXml, parseBiKursXml } from '../src/tools/bi-kurs.ts';
import { formatBiRate, isBiRatePage, parseBiRateHtml } from '../src/tools/bi-rate.ts';
import {
  formatCryptoComparison,
  formatCryptoPrices,
  normalizeIndodaxTickers,
  normalizePintuPrices,
} from '../src/tools/crypto.ts';
import { formatGoldPrice } from '../src/tools/gold.ts';
import { formatKursPajak, parseKursPajakHtml } from '../src/tools/kurs-pajak.ts';
import { formatTaxInterestRates, parseTaxInterestHtml } from '../src/tools/tax-interest.ts';

describe('id-finance parsers and formatters', () => {
  it('parses Bank Indonesia XML and formats exchange rate summary', () => {
    const xml = `<NewDataSet>
      <Table>
        <nil_subkurslokal>1.00</nil_subkurslokal>
        <beli_subkurslokal>18126.91</beli_subkurslokal>
        <jual_subkurslokal>18309.09</jual_subkurslokal>
        <tgl_subkurslokal>2026-11-16T00:00:00+07:00</tgl_subkurslokal>
        <mts_subkurslokal>USD  </mts_subkurslokal>
      </Table>
    </NewDataSet>`;

    const rows = parseBiKursXml(xml);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.currency, 'USD');
    assert.equal(rows[0]?.date, '2026-11-16');
    assert.equal(rows[0]?.mid, (18126.91 + 18309.09) / 2);

    const output = formatBiKurs('USD', rows);
    assert.match(output, /Bank Indonesia Kurs Transaksi: \*\*USD\/IDR\*\*/);
    assert.match(output, /Date: 2026-11-16/);
    assert.equal(isBiKursXml(xml), true);
    assert.equal(isBiKursXml('<html><body>Request Rejected</body></html>'), false);
  });

  it('picks the latest date and orders history newest-first regardless of input order', () => {
    const descendingRows = [
      { currency: 'USD', unit: 1, buy: 18177.65, sell: 18360.35, mid: 18269, date: '2026-11-20' },
      { currency: 'USD', unit: 1, buy: 18160.74, sell: 18343.26, mid: 18252, date: '2026-11-19' },
      { currency: 'USD', unit: 1, buy: 18126.91, sell: 18309.09, mid: 18218, date: '2026-11-16' },
    ];

    const output = formatBiKurs('USD', descendingRows);
    assert.match(output, /Date: 2026-11-20/);
    const idx20 = output.indexOf('- 2026-11-20:');
    const idx19 = output.indexOf('- 2026-11-19:');
    const idx16 = output.indexOf('- 2026-11-16:');
    assert.ok(idx20 !== -1 && idx19 !== -1 && idx16 !== -1);
    assert.ok(idx20 < idx19 && idx19 < idx16);
  });

  it('normalizes Indodax and Pintu prices and formats comparison', () => {
    const indodax = normalizeIndodaxTickers({
      btc_idr: {
        buy: '1183000000',
        sell: '1184000000',
        last: '1183500000',
        high: '1200000000',
        low: '1170000000',
        name: 'Bitcoin',
      },
      btc_usdt: {
        buy: '90000',
        sell: '90100',
        last: '90050',
        high: '91000',
        low: '89000',
        name: 'Bitcoin',
      },
    });
    assert.equal(indodax.length, 1);
    assert.equal(indodax[0]?.symbol, 'BTC');

    const pintu = normalizePintuPrices([
      {
        pair: 'btc/idr',
        latestPrice: '1180000000',
        day: '1.25',
        week: '4.50',
        month: '10.00',
        year: '50.00',
      },
      {
        pair: 'btc/usdt',
        latestPrice: '90000',
        day: '1.0',
        week: '2.0',
        month: '3.0',
        year: '4.0',
      },
    ]);
    assert.equal(pintu.length, 1);
    assert.equal(pintu[0]?.symbol, 'BTC');

    const listText = formatCryptoPrices([...indodax, ...pintu], ['BTC'], 10);
    assert.match(listText, /\*\*BTC\/IDR\*\* \(Indodax\)/);
    assert.match(listText, /\*\*BTC\/IDR\*\* \(Pintu\)/);

    const cmpText = formatCryptoComparison('BTC', indodax[0], pintu[0]);
    assert.match(cmpText, /\*\*BTC\/IDR\*\* Exchange Comparison/);
    assert.match(cmpText, /Spread \(Indodax vs Pintu\)/);
  });

  it('formats Pegadaian gold buy/buyback prices and gram totals', () => {
    const out = formatGoldPrice(
      {
        tglBerlaku: '2026-12-26',
        hargaJual: 22500,
        hargaBeli: 21820,
        unit: '0.01',
      },
      5,
    );
    assert.match(out, /Effective: 2026-12-26/);
    assert.match(out, /2\.250\.000 \/ gram/);
    assert.match(out, /2\.182\.000 \/ gram/);
    assert.match(out, /For \*\*5 g\*\*:/);
    assert.match(out, /11\.250\.000/);
  });

  it('parses Bank Indonesia BI-Rate HTML table and computes bps change', () => {
    const html = `<table>
      <tr><td>1</td><td>16 Desember 2026</td><td>6,25 %</td><td><a href="#">Lihat</a></td></tr>
      <tr><td>2</td><td>18 November 2026</td><td>6,00 %</td><td><a href="#">Lihat</a></td></tr>
    </table>`;

    const entries = parseBiRateHtml(html);
    assert.equal(entries.length, 2);
    assert.equal(entries[0]?.dateLabel, '16 Desember 2026');
    assert.equal(entries[0]?.ratePct, 6.25);

    const out = formatBiRate(entries, 2);
    assert.match(out, /Current BI-Rate: \*\*6\.25%\*\* as of 16 Desember 2026 \(\+25 bps/);
    assert.match(out, /- 18 November 2026: \*\*6\.00%\*\*/);
    assert.equal(isBiRatePage(`<h1>BI-Rate</h1><th>Tanggal</th>${html}`), true);
    assert.equal(
      isBiRatePage(`<h1>Bank Indonesia</h1><table><tr><td>Maintenance</td></tr></table>`),
      false,
    );
    assert.equal(isBiRatePage('<html><body>Request Rejected</body></html>'), false);
  });

  it('parses Kemenkeu Kurs Pajak HTML including per-100 JPY conversion', () => {
    const html = `
      <p>KMK Nomor 62/MK/EF.2/2026</p>
      <p>Tanggal berlaku: 30 Desember 2026 - 05 Januari 2027</p>
      <table>
        <tr><th>No</th><th>Mata Uang</th><th>Nilai</th><th>Perubahan</th></tr>
        <tr><td>1</td><td><span class="hidden-xs">Dolar Amerika Serikat (USD)</span><span class="visible-xs-inline">USD</span></td><td>18.436,00</td><td>6,00</td></tr>
        <tr><td>13</td><td><span class="hidden-xs">Yen Jepang (JPY)</span><span class="visible-xs-inline">JPY</span></td><td>11.394,31</td><td>6,47</td></tr>
      </table>
    `;

    const snap = parseKursPajakHtml(html);
    assert.equal(snap.decree, 'KMK Nomor 62/MK/EF.2/2026');
    assert.equal(snap.effectivePeriod, '30 Desember 2026 - 05 Januari 2027');
    assert.equal(snap.rates.length, 2);
    assert.equal(snap.rates[0]?.rateIdr, 18436);
    assert.equal(snap.rates[1]?.unit, 100);
    assert.equal(snap.rates[1]?.rateIdr, 11394.31);

    const jpyOut = formatKursPajak(snap, 'JPY', 1000);
    assert.match(jpyOut, /per 100 JPY/);
    assert.match(jpyOut, /113\.943,10/);
  });

  it('parses Kemenkeu Tarif Bunga Sanksi & Imbalan HTML and estimates penalty with 24-month cap', () => {
    const html = `
      <p>KMK Nomor 57/MK/EF.2/2026</p>
      <p>Tanggal berlaku: 01 Desember 2026 - 31 Desember 2026</p>
      <table>
        <tr><th>No</th><th>Ketentuan</th><th>Tarif bunga per bulan</th></tr>
        <tr><td>1</td><td>Pasal 19 ayat (1), Pasal 19 ayat (2), dan Pasal 19 ayat (3)</td><td>0,64% (nol koma enam empat persen)</td></tr>
        <tr><td>2</td><td>Pasal 8 ayat (2), Pasal 8 ayat (2a), Pasal 9 ayat (2a), Pasal 9 ayat (2b), dan Pasal 14 ayat (3)</td><td>1,05% (satu koma nol lima persen)</td></tr>
      </table>
      <table>
        <tr><th>Ketentuan</th><th>Tarif bunga per bulan</th></tr>
        <tr><td>Pasal 11 ayat (3), Pasal 17B ayat (3), Pasal 17B ayat (4), dan Pasal 27B ayat (4)</td><td>0,64% (nol koma enam empat persen)</td></tr>
      </table>
    `;

    const snap = parseTaxInterestHtml(html);
    assert.equal(snap.decree, 'KMK Nomor 57/MK/EF.2/2026');
    assert.equal(snap.effectivePeriod, '01 Desember 2026 - 31 Desember 2026');
    assert.equal(snap.tiers.length, 3);
    assert.equal(snap.tiers.filter((t) => t.kind === 'sanksi').length, 2);
    assert.equal(snap.tiers.filter((t) => t.kind === 'imbalan').length, 1);

    const out = formatTaxInterestRates(snap, 20_000_000, 3);
    assert.match(out, /1\.05%\/month/);
    assert.match(out, /630\.000/);

    const capped = formatTaxInterestRates(snap, 10_000_000, 30);
    assert.match(capped, /capped at \*\*24 months\*\*/);
  });
});
