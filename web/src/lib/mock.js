// Modalità ?mock=1: dati di esempio da /mock/*.json, nessun backend necessario
const Q = new URLSearchParams(location.search);
const INLINE = globalThis.__FG_MOCK__; // demo in un solo file: dati di esempio incorporati
export const MOCK = Q.has('mock') || !!INLINE;
/** Scenari di prova, si cambiano da Impostazioni (solo demo) */
export const demo = { offline: false, dry: false, rain: false, calm: false, nonet: false, set: {} };
for (const k of ['dry', 'calm', 'nonet']) if (Q.has(k)) demo[k] = true;
if (Q.has('rain')) demo.rain = true; // ?mock=1&rain=1: scenario con pioggia in corso (3.4 mm/h, 6.2 mm oggi)

// irraggiamento solare sintetico: campana diurna (W/m²), ridotta quando piove
const bell = (t, peak = 286) => { const d = new Date(t), hr = d.getHours() + d.getMinutes() / 60; return hr >= 8.2 && hr <= 16.6 ? peak * (demo.rain ? 0.3 : 1) * Math.pow(Math.sin(((hr - 8.2) / 8.4) * Math.PI), 1.4) : 0; };

const json = async (u) => (INLINE ? structuredClone(INLINE[u]) : (await fetch(u)).json());

export async function mockState() {
  const arr = await json('/mock/states.json');
  const now = new Date().toISOString();
  const states = {};
  const over = { 'sensor.backup_last_successful_automatic_backup': new Date(Date.now() - 30 * 3600e3).toISOString(), 'sensor.ecowitt_solar_radiation': bell(Date.now()).toFixed(1), 'sensor.ecowitt_uv_index': String(Math.round(bell(Date.now()) / 160)) };
  if (demo.rain) Object.assign(over, { 'sensor.ecowitt_rain_rate': '3.4', 'sensor.ecowitt_daily_rain': '6.2', 'sensor.ecowitt_outdoor_humidity': '94', 'sensor.ecowitt_wind_speed': '12.3', 'sensor.ecowitt_wind_direction': '225', 'sensor.ecowitt_dewpoint': '3.9' });
  for (const s of arr) {
    const st = { ...s, last_updated: now };
    if (over[s.entity_id] !== undefined) st.state = over[s.entity_id];
    if (s.entity_id.startsWith('light.') && s.state === 'on') st.attributes = { ...s.attributes, brightness: 204 };
    if (demo.calm && s.entity_id === 'sensor.ecowitt_soil_moisture_2') st.state = '38';
    if (demo.calm && s.entity_id === 'sensor.ecowitt_battery') st.state = '90';
    if (demo.nonet && s.entity_id === 'binary_sensor.router_connection') st.state = 'off';
    if (demo.dry && s.entity_id === 'sensor.ecowitt_soil_moisture_1') st.state = '6';
    if (demo.set[s.entity_id]) st.state = demo.set[s.entity_id];
    states[s.entity_id] = st;
  }
  return { connected: true, now: Date.now(), states };
}

