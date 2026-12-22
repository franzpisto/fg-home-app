import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { decode } from './config.js';

const readJSON = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { writeFileSync(f + '.tmp', JSON.stringify(v, null, 2)); renameSync(f + '.tmp', f); };
const pad = (n) => String(n).padStart(2, '0');
const localDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const MINUTES = [10, 15, 30, 60];

/** Calendario (calendar.get_events), promemoria (todo.*), impostazioni e avvisi push prima degli eventi */
/** Impostazioni della pianta: stanza Roborock -> stanza di casa, posizione della base, sovrapposizione della mappa */
export function cleanRobot(r) {
  const num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, o = {};
  if (r.rooms && typeof r.rooms === 'object') o.rooms = Object.fromEntries(Object.entries(r.rooms).filter(([k, v]) => /^\d{1,3}$/.test(k) && /^[a-z]{0,20}$/.test(v)).slice(0, 40));
  if (r.base && num(r.base.x, 0, 1000) && num(r.base.y, 0, 2000)) o.base = { x: r.base.x, y: r.base.y };
  if (typeof r.hide === 'boolean') o.hide = r.hide;
  const a = r.align; if (a && num(a.x, -4000, 4000) && num(a.y, -4000, 4000) && num(a.w, 50, 8000) && [0, 90, 180, 270].includes(a.rot)) o.align = { x: a.x, y: a.y, w: a.w, rot: a.rot };
  return o;
}

