import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeDurationMin, formatHhmm, parseRscPayload } from '../src/adapters/kci-airport.js';
import { extractLrtjStations } from '../src/adapters/lrtj.js';
import { isWeekendJakarta, parseSemicolonTimes } from '../src/adapters/mrtj.js';
import { isRailinkBookingWindowClosed, parseRailinkDepartures } from '../src/adapters/railink.js';
import { parseWhooshTravelMinutes } from '../src/adapters/whoosh.js';
import { findStationExactOrBest, OPERATORS, resolveStations } from '../src/stations.js';
import {
  formatDepartureResult,
  getCorridorIntermediateStops,
  nowTimeJakarta,
  resolveEffectiveAfterTime,
} from '../src/tools/index.js';

describe('stations resolver', () => {
  it('resolves human aliases for Basoetta stations', () => {
    const sudb = findStationExactOrBest('BNI City', 'basoetta');
    assert.equal(sudb?.code, 'SUDB');

    const bst = findStationExactOrBest('CGK', 'basoetta');
    assert.equal(bst?.code, 'BST');
  });

  it('resolves Whoosh, YIA, MRTJ, and LRTJ stations', () => {
    assert.equal(findStationExactOrBest('Halim', 'whoosh')?.code, 'IDHMA');
    assert.equal(findStationExactOrBest('Padalarang', 'whoosh')?.code, 'IDPGA');
    assert.equal(findStationExactOrBest('Tugu', 'yia')?.code, 'YK');
    assert.equal(findStationExactOrBest('Medan', 'kualanamu')?.code, 'MDN');
    assert.equal(findStationExactOrBest('KNO', 'kualanamu')?.code, 'KNM');
    assert.equal(findStationExactOrBest('Bundaran HI', 'mrtj')?.code, 'BHI');
    assert.equal(findStationExactOrBest('Velodrome', 'lrtj')?.code, 'VEL');
    assert.equal(findStationExactOrBest('Dukuh Atas', 'lrt_jabodebek')?.code, 'ST_DUKUH_ATAS');
    assert.equal(findStationExactOrBest('Halim', 'lrt_jabodebek')?.code, 'ST_HALIM');
  });

  it('returns cross-operator matches when operator is omitted', () => {
    const matches = resolveStations('Manggarai');
    const ops = matches.map((m) => m.operator);
    assert.ok(ops.includes('basoetta'));
    assert.ok(ops.includes('lrtj'));
  });
});

describe('adapter parsers', () => {
  it('parses KCI RSC flight payload and computes duration', () => {
    const sample =
      '0:{"a":"$@1","q":"","i":false}\n' +
      '1:{"status":"00","message":"SUCCESS","data":[{"noka":"861862","departure":"1237","arrival":"1316","avail":207}]}\n';
    const parsed = parseRscPayload(sample);
    assert.equal(parsed.status, '00');
    assert.equal(parsed.data?.length, 1);
    assert.equal(formatHhmm('1237'), '12:37');
    assert.equal(computeDurationMin('12:37', '13:16'), 39);
    assert.equal(computeDurationMin('23:45', '00:25', 1), 40);
  });

  it('parses Whoosh travelTime strings', () => {
    assert.equal(parseWhooshTravelMinutes('0,0,30'), 30);
    assert.equal(parseWhooshTravelMinutes('0,1,05'), 65);
    assert.equal(parseWhooshTravelMinutes('bad'), undefined);
  });

  it('parses MRTJ semicolon timetables and weekend detection', () => {
    assert.deepEqual(parseSemicolonTimes('05:00:00; 05:12:30; invalid'), ['05:00', '05:12']);
    assert.equal(isWeekendJakarta('2026-12-26'), true); // Saturday
    assert.equal(isWeekendJakarta('2026-12-27'), true); // Sunday
    assert.equal(isWeekendJakarta('2026-12-24'), false); // Thursday
  });

  it('parses Railink Kualanamu schedule response', () => {
    const deps = parseRailinkDepartures({
      response: {
        availabilitydatalist: [
          {
            scheduleDatas: [
              {
                noka: 'U6',
                trainname: 'KA SRILELAWANGSA',
                stopdeparture: '0750',
                stoparrival: '0834',
                allocationDatas: [{ seatavailable: 127, faretotamount: 70000 }],
              },
            ],
          },
        ],
      },
    });
    assert.equal(deps.length, 1);
    assert.equal(deps[0]?.depart, '07:50');
    assert.equal(deps[0]?.arrive, '08:34');
    assert.equal(deps[0]?.durationMin, 44);
    assert.equal(deps[0]?.fareIdr, 70000);
    assert.equal(deps[0]?.seatsAvailable, 127);

    assert.equal(
      isRailinkBookingWindowClosed({
        status: '10',
        message: 'Reservation can be done on Days -7',
      }),
      true,
    );
    assert.equal(isRailinkBookingWindowClosed({ status: '00' }), false);
  });

  it('extracts LRT Jakarta stations from __NEXT_DATA__', () => {
    const html =
      '<html><script id="__NEXT_DATA__" type="application/json">' +
      JSON.stringify({ props: { pageProps: { stations: [{ code: 'VEL', name: 'Velodrome' }] } } }) +
      '</script></html>';
    const stations = extractLrtjStations(html);
    assert.equal(stations.length, 1);
    assert.equal(stations[0]?.code, 'VEL');
  });
});

