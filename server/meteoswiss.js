// Previsione locale ufficiale di MeteoSvizzera (dati aperti, "Fonte: MeteoSvizzera"): gli stessi numeri della loro app per un CAP.
// Un file CSV per parametro con tutte le ~6000 località (fino a 33 MB): si legge solo la parte che serve, o si filtra al volo.
import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const COLL = 'ch.meteoschweiz.ogd-local-forecasting';
const ITEMS = `https://data.geo.admin.ch/api/stac/v1/collections/${COLL}/items`, FILES = `https://data.geo.admin.ch/${COLL}`;
export const HOURLY = { temp: 'tre200h0', prob: 'rp0003i0', wind: 'fu3010h0', code: 'jww003i0' }; // solo ciò che l'app mostra
const SHORT = ['temp', 'wind'], AHEAD = 50 * 36e5; // di questi bastano le prossime 50 ore; pioggia e simbolo servono per tutti i giorni
export const DAILY = { min: 'tre200pn', max: 'tre200px', rain: 'rka150p0', code: 'jp2000d0' };
const NEED = [...Object.values(HOURLY), ...Object.values(DAILY)];
const TZ = 'Europe/Zurich';

/** Simboli MeteoSvizzera (1-42, di notte +100) -> codici WMO usati dalle icone dell'app (68 = pioggia mista a neve) */
const WMO = [, 0, 1, 2, 2, 3, 80, 68, 85, 80, 68, 85, 95, 95, 61, 68, 71, 63, 68, 73, 65, 68, 75, 95, 95, 95, 2, 3, 45, 80, 85, 68, 80, 81, 86, 3, 95, 95, 95, 95, 95, 95, 95];
export const toWmo = (c) => (Number.isInteger(c) ? WMO[c > 100 ? c - 100 : c] ?? null : null);

/** 'YYYYMMDDHHMM' UTC -> ms */
export const stamp = (s) => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), +s.slice(8, 10), +s.slice(10, 12));
const localDay = (t) => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(t);

/** Ultima corsa che ha già tutti i file richiesti, dai nomi degli asset */
export function newestRun(names) {
  const runs = new Map();
  for (const n of names) { const m = /^vnut12\.lssw\.(\d{12})\.(\w+)\.csv$/.exec(n); if (m) runs.set(m[1], (runs.get(m[1]) || new Set()).add(m[2])); }
  return [...runs].filter(([, p]) => NEED.every((x) => p.has(x))).map(([r]) => r).sort().at(-1) || null;
}
/** I modelli arrivano alle ore UTC 2, 5, 8…: serve riscaricare solo se in mezzo c'è uno di questi momenti */
export function due(have, run) {
  if (!run || run === have) return false;
  if (!have || run < have) return !have;
  const slot = (r) => Math.floor((stamp(r) / 36e5 - 2) / 3);
  return slot(run) > slot(have);
}

const rows = (text, id, type) => { const out = [], re = new RegExp(`^${id};${type};(\\d{12});([^;\\r\\n]*)`, 'gm'); let m; while ((m = re.exec(text))) out.push([m[1], m[2] === '' || !isFinite(m[2]) ? null : Number(m[2])]); return out; };