export function createAgenda({ ha, push, dataDir, log }) {
  const settingsFile = join(dataDir, 'settings.json'), sentFile = join(dataDir, 'sent.json');
  let settings = { eventReminders: true, reminderMinutes: 30, todoLists: null, robot: {}, ...readJSON(settingsFile, {}) };
  const cache = new Map();
  const cached = async (key, ttl, fn) => {
    const hit = cache.get(key);
    if (hit && Date.now() - hit.t < ttl) return hit.v;
    try { const v = await fn(); cache.set(key, { t: Date.now(), v }); return v; }
    catch (e) { if (hit) return hit.v; throw e; }
  };
  // quando cambia un calendario o una lista, la cache non vale più
  ha.on('change', (list) => { for (const s of list) if (/^(calendar|todo)\./.test(s.entity_id)) cache.clear(); });

  const entitiesOf = (domain) => [...ha.states.values()].filter((s) => s.entity_id.startsWith(domain + '.'));
  const evStart = (e) => (e.all_day ? new Date(e.start + 'T00:00:00').getTime() : Date.parse(e.start));

  const fetchAgenda = (days) => { const now = new Date(); return fetchRange(now, new Date(now.getTime() + days * 864e5)); };
  async function fetchRange(now, end) {
    const cals = entitiesOf('calendar');
    const out = [];
    const res = await Promise.allSettled(cals.map(async (c) => {
      const r = await ha.serviceResponse('calendar', 'get_events', [c.entity_id], { start_date_time: now.toISOString(), end_date_time: end.toISOString() });
      for (const e of r[c.entity_id]?.events || []) {
        out.push({ calendar: decode(c.attributes.friendly_name), summary: decode(e.summary), start: e.start, end: e.end, all_day: !String(e.start).includes('T'), location: decode(e.location || '') });
      }
    }));
    if (cals.length && res.every((r) => r.status === 'rejected')) throw res[0].reason;
    return out.sort((a, b) => evStart(a) - evStart(b));
  }
  const getAgenda = (days = 14) => cached(`agenda:${days}`, 5 * 60e3, () => fetchAgenda(days));
  /** Eventi tra due date locali AAAA-MM-GG (fine esclusa, max 62 giorni); null se non valide */
  const getRange = (from, to) => {
    const ok = (x) => /^\d{4}-\d\d-\d\d$/.test(x || ''), a = new Date(from + 'T00:00:00'), b = new Date(to + 'T00:00:00');
    if (!ok(from) || !ok(to) || !(b > a) || b - a > 62.1 * 864e5) return null;
    return cached(`agenda:${from}:${to}`, 5 * 60e3, () => fetchRange(a, b));
  };

  // ---- promemoria sincronizzati da fuori (POST /api/reminders/sync), sorgente "apple", sola lettura ----
  const remFile = join(dataDir, 'reminders.json');
  let snap = readJSON(remFile, null);
  const snapValid = () => snap && Date.now() - snap.at < 24 * 3600e3;
  const str = (x, n) => (typeof x === 'string' ? x.slice(0, n) : '');
  function syncReminders(items) {
    if (!Array.isArray(items) || items.length > 500) throw Object.assign(new Error('items non valido'), { code: 400 });
    const clean = items.filter((i) => i && typeof i.title === 'string' && i.title).map((i) => ({ title: str(i.title, 200), list: str(i.list, 80) || 'Promemoria', due: str(i.due, 40) || null, notes: str(i.notes, 300), id: str(i.id, 120) }));
    snap = { at: Date.now(), items: clean }; writeJSON(remFile, snap); cache.delete('todo');
    return clean.length;
  }
  function snapTodo() {
    const today = localDay(new Date()), now = Date.now(), names = [...new Set(snap.items.map((i) => i.list))];
    const items = snap.items.map((i) => {
      const dd = i.due && i.due.includes('T');
      return { list: i.list, list_entity: 'apple:' + i.list, uid: i.id || `${i.list}|${i.title}`, summary: i.title, due: i.due, description: i.notes, overdue: !!i.due && (dd ? Date.parse(i.due) < now : i.due < today) };
    });
    items.sort((a, b) => (a.due ? new Date(a.due).getTime() : Infinity) - (b.due ? new Date(b.due).getTime() : Infinity));
    return { enabled: true, source: 'apple', syncedAt: snap.at, lists: names.map((n) => ({ entity_id: 'apple:' + n, name: n })), items };
  }

  async function fetchTodo() {
    if (snapValid()) return snapTodo();
    const all = entitiesOf('todo').map((s) => ({ entity_id: s.entity_id, name: decode(s.attributes.friendly_name || s.entity_id) }));
    const on = settings.todoLists ? all.filter((l) => settings.todoLists.includes(l.entity_id)) : all;
    const items = [], today = localDay(new Date()), now = Date.now();
    const res = await Promise.allSettled(on.map(async (l) => {
      const r = await ha.serviceResponse('todo', 'get_items', [l.entity_id], { status: 'needs_action' });
      for (const it of r[l.entity_id]?.items || []) {
        const due = it.due || null, dd = due && String(due).includes('T');
        items.push({ list: l.name, list_entity: l.entity_id, uid: it.uid, summary: decode(it.summary), due, description: decode(it.description || ''), overdue: !!due && (dd ? Date.parse(due) < now : due < today) });
      }
    }));
    if (on.length && res.every((r) => r.status === 'rejected')) throw res[0].reason;
    const key = (i) => (i.due ? (String(i.due).includes('T') ? Date.parse(i.due) : new Date(i.due + 'T00:00:00').getTime()) : Infinity);
    items.sort((a, b) => key(a) - key(b)); // scaduti, in scadenza, poi senza data
    return { enabled: all.length > 0, source: 'caldav', lists: all, items };
  }
  const getTodo = () => cached('todo', 2 * 60e3, fetchTodo);

  async function completeTodo(entity_id, uid) {
    if (snapValid()) throw Object.assign(new Error('promemoria sincronizzati: sola lettura'), { code: 400 });
    if (typeof entity_id !== 'string' || !entity_id.startsWith('todo.') || !ha.states.has(entity_id) || typeof uid !== 'string' || !uid || uid.length > 200) throw Object.assign(new Error('richiesta non valida'), { code: 400 });
    await ha.callService('todo', 'update_item', { entity_id, item: uid, status: 'completed' });
    cache.delete('todo');
  }

  function setSettings(body = {}) {
    const n = { ...settings };
    if (typeof body.eventReminders === 'boolean') n.eventReminders = body.eventReminders;
    if (MINUTES.includes(body.reminderMinutes)) n.reminderMinutes = body.reminderMinutes;
    if (body.todoLists === null) n.todoLists = null;
    else if (Array.isArray(body.todoLists) && body.todoLists.length < 50 && body.todoLists.every((x) => typeof x === 'string' && x.startsWith('todo.'))) n.todoLists = body.todoLists;
    if (body.robot && typeof body.robot === 'object') n.robot = cleanRobot({ ...n.robot, ...body.robot });
    settings = n; writeJSON(settingsFile, settings); cache.delete('todo');
    return settings;
  }

  // ---- avvisi push ----
  let sent = readJSON(sentFile, {});
  const mark = (k) => { sent[k] = Date.now(); for (const [key, t] of Object.entries(sent)) if (Date.now() - t > 2 * 864e5) delete sent[key]; writeJSON(sentFile, sent); };

  async function tick() {
    if (!settings.eventReminders || !ha.connected || !push.count()) return;
    let events;
    try { events = await getAgenda(14); } catch { return; }
    const now = Date.now(), rm = settings.reminderMinutes;
    for (const e of events) {
      if (e.all_day) continue;
      const start = Date.parse(e.start), key = `${e.calendar}|${e.summary}|${e.start}`;
      // finestra di 2 minuti attorno a "adesso + rm" (il controllo gira ogni 60 s, la deduplica evita doppioni)
      if (sent[key] || start < now + (rm - 2) * 60e3 || start > now + rm * 60e3) continue;
      mark(key);
      const d = new Date(start);
      await push.sendAll({ title: e.summary || 'Evento', body: `tra ${Math.max(1, Math.round((start - now) / 60e3))} min · ${hhmm(d)}${e.location ? ' · ' + e.location : ''}`, tag: 'ev-' + start, url: '/#/agenda' });
      log.info(`avviso evento inviato: ${e.summary}`);
    }
    // alle 08:00 (o al primo controllo dopo): riepilogo degli eventi "tutto il giorno" di oggi
    const nowD = new Date(), today = localDay(nowD), dayKey = 'allday|' + today;
    if (nowD.getHours() >= 8 && nowD.getHours() < 12 && !sent[dayKey]) {
      const todayAll = events.filter((e) => e.all_day && e.start <= today && e.end > today);
      if (todayAll.length) {
        mark(dayKey);
        await push.sendAll({ title: 'Oggi', body: todayAll.map((e) => e.summary).join(' · '), tag: 'allday-' + today, url: '/#/agenda' });
        log.info('riepilogo "tutto il giorno" inviato');
      } else mark(dayKey);
    }
  }

  return {
    getAgenda, getRange, getTodo, completeTodo, syncReminders, setSettings, getSettings: () => settings,
    start() { setInterval(() => tick().catch((e) => log.warn(`scheduler: ${e.message}`)), 60e3).unref(); },
    tick,
  };
}
