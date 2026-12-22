const MINUS = '−';
export function fmt(n, d = 1, unit = '') {
  if (n === null || n === undefined || !isFinite(n)) return '—';
  let s = n.toFixed(d);
  if (Number(s) === 0) s = s.replace('-', '');
  return s.replace('-', MINUS) + unit;
}
export const signed = (n, d = 1, unit = '') => (n === null ? '—' : (n > 0 ? '+' : '') + fmt(n, d, unit));
export const hhmm = (t) => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
export const cardinal = (d) => (d === null ? '' : ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'][Math.round(d / 45) % 8]);
export const greeting = (d = new Date()) => { const h = d.getHours(); return h < 12 ? 'Buongiorno' : h < 18 ? 'Buon pomeriggio' : 'Buonasera'; };
export const longDate = (d = new Date()) => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
export const midnight = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

export function money(v, ccy) {
  if (v === null || v === undefined || !isFinite(v)) return '—';
  const d = Math.abs(v) >= 1000 ? 0 : 2, sym = { USD: '$', EUR: '€' }[ccy] || ccy;
  return `${sym}${sym.length > 1 ? ' ' : ''}${v.toLocaleString('de-CH', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}

/** Intensità della pioggia (mm/h) */
export const rainLabel = (r) => (r === null || r === undefined || !isFinite(r) || r <= 0 ? 'asciutto' : r < 2.5 ? 'leggera' : r < 10 ? 'moderata' : r < 50 ? 'forte' : 'violenta');
/** Indice UV: classi OMS 0-2 / 3-5 / 6-7 / 8-10 / 11+ */
export const uvLabel = (u) => (u === null || u === undefined || !isFinite(u) ? '—' : u < 3 ? 'basso' : u < 6 ? 'moderato' : u < 8 ? 'alto' : u < 11 ? 'molto alto' : 'estremo');
/** 15.12.26 */
export const dmy = (t, long = false) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${long ? d.getFullYear() : String(d.getFullYear()).slice(2)}`; };

// ---- posizione del sole (approssimazione, errore di pochi minuti) ----
const LAT = 47.37, LON = 8.54, RAD = Math.PI / 180;
function sunBase(t) {
  const d = new Date(t), doy = (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5;
  const b = (2 * Math.PI * (doy - 81)) / 364;
  return { decl: -23.44 * Math.cos((2 * Math.PI * (doy + 10)) / 365) * RAD, eq: 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b), d };
}
/** Altezza del sole in gradi */
export function sunEl(t = Date.now()) {
  const { decl, eq, d } = sunBase(t), h = d.getUTCHours() + d.getUTCMinutes() / 60 + LON / 15 + eq / 60;
  return Math.asin(Math.sin(LAT * RAD) * Math.sin(decl) + Math.cos(LAT * RAD) * Math.cos(decl) * Math.cos((h - 12) * 15 * RAD)) / RAD;
}
/** Alba e tramonto del giorno di t (ms) */
export function sunTimes(t = Date.now()) {
  const { decl, eq, d } = sunBase(t);
  const H = Math.acos((Math.sin(-0.833 * RAD) - Math.sin(LAT * RAD) * Math.sin(decl)) / (Math.cos(LAT * RAD) * Math.cos(decl))) / RAD / 15;
  const noon = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + (12 - LON / 15 - eq / 60) * 3600e3;
  return { rise: noon - H * 3600e3, set: noon + H * 3600e3 };
}
