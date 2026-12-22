// Valori derivati dallo stato (tutte funzioni pure sullo store reattivo)
import E from './entities.js';
import { S, getHist, MOCK } from './store.svelte.js';
import { wmo } from './wmo.js';
import { fmt, hhmm, midnight, shortDate, rainLabel, sunEl } from './format.js';

export const raw = (id) => {
  const s = S.states[id];
  if (!s) return null;
  const v = s.state;
  return v == null || v === '' || v === 'unavailable' || v === 'unknown' ? null : v;
};
export const num = (id) => { const v = raw(id); if (v === null) return null; const n = parseFloat(v); return isFinite(n) ? n : null; };
export const isOn = (id) => raw(id) === 'on';
export const hist = (id, hours = 24, ago = 0) => getHist(id, hours, ago);
export const name = (id) => S.states[id]?.attributes?.friendly_name || id;

// ---------- meteo ----------
const at = (pts, t) => { // ultimo valore noto a tempo t
  let v = null;
  for (const p of pts) { if (p[0] <= t) v = p[1]; else break; }
  return v;
};

export function meteo() {
  const o = E.out, now = S.now;
  const t = num(o.temp), tp = hist(o.temp), mid = midnight();
  const today = tp.filter((p) => p[0] >= mid);
  let min = null, max = null, minT = null, maxT = null;
  for (const [ts, v] of today) {
    if (min === null || v < min) { min = v; minT = ts; }
    if (max === null || v > max) { max = v; maxT = ts; }
  }
  if (t !== null) {
    if (min === null || t < min) { min = t; minT = now; }
    if (max === null || t > max) { max = t; maxT = now; }
  }
  const t1h = tp.length ? at(tp, Date.now() - 3600e3) ?? tp[0][1] : null;
  const trend = t !== null && t1h !== null ? t - t1h : null;

  let gustMax = null, gustT = null;
  for (const [ts, v] of hist(o.gust).filter((p) => p[0] >= mid)) if (gustMax === null || v > gustMax) { gustMax = v; gustT = ts; }
  const g = num(o.gust);
  if (g !== null && (gustMax === null || g > gustMax)) { gustMax = g; gustT = now; }

  const pp = hist(o.press), p = num(o.press);
  const pDelta = p !== null && pp.length ? p - pp[0][1] : null;

  const rain = num(o.rain), solar = num(o.solar), wind = num(o.wind), rate = num(o.rate);
  // cielo: radiazione misurata rispetto a quella attesa col sereno a quest'altezza del sole
  const el = sunEl(now), clear = 990 * Math.sin(Math.max(0, el) * Math.PI / 180) * 0.9, k = solar === null || clear < 40 ? null : solar / clear;
  const night = el < -3;
  // di notte la stazione non vede le nuvole: si usa il codice delle previsioni, se c'è
  const fc = S.forecast?.code ?? null;
  const sky = rate > 0 ? 'Pioggia' : wind > 30 ? 'Ventoso' : fc === 45 || fc === 48 ? 'Nebbia' : k === null ? (fc !== null ? wmo(fc, false).txt : night ? 'Notte' : new Date(now).getHours() < 12 ? 'Alba' : 'Tramonto') : k < 0.35 ? 'Coperto' : k < 0.7 ? 'Velato' : 'Soleggiato';
  return {
    t, feels: num(o.feels), hum: num(o.hum), wind, dir: num(o.dir), gust: g, rain, press: p, dew: num(o.dew), uv: num(o.uv), solar,
    min, max, minT, maxT, trend, gustMax, gustT, pDelta,
    sky: t === null ? '—' : rate > 0 ? `Pioggia ${rainLabel(rate)}` : sky,
    rate, night, sunny: sky === 'Soleggiato', wet: rate > 0,
  };
}


/** Pioggia: 24 secchi orari ricavati dal contatore giornaliero (che si azzera a mezzanotte) */
export function rainBuckets() {
  const pts = hist(E.out.rain), t0 = Date.now() - 24 * 3600e3, b = new Array(24).fill(0);
  for (let i = 1; i < pts.length; i++) {
    let d = pts[i][1] - pts[i - 1][1];
    if (d < 0) d = pts[i][1];
    const k = Math.floor((pts[i][0] - t0) / 3600e3);
    if (k >= 0 && k < 24) b[k] += d;
  }
  return b;
}

