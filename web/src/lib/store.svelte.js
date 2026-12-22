import E from './entities.js';
import { MOCK, mockState, mockHistory, mockDaily, mockTransport, mockAgenda, mockTodo, mockMarkets, mockForecast, demo } from './mock.js';
import E_ from './entities.js';

export { MOCK, demo };

// storico: oggetto 'raw' sostituito per intero (le serie lunghe non diventano proxy profondi)
let histMap = $state.raw({});
// chiave: id (ultime 24 h), id@ore, id@ore~quante ore fa finisce la finestra
export const histKey = (id, hours = 24, ago = 0) => (ago ? `${id}@${hours}~${ago}` : hours === 24 ? id : `${id}@${hours}`);
export const getHist = (id, hours = 24, ago = 0) => histMap[histKey(id, hours, ago)] || [];
export const hasHist = (id, hours = 24, ago = 0) => histKey(id, hours, ago) in histMap;

/** Aggiorna S.states toccando solo le entità cambiate (niente re-render globale) */
function applyStates(map) {
  for (const id of Object.keys(S.states)) if (!(id in map)) delete S.states[id];
  for (const [id, s] of Object.entries(map)) {
    const o = S.states[id];
    if (!o || o.state !== s.state || o.last_updated !== s.last_updated || o.attributes?.friendly_name !== s.attributes?.friendly_name) S.states[id] = s;
  }
}

export const S = $state({
  states: {},        // entity_id -> stato
  loaded: false,
  offline: false,    // il backend fg-home non risponde
  haOk: true,        // il backend è collegato a Home Assistant
  stream: false,
  refreshing: false, // aggiornamento manuale in corso
  now: Date.now(),
  updatedAt: 0,      // ultimo dato ricevuto
  trains: null,      // null = in caricamento
  trainsErr: false,
  agenda: null,      // null = in caricamento, altrimenti elenco eventi
  agendaErr: false,
  months: {},        // mesi del calendario già caricati
  todo: null,        // { lists, items }
  todoErr: false,
  forecast: null,    // previsioni e aria: null = in caricamento
  forecastErr: false,
  markets: null,     // null = in caricamento
  robotRooms: null, robotRoomsErr: false, robotTarget: null,
  pick: null, demoSky: null,     // solo demo: [istante, cielo, pioggia] per provare il paesaggio
  daily: null,       // storico giornaliero della stazione: null = in caricamento, altrimenti { from, to, source, days }
  dailyErr: false,
  marketsErr: false,
  settings: { eventReminders: true, reminderMinutes: 30, todoLists: null },
});

const mq = window.matchMedia('(min-width: 900px)');
export const ui = $state({ wide: mq.matches });
mq.addEventListener('change', (e) => { ui.wide = e.matches; });

let cachedAt = 0; // >0: l'ultima risposta arrivava dalla cache del service worker (server non raggiungibile)
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(r.status);
  if (url === '/api/state') cachedAt = r.headers.get('x-fg-cache') ? (Date.parse(r.headers.get('date') || '') || 1) : 0;
  return r.json();
}

export async function loadState() {
  try {
    if (MOCK && demo.offline) throw new Error('demo');
    const j = MOCK ? await mockState() : await getJSON('/api/state');
    applyStates(j.states); S.haOk = j.connected; S.loaded = true;
    if (cachedAt && !MOCK) { S.offline = true; if (cachedAt > 1) S.updatedAt = cachedAt; }
    else { S.offline = false; if (j.connected) S.updatedAt = Date.now(); }
  } catch { S.offline = true; }
}

export async function loadHist(ids, hours = 24, ago = 0) {
  await Promise.all(ids.map(async (id) => {
    try {
      const raw = MOCK ? await mockHistory(id, hours, ago) : (await getJSON(`/api/history?entity=${encodeURIComponent(id)}&hours=${hours}${ago ? `&ago=${ago}` : ''}`))
        .map((p) => [new Date(p.last_changed).getTime(), parseFloat(p.state)]);
      histMap = { ...histMap, [histKey(id, hours, ago)]: raw.filter((p) => isFinite(p[0]) && isFinite(p[1])).sort((a, b) => a[0] - b[0]) };
    } catch { /* si tiene il vecchio dato */ }
  }));
}