// Storico di esempio: la temperatura viene da history.json (spostata a "adesso"), le altre serie sono sintetiche
// serie sintetica continua nel tempo: scorrendo indietro il grafico combacia [media, ampiezza giornaliera, ampiezza lenta, minimo]
const SYN = {
  'sensor.ecowitt_outdoor_temp': [5, 3, 4, -20], 'sensor.ecowitt_outdoor_humidity': [82, -8, 8, 20], 'sensor.ecowitt_wind_speed': [5, 3, 4, 0], 'sensor.ecowitt_pressure_relative': [1016, 1, 11, 900], 'sensor.ecowitt_rain_rate': [-2, 1, 4, 0],
  'sensor.netatmo_weather_station_temperature': [21, .7, .4, 0], 'sensor.netatmo_weather_station_humidity': [50, 3, 4, 0], 'sensor.netatmo_weather_station_carbon_dioxide': [680, 170, 60, 400], 'sensor.netatmo_weather_station_noise': [38, 5, 2, 30],
  'sensor.netatmo_weather_station_additional_indoor_module_temperature': [20.2, .6, .4, 0], 'sensor.netatmo_weather_station_additional_indoor_module_humidity': [52, 3, 4, 0], 'sensor.netatmo_weather_station_additional_indoor_module_carbon_dioxide': [760, -200, 60, 400],
  'sensor.netatmo_weather_station_outdoor_module_temperature': [6, 2.5, 4, -20], 'sensor.netatmo_weather_station_outdoor_module_humidity': [84, -7, 7, 20], 'sensor.ecowitt_temperature_2': [7, 1, 3, -20], 'sensor.ecowitt_soil_conductivity_2': [34, 0, 8, 0],
  'sensor.system_monitor_processor_use': [6, 2, 1.5, 1], 'sensor.system_monitor_memory_usage': [33, .5, 1.5, 0], 'sensor.system_monitor_disk_usage': [21, 0, .6, 0], 'sensor.system_monitor_processor_temperature': [44, 2, 2, 20],
  'sensor.router_download_throughput': [180, 140, 80, 4], 'sensor.router_upload_throughput': [70, 50, 30, 2],
};
function synth(id, hours, ago) {
  const end = Date.now() - ago * 3600e3, n = Math.min(360, hours * 6), [mean, day, slow, min] = SYN[id] || [10, 2, 2, 0];
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = end - (n - i) * (hours * 3600e3 / n), d = t / 864e5;
    if (id.includes('soil_moisture')) { const cyc = (d / 9 + (id.includes('_2') ? .35 : .62)) % 1; return [t, Math.round(34 - 14 * cyc)]; }
    if (id.includes('solar') || id.includes('uv_index')) return [t, id.includes('uv') ? Math.round(bell(t) / 160) : +(bell(t) * (.55 + .45 * Math.sin(d * 1.7))).toFixed(0)];
    const v = mean + day * Math.sin((d - .38) * 2 * Math.PI) + slow * Math.sin(d * .9 + mean) + (day || slow) * .12 * Math.sin(d * 61);
    return [t, +Math.max(min, v).toFixed(1)];
  });
}

export async function mockHistory(id, hours = 24, ago = 0) {
  const real = ['outdoor_temp', 'outdoor_humidity', 'wind_', 'pressure', 'rain'].some((k) => id.includes(k)); // le ultime 24 h della stazione restano quelle registrate
  if (hours !== 24 || ago || !real) {
    const s = synth(id, hours, ago);
    if (!ago) { const now = (await mockState()).states[id]?.state, d = parseFloat(now) - s.at(-1)[1]; if (isFinite(d)) for (const p of s) p[1] = +Math.max(SYN[id]?.[3] ?? 0, p[1] + d).toFixed(1); }
    return s;
  }
  const base = (await json('/mock/history.json'))[0].map((p) => [new Date(p.last_changed).getTime(), parseFloat(p.state)]);
  const shift = Date.now() - base[base.length - 1][0];
  const temp = base.map(([t, v]) => [t + shift, v]);
  const n = temp.length;
  const spike = n - 1 - 16; // ~8 ore fa
  const wind = temp.map(([t], i) => [t, Math.max(0.4, 2.2 + 1.6 * Math.sin(i / 3.1) + (i > n - 6 ? 0 : 0.7 * Math.cos(i / 1.7)))]);
  switch (id) {
    case 'sensor.ecowitt_outdoor_temp': return temp;
    case 'sensor.ecowitt_wind_speed': return wind;
    case 'sensor.ecowitt_wind_gust': return wind.map(([t, v], i) => [t, i === spike ? 18.4 : v + 1.2]);
    case 'sensor.ecowitt_pressure_relative': return temp.map(([t], i) => [t, 1031.9 - 3.6 * (i / (n - 1)) + 0.5 * Math.sin(i / 5)]);
    case 'sensor.ecowitt_daily_rain': return temp.map(([t], i) => [t, demo.rain ? Math.max(0, +((i - (n - 7)) * 1.03).toFixed(1)) : 0]);
    case 'sensor.ecowitt_rain_rate': return temp.map(([t], i) => [t, demo.rain && i >= n - 6 ? [1.2, 2.6, 5.1, 3.8, 2.9, 3.4][i - (n - 6)] : 0]);
    case 'sensor.ecowitt_outdoor_humidity': return temp.map(([t], i) => [t, Math.round((demo.rain ? 90 : 80) - 9 * Math.sin(i / 7) + 2 * Math.sin(i * 1.3))]);
    case 'sensor.ecowitt_solar_radiation': return temp.map(([t]) => [t, +bell(t).toFixed(1)]);
    case 'sensor.ecowitt_uv_index': return temp.map(([t]) => [t, Math.round(bell(t) / 60)]);
    default: return temp.map(([t], i) => [t, 20 + 6 * Math.sin(i / 8)]); // terreno ecc.
  }
}