// ---------- stanze ----------
export const ROOMS = [
  { id: 'soggiorno', name: 'Soggiorno', icon: 'sofa', src: E.living, match: /soggiorno|living/i },
  { id: 'camera', name: 'Camera', icon: 'bed', src: E.bedroom, match: /camera|bedroom/i },
  { id: 'cucina', name: 'Cucina', icon: 'thermo', src: null, note: 'nessun sensore', match: /cucina|kitchen/i },
  { id: 'loggia', name: 'Loggia', icon: 'sun', src: E.loggia, match: /loggia/i },
  { id: 'bagno', name: 'Bagno', icon: 'drop', src: null, note: 'sensore in arrivo', match: /bagno|bath/i },
];

export const lights = () => Object.values(S.states).filter((s) => s.entity_id.startsWith('light.'));

// ---------- robot aspirapolvere (integrazione Roborock di HA): si trova da solo, dal primo vacuum.* ----------
const VAC = { cleaning: 'Sta pulendo', docked: 'Alla base', returning: 'Torna alla base', paused: 'In pausa', idle: 'Fermo', error: 'Bloccato', unavailable: 'Non risponde', unknown: 'Nessun dato' };
const HRS = { h: 1, min: 1 / 60, s: 1 / 3600, d: 24 };
/** Lavaggio: livello dell'acqua, accessori montati e modo attuale (aspira, lava, entrambi) */
function mopInfo(o, fan) {
  const q = S.states[`select.${o}_mop_intensity`], b = (k) => { const x = S.states[`binary_sensor.${o}_${k}`]?.state; return x === 'on' ? true : x === 'off' ? false : null; };
  const water = q && !['unknown', 'unavailable'].includes(q.state) ? q.state : null;
  return { hasMop: !!q, water, waters: (q?.attributes?.options || []).filter((x) => !/^(off|custom|custom_water_flow|smart_mode)$/.test(x)), cloth: b('mop_attached'), tank: b('water_box_attached'), dry: b('water_shortage') === true,
    mode: !q || water === 'off' || water === null ? 'vac' : /^(off|gentle)$/.test(fan || '') ? 'mop' : 'both' };
}
export function robot() {
  const id = Object.keys(S.states).find((k) => k.startsWith('vacuum.')); if (!id) return null;
  const s = S.states[id], o = id.slice(7), sen = (k) => S.states[`sensor.${o}_${k}`], val = (k) => { const v = parseFloat(sen(k)?.state); return isFinite(v) ? v : null; };
  const hrs = (k) => { const v = val(k); return v === null ? null : v * (HRS[sen(k).attributes?.unit_of_measurement] ?? 1); };
  const err = ['vacuum_error', 'dock_error'].map((k) => sen(k)?.state).find((v) => v && !['none', 'ok', 'unknown', 'unavailable'].includes(v));
  const end = Date.parse(sen('last_clean_end')?.state || '');
  // durata tipica dei ricambi in ore, serve solo per la barra
  const parts = [['main_brush', 'Spazzola principale', 300], ['side_brush', 'Spazzola laterale', 200], ['filter', 'Filtro', 150], ['sensor', 'Pulizia sensori', 30]].map(([k, name, life]) => ({ name, left: hrs(k + '_time_left'), life })).filter((p) => p.left !== null);
  return { id, name: E.robot?.name || 'Robot', room: E.robot?.room, state: s.state, txt: VAC[s.state] || s.state, on: s.state === 'cleaning', bad: s.state === 'error' || !!err, err: err ? err.replace(/_/g, ' ') : '', off: s.state === 'unavailable',
    bat: val('battery') ?? s.attributes?.battery_level ?? null, fan: s.attributes?.fan_speed, fanAll: s.attributes?.fan_speed_list || [], fans: (s.attributes?.fan_speed_list || []).filter((f) => !/^(off|gentle|custom|off_raise_main_brush|smart_mode)$/.test(f)),
    area: val('cleaning_area'), mins: hrs('cleaning_time') === null ? null : hrs('cleaning_time') * 60, prog: val('cleaning_progress'), end: isFinite(end) ? end : null, totArea: val('total_cleaning_area'), totN: val('total_cleaning_count'), parts,
    ...mopInfo(o, s.attributes?.fan_speed),
    map: Object.keys(S.states).find((k) => k.startsWith(`image.${o}_`)) || null };
}

