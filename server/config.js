import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile('.env'); } catch { /* .env opzionale: in Docker arriva da env_file */ }

const here = dirname(fileURLToPath(import.meta.url));
export const entities = JSON.parse(readFileSync(resolve(here, '../shared/entities.json'), 'utf8'));

// Whitelist = tutti gli entity_id presenti in shared/entities.json (+ prefissi light./switch.)
const ID = /^[a-z_]+\.[a-z0-9_]+$/;
const ids = new Set();
(function walk(v) {
  if (typeof v === 'string') { if (ID.test(v)) ids.add(v); }
  else if (Array.isArray(v)) v.forEach(walk);
  else if (v && typeof v === 'object') Object.values(v).forEach(walk);
})({ ...entities, prefixes: undefined });

const prefixes = entities.prefixes || [];
// i nomi di Home Assistant possono contenere entità HTML (es. "Viaggi &amp; eventi")
export const decode = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&');
// prese: "switch.x" oppure { entity, name?, power? } (power = sensore di potenza in W); telecamere: "camera.x" oppure { entity, name? }
const asObj = (x) => (typeof x === 'string' ? { entity: x } : x && typeof x === 'object' ? x : null);
export const plugs = (entities.plugs || []).map(asObj).filter((x) => x && ID.test(x.entity));
export const cameras = (entities.cameras || []).map(asObj).filter((x) => x && /^camera\.[a-z0-9_]+$/.test(x.entity));
export const markets = entities.markets || [];
export const agendaCfg = { calendars: entities.agenda?.calendars || [], todo: entities.agenda?.todo ?? [] }; // '*' = tutte le liste CalDAV, [] = nessuna, oppure elenco di nomi
// robot aspirapolvere: qualsiasi vacuum.* e i sensori che HA crea per lo stesso dispositivo (stesso prefisso)
const robots = new Set(), ignore = entities.robot?.ignore || []; // ignore: robot da non mostrare
const mineBot = (o) => !ignore.some((x) => o.includes(x));
export const prepare = (list) => { for (const s of list) if (/^vacuum\.[a-z0-9_]+$/.test(s.entity_id) && mineBot(s.entity_id)) robots.add(s.entity_id.slice(7)); };
const isRobot = (id) => { const m = /^(vacuum|sensor|binary_sensor|image|select)\.([a-z0-9_]+)$/.exec(id); if (!m) return false; if (m[1] === 'vacuum') { if (!mineBot(m[2])) return false; robots.add(m[2]); return true; } return [...robots].some((r) => m[2].startsWith(r + '_')); };
// calendar.*: solo quelli configurati (per nome); todo.*: tutte le liste. Gli id si risolvono a runtime dal friendly_name.
export const isAllowed = (id, state) => {
  if (ids.has(id) || prefixes.some((p) => id.startsWith(p))) return true;
  if (/^binary_sensor\.[a-z0-9_]+_connected_to_control$/.test(id)) return true; // tutti i dispositivi della tailnet (integrazione Tailscale di HA)
  if (/^sensor\.[a-z0-9_]+_expires$/.test(id)) return true; // scadenza chiave Tailscale
  if (/^binary_sensor\.[a-z0-9_]+_client$/.test(id)) return true; // aggiornamento client Tailscale disponibile
  if (isRobot(id)) return true;
  if (id.startsWith('todo.')) return agendaCfg.todo === '*' || (!!state && Array.isArray(agendaCfg.todo) && agendaCfg.todo.includes(decode(state.attributes?.friendly_name)));
  if (id.startsWith('calendar.')) return !!state && agendaCfg.calendars.includes(decode(state.attributes?.friendly_name));
  return false;
};
export const isControllable = (id) => /^(light|switch)\./.test(id) && isAllowed(id);

const env = process.env;
export const config = {
  port: Number(env.PORT) || 8090,
  host: env.HOST || '0.0.0.0',
  haUrl: (env.HA_URL || 'http://host.docker.internal:8123').replace(/\/+$/, ''),
  haToken: env.HA_TOKEN || '',
  notifySecret: env.NOTIFY_SECRET || '',
  vapidSubject: env.VAPID_SUBJECT || 'mailto:admin@example.com',
  plz: /^\d{4}$/.test(env.PLZ || '') ? Number(env.PLZ) : 8001, // CAP svizzero per la previsione di MeteoSvizzera
  lat: Number(env.LAT) || 47.37, lon: Number(env.LON) || 8.54, // zona (arrotondata) per Open-Meteo
  dataDir: resolve(env.DATA_DIR || '/data'),
  publicDir: resolve(env.PUBLIC_DIR || resolve(here, '../public')),
  yahooUrl: (env.YAHOO_URL || 'https://query1.finance.yahoo.com').replace(/\/+$/, ''),
  coingeckoUrl: (env.COINGECKO_URL || 'https://api.coingecko.com').replace(/\/+$/, ''),
  transportUrl: `https://transport.opendata.ch/v1/stationboard?station=${encodeURIComponent(entities.trains.station)}&limit=8`,
  // InfluxDB 2 (storico oltre i 10 giorni di HA): attivo solo se URL e token sono impostati
  influx: { url: (env.INFLUX_URL || '').replace(/\/+$/, ''), token: env.INFLUX_TOKEN || '', org: env.INFLUX_ORG || 'home', bucket: env.INFLUX_BUCKET || 'homeassistant' },
};
