import test from 'node:test';
import assert from 'node:assert/strict';
import { ahead, createMeteoSwiss, createReader, newestRun, due, toWmo, merge, assemble, stamp, HOURLY, DAILY } from '../meteoswiss.js';

const P = []; for (let i = 1; i <= 900; i++) P.push([i, 1]); for (let z = 8000; z < 9400; z++) P.push([z * 100, 2]); P.push([800101, 2]); for (let i = 850; i < 1300; i++) P.push([i, 3]);
const two = (n) => String(n).padStart(2, '0'), H0 = Date.UTC(2026, 11, 21, 23);
const st = (t) => { const d = new Date(t); return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}${two(d.getUTCHours())}00`; };
const val = (p, id, i) => (id === 800100 ? (p === 'jww003i0' ? (i % 24 < 8 ? 105 : 17) : i / 10) : 77);
function csv(p, order, n = 220, step = 36e5) {
  const l = [], byType = [...P].sort((a, b) => a[1] - b[1] || a[0] - b[0]), pts = order === 'id' ? [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]) : byType;
  const row = ([id, ty], i) => `${id};${ty};${step === 36e5 ? st(H0 + i * step) : st(Date.UTC(2026, 11, 22 + i))};${val(p, id, i)}`;
  if (order === 'date') for (let i = 0; i < n; i++) for (const x of byType) l.push(row(x, i)); else for (const x of pts) for (let i = 0; i < n; i++) l.push(row(x, i));
  return Buffer.from(`point_id;point_type_id;Date;${p}\n${l.join('\n')}\n`, 'latin1');
}
const ORD = { tre200h0: 'date', jww003i0: 'id' }, FILE = {};
for (const p of Object.values(HOURLY)) FILE[p] = csv(p, ORD[p] || 'type');
for (const p of Object.values(DAILY)) FILE[p] = csv(p, 'date', 9, 864e5);
const RUN = '202612221500', run2 = '202612221600'; let bytes = 0, fail = false;
const names = Object.fromEntries([...Object.keys(FILE).map((p) => [`vnut12.lssw.${RUN}.${p}.csv`, {}]), [`vnut12.lssw.${run2}.tre200h0.csv`, {}]]);
const net = async (u, o) => {
  if (fail) throw new Error('rete');
  if (u.includes('/items/')) return new Response(JSON.stringify({ assets: names }));
  const f = FILE[u.split('.').at(-2)], m = /bytes=(\d+)-(\d+)/.exec(o.headers.Range || ''), b = m ? f.subarray(+m[1], +m[2] + 1) : f; bytes += b.length;
  return new Response(b, { status: m ? 206 : 200, headers: m ? { 'content-range': `bytes ${m[1]}-${m[2]}/${f.length}` } : {} });
};
test('corsa: vale solo quella con tutti i file', () => assert.equal(newestRun(Object.keys(names)), RUN));
test('si riscarica solo dopo un nuovo giro dei modelli', () => { assert.equal(due(null, RUN), true); assert.equal(due('202612221400', '202612221600'), false); assert.equal(due('202612221600', '202612221700'), true); assert.equal(due(RUN, RUN), false); });
test('lettura: ordine per località a pezzi, per data intero', async () => {
  const read = createReader(net, 800100);
  for (const p of ['fu3010h0', 'jww003i0', 'tre200h0']) { bytes = 0; const r = await read(`x/v.${RUN}.${p}.csv`, 100); assert.equal(r.length, 220, p); assert.equal(r[0][0], st(H0)); if (p !== 'tre200h0') assert.ok(bytes < 60e3, `${p} ${bytes}`); }
});
test('file per data: si ferma appena ha le ore utili', async () => { bytes = 0; let sent = 0; const big = FILE.tre200h0, f = async (u, o) => (o.headers.Range ? net(u, o) : new Response(new ReadableStream({ pull(c) { if (sent >= big.length) return c.close(); c.enqueue(big.subarray(sent, sent += 65536)); } }))); const until = st(H0 + 60 * 36e5), r = await createReader(f, 800100)(`x/v.${RUN}.tre200h0.csv`, 40, { until }); assert.ok(r.length >= 61 && r.length < 70, r.length); assert.ok(sent < big.length * .35, sent / big.length); });
test('giro completo e forma dell\'app', async () => {
  const m = createMeteoSwiss({ plz: 8001, fetchFn: net, clock: () => stamp(RUN) }), d = await m.refresh();
  assert.ok(d.hours.length >= 24 && d.hours.length <= 70); assert.equal(d.days.length, 9); assert.equal(d.days[7].prob, 19.2); assert.equal(d.hours[1].temp, .1); assert.equal(d.hours[0].day, false); assert.equal(d.hours[0].code, 3); assert.equal(d.hours[10].code, 63);
  const now = stamp(RUN), o = merge({ hours: [{ t: d.hours[20].t, feels: -4 }], days: [{ t: d.days[0].t, uv: 1, snow: 2 }], air: { aqi: 9 }, code: 0 }, d, now);
  assert.equal(o.source, 'MeteoSvizzera'); assert.equal(o.hours[20].feels, -4); assert.equal(o.days[0].uv, 1); assert.equal(o.days[1].uv, null); assert.equal(o.air.aqi, 9);
  fail = true; await assert.rejects(m.refresh()); assert.equal(m.get().days.length, 9); fail = false;
});
test('riserva: dati vecchi o assenti -> Open-Meteo', () => { assert.equal(merge({ hours: [], days: [] }, null).source, 'Open-Meteo'); assert.equal(merge({ hours: [], days: [] }, { run: RUN }, stamp(RUN) + 20 * 36e5).source, 'Open-Meteo'); assert.equal(merge(null, null), null); });
test('simboli', () => { for (let i = 1; i <= 42; i++) assert.equal(typeof toWmo(i), 'number', i); assert.equal(toWmo(142), 95); assert.equal(toWmo(null), null); assert.equal(toWmo(99), null); });
test('CSV veri di MeteoSvizzera', { skip: !process.env.MS_FIX }, async () => {
  const { readFileSync } = await import('node:fs'), g = async (u) => new Response(readFileSync(`${process.env.MS_FIX}/${u}`)), read = createReader(g, 309800), h = {}, d = {};
  for (const [k, p] of Object.entries(HOURLY)) h[k] = await read(`vnut12.lssw.202608270200.${p}.csv`, 20);
  for (const [k, p] of Object.entries(DAILY)) d[k] = await read(`vnut12.lssw.202608270200.${p}.csv`, 5, { small: true });
  const a = assemble(h, d); assert.equal(a.hours.length, 24); assert.equal(a.days.length, 9); assert.equal(a.days[0].max, 29.3); assert.equal(a.hours[23].temp, 21.5);
});
test('oggi: conta solo la pioggia che deve ancora arrivare', () => {
  const now = Date.UTC(2026, 11, 22, 16, 50), h = (utc, prob, code) => ({ t: Date.UTC(2026, 11, 22, utc), prob, code });
  const days = [{ t: Date.UTC(2026, 11, 22, 11), prob: 100, code: 68 }, { t: Date.UTC(2026, 11, 23, 11), prob: 69, code: 61 }];
  // le 18 (17 UTC) coprono 15-18: pioggia già caduta, non conta; le 01 di domani nemmeno
  const o = ahead(days, [h(12, 100, 68), h(17, 80, 3), h(19, 5, 2), h(20, 0, 2), h(23, 4, 3), h(24, 90, 61)], now, 3);
  assert.deepEqual([o[0].prob, o[0].code, o[1].prob, o[1].code], [5, 2, 69, 61]);
  const wet = ahead(days, [h(20, 60, 61), h(23, 10, 3)], now, 3); assert.deepEqual([wet[0].prob, wet[0].code], [60, 68]);
  assert.equal(ahead(days, [h(23, 7, 3)], Date.UTC(2026, 11, 22, 22, 30), 3)[0].prob, 7); // tarda sera: vale l'ultima ora
  assert.equal(ahead(days, [], now, 3)[0].prob, 100);
});
