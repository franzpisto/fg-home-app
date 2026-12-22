import test from 'node:test';
import assert from 'node:assert/strict';
import { shape, forecast } from '../weather.js';
import { buildFlux } from '../influx.js';

const f = { current: { weather_code: 3, cloud_cover: 90 }, hourly: { time: [1000, 4600], temperature_2m: [1.5, null], weather_code: [3, 61], is_day: [0, 1] }, daily: { time: [0], weather_code: [61], temperature_2m_min: [-1], temperature_2m_max: [4] } };

test('shape: tempi in ms, valori mancanti null, aria opzionale', () => {
  const s = shape(f, null);
  assert.equal(s.hours[0].t, 1e6); assert.equal(s.hours[1].temp, null); assert.equal(s.hours[1].day, true);
  assert.equal(s.days[0].min, -1); assert.equal(s.days[0].uv, null); assert.equal(s.air, null);
  assert.equal(shape(f, { current: { european_aqi: 12, pm10: 6 } }).air.aqi, 12);
  assert.throws(() => shape({}, null));
});
test('forecast: senza qualità dell\'aria restano le previsioni', async () => {
  const s = await forecast({ lat: 47.37, lon: 8.54 }, async (u) => (u.includes('air-quality') ? { ok: false, status: 500 } : { ok: true, json: async () => f }));
  assert.equal(s.air, null); assert.equal(s.code, 3);
});
test('buildFlux: finestra spostata nel passato', () => {
  const p = { bucket: 'homeassistant', domain: 'sensor', id: 'x', hours: 168 };
  assert.match(buildFlux(p), /range\(start: -168h\)/);
  assert.match(buildFlux({ ...p, ago: 336 }), /range\(start: -504h, stop: -336h\)/);
  assert.throws(() => buildFlux({ ...p, ago: 1.5 }));
});