/** Stanze con sensori e dispositivi; ciò che non si riesce ad abbinare finisce in "Altro" */
export function rooms() {
  const dev = [
    ...lights().map((l) => { const i = lightInfo(l); return { ...i, kind: 'light', key: l.entity_id + ' ' + (l.attributes?.friendly_name || ''), name: i.rest || 'Luce' }; }),
    ...plugs().map((p) => ({ ...p, kind: 'plug', key: p.id + ' ' + p.name })),
    ...cameras().map((c) => ({ ...c, kind: 'camera', key: c.id + ' ' + c.name })),
  ];
  const used = new Set();
  const list = ROOMS.map((r) => {
    const mine = dev.filter((d) => !used.has(d.id) && r.match.test(d.key));
    mine.forEach((d) => used.add(d.id));
    const v = (k) => (r.src?.[k] ? num(r.src[k]) : null), co2 = v('co2');
    return { ...r, temp: v('temp'), hum: v('hum'), co2, noise: v('noise'), co2High: co2 !== null && co2 > 1000, devices: mine, plants: r.id === 'loggia' ? plants() : [] };
  });
  const rb = robot(); if (rb) { const r = list.find((x) => x.id === rb.room); if (r) r.robot = rb; }
  const rest = dev.filter((d) => !used.has(d.id));
  if (rest.length) list.push({ id: 'altro', name: 'Altro', icon: 'home', src: null, temp: null, hum: null, co2: null, noise: null, devices: rest, plants: [] });
  return list.filter((r) => r.src || r.devices.length);
}

// ---------- piante ----------
export function plantStatus(v) {
  if (v === null) return { txt: 'Nessun dato', c: 'var(--ter)', t: 'var(--sec)' };
  if (v < 20) return { txt: 'Ha sete', c: 'var(--red)', t: 'var(--red-t)', bold: true };
  if (v < 23) return { txt: 'Poca acqua', c: 'var(--orange)', t: 'var(--org-t)' };
  if (v >= 70) return { txt: 'Troppa acqua', c: 'var(--blue)', t: 'var(--link)' };
  return { txt: 'Sta bene', c: 'var(--green)', t: 'var(--grn-t)' };
}
export const plants = () => E.plants.map((p) => ({ ...p, v: num(p.soil), bat: num(p.bat), tv: p.temp ? num(p.temp) : null, ecv: p.ec ? num(p.ec) : null, st: plantStatus(num(p.soil)) }));