const pd = (s) => new Date(String(s).replace(/([+-]\d\d)(\d\d)$/, '$1:$2')).getTime();
export async function loadTrains() {
  try {
    const j = MOCK ? mockTransport() : await getJSON('/api/transport');
    S.trains = (j.stationboard || []).map((e) => {
      const st = e.stop || {}, dep = pd(st.departure), delay = typeof st.delay === 'number' ? st.delay : 0;
      const at = (p) => { const t = pd(p.arrival || p.departure); return isFinite(t) ? t + (p.delay ?? delay) * 60e3 : null; };
      const stops = (e.passList || []).slice(1).map((p) => ({ name: p.station?.name || '', t: at(p) })).filter((p) => p.name && p.t);
      // una direzione passa dalla stazione principale (trains.towards), l'altra no
      const zh = stops.some((p) => p.name === E.trains.towards) || e.to === E.trains.towards;
      const hb = stops.find((p) => p.name === E.trains.towards);
      const head = zh && hb ? hb : stops.at(-1) || { name: e.to || '—', t: null };
      return { stops, zh, head: head.name, arr: head.t, line: ((e.category || '') + (e.number || '')) || e.name || '—', to: e.to || '—', dep, delay, platform: st.platform || '', act: dep + delay * 60e3 };
    }).filter((t) => isFinite(t.dep));
    S.trainsErr = false;
  } catch { S.trainsErr = true; }
}

export async function loadForecast() {
  try { S.forecast = MOCK ? mockForecast() : await getJSON('/api/forecast'); S.forecastErr = false; }
  catch { S.forecastErr = true; }
}
export async function loadMarkets() {
  try { S.markets = MOCK ? mockMarkets(E_.markets || []) : (await getJSON('/api/markets')).markets; S.marketsErr = false; }
  catch { S.marketsErr = true; }
}

export async function loadAgenda() {
  try { S.agenda = (MOCK ? await mockAgenda() : await getJSON('/api/agenda?days=14')).events.filter((e) => new Date(e.end) > new Date()).sort((a, b) => new Date(a.start) - new Date(b.start)); S.agendaErr = false; }
  catch { S.agendaErr = true; }
}
/** Eventi di un mese per il calendario: chiave = primo giorno mostrato */
export async function loadMonth(from, to) {
  try { S.months[from] = (MOCK ? await mockAgenda() : await getJSON(`/api/agenda?from=${from}&to=${to}`)).events; S.agendaErr = false; }
  catch { S.agendaErr = true; }
}
export async function loadTodo() {
  try { S.todo = MOCK ? await mockTodo() : await getJSON('/api/todo'); S.todoErr = false; }
  catch { S.todoErr = true; }
}
const send = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** Completa un promemoria (la riga sparisce subito, in caso di errore si ricarica) */
export async function completeTodo(it) {
  if (S.todo) S.todo.items = S.todo.items.filter((x) => !(x.uid === it.uid && x.list_entity === it.list_entity));
  if (MOCK) return;
  try { if (!(await send('/api/todo/complete', { entity_id: it.list_entity, uid: it.uid })).ok) throw new Error(); }
  catch { loadTodo(); }
}
export async function loadSettings() {
  if (MOCK) return;
  try { S.settings = await getJSON('/api/settings'); } catch { /* resta il default */ }
}
export async function saveSettings(patch) {
  Object.assign(S.settings, patch);
  if (MOCK) return;
  try { const r = await send('/api/settings', patch); if (r.ok) S.settings = await r.json(); } catch { loadSettings(); }
  if ('todoLists' in patch) loadTodo();
}

// ---- aggiornamenti live (Server-Sent Events) ----
// gli eventi live si applicano in blocco, al massimo una volta per frame, e solo se qualcosa è davvero cambiato
const queue = new Map();
let raf = 0, tm = 0;
function flush() {
  cancelAnimationFrame(raf); clearTimeout(tm); raf = tm = 0;
  for (const s of queue.values()) {
    const o = S.states[s.entity_id];
    if (!o || o.state !== s.state || o.attributes?.friendly_name !== s.attributes?.friendly_name) S.states[s.entity_id] = s;
  }
  queue.clear(); S.offline = false; S.updatedAt = Date.now();
}
function schedule() { if (!raf) { raf = requestAnimationFrame(flush); tm = setTimeout(flush, 250); } }

let es, retry;
export function startStream() {
  if (MOCK) return;
  es?.close(); clearTimeout(retry);
  es = new EventSource('/api/stream');
  es.addEventListener('state', (e) => { for (const s of JSON.parse(e.data)) queue.set(s.entity_id, s); schedule(); });
  es.addEventListener('ha', (e) => { S.haOk = JSON.parse(e.data).connected; if (S.haOk) loadState(); });
  es.onopen = () => { S.stream = true; };
  es.onerror = () => { S.stream = false; if (es.readyState === 2) retry = setTimeout(startStream, 5000); };
}

