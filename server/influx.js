// Storico lungo da InfluxDB 2 (scritto da Home Assistant con default_measurement: units)
// Misura = unità, tag domain + entity_id (senza dominio), campo value.
export const PART = /^[a-z0-9_]+$/;

/** Divide "sensor.x_y" in [dominio, id] validando entrambe le parti (solo [a-z0-9_]) */
export function splitEntity(entity) {
  const i = String(entity).indexOf('.');
  if (i < 1) return null;
  const domain = entity.slice(0, i), id = entity.slice(i + 1);
  return PART.test(domain) && PART.test(id) ? [domain, id] : null;
}

/** Finestra di aggregazione: al massimo ~720 punti */
export const windowFor = (hours) => (hours <= 240 ? '15m' : hours <= 720 ? '1h' : '3h');

export function buildFlux({ bucket, domain, id, hours, ago = 0 }) {
  if (!PART.test(domain) || !PART.test(id) || !Number.isInteger(hours) || !Number.isInteger(ago) || ago < 0 || !/^[A-Za-z0-9_.\- ]+$/.test(bucket)) throw new Error('parametri non validi');
  return `from(bucket:"${bucket}") |> range(start: -${hours + ago}h${ago ? `, stop: -${ago}h` : ''}) |> filter(fn:(r)=> r.domain=="${domain}" and r.entity_id=="${id}" and r._field=="value") |> aggregateWindow(every: ${windowFor(hours)}, fn: mean, createEmpty: false) |> keep(columns:["_time","_value"])`;
}

// split di una riga CSV con virgolette
function csvRow(line) {
  const out = []; let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
  }
  out.push(cur); return out;
}

/** CSV annotato di Influx -> [{state, last_changed}] (stessa forma di HA) */
export function parseFluxCsv(text) {
  const out = []; let ti = -1, vi = -1;
  for (const raw of String(text).split(/\r?\n/)) {
    if (!raw || raw[0] === '#') continue;
    const f = csvRow(raw);
    if (f.includes('_time') && f.includes('_value')) { ti = f.indexOf('_time'); vi = f.indexOf('_value'); continue; } // riga di intestazione (anche per tabelle successive)
    if (ti < 0) continue;
    const t = f[ti], v = parseFloat(f[vi]);
    if (t && isFinite(v) && isFinite(Date.parse(t))) out.push({ state: String(v), last_changed: t });
  }
  return out.sort((a, b) => Date.parse(a.last_changed) - Date.parse(b.last_changed));
}

/** Riduce a max ~n punti: ultimo valore di ogni intervallo (semantica "valore tenuto") */
export function downsample(rows, n = 400) {
  if (rows.length <= n) return rows;
  const t = rows.map((r) => Date.parse(r.last_changed)).filter(isFinite);
  const a = t[0], b = t[t.length - 1], step = (b - a) / n || 1, m = new Map();
  for (const r of rows) { const ts = Date.parse(r.last_changed); if (isFinite(ts)) m.set(Math.min(n - 1, Math.floor((ts - a) / step)), r); }
  return [...m].sort((x, y) => x[0] - y[0]).map(([, r]) => r);
}

export async function influxHistory(cfg, entity, hours, ago = 0) {
  const parts = splitEntity(entity);
  if (!parts) throw new Error('entità non valida');
  const flux = buildFlux({ bucket: cfg.bucket, domain: parts[0], id: parts[1], hours, ago });
  const r = await fetch(`${cfg.url}/api/v2/query?org=${encodeURIComponent(cfg.org)}`, {
    method: 'POST',
    headers: { Authorization: `Token ${cfg.token}`, 'Content-Type': 'application/vnd.flux', Accept: 'application/csv' },
    body: flux,
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error(`Influx ${r.status}`);
  return parseFluxCsv(await r.text());
}
