// Etichette di data/ora per agenda e promemoria
import { hhmm } from './format.js';

export const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const parse = (s) => (String(s).includes('T') ? new Date(s) : new Date(s + 'T00:00:00'));

export function dayLabel(d, now = new Date()) {
  const diff = Math.round((startOfDay(d) - startOfDay(now)) / 864e5);
  if (diff === 0) return 'Oggi';
  if (diff === 1) return 'Domani';
  return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
}
export const longDay = (d) => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

/** Primo e ultimo giorno di un evento. Una serata che finisce entro le 6 del mattino resta sul giorno in cui comincia */
export function span(e) {
  const a = parse(e.start), z = parse(e.end);
  let b = new Date(Math.max(a, z - 1));
  if (!e.all_day && z - a < 18 * 36e5 && z.getHours() < 6 && ymd(b) !== ymd(a)) b = new Date(z.getFullYear(), z.getMonth(), z.getDate() - 1);
  return { from: ymd(a), to: ymd(b < a ? a : b), multi: ymd(b) > ymd(a) };
}
const short = (d) => d.toLocaleDateString('it-IT', { day: 'numeric', month: 'short' }).replace('.', '');
/** "30 dic, 14:00 → 3 gen, 10:00" */
export function spanLabel(e) {
  const p = span(e), a = parse(e.start), b = e.all_day ? new Date(p.to + 'T00:00:00') : parse(e.end);
  return e.all_day ? `${short(a)} → ${short(b)}` : `${short(a)}, ${hhmm(a)} → ${short(b)}, ${hhmm(b)}`;
}
/** Barre di una settimana (7 giorni 'aaaa-mm-gg'): colonna di inizio e fine, corsia, se comincia o finisce qui */
export function bars(events, week) {
  const list = events.map((e) => ({ e, ...span(e) })).filter((x) => x.multi && x.from <= week[6] && x.to >= week[0]).sort((x, y) => (x.from < y.from ? -1 : x.from > y.from ? 1 : x.to > y.to ? -1 : 1));
  const busy = [];
  return list.map((x) => {
    const a = Math.max(0, week.indexOf(x.from)), b = week.includes(x.to) ? week.indexOf(x.to) : 6;
    let lane = 0; while ((busy[lane] ?? -1) >= a) lane++;
    busy[lane] = b;
    return { e: x.e, a, b, lane, head: x.from >= week[0], tail: x.to <= week[6] };
  });
}

export function evWhen(e) {
  const d = parse(e.start);
  return `${dayLabel(d)} · ${e.all_day ? 'tutto il giorno' : hhmm(d)}`;
}
export function dueLabel(due) {
  if (!due) return '';
  const d = parse(due);
  return String(due).includes('T') ? `${dayLabel(d)} · ${hhmm(d)}` : dayLabel(d);
}

/** Raggruppa gli eventi per giorno; gli "tutto il giorno" su più giorni compaiono in ogni giorno */
export function byDay(events, days = 14) {
  const t0 = startOfDay(new Date()), map = new Map();
  const put = (d, e) => { const k = ymd(d); if (!map.has(k)) map.set(k, { key: k, date: d, items: [] }); map.get(k).items.push(e); };
  for (const e of events) {
    const s = parse(e.start);
    if (e.all_day) {
      const end = parse(e.end);
      for (let d = new Date(Math.max(s, t0)); d < end && d < new Date(t0.getTime() + days * 864e5); d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) put(d, e);
    } else put(s < t0 ? t0 : startOfDay(s), e);
  }
  return [...map.values()].sort((a, b) => a.date - b.date).map((g) => ({ ...g, items: g.items.sort((a, b) => (b.all_day ? 1 : 0) - (a.all_day ? 1 : 0) || Date.parse(a.start) - Date.parse(b.start)) }));
}

import E from './entities.js';
const COL = ['var(--orange)', 'var(--blue)', 'var(--green)', 'var(--red)'];
export const calColor = (name) => COL[[...String(name)].reduce((a, c) => a + c.charCodeAt(0), 0) % COL.length];

// con un solo calendario il colore distingue "tutto il giorno" (arancione) dagli eventi con orario (blu)
export const evColor = (e) => ((E.agenda?.calendars || []).length > 1 ? calColor(e.calendar) : e.all_day ? 'var(--orange)' : 'var(--blue)');
