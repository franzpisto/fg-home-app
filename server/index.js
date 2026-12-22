import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { config, isAllowed, isControllable, cameras, entities, prepare } from './config.js';
import { HA } from './ha.js';
import { createPush } from './push.js';
import { createAgenda } from './agenda.js';
import { createMarkets } from './markets.js';
import { influxHistory, downsample } from './influx.js';
import { forecast } from './weather.js';
import { createMeteoSwiss, merge } from './meteoswiss.js';
import { parseRooms, plan } from './robot.js';
import { createStation, parseDays } from './station.js';

const app = Fastify({ logger: { level: 'info' }, bodyLimit: 256 * 1024, trustProxy: true });
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

const ha = new HA({ url: config.haUrl, token: config.haToken, isAllowed, prepare, log: app.log });
const push = createPush({ dataDir: config.dataDir, subject: config.vapidSubject, log: app.log });
const markets = createMarkets({ log: app.log });

const station = createStation({ ha, influx: config.influx, log: app.log, ids: { temp: entities.out.temp, hum: entities.out.hum, rain: entities.out.rain, gust: entities.out.gust, press: entities.out.press, solar: entities.out.solar } });
const agenda = createAgenda({ ha, push, dataDir: config.dataDir, log: app.log });

// ---------- sicurezza di base ----------
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': CSP };
app.addHook('onRequest', async (req, reply) => {
  reply.headers(SEC);
  if (req.url.startsWith('/api/')) reply.header('Cache-Control', 'no-store');
});

const safeEq = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

// ---------- cache semplice ----------
const cache = new Map();
async function cached(key, ttl, fn) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  try { const v = await fn(); cache.set(key, { t: Date.now(), v }); return v; }
  catch (e) { if (hit) return hit.v; throw e; } // in caso di errore meglio il dato vecchio
}

// ---------- API ----------
app.get('/api/health', async () => ({ ok: true, version, ha: ha.connected, subscriptions: push.count() }));

app.get('/api/state', async () => ({ connected: ha.connected, now: Date.now(), states: Object.fromEntries(ha.states) }));