// ---------- sistema ----------
export const mbit = (kBs) => (kBs === null ? null : (kBs * 8) / 1000);
export function rate(id) { // throughput: kB/s -> testo
  const v = num(id);
  if (v === null) return '—';
  return v >= 1000 ? fmt(mbit(v), 1) + ' Mbit/s' : fmt(v, 0) + ' kB/s';
}
export function uptime() {
  const v = raw(E.sys.uptime), t = v ? new Date(v).getTime() : NaN;
  if (!isFinite(t)) return '—';
  const m = Math.max(0, Math.floor((Date.now() - t) / 60000));
  return `${Math.floor(m / 1440)} g ${Math.floor((m % 1440) / 60)} h`;
}
export function backupInfo() {
  const v = raw(E.sys.backup), t = v ? new Date(v).getTime() : NaN;
  if (!isFinite(t)) return { ok: false, none: true, text: 'non configurato', short: 'non conf.' };
  const old = Date.now() - t > 3 * 864e5;
  return { ok: !old, none: false, old, text: `${shortDate(t)} ${hhmm(t)}`, short: shortDate(t) };
}
export const TAILSCALE = { homeserver: 'homeserver', laptop: 'MacBook', phone: 'iPhone' };
const TS_RE = /^binary_sensor\.([a-z0-9_]+)_connected_to_control$/;
export function tailscale() {
  // elenco dinamico: ogni dispositivo che l'integrazione Tailscale di HA espone; prima quelli noti, poi gli altri per nome
  const T = E.sys.tailscale, fixed = Object.values(T);
  const extra = Object.keys(S.states).filter((id) => TS_RE.test(id) && !fixed.includes(id));
  const label = (id) => {
    const k = Object.keys(T).find((x) => T[x] === id);
    if (k) return TAILSCALE[k];
    const fn = S.states[id]?.attributes?.friendly_name || id.match(TS_RE)[1].replace(/_/g, ' ');
    const n = fn.replace(/\s*connected to control$/i, '').replace(/\s*connesso al controllo$/i, '');
    return /^macbook/i.test(n) ? 'MacBook' : /^iphone/i.test(n) ? 'iPhone' : n;
  };
  const list = [...fixed, ...extra.sort((a, b) => label(a).localeCompare(label(b)))]
    .map((id) => {
      const slug = id.match(TS_RE)[1], e = S.states[`sensor.${slug}_expires`]?.state, t = e && !['unknown', 'unavailable'].includes(e) ? Date.parse(e) : NaN;
      return { key: id, label: label(id), v: raw(id), exp: Number.isFinite(t) ? Math.floor((t - Date.now()) / 86400e3) : null, upd: S.states[`binary_sensor.${slug}_client`]?.state === 'on' };
    })
    .filter((d, i) => i < fixed.length || d.v !== null);
  const known = list.filter((d) => d.v !== null);
  return { known: known.length, online: known.filter((d) => d.v === 'on').length, fg: raw(T.homeserver), list };
}
export function updates() {
  return E.sys.updates.map((id) => ({ id, name: name(id).replace(/^Living Room /, ''), on: isOn(id), unknown: raw(id) === null, latest: S.states[id]?.attributes?.latest_version }));
}

// ---------- età dei dati ----------
/** { ok, busy, txt }: da mostrare sotto ogni titolo */
export function fresh() {
  if (S.refreshing) return { ok: true, busy: true, txt: 'Aggiornamento…' };
  if (!S.loaded && !S.offline) return { ok: true, busy: true, txt: 'Caricamento…' };
  const old = !MOCK && S.updatedAt && S.now - S.updatedAt > 600e3, ok = !S.offline && S.haOk && !old;
  if (!S.updatedAt) return { ok: false, txt: 'Nessun dato' };
  const day = Date.now() - S.updatedAt > 864e5 ? shortDate(S.updatedAt) + ', ' : '';
  return { ok, txt: `${ok ? 'Aggiornato alle' : 'Dati fermi alle'} ${day}${hhmm(S.updatedAt)}` };
}