// Stationboard nel formato di transport.opendata.ch, con orari relativi ad adesso
export function mockTransport() {
  const iso = (ms) => new Date(ms).toISOString().replace('Z', '+0000');
  // S7 da Zürich Stadelhofen, orari di esempio
  const ZH = [['Zürich HB', 3], ['Zürich Hardbrücke', 6], ['Zürich Oerlikon', 10], ['Kloten', 17], ['Effretikon', 27], ['Winterthur', 34]];
  const PF = [['Küsnacht ZH', 8], ['Erlenbach ZH', 11], ['Meilen', 15], ['Uetikon', 19], ['Männedorf', 21], ['Stäfa', 24], ['Rapperswil', 34]];
  const mk = (min, L, pl, delay) => ({ category: 'S', number: '7', to: L.at(-1)[0], stop: { departure: iso(Date.now() + min * 60e3), delay, platform: pl }, passList: [{ station: { name: 'Zürich Stadelhofen' } }, ...L.map(([name, m]) => ({ station: { name }, arrival: iso(Date.now() + (min + m) * 60e3), delay }))] });
  return { stationboard: [mk(6, ZH, '1', 0), mk(13, PF, '2', 2), mk(36, ZH, '1', 0), mk(43, PF, '2', 0), mk(66, ZH, '1', 0), mk(73, PF, '2', 0), mk(96, ZH, '1', 0), mk(103, PF, '2', 0)] };
}

// ---- agenda e promemoria di esempio (date relative a oggi) ----
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dayOff = (n) => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); };

export async function mockAgenda() {
  const events = (await json('/mock/agenda.json')).map((e) => {
    const day = dayOff(e.d);
    if (e.allDay) return { calendar: e.calendar, summary: e.summary, start: ymd(day), end: ymd(dayOff(e.d + e.days)), all_day: true, location: e.location };
    const [h, m] = e.t.split(':').map(Number), s = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
    return { calendar: e.calendar, summary: e.summary, start: s.toISOString(), end: new Date(s.getTime() + e.min * 60e3).toISOString(), all_day: false, location: e.location };
  });
  return { events };
}

export async function mockTodo() {
  const t = await json('/mock/todo.json');
  const slug = (n) => 'todo.' + n.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const items = t.items.map((i) => ({ list: i.list, list_entity: slug(i.list), uid: i.uid, summary: i.summary, due: i.d === null ? null : ymd(dayOff(i.d)), description: i.description || '', overdue: i.d !== null && i.d < 0 }));
  items.sort((a, b) => (a.due ? new Date(a.due).getTime() : Infinity) - (b.due ? new Date(b.due).getTime() : Infinity));
  return { enabled: true, source: 'caldav', lists: t.lists.map((n) => ({ entity_id: slug(n), name: n })), items };
}

// ---- mercati di esempio (serie sintetiche deterministiche) ----
const rng = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const walk = (n, end, vol, seed) => { // passeggiata all'indietro che termina a "end"
  const r = rng(seed), out = [end];
  for (let i = 1; i < n; i++) out.unshift(out[0] * (1 + (r() - 0.5) * vol));
  return out;
};
const MK = {
  '^SSMI': { price: 12480, prev: 12412, open: false, vol: 0.004, seed: 11 },
  '^GSPC': { price: 6120, prev: 6143, open: true, vol: 0.004, seed: 23 },
  'EURCHF=X': { price: 0.934, prev: 0.9335, open: true, vol: 0.001, seed: 37 },
};
export function mockMarkets(cfg) {
  const now = Date.now();
  return cfg.map((m) => {
    const d = MK[m.sym], n = 60, close = d.open ? now : now - 4 * 3600e3;
    const spark = walk(n, d.price, d.vol, d.seed);
    return { ...m, price: d.price, prevClose: d.prev, changePct: ((d.price - d.prev) / d.prev) * 100, open: d.open, time: close, spark, times: spark.map((_, i) => close - (n - 1 - i) * 300e3) };
  });
}

