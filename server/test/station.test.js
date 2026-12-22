import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDailyFlux, parseDailyCsv, dailyFromHistory, parseDays, localDate } from '../station.js';

const ids = { temp: 'sensor.t', hum: 'sensor.h', rain: 'sensor.r', gust: 'sensor.g', press: 'sensor.p', solar: 'sensor.s' };

test('parseDays', () => {
  assert.equal(parseDays(undefined), 30);
  assert.equal(parseDays('0'), 3650);
  assert.equal(parseDays('3'), 7);
  assert.equal(parseDays('99999'), 3650);
  assert.equal(parseDays('abc'), null);
  assert.equal(parseDays('-5'), null);
  assert.equal(parseDays('12.5'), null);
});

test('buildDailyFlux: fuso, finestre, un yield per campo', () => {
  const q = buildDailyFlux({ bucket: 'homeassistant', ids, days: 31 });
  assert.match(q, /import "timezone"/);
  assert.match(q, /option location = timezone\.location\(name: "Europe\/Zurich"\)/);
  for (const n of ['tmin', 'tmax', 'tmean', 'hum', 'rain', 'gust', 'pres', 'sun']) assert.ok(q.includes(`yield(name:"${n}")`), n);
  assert.equal((q.match(/every: 1d, createEmpty: false, timeSrc: "_start"/g) || []).length, 8);
  assert.match(q, /range\(start: -31d\)/);
  assert.match(q, /integral\(unit: 1h/);
  assert.match(q, /_value: r\._value \/ 1000\.0/);
  assert.match(q, /fn: min\)/);
  assert.match(q, /r\.entity_id=="r"/);
});

test('buildDailyFlux rifiuta parametri non validi', () => {
  assert.throws(() => buildDailyFlux({ bucket: 'a"b', ids, days: 5 }));
  assert.throws(() => buildDailyFlux({ bucket: 'b', ids: { ...ids, temp: 'sensor.x") |> drop(' }, days: 5 }));
  assert.throws(() => buildDailyFlux({ bucket: 'b', ids, days: 0 }));
});

test('parseDailyCsv: unisce gli yield per data locale (CET) e taglia a N giorni', () => {
  const csv = [
    ',result,table,_time,_value',
    ',tmin,0,2026-12-14T23:00:00Z,-1.5', // 15 dicembre locale
    ',tmin,0,2026-12-15T23:00:00Z,0.25',
    ',tmax,0,2026-12-14T23:00:00Z,4.44',
    ',sun,0,2026-12-14T23:00:00Z,1.2345',
    '',
    ',result,table,_time,_value',
    ',hum,1,2026-12-14T23:00:00Z,87.4',
    ',zzz,1,2026-12-14T23:00:00Z,5', // campo sconosciuto ignorato
  ].join('\n');
  const all = parseDailyCsv(csv, 10);
  assert.equal(all.length, 2);
  assert.deepEqual(all[0], { date: '2026-12-15', tmin: -1.5, tmax: 4.4, tmean: null, hum: 87, rain: null, gust: null, pres: null, sun: 1.23 });
  assert.equal(all[1].date, '2026-12-16');
  assert.equal(parseDailyCsv(csv, 1).length, 1);
});

test('localDate usa Europe/Zurich (estate = UTC+2)', () => {
  assert.equal(localDate('2026-07-14T22:30:00Z'), '2026-07-15');
  assert.equal(localDate('2026-12-14T22:30:00Z'), '2026-12-14');
});

test('dailyFromHistory: min/max/media, massimo contatore pioggia, integrale solare', () => {
  const row = (state, t) => ({ state: String(state), last_changed: t });
  const series = {
    temp: [row(2, '2026-12-14T10:00:00Z'), row(6, '2026-12-14T12:00:00Z'), row(-1, '2026-12-14T20:00:00Z'), row(3, '2026-12-15T10:00:00Z')],
    hum: [row(80, '2026-12-14T10:00:00Z'), row(90, '2026-12-14T11:00:00Z')],
    rain: [row(0, '2026-12-14T10:00:00Z'), row(2.5, '2026-12-14T15:00:00Z'), row(1.0, '2026-12-14T23:30:00Z')],
    gust: [row(5, '2026-12-14T10:00:00Z'), row(18.2, '2026-12-14T11:00:00Z')],
    press: [row(1000, '2026-12-14T10:00:00Z'), row(1010, '2026-12-14T12:00:00Z')],
    solar: [row(0, '2026-12-14T10:00:00Z'), row(200, '2026-12-14T11:00:00Z'), row(0, '2026-12-14T12:00:00Z')],
  };
  const d = dailyFromHistory(series, 10);
  assert.equal(d[0].date, '2026-12-14');
  assert.equal(d[0].tmin, -1); assert.equal(d[0].tmax, 6); assert.equal(d[0].tmean, 2.3);
  assert.equal(d[0].hum, 85); assert.equal(d[0].rain, 2.5); assert.equal(d[0].gust, 18.2); assert.equal(d[0].pres, 1005);
  assert.equal(d[0].sun, 0.2); // (0+200)/2*1h + (200+0)/2*1h = 200 Wh = 0.2 kWh
  assert.equal(d[1].date, '2026-12-15'); // 23:30Z del 14 = 00:30 locale del 15
  assert.equal(d[1].rain, 1);
  assert.equal(dailyFromHistory(series, 1).length, 1);
});