// ---------- avvisi: title dice cosa fare, val il dato ----------
export function alerts() {
  if (!S.loaded && !S.offline) return [];
  if (S.offline || !S.haOk) return [{ id: 'ha', tone: 'orange', icon: 'wifi', title: S.offline ? 'Server non raggiungibile' : 'Home Assistant non risponde', retry: true }];
  const out = [], add = (id, tone, icon, title, val, href) => out.push({ id, tone, icon, title, val, href });
  const low = (x) => x.charAt(0).toLowerCase() + x.slice(1);
  for (const p of plants()) {
    const n = p.name === 'Rosmarino' ? 'il rosmarino' : p.name, L = p.limits || {};
    if (p.v !== null && p.v < 20) add('soil-' + p.name, 'red', 'drop', `Annaffia ${n}`, fmt(p.v, 0, '%'), '#/stanza-loggia');
    if (p.tv !== null && L.tempMin !== undefined && p.tv < L.tempMin) add('cold-' + p.name, 'red', 'thermo', `Proteggi ${n} dal gelo`, fmt(p.tv, 1, '°'), '#/stanza-loggia');
    if (p.tv !== null && L.tempMax !== undefined && p.tv > L.tempMax) add('hot-' + p.name, 'orange', 'sun', `Metti all'ombra ${n}`, fmt(p.tv, 1, '°'), '#/stanza-loggia');
    if (p.ecv !== null && L.ecMax !== undefined && p.ecv > L.ecMax && (p.v ?? 0) >= (L.ecWetMin ?? 20)) add('ec-' + p.name, 'orange', 'leaf', `Troppi sali: annaffia bene ${n}`, fmt(p.ecv, 0, ' µS/cm'), '#/stanza-loggia');
  }
  for (const r of rooms()) if (r.co2High) add('co2-' + r.id, 'orange', 'wind', `Apri la finestra in ${low(r.name)}`, 'CO₂ ' + fmt(r.co2, 0), '#/stanza-' + r.id);
  const rb = robot(); if (rb?.bad) add('robot', 'orange', 'robot', 'Il robot ha bisogno di te', rb.err || 'bloccato', '#/robot');
  const b = backupInfo();
  if (!b.ok) add('backup', 'orange', 'server', b.none ? 'Backup non configurato' : 'Backup troppo vecchio', b.none ? '' : b.short, '#/sistema');
  if (raw(E.sys.wan) === 'off') add('wan', 'red', 'wifi', 'Internet non funziona', '', '#/sistema');
  if (raw(E.sys.pihole) === 'off') add('pihole', 'orange', 'shield', 'Pi-hole è spento', '', '#/sistema');
  return out;
}

export function lowBatteries() {
  const low = [], L = E.batteryLow, b = num(E.out.bat);
  if (b !== null && b < L) low.push({ name: 'Stazione', v: b });
  for (const p of plants()) if (p.bat !== null && p.bat < L) low.push({ name: p.name, v: p.bat });
  return low;
}

// ---------- pagina Stazione: valori aggiuntivi ----------
const lastWhere = (pts, t0) => pts.filter((p) => p[0] >= t0);
const maxOf = (pts) => pts.reduce((a, p) => (a === null || p[1] > a[1] ? p : a), null);

/** Integrale trapezoidale (valore × ora) dei punti dall'inizio ad adesso */
export function integrate(pts, t0, t1 = Date.now()) {
  const p = lastWhere(pts, t0);
  if (!p.length) return 0;
  const a = [...p, [t1, p[p.length - 1][1]]];
  let s = 0;
  for (let i = 1; i < a.length; i++) s += ((a[i][1] + a[i - 1][1]) / 2) * ((a[i][0] - a[i - 1][0]) / 3600e3);
  return s;
}

/** Secchi di `n` intervalli sull'ultima giornata: valore massimo (valore tenuto fino al cambio successivo) */
export function maxBuckets(pts, n = 48, span = 24 * 3600e3, now = Date.now()) {
  const t0 = now - span, step = span / n, out = new Array(n).fill(0);
  let i = 0, held = 0;
  while (i < pts.length && pts[i][0] <= t0) held = pts[i++][1];
  for (let k = 0; k < n; k++) {
    const b = t0 + (k + 1) * step;
    let m = held;
    while (i < pts.length && pts[i][0] < b) { held = pts[i][1]; if (held > m) m = held; i++; }
    out[k] = m;
  }
  return out;
}