// Storico giornaliero sintetico (2 anni, termina oggi): stessa forma di GET /api/station/daily
export function mockDaily() {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const pad2 = (n) => String(n).padStart(2, '0');
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const days = [];
  for (let i = 729; i >= 0; i--) {
    const d = new Date(end); d.setDate(end.getDate() - i);
    const doy = (d - new Date(d.getFullYear(), 0, 0)) / 864e5;
    const season = Math.sin(((doy - 110) / 365) * 2 * Math.PI);
    const base = 10.5 + 10.5 * season + (rnd() - 0.5) * 6, amp = 4 + rnd() * 6, wet = rnd() < 0.38;
    const tmin = +(base - amp / 2).toFixed(1), tmax = +(base + amp / 2).toFixed(1);
    days.push({
      date: `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`,
      tmin, tmax, tmean: +((tmin + tmax) / 2 + (rnd() - 0.5) * 0.6).toFixed(1),
      hum: Math.round(68 - 14 * season + (wet ? 14 : 0) + (rnd() - 0.5) * 10),
      rain: wet ? +(rnd() * rnd() * 28).toFixed(1) : 0,
      gust: +(8 + rnd() * rnd() * 55).toFixed(1),
      pres: +(1016 + (rnd() - 0.5) * 22 - (wet ? 6 : 0)).toFixed(1),
      sun: +Math.max(0.2, (3.6 + 3.2 * season) * (wet ? 0.35 + rnd() * 0.3 : 0.75 + rnd() * 0.3)).toFixed(2),
    });
  }
  return { from: days[0].date, to: days[days.length - 1].date, source: 'influx', mock: true, days };
}

// Previsioni e aria sintetiche: stessa forma di GET /api/forecast
export function mockForecast() {
  const h0 = Math.floor(Date.now() / 3600e3) * 3600e3, noon = new Date(); noon.setHours(12, 0, 0, 0);
  const codes = [3, 3, 61, 61, 3, 2, 1, 71, 3], hours = Array.from({ length: 72 }, (_, i) => {
    const t = h0 + i * 3600e3, h = new Date(t).getHours(), code = demo.rain && i < 6 ? 63 : codes[Math.floor(i / 8) % codes.length], wet = code >= 51;
    const temp = +(5 + 2.6 * Math.sin((h - 9) / 24 * 2 * Math.PI) - i * .03).toFixed(1);
    return { t, temp, feels: +(temp - 1.8).toFixed(1), prob: wet ? 70 + (i * 7) % 25 : (i * 13) % 25, rain: wet ? +(.4 + (i % 4) * .5).toFixed(1) : 0, wind: 6 + (i * 5) % 9, gust: 14 + (i * 7) % 18, code, day: h >= 8 && h < 17 };
  });
  const D = [[3, 3, 7, 0, 20], [61, 2, 6, 5.2, 85], [3, 1, 5, .2, 30], [71, -2, 2, 4, 75], [2, -3, 3, 0, 10], [0, -4, 4, 0, 0], [3, -1, 5, 0, 15], [80, 0, 4, 2.1, 55], [2, -2, 5, 0, 10]];
  return { at: Date.now(), source: 'MeteoSvizzera', run: h0 - 3600e3, code: 3, cloud: 90, hours, days: D.map(([code, min, max, rain, prob], i) => ({ t: noon.getTime() + i * 864e5, code, min, max, rain, prob, snow: code === 71 ? 4 : 0, gust: 20, uv: 1 })), air: { aqi: 18, pm25: 4.6, pm10: 8.2, o3: 41 } };
}