export function createReader(fetchFn, id, type = 2) {
  const head = { 'User-Agent': 'fg-home (uso privato)' };
  const range = async (url, a, b) => {
    const r = await fetchFn(url, { headers: { ...head, Range: `bytes=${a}-${b}` }, signal: AbortSignal.timeout(15e3) });
    if (r.status !== 206) { await r.body?.cancel?.(); throw new Error(`range ${r.status}`); }
    return { text: Buffer.from(await r.arrayBuffer()).toString('latin1'), size: Number((r.headers.get('content-range') || '').split('/')[1]) };
  };
  // file ordinati per località: ricerca binaria sul testo, pochi KB
  async function seek(url) {
    const { size } = await range(url, 0, 200); if (!(size > 2e5)) throw new Error('file piccolo');
    const key = async (o) => { const { text } = await range(url, o, o + 300); const m = /\n(\d+);(\d+);\d{12};/.exec(text); if (!m) throw new Error('riga illeggibile'); return [Number(m[1]), Number(m[2])]; };
    const pr = []; for (const f of [.04, .17, .3, .43, .56, .69, .82, .95]) pr.push(await key(Math.floor(size * f)));
    const sorted = (cmp) => pr.every((k, i) => !i || cmp(pr[i - 1], k) <= 0);
    const byType = (a, b) => a[1] - b[1] || a[0] - b[0], byId = (a, b) => a[0] - b[0], cmp = sorted(byType) ? byType : sorted(byId) ? byId : null;
    if (!cmp) throw new Error('ordine per data');
    let lo = 0, hi = size;
    while (hi - lo > 8192) { const mid = (lo + hi) >> 1; if (cmp(await key(mid), [id, type]) < 0) lo = mid; else hi = mid; }
    return rows((await range(url, lo, Math.min(size, lo + 32e3) - 1)).text, id, type);
  }
  // altrimenti si scorre il file senza tenerlo in memoria, fermandosi alla prima riga nostra oltre `until`: vale con qualunque ordine delle righe
  async function stream(url, until) {
    const r = await fetchFn(url, { headers: head, signal: AbortSignal.timeout(120e3) }); if (!r.ok) throw new Error(`MeteoSvizzera ${r.status}`);
    const out = []; let tail = '';
    for await (const c of r.body) { const t = tail + Buffer.from(c).toString('latin1'), k = t.lastIndexOf('\n'); if (k < 0) { tail = t; continue; } out.push(...rows(t.slice(0, k + 1), id, type)); if (until && out.length && out.at(-1)[0] > until) return out; tail = t.slice(k + 1); }
    return out.concat(rows(tail, id, type));
  }
  return async (url, min, { small, until } = {}) => {
    if (!small) try { const r = await seek(url); if (r.length >= min) return r; } catch { /* si passa al file intero */ }
    const r = await stream(url, until); if (r.length < min) throw new Error(`dati incompleti: ${url.split('.').at(-2)} (${r.length} righe)`);
    return r;
  };
}

/** Serie per parametro -> ore e giorni nella forma dell'app */
export function assemble(h, d, last = Infinity) {
  const at = {}; for (const [k, l] of Object.entries(h)) for (const [s, v] of l) (at[s] ||= {})[k] = v;
  const hours = Object.keys(at).sort().map((s) => { const x = at[s]; return { t: stamp(s), temp: x.temp ?? null, prob: x.prob ?? null, wind: x.wind ?? null, code: toWmo(x.code), day: !(x.code > 100) }; });
  const dd = {}; for (const [k, l] of Object.entries(d)) for (const [s, v] of l) (dd[s.slice(0, 8)] ||= {})[k] = v;
  const most = (day, k) => { const v = hours.filter((x) => localDay(x.t - 1) === day && x[k] !== null).map((x) => x[k]); return v.length ? Math.max(...v) : null; }; // l'orario segna la fine dell'intervallo
  const days = Object.keys(dd).sort().map((s) => { const iso = `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`, x = dd[s]; return { t: Date.parse(`${iso}T11:00:00Z`), code: toWmo(x.code), min: x.min ?? null, max: x.max ?? null, rain: x.rain ?? null, prob: most(iso, 'prob') }; });
  return { hours: hours.filter((x) => x.t <= last && x.temp !== null), days };
}

/** "Oggi" guarda avanti: probabilità (e simbolo, se non deve più piovere) solo delle ore che restano. span = ore coperte da ogni probabilità */
export function ahead(days, hours, now, span) {
  const today = localDay(now), left = hours.filter((x) => x.t > now && localDay(x.t - 1) === today); // ogni ora segna la fine del suo intervallo
  if (!left.length) return days;
  const clean = left.filter((x) => x.t - span * 36e5 >= now - 36e5), v = (clean.length ? clean : left.slice(-1)).map((x) => x.prob).filter((x) => x !== null);
  return days.map((d) => {
    if (localDay(d.t) !== today || !v.length) return d;
    const prob = Math.max(...v), n = {}; let code = d.code;
    if (prob < 30 && d.code >= 51) { for (const x of left) if (x.code !== null && x.code < 51) n[x.code] = (n[x.code] || 0) + 1; const top = Object.entries(n).sort((a, b) => b[1] - a[1])[0]; if (top) code = Number(top[0]); }
    return { ...d, prob, code };
  });
}

