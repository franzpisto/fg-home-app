// Storico giornaliero della stazione meteo: InfluxDB se configurato, altrimenti storico di Home Assistant (~10 giorni)
import { PART, splitEntity } from './influx.js';

export const TZ = 'Europe/Zurich';
const dayFmt = new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
/** Data locale (Europe/Zurich) YYYY-MM-DD di un istante */
export const localDate = (t) => dayFmt.format(new Date(t));

/** Normalizza il parametro days: 0 = tutto (max 10 anni), altrimenti 7..3650. null se non valido */
export function parseDays(v) {
  if (v === undefined || v === '') return 30;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0) return null;
  if (n === 0) return 3650;
  return Math.min(3650, Math.max(7, n));
}

const FIELDS = [
  ['tmin', 'temp', 'min'], ['tmax', 'temp', 'max'], ['tmean', 'temp', 'mean'],
  ['hum', 'hum', 'mean'], ['rain', 'rain', 'max'], ['gust', 'gust', 'max'], ['pres', 'press', 'mean'], ['sun', 'solar', 'integral'],
];

/** Una sola query Flux con un yield per campo giornaliero (finestre di 1 giorno nel fuso Europe/Zurich) */
export function buildDailyFlux({ bucket, ids, days }) {
  if (!/^[A-Za-z0-9_.\- ]+$/.test(bucket) || !Number.isInteger(days) || days < 1) throw new Error('parametri non validi');
  const parts = {};
  for (const k of new Set(FIELDS.map((f) => f[1]))) {
    const p = splitEntity(ids[k]);
    if (!p) throw new Error('entità non valida: ' + k);
    parts[k] = p;
  }
  const head = `import "timezone"\noption location = timezone.location(name: "${TZ}")\n`;
  const src = (k) => `from(bucket:"${bucket}") |> range(start: -${days}d) |> filter(fn:(r)=> r.domain=="${parts[k][0]}" and r.entity_id=="${parts[k][1]}" and r._field=="value")`;
  const win = 'every: 1d, createEmpty: false, timeSrc: "_start"';
  const q = FIELDS.map(([name, k, fn]) => {
    if (fn === 'integral') return `${src(k)} |> aggregateWindow(${win}, fn: (tables=<-, column) => tables |> integral(unit: 1h, column: column)) |> map(fn:(r)=> ({r with _value: r._value / 1000.0})) |> keep(columns:["_time","_value"]) |> yield(name:"${name}")`;
    return `${src(k)} |> aggregateWindow(${win}, fn: ${fn}) |> keep(columns:["_time","_value"]) |> yield(name:"${name}")`;
  });
  return head + q.join('\n');
}

function csvRow(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}

/** CSV annotato con più yield -> giorni [{date, tmin, ...}] (ordinati, solo le ultime `days` date) */
export function parseDailyCsv(text, days = 3650) {
  const by = new Map(); let c = null;
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw || raw[0] === '#') continue;
    const f = csvRow(raw);
    if (f.includes('_time') && f.includes('_value')) { c = { r: f.indexOf('result'), t: f.indexOf('_time'), v: f.indexOf('_value') }; continue; }
    if (!c) continue;
    const name = f[c.r], t = Date.parse(f[c.t]), v = parseFloat(f[c.v]);
    if (!FIELDS.some((x) => x[0] === name) || !isFinite(t) || !isFinite(v)) continue;
    const date = localDate(t);
    if (!by.has(date)) by.set(date, { date });
    by.get(date)[name] = v;
  }
  return finish([...by.values()], days);
}

const r1 = (v, d = 1) => (v === undefined || v === null || !isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d);
function finish(rows, days) {
  const keys = FIELDS.map((f) => f[0]);
  const out = rows.sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-days).map((d) => {
    const o = { date: d.date };
    for (const k of keys) o[k] = k === 'sun' ? r1(d[k], 2) : r1(d[k], k === 'hum' ? 0 : 1);
    return o;
  });
  return out;
}

const pts = (rows) => (rows || []).map((r) => [Date.parse(r.last_changed), parseFloat(r.state)]).filter((p) => isFinite(p[0]) && isFinite(p[1])).sort((a, b) => a[0] - b[0]);

/** Giorni da serie di Home Assistant ({state, last_changed}): stessi campi del percorso Influx */
export function dailyFromHistory(series, days = 10) {
  const by = new Map();
  const get = (date) => { if (!by.has(date)) by.set(date, { date, temp: [], hum: [], rain: [], gust: [], press: [], solar: [] }); return by.get(date); };
  const S = {};
  for (const k of ['temp', 'hum', 'rain', 'gust', 'press', 'solar']) { S[k] = pts(series[k]); for (const [t, v] of S[k]) get(localDate(t))[k].push([t, v]); }
  const mean = (a) => (a.length ? a.reduce((s, x) => s + x[1], 0) / a.length : null);
  // media pesata nel tempo (valore tenuto fino al cambio successivo) per T/U/P: più fedele della media dei soli campioni
  const rows = [...by.values()].map((d) => {
    const v = (k) => d[k].map((x) => x[1]);
    const sun = d.solar.length > 1 ? d.solar.slice(1).reduce((s, p, i) => s + ((p[1] + d.solar[i][1]) / 2) * ((p[0] - d.solar[i][0]) / 3600e3), 0) / 1000 : d.solar.length ? 0 : null;
    return {
      date: d.date,
      tmin: d.temp.length ? Math.min(...v('temp')) : null, tmax: d.temp.length ? Math.max(...v('temp')) : null, tmean: mean(d.temp),
      hum: mean(d.hum), rain: d.rain.length ? Math.max(...v('rain')) : null, gust: d.gust.length ? Math.max(...v('gust')) : null,
      pres: mean(d.press), sun,
    };
  });
  return finish(rows, days);
}

export function createStation({ ha, influx, ids, log }) {
  const hasInflux = !!influx.url && !!influx.token;
  async function daily(days) {
    if (hasInflux) {
      const flux = buildDailyFlux({ bucket: influx.bucket, ids, days: days + 1 });
      const r = await fetch(`${influx.url}/api/v2/query?org=${encodeURIComponent(influx.org)}`, {
        method: 'POST',
        headers: { Authorization: `Token ${influx.token}`, 'Content-Type': 'application/vnd.flux', Accept: 'application/csv' },
        body: flux,
        signal: AbortSignal.timeout(45000),
      });
      if (!r.ok) throw new Error(`Influx ${r.status}`);
      const list = parseDailyCsv(await r.text(), days);
      return pack(list, 'influx');
    }
    const n = Math.min(10, days);
    const hours = 240;
    const keys = ['temp', 'hum', 'rain', 'gust', 'press', 'solar'];
    const res = await Promise.all(keys.map((k) => ha.history(ids[k], hours)));
    const series = Object.fromEntries(keys.map((k, i) => [k, res[i]]));
    return pack(dailyFromHistory(series, n), 'ha');
  }
  const pack = (list, source) => ({ from: list[0]?.date ?? null, to: list[list.length - 1]?.date ?? null, source, days: list });
  return { daily, hasInflux };
}