// Server-Sent Events: solo le entità cambiate, raggruppate ogni 200 ms
const clients = new Set();
app.get('/api/stream', (req, reply) => {
  reply.hijack();
  const res = reply.raw;
  res.writeHead(200, { ...SEC, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.write(`retry: 3000\nevent: ha\ndata: ${JSON.stringify({ connected: ha.connected })}\n\n`);
  clients.add(res);
  req.raw.on('close', () => clients.delete(res));
});
const broadcast = (event, data) => { const m = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`; for (const c of clients) c.write(m); };
let pending = new Map(), flushT = null;
ha.on('change', (list) => {
  for (const s of list) pending.set(s.entity_id, s);
  flushT ??= setTimeout(() => { const out = [...pending.values()]; pending = new Map(); flushT = null; broadcast('state', out); }, 200);
});
ha.on('status', (connected) => broadcast('ha', { connected }));
setInterval(() => { for (const c of clients) c.write(': hb\n\n'); }, 25000).unref();

app.get('/api/history', async (req, reply) => {
  const { entity } = req.query;
  let hours = Math.min(720, Math.max(1, parseInt(req.query.hours, 10) || 24));
  if (typeof entity !== 'string' || !isAllowed(entity)) return reply.code(404).send({ error: 'entità non ammessa' });
  const ago = Math.min(26280, Math.max(0, parseInt(req.query.ago, 10) || 0)); // finestra che finisce "ago" ore fa (max 3 anni)
  const useInflux = hours + ago > 240 && !!config.influx.url && !!config.influx.token;
  if (!useInflux) { if (ago >= 240) return []; hours = Math.min(hours, 240 - ago); } // senza InfluxDB HA conserva ~10 giorni
  const ttl = hours > 48 ? 15 * 60e3 : 5 * 60e3;
  try {
    return await cached(`h:${entity}:${hours}:${ago}:${useInflux ? 'i' : 'h'}`, ttl, async () => {
      if (useInflux) return influxHistory(config.influx, entity, hours, ago);
      const rows = await ha.history(entity, hours, ago);
      return hours > 48 ? downsample(rows, 400) : rows;
    });
  } catch (e) { return reply.code(502).send({ error: useInflux ? 'InfluxDB non raggiungibile' : 'Home Assistant non raggiungibile' }); }
});

// storico giornaliero della stazione (Influx se configurato, altrimenti ~10 giorni da Home Assistant)
app.get('/api/station/daily', async (req, reply) => {
  const days = parseDays(req.query.days);
  if (days === null) return reply.code(400).send({ error: 'days non valido (0 oppure 7..3650)' });
  try { return await cached(`daily:${days}:${station.hasInflux ? 'i' : 'h'}`, 15 * 60e3, () => station.daily(days)); }
  catch { return reply.code(502).send({ error: station.hasInflux ? 'InfluxDB non raggiungibile' : 'Home Assistant non raggiungibile' }); }
});

// istantanea telecamera (solo entità elencate in "cameras" di shared/entities.json)
app.get('/api/camera/:entity', async (req, reply) => {
  const id = String(req.params.entity);
  if (!cameras.some((c) => c.entity === id)) return reply.code(404).send({ error: 'telecamera non ammessa' });
  try {
    const { type, buf } = await ha.cameraSnapshot(id);
    return reply.header('Content-Type', type).header('Cache-Control', 'no-store').send(buf);
  } catch { return reply.code(502).send({ error: 'telecamera non raggiungibile' }); }
});

// mappa del robot (entità image.* del dispositivo Roborock)
app.get('/api/robot/map/:entity', async (req, reply) => {
  const id = String(req.params.entity);
  if (!id.startsWith('image.') || !isAllowed(id)) return reply.code(404).send({ error: 'mappa non ammessa' });
  try { const { type, buf } = await ha.cameraSnapshot(id); return reply.header('Content-Type', type).send(buf); }
  catch { return reply.code(502).send({ error: 'mappa non disponibile' }); }
});

app.get('/api/transport', async (req, reply) => {
  try {
    return await cached('transport', 60e3, async () => {
      const r = await fetch(config.transportUrl, { signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`transport ${r.status}`);
      return r.json();
    });
  } catch { return reply.code(502).send({ error: 'orari non disponibili' }); }
});

// previsioni di MeteoSvizzera per il CAP; aria, UV e riserva da Open-Meteo
const swiss = createMeteoSwiss({ plz: config.plz, dataDir: config.dataDir, log: app.log });
swiss.start();
app.get('/api/forecast', async (req, reply) => {
  const base = await cached('forecast', 20 * 60e3, () => forecast(config)).catch(() => null);
  return merge(base, swiss.get()) || reply.code(502).send({ error: 'previsioni non disponibili' });
});

const robotRooms = (id) => cached(`rooms:${id}`, 10 * 60e3, async () => parseRooms(await ha.serviceResponse('roborock', 'get_maps', id, {}), id));
app.get('/api/robot/rooms/:entity', async (req, reply) => {
  const id = String(req.params.entity);
  if (!id.startsWith('vacuum.') || !ha.states.has(id)) return reply.code(404).send({ error: 'robot non trovato' });
  try { return { rooms: await robotRooms(id) }; } catch (e) { req.log.warn(`stanze robot: ${e.message}`); return reply.code(502).send({ error: 'stanze non disponibili' }); }
});
app.post('/api/robot', async (req, reply) => {
  let rooms = [];
  if (req.body?.service === 'rooms' && ha.states.has(req.body.entity_id)) try { rooms = await robotRooms(req.body.entity_id); } catch { return reply.code(502).send({ error: 'stanze non disponibili' }); }
  const p = plan(req.body, ha.states, rooms);
  if (!p) return reply.code(400).send({ error: 'azione non ammessa' });
  try { await ha.callService(...p); return { ok: true }; }
  catch { return reply.code(502).send({ error: 'Home Assistant non raggiungibile' }); }
});

app.post('/api/action', async (req, reply) => {
  const { entity_id: id, service } = req.body || {};
  if (!['toggle', 'turn_on', 'turn_off'].includes(service) || typeof id !== 'string' || !isControllable(id)) return reply.code(400).send({ error: 'azione non ammessa' });
  try { await ha.callService(id.split('.')[0], service, { entity_id: id }); return { ok: true }; }
  catch { return reply.code(502).send({ error: 'Home Assistant non raggiungibile' }); }
});

// ---------- mercati ----------
app.get('/api/markets', async () => ({ markets: await markets.list() }));
app.get('/api/markets/history', async (req, reply) => {
  try {
    const h = await markets.history(String(req.query.sym || ''), String(req.query.range || ''));
    return h || reply.code(404).send({ error: 'simbolo o intervallo non ammesso' });
  } catch { return reply.code(502).send({ error: 'dati di mercato non disponibili' }); }
});

// ---------- calendario, promemoria, impostazioni ----------
app.get('/api/agenda', async (req, reply) => {
  if (req.query.from) {
    const r = agenda.getRange(String(req.query.from), String(req.query.to || ''));
    if (!r) return reply.code(400).send({ error: 'intervallo non valido' });
    try { return { events: await r }; } catch { return reply.code(502).send({ error: 'Home Assistant non raggiungibile' }); }
  }
  const days = Math.min(60, Math.max(1, parseInt(req.query.days, 10) || 14));
  try { return { events: await agenda.getAgenda(days) }; } catch { return reply.code(502).send({ error: 'Home Assistant non raggiungibile' }); }
});
app.get('/api/todo', async (req, reply) => {
  try { return await agenda.getTodo(); } catch { return reply.code(502).send({ error: 'Home Assistant non raggiungibile' }); }
});
app.post('/api/todo/complete', async (req, reply) => {
  try { await agenda.completeTodo(req.body?.entity_id, req.body?.uid); return { ok: true }; }
  catch (e) { return reply.code(e.code || 502).send({ error: e.code ? e.message : 'Home Assistant non raggiungibile' }); }
});
app.post('/api/reminders/sync', async (req, reply) => {
  if (!config.notifySecret) return reply.code(503).send({ error: 'NOTIFY_SECRET non configurato' });
  const h = req.headers['x-notify-secret'];
  if (typeof h !== 'string' || !safeEq(h, config.notifySecret)) return reply.code(401).send({ error: 'non autorizzato' });
  try { return { ok: true, count: agenda.syncReminders(req.body?.items) }; }
  catch (e) { return reply.code(e.code || 500).send({ error: e.message }); }
});
app.get('/api/settings', async () => agenda.getSettings());
app.post('/api/settings', async (req) => agenda.setSettings(req.body));

// ---------- Web Push ----------
app.get('/api/push/key', async () => ({ key: push.publicKey }));

app.get('/api/push/status', async (req) => ({ known: typeof req.query.endpoint === 'string' && push.has(req.query.endpoint) }));

app.post('/api/push/subscribe', async (req, reply) => {
  if (!push.valid(req.body)) return reply.code(400).send({ error: 'iscrizione non valida' });
  push.add(req.body);
  return { ok: true };
});

app.post('/api/push/unsubscribe', async (req) => { if (typeof req.body?.endpoint === 'string') push.remove(req.body.endpoint); return { ok: true }; });

app.post('/api/push/test', async (req, reply) => {
  const endpoint = req.body?.endpoint;
  if (typeof endpoint !== 'string' || !push.has(endpoint)) return reply.code(404).send({ error: 'iscrizione sconosciuta' });
  const r = await push.sendOne(endpoint, { title: 'F&G Home', body: 'Notifica di prova: tutto funziona.', tag: 'test', url: '/#/impostazioni' });
  return r.sent ? { ok: true } : reply.code(502).send({ error: 'invio fallito' });
});

app.post('/api/notify', async (req, reply) => {
  if (!config.notifySecret) return reply.code(503).send({ error: 'NOTIFY_SECRET non configurato' });
  const h = req.headers['x-notify-secret'];
  if (typeof h !== 'string' || !safeEq(h, config.notifySecret)) return reply.code(401).send({ error: 'non autorizzato' });
  const { title, body, tag, url } = req.body || {};
  if (typeof title !== 'string' || !title) return reply.code(400).send({ error: 'title obbligatorio' });
  const payload = { title: title.slice(0, 120), body: String(body ?? '').slice(0, 400), tag: tag ? String(tag).slice(0, 60) : undefined, url: typeof url === 'string' && url.startsWith('/') ? url : '/' };
  return { ok: true, ...(await push.sendAll(payload)) };
});

// ---------- frontend statico + fallback SPA ----------
const NOCACHE = /(^|\/)(index\.html|sw\.js|manifest\.webmanifest)$|\/mock\//;
await app.register(fastifyStatic, {
  root: config.publicDir,
  cacheControl: false,
  setHeaders(res, path) {
    res.header('Cache-Control', /\/assets\//.test(path) ? 'public, max-age=31536000, immutable' : NOCACHE.test(path) ? 'no-cache' : 'public, max-age=86400');
  },
});
app.setNotFoundHandler((req, reply) => {
  if (req.url.startsWith('/api/') || req.method !== 'GET') return reply.code(404).send({ error: 'non trovato' });
  return reply.header('Cache-Control', 'no-cache').sendFile('index.html');
});

ha.start();
agenda.start();
await app.listen({ port: config.port, host: config.host });
const stop = () => app.close().finally(() => process.exit(0));
process.on('SIGTERM', stop); process.on('SIGINT', stop);