/** Open-Meteo resta la base (aria, UV, neve, percepita); dove c'è MeteoSvizzera, vince lei */
export function merge(base, ms, now = Date.now()) {
  if (!ms || now - stamp(ms.run) > 14 * 36e5) return base ? { ...base, days: ahead(base.days, base.hours, now, 1), source: 'Open-Meteo' } : null;
  const bh = new Map((base?.hours || []).map((x) => [x.t, x])), bd = new Map((base?.days || []).map((x) => [localDay(x.t), x])), today = localDay(now);
  const cur = ms.hours.find((x) => x.t >= now);
  return {
    at: base?.at ?? now, code: cur?.code ?? base?.code ?? null, cloud: base?.cloud ?? null, air: base?.air ?? null,
    hours: ms.hours.map((x) => ({ ...x, feels: bh.get(x.t)?.feels ?? null, rain: bh.get(x.t)?.rain ?? null, gust: bh.get(x.t)?.gust ?? null, code: x.code ?? bh.get(x.t)?.code ?? null })),
    days: ahead(ms.days, ms.hours, now, 3).filter((x) => localDay(x.t) >= today).map((x) => ({ ...x, code: x.code ?? bd.get(localDay(x.t))?.code ?? null, gust: bd.get(localDay(x.t))?.gust ?? null, snow: bd.get(localDay(x.t))?.snow ?? null, uv: bd.get(localDay(x.t))?.uv ?? null })),
    source: 'MeteoSvizzera', run: stamp(ms.run),
  };
}

export function createMeteoSwiss({ plz, dataDir, log, fetchFn = fetch, clock = Date.now }) {
  const file = dataDir && join(dataDir, 'meteoswiss.json');
  let data = null, busy = null;
  try { const x = JSON.parse(readFileSync(file, 'utf8')); if (x.plz === plz && x.hours?.length && x.days?.length) data = x; } catch { /* primo avvio */ }
  const json = async (u) => { const r = await fetchFn(u, { signal: AbortSignal.timeout(20e3) }); if (!r.ok) throw new Error(`MeteoSvizzera ${r.status}`); return r.json(); };
  async function latest() {
    for (const back of [0, 1]) {
      const day = new Date(clock() - back * 864e5).toISOString().slice(0, 10).replaceAll('-', '');
      const it = await json(`${ITEMS}/${day}-ch`).catch(() => null), run = it && newestRun(Object.keys(it.assets || {}));
      if (run) return { day, run };
    }
    throw new Error('nessuna corsa completa');
  }
  async function load() {
    const { day, run } = await latest(); if (!due(data?.run, run)) return data;
    const read = createReader(fetchFn, plz * 100), url = (p) => `${FILES}/${day}-ch/vnut12.lssw.${run}.${p}.csv`, h = {}, d = {}, last = clock() + AHEAD, until = new Date(last).toISOString().replace(/\D/g, '').slice(0, 12);
    for (const [k, p] of Object.entries(DAILY)) d[k] = await read(url(p), 5, { small: true });
    for (const [k, p] of Object.entries(HOURLY)) h[k] = SHORT.includes(k) ? await read(url(p), 40, { until }) : await read(url(p), 100);
    data = { plz, run, got: Date.now(), ...assemble(h, d, last) };
    if (file) try { mkdirSync(dataDir, { recursive: true }); writeFileSync(file + '.tmp', JSON.stringify(data)); renameSync(file + '.tmp', file); } catch (e) { log?.warn(`meteosvizzera: ${e.message}`); }
    return data;
  }
  const refresh = () => (busy ||= load().finally(() => { busy = null; }));
  return { get: () => data, refresh, start() { const go = () => refresh().catch((e) => log?.warn(`meteosvizzera: ${e.message}`)); setTimeout(go, 5000).unref(); setInterval(go, 20 * 60e3).unref(); } };
}
