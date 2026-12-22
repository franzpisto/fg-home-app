// La marmotta della loggia: legge lo stato di casa e dice una cosa alla volta, dalla più urgente
import { S } from './store.svelte.js';
import { alerts, lowBatteries, plants, robot, meteo, fresh } from './derive.js';
import { fmt, hhmm, greeting, sunTimes } from './format.js';
import { wmo } from './wmo.js';

export const M = $state({ i: 0, hop: 0, say: null, awake: 0, k: 1 }); // k = pixel per unità del disegno
const art = (n) => (n === 'Rosmarino' ? 'Il rosmarino' : n);

/** [{ id, lv: red|orange|info|ok, text, href, pose }] */
export function news() {
  const out = [], now = S.now, add = (id, lv, text, href, pose = '') => out.push({ id, lv, text, href, pose });
  if (!S.loaded && !S.offline) return [{ id: 'load', lv: 'ok', text: 'Do un\'occhiata in giro…', pose: '' }];
  const al = alerts();
  for (const a of al) {
    const plant = /^(soil|cold|hot|ec)-/.test(a.id);
    add(a.id, a.tone, a.id.startsWith('soil-') ? `${a.title}: la terra è al ${a.val}` : a.val ? `${a.title} (${a.val})` : a.title, a.href || '#/sistema', a.id.startsWith('soil-') || a.id.startsWith('ec-') ? 'water' : plant ? 'plants' : a.tone === 'red' ? 'whistle' : 'point');
  }
  if (S.offline) return out;
  const f = fresh(); if (!f.ok && !out.some((x) => x.lv === 'red')) add('old', 'orange', f.txt, '#/sistema', 'point');
  for (const p of plants()) if (p.v !== null && p.v >= 20 && p.v < 23) add('dry-' + p.name, 'orange', `${art(p.name)} ha poca acqua: ${fmt(p.v, 0, '%')}`, '#/stanza-loggia', 'water');
  for (const b of lowBatteries()) add('bat-' + b.name, 'orange', `Batteria scarica: ${b.name === 'Stazione' ? 'stazione meteo' : b.name}, ${fmt(b.v, 0, '%')}`, '#/sistema', 'point');
  const rb = robot(); for (const p of rb?.parts || []) if (p.left <= 0) add('part-' + p.name, 'orange', `Robot, da fare: ${p.name.toLowerCase()}`, '#/robot', 'point');
  // da qui in giù: cose utili, non problemi
  if (rb?.on) add('robot-on', 'info', `Il robot sta pulendo${rb.prog !== null ? `: ${fmt(rb.prog, 0, '%')}` : ''}`, '#/robot');
  const wet = meteo().rate > 0 ? null : (S.forecast?.hours || []).find((h) => h.t > now && h.t < now + 8 * 36e5 && h.prob >= 50);
  if (wet) add('rain', 'info', `${wmo(wet.code).txt === 'Neve' ? 'Neve' : 'Pioggia'} probabile verso le ${new Date(wet.t).getHours()} (${wet.prob}%)`, '#/meteo');
  const ev = (S.agenda || []).find((e) => !e.all_day && Date.parse(e.start) > now && Date.parse(e.start) < now + 4 * 36e5);
  if (ev) add('ev', 'info', `Alle ${hhmm(new Date(ev.start))}: ${ev.summary}`, '#/agenda');
  if (!out.some((x) => x.lv === 'red' || x.lv === 'orange')) out.unshift({ id: 'ok', lv: 'ok', text: `${new Date(now).getHours() < 5 ? 'Buonanotte' : greeting(new Date(now))}! Tutto a posto in casa.`, href: '#/sistema', pose: '' });
  const tr = (S.trains || []).find((t) => t.act >= now); if (tr) add('tr', 'info', `Prossimo treno tra ${Math.max(1, Math.round((tr.act - now) / 6e4))} min, per ${tr.head}`, '#/treni');
  const { rise, set } = sunTimes(now); add('sun', 'info', now < rise ? `Il sole sorge alle ${hhmm(new Date(rise))}` : now < set ? `Il sole tramonta alle ${hhmm(new Date(set))}` : 'Il sole è già tramontato: buon riposo', '#/meteo');
  return out;
}
export const urgent = (l) => l.filter((x) => x.lv === 'red' || x.lv === 'orange').length;

/** Cosa mostra adesso: messaggio, posa, accessori */
export function marmotta() {
  const list = news(), n = urgent(list), it = M.say || list[M.i % list.length], h = new Date(S.now).getHours(), m = meteo();
  const sleep = !n && !M.say && (h >= 23 || h < 6) && S.now - M.awake > 60e3, cold = m.feels ?? m.t;
  return { it, n, at: M.say ? 0 : (M.i % list.length) + 1, sleep,
    pose: sleep ? 'sleep' : it.pose || '', left: ['water', 'plants', 'whistle'].includes(it.pose),
    acc: { rain: m.wet || !!S.demoSky?.[2], scarf: cold !== null && cold < 10, hat: cold !== null && cold < 4 || new Date(S.now).getMonth() === 11, xmas: new Date(S.now).getMonth() === 11, shades: m.sunny && cold > 22 },
    thirsty: plants().filter((p) => p.v !== null && p.v < 23).map((p) => p.name) };
}
let t;
const calm = () => { clearTimeout(t); t = setTimeout(() => { M.say = null; M.i = 0; }, 12e3); }; // poi torna alla cosa più urgente
export function poke() { if (marmotta().sleep) { M.awake = Date.now(); M.hop++; return; } if (M.say) M.say = null; else M.i++; M.hop++; calm(); }
export function pokePlant(p) {
  M.say = { id: 'p-' + p.name, lv: p.v === null ? 'info' : p.v < 20 ? 'red' : p.v < 23 ? 'orange' : 'ok', text: p.v === null ? `${art(p.name)}: nessun dato` : `${art(p.name)}: ${p.st.txt.toLowerCase()}, terra al ${fmt(p.v, 0, '%')}${p.tv !== null ? `, ${fmt(p.tv, 1, '°')}` : ''}`, href: '#/stanza-loggia', pose: p.v !== null && p.v < 23 ? 'water' : 'plants' };
  M.hop++; calm();
}