/** Azione su luci/prese (aggiornamento ottimistico, lo stream conferma) */
export async function act(entity_id, service = 'toggle') {
  const s = S.states[entity_id];
  if (s) s.state = s.state === 'on' ? 'off' : 'on';
  if (MOCK) { demo.set[entity_id] = s?.state; return; }
  try {
    const r = await fetch('/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ entity_id, service }) });
    if (!r.ok) throw new Error(r.status);
  } catch { loadState(); }
}

/** Comandi del robot: start, pause, return_to_base, locate, fan/water {value}, rooms {segments, repeat} */
export async function robotDo(entity_id, service, extra = {}) {
  const s = S.states[entity_id]; if (!s) return true;
  const next = { start: 'cleaning', rooms: 'cleaning', pause: 'paused', return_to_base: 'returning' }[service], sel = S.states[`select.${entity_id.slice(7)}_mop_intensity`];
  if (next) s.state = next;
  if (service === 'fan') s.attributes.fan_speed = extra.value;
  if (service === 'water' && sel) sel.state = extra.value;
  if (service === 'rooms') S.robotTarget = extra.segments; else if (service === 'return_to_base' || (service === 'start' && !extra.resume)) S.robotTarget = null;
  if (MOCK) { if (next) demo.set[entity_id] = next; if (service === 'water') demo.set[sel.entity_id] = extra.value; return true; }
  try { const r = await send('/api/robot', { entity_id, service, ...extra }); if (!r.ok) throw new Error(r.status); return true; }
  catch { loadState(); return false; }
}
/** Stanze riconosciute dal robot (Roborock): S.robotRooms = null in caricamento, [] se non disponibili */
export async function loadRobotRooms(entity_id) {
  if (MOCK) { S.robotRooms = [[16, 'Cucina'], [17, 'Soggiorno'], [18, 'Bagno'], [19, 'Camera']].map(([id, name]) => ({ id, name })); S.settings.robot ??= { base: { x: 80, y: 530 } }; return; }
  try { S.robotRooms = (await getJSON(`/api/robot/rooms/${encodeURIComponent(entity_id)}`)).rooms; S.robotRoomsErr = false; } catch { S.robotRooms ??= []; S.robotRoomsErr = true; }
}

const HOME_HIST = [E.out.temp, E.out.gust, E.out.press];
/** Storico giornaliero (Storico): una sola richiesta con tutto il periodo disponibile */
export async function loadDaily() {
  try { S.daily = MOCK ? mockDaily() : await getJSON('/api/station/daily?days=0'); S.dailyErr = false; }
  catch { S.dailyErr = true; }
}
const HIST_IDS = [E.out.temp, E.out.rain, E.out.rate, E.out.wind, E.out.gust, E.out.press, E.out.hum, E.out.solar, E.out.uv];
export const loadMeteoHist = () => loadHist(HIST_IDS);

export function start() {
  const refresh = () => { loadState(); loadHist(HOME_HIST); loadTrains(); loadAgenda(); loadTodo(); loadMarkets(); loadForecast(); };
  // avvio: prima lo stato (serve alla Home), il resto a scaglioni dopo il primo paint
  const later = (fn, ms) => setTimeout(() => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : fn()), ms);
  loadState();
  later(() => loadHist(HOME_HIST), 150);
  later(loadTrains, 450);
  later(() => { loadAgenda(); loadTodo(); }, 800);
  later(loadMarkets, 1200);
  later(loadForecast, 500);
  setTimeout(startStream, 600);
  setInterval(() => {
    S.now = Date.now();
    // nessun dato da oltre 3 minuti (es. VPN caduta): si ricontrolla, così l'app dice la verità sull'età dei dati
    if (!MOCK && document.visibilityState === 'visible' && S.now - S.updatedAt > 180e3) loadState();
  }, 30000);
  setInterval(() => { if (document.visibilityState === 'visible') { loadHist(HOME_HIST); loadForecast(); if (!S.stream) loadState(); } }, 600000);
  setInterval(() => { if (document.visibilityState === 'visible') loadTrains(); }, 60000);
  setInterval(() => { if (document.visibilityState === 'visible') { loadAgenda(); loadTodo(); loadMarkets(); } }, 120000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    S.now = Date.now(); refresh();
    if (!es || es.readyState === 2) startStream();
  });
}

/** Aggiornamento manuale: tutto ciò che è già caricato, compresi i grafici aperti */
export async function refreshAll() {
  if (S.refreshing) return;
  S.refreshing = true;
  const by = {};
  for (const k of Object.keys(histMap)) { if (k.includes('~')) continue; const [id, h] = k.split('@'); (by[h || 24] ||= []).push(id); } // le finestre passate non cambiano
  await Promise.all([
    loadState(), loadTrains(), loadAgenda(), loadTodo(), loadMarkets(), loadForecast(),
    ...Object.entries(by).map(([h, ids]) => loadHist(ids, Number(h))),
    new Promise((r) => setTimeout(r, 700)), // almeno un giro d'icona: si vede che ha fatto qualcosa
  ]);
  S.now = Date.now(); S.refreshing = false;
  if (!MOCK && (!es || es.readyState === 2)) startStream();
 
}
