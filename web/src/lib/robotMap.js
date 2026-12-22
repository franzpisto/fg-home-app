// Dalla mappa Roborock tiene solo ciò che serve sulla piantina: percorso, posizione del robot e base.
// I colori sono quelli fissi dell'integrazione di Home Assistant.
import { fitMap, isWall, fromWall } from './fit.js';
const PATH = [147, 194, 238], INK = [70, 132, 226];
const like = (d, i, c, t) => Math.abs(d[i] - c[0]) <= t && Math.abs(d[i + 1] - c[1]) <= t && Math.abs(d[i + 2] - c[2]) <= t;
// zone dove i mobili sono già disegnati (x0 y0 x1 y1): gli ostacoli visti dal robot non si ripetono
const DRAWN = [[60, 60, 230, 330], [140, 700, 420, 990]];
const free = (x, y) => fromWall(x, y) > 26 && !DRAWN.some(([a, b, c, e]) => x > a && x < c && y > b && y < e);
// l'ultima mappa resta in memoria e sul dispositivo: riaprendo la pagina è già al suo posto
const KEY = 'fg-mappa-1';
let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { /* niente memoria: si ricalcola */ }
export const lastMap = () => saved?.map || null;
let last = saved?.last || null; // stessa dimensione = stesso ritaglio: l'allineamento non va rifatto

export async function readMap(src) {
  const r = await fetch(src); if (!r.ok) throw new Error(r.status);
  const bmp = await createImageBitmap(await r.blob()), w = bmp.width, h = bmp.height;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(bmp, 0, 0);
  const img = g.getImageData(0, 0, w, h), d = img.data;
  const fit = last?.w === w && last?.h === h ? last.fit : fitMap(d, w, h);
  if (!fit || fit.score < .95) return { ok: false };
  last = { w, h, fit };
  const s = fit.w / w, q = fit.rot * Math.PI / 180, cx = fit.x + fit.w / 2, cy = fit.y + fit.h / 2;
  const at = (x, y) => { const a = (x - w / 2) * s, b = (y - h / 2) * s; return [cx + a * Math.cos(q) - b * Math.sin(q), cy + a * Math.sin(q) + b * Math.cos(q)]; };
  const mid = ([sx, sy, n]) => { if (n < 12) return null; const [x, y] = at(sx / n, sy / n); return { x: Math.round(x), y: Math.round(y) }; };
  const obst = g.createImageData(w, h), robo = [0, 0, 0], dock = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) {
    const p = i / 4, x = p % w, y = (p - x) / w, a = d[i + 3];
    if (a > 200 && like(d, i, [255, 255, 255], 2)) { robo[0] += x; robo[1] += y; robo[2]++; }
    else if (a > 60 && d[i + 1] > 200 && d[i + 1] - d[i] > 70 && d[i + 2] > 150) { dock[0] += x; dock[1] += y; dock[2]++; }
    if (a > 200 && isWall(d, i) && free(...at(x, y))) { obst.data[i] = 120; obst.data[i + 1] = 112; obst.data[i + 2] = 100; obst.data[i + 3] = 200; }
    if (a > 200 && like(d, i, PATH, 5)) { d[i] = INK[0]; d[i + 1] = INK[1]; d[i + 2] = INK[2]; } else d[i + 3] = 0;
  }
  g.putImageData(img, 0, 0);
  // il robot è largo 35 cm e il percorso ne segna il centro: la fascia chiara è il pavimento davvero passato
  const wide = document.createElement('canvas'); wide.width = w; wide.height = h; const k = wide.getContext('2d'), R = 20.5 / s;
  for (const f of [1, .66, .33]) for (let n = 0; n < 20; n++) k.drawImage(c, Math.cos(n * Math.PI / 10) * R * f, Math.sin(n * Math.PI / 10) * R * f);
  k.globalCompositeOperation = 'source-in'; k.fillStyle = 'rgb(120, 172, 240)'; k.fillRect(0, 0, w, h);
  const out = document.createElement('canvas'); out.width = w; out.height = h; const o = out.getContext('2d');
  o.globalAlpha = .34; o.drawImage(wide, 0, 0); o.globalAlpha = .62; o.drawImage(c, 0, 0);
  k.globalCompositeOperation = 'copy'; k.putImageData(obst, 0, 0); o.globalAlpha = 1; o.drawImage(wide, 0, 0);
  const map = { ok: true, layer: { src: out.toDataURL(), ...fit }, robot: mid(robo), base: mid(dock) };
  saved = { map, last }; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* spazio finito o memoria spenta */ }
  return map;
}
