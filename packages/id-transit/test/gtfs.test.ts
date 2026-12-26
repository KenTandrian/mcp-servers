import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import {
  extractZipTextFiles,
  parseCsv,
  parseGtfsFeed,
  queryGtfsDepartures,
} from '../src/adapters/gtfs.js';

function buildMinimalZip(
  entries: Array<{ name: string; content: string; deflate?: boolean }>,
): Buffer {
  const localParts: Buffer[] = [];
  const cdParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.from(entry.content, 'utf8');
    const dataBuf = entry.deflate ? deflateRawSync(rawBuf) : rawBuf;
    const method = entry.deflate ? 8 : 0;

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(rawBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);

    const cd = Buffer.alloc(46 + nameBuf.length);
    cd.writeUInt32LE(0x02014b50, 0);
    cd.writeUInt16LE(20, 4);
    cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(method, 10);
    cd.writeUInt32LE(dataBuf.length, 20);
    cd.writeUInt32LE(rawBuf.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28);
    cd.writeUInt32LE(offset, 42);
    nameBuf.copy(cd, 46);

    localParts.push(local, dataBuf);
    cdParts.push(cd);
    offset += local.length + dataBuf.length;
  }

  const cdBuf = Buffer.concat(cdParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, cdBuf, eocd]);
}

describe('gtfs zero-dependency parser', () => {
  it('extracts stored and deflated files from a ZIP archive', () => {
    const zip = buildMinimalZip([
      { name: 'routes.txt', content: 'route_id,route_short_name\nR1,Line 1\n', deflate: false },
      { name: 'calendar.txt', content: 'service_id,monday\nWD,1\n', deflate: true },
    ]);
    const files = extractZipTextFiles(zip, new Set(['routes.txt', 'calendar.txt']));
    assert.match(files.get('routes.txt') ?? '', /Line 1/);
    assert.match(files.get('calendar.txt') ?? '', /WD,1/);
  });

  it('parses RFC-4180 CSV with quoted commas', () => {
    const rows = parseCsv('name,note\n"ModaHub, ID","Unofficial ""feed"""\n');
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.name, 'ModaHub, ID');
    assert.equal(rows[0]?.note, 'Unofficial "feed"');
  });

  it('queries active departures and fares for origin -> destination', () => {
    const files = new Map<string, string>([
      ['feed_info.txt', 'feed_publisher_name,feed_version\nModaHub,v2026\n'],
      ['routes.txt', 'route_id,route_short_name\nLRT_BLUE,Lini Bekasi\n'],
      [
        'calendar.txt',
        'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n' +
          'WEEKDAY,1,1,1,1,1,0,0,20260101,20271231\n' +
          'WEEKEND,0,0,0,0,0,1,1,20260101,20271231\n',
      ],
      [
        'trips.txt',
        'route_id,service_id,trip_id,trip_headsign\n' +
          'LRT_BLUE,WEEKDAY,T1,Jati Mulya\n' +
          'LRT_BLUE,WEEKEND,T2,Jati Mulya\n',
      ],
      [
        'stops.txt',
        'stop_id,stop_name\n' +
          'ST_DUKUH_ATAS,Dukuh Atas\n' +
          'ST_CAWANG,Cawang\n' +
          'ST_HALIM,Halim\n',
      ],
      [
        'stop_times.txt',
        'trip_id,arrival_time,departure_time,stop_id,stop_sequence\n' +
          'T1,06:05:00,06:05:00,ST_DUKUH_ATAS,1\n' +
          'T1,06:18:00,06:18:00,ST_CAWANG,5\n' +
          'T1,06:28:00,06:28:00,ST_HALIM,9\n' +
          'T2,07:00:00,07:00:00,ST_DUKUH_ATAS,1\n' +
          'T2,07:23:00,07:23:00,ST_HALIM,9\n',
      ],
      ['fare_attributes.txt', 'fare_id,price\nF1,10000\nF2,15000\n'],
      [
        'fare_rules.txt',
        'fare_id,origin_id,destination_id\nF1,ST_DUKUH_ATAS,ST_HALIM\nF2,ST_DUKUH_ATAS,ST_HALIM\n',
      ],
    ]);

    const feed = parseGtfsFeed(files);
    // 2026-12-25 is Friday (WEEKDAY)
    const { departures, fareRange } = queryGtfsDepartures(
      feed,
      'ST_DUKUH_ATAS',
      'ST_HALIM',
      '2026-12-25',
    );
    assert.equal(departures.length, 1);
    assert.equal(departures[0]?.depart, '06:05');
    assert.equal(departures[0]?.arrive, '06:28');
    assert.equal(departures[0]?.durationMin, 23);
    assert.equal(departures[0]?.fareIdr, 10000);
    assert.deepEqual(departures[0]?.intermediateStops, ['Cawang']);
    assert.deepEqual(fareRange, [10000, 15000]);
  });
});