export function meteoExtra() {
  const o = E.out, mid = midnight();
  const hp = hist(o.hum), up = lastWhere(hist(o.uv), mid), sp = hist(o.solar), rp = hist(o.rate);
  const hv = hp.map((p) => p[1]), hn = num(o.hum);
  if (hn !== null) hv.push(hn);
  const uvMax = maxOf(up), uvNow = num(o.uv);
  const solToday = lastWhere(sp, mid), solPeak = maxOf(solToday), solNow = num(o.solar);
  const rate = num(o.rate) ?? 0;
  const rateToday = maxOf(lastWhere(rp, mid));
  // da quanto piove: ultimo istante a rate 0 prima dell'episodio in corso
  let rainSince = null;
  if (rate > 0) {
    rainSince = Date.now();
    for (let i = rp.length - 1; i >= 0; i--) { if (rp[i][1] > 0) rainSince = rp[i][0]; else break; }
  }
  return {
    hum: hn, humMin: hv.length ? Math.min(...hv) : null, humMax: hv.length ? Math.max(...hv) : null,
    uv: uvNow, uvMax: uvMax ? Math.max(uvMax[1], uvNow ?? 0) : uvNow, uvMaxT: uvMax && uvMax[1] > 0 && uvMax[1] >= (uvNow ?? 0) ? uvMax[0] : null,
    solar: solNow, solarPeak: solPeak ? Math.max(solPeak[1], solNow ?? 0) : solNow, solarPeakT: solPeak && solPeak[1] > 0 && solPeak[1] >= (solNow ?? 0) ? solPeak[0] : null,
    energy: sp.length ? integrate(sp, mid) / 1000 : null,
    rate, rateMax: rateToday ? rateToday[1] : null, rateMaxT: rateToday ? rateToday[0] : null,
    rainSince, rateBars: maxBuckets(rp, 48),
    rain24: rainBuckets().reduce((a, b) => a + b, 0),
    bat: num(o.bat),
  };
}

// ---------- prese e luci (Casa) ----------
const asObj = (x) => (typeof x === 'string' ? { entity: x } : x && typeof x === 'object' ? x : null);
/** Prese da shared/entities.json: "switch.x" oppure { entity, name?, power? } */
export const plugs = () => (E.plugs || []).map(asObj).filter(Boolean).map((p) => {
  const s = S.states[p.entity];
  return { id: p.entity, icon: p.icon || 'plug', name: p.name || s?.attributes?.friendly_name || p.entity, on: s?.state === 'on', unavailable: !s || s.state === 'unavailable', power: p.power ? num(p.power) : null, hasPower: !!p.power };
}).filter((p) => S.states[p.id]);
export const cameras = () => (E.cameras || []).map(asObj).filter(Boolean).map((c) => ({ id: c.entity, name: c.name || S.states[c.entity]?.attributes?.friendly_name || c.entity.replace(/^camera\./, '').replace(/_/g, ' ') }));

/** Etichetta di una luce: stanza + nome residuo, luminosità in % */
export function lightInfo(l) {
  const fn = l.attributes?.friendly_name || l.entity_id;
  const room = ROOMS.find((r) => r.match.test(l.entity_id + ' ' + fn));
  let rest = fn;
  if (room) { rest = fn.replace(new RegExp(room.match.source, 'ig'), '').replace(/\s{2,}/g, ' ').trim(); }
  const b = l.attributes?.brightness;
  return { id: l.entity_id, main: room ? room.name : fn, rest: room ? rest : '', on: l.state === 'on', unavailable: l.state === 'unavailable', pct: l.state === 'on' && typeof b === 'number' ? Math.round((b / 255) * 100) : null };
}

// ---------- freschezza di un dispositivo ----------
// HA non segnala un valore rimasto uguale: si guarda quindi la misura più recente tra tutte quelle del dispositivo
const seen = (ids) => { const t = [ids].flat().map((id) => S.states[id]).filter((s) => s && s.state !== 'unavailable').map((s) => Date.parse(s.last_updated || s.last_changed || '')).filter(isFinite); return t.length ? Math.max(...t) : null; };
export const ECO = [E.out.temp, E.out.hum, E.out.press, E.out.wind, E.out.dir, E.out.solar].filter(Boolean);
export const roomIds = (r) => [r.temp, r.hum, r.co2, r.noise].filter(Boolean);
/** true se il dispositivo non risponde o nessuna misura cambia da più di `min` minuti */
export const stale = (ids, min) => { const t = seen(ids); return t === null || S.now - t > min * 60e3; };
export function lastSeen(ids) {
  const t = seen(ids); if (t === null) return 'nessun dato';
  const m = Math.max(0, Math.round((S.now - t) / 60e3));
  return m < 1 ? 'adesso' : m < 60 ? `${m} min fa` : m < 2880 ? `${Math.round(m / 60)} ore fa` : `${Math.round(m / 1440)} giorni fa`;
}