describe('formatDepartureResult', () => {
  it('filters by afterTime and includes freshness metadata', () => {
    const origin = findStationExactOrBest('SUDB', 'basoetta');
    const destination = findStationExactOrBest('BST', 'basoetta');
    assert.ok(origin && destination);
    const out = formatDepartureResult(
      {
        operator: OPERATORS.basoetta,
        origin,
        destination,
        date: '2026-12-25',
        timezone: 'Asia/Jakarta',
        fetchedAt: '2026-12-24T08:00:00.000Z',
        departures: [
          {
            trainNo: '801',
            depart: '06:07',
            arrive: '06:46',
            durationMin: 39,
            fareIdr: 85000,
            seatsAvailable: 200,
          },
          {
            trainNo: '861',
            depart: '14:07',
            arrive: '14:46',
            durationMin: 39,
            fareIdr: 85000,
            seatsAvailable: 150,
          },
        ],
      },
      '12:00',
    );
    assert.match(out, /Fetched at: `2026-12-24T08:00:00.000Z`/);
    assert.match(out, /14:07/);
    assert.doesNotMatch(out, /06:07/);
  });

  it('defaults after_time to current WIB time for today unless all_day or explicit time is set', () => {
    // 2026-12-26T08:15:00Z == 2026-12-26 15:15 WIB
    const now = new Date('2026-12-26T08:15:00.000Z');
    assert.equal(nowTimeJakarta(now), '15:15');
    assert.equal(resolveEffectiveAfterTime('2026-12-26', undefined, false, now), '15:15');
    assert.equal(resolveEffectiveAfterTime('2026-12-26', '18:00', false, now), '18:00');
    assert.equal(resolveEffectiveAfterTime('2026-12-26', undefined, true, now), undefined);
    assert.equal(resolveEffectiveAfterTime('2026-12-27', undefined, false, now), undefined);
  });

  it('computes corridor intermediate stops for MRT Jakarta and deduplicates identical stops', () => {
    const blokM = findStationExactOrBest('Blok M', 'mrtj');
    const senayan = findStationExactOrBest('Senayan', 'mrtj');
    assert.ok(blokM && senayan);
    const stops = getCorridorIntermediateStops('mrtj', blokM, senayan);
    assert.deepEqual(stops, ['ASEAN']);

    const out = formatDepartureResult({
      operator: OPERATORS.mrtj,
      origin: blokM,
      destination: senayan,
      date: '2026-12-27',
      timezone: 'Asia/Jakarta',
      fetchedAt: '2026-12-26T04:00:00.000Z',
      corridorStops: stops,
      departures: [{ depart: '08:00' }, { depart: '08:10' }],
    });
    assert.match(out, /Stops: 1 intermediate stop: ASEAN/);
  });
});
