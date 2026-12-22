// Allinea da sola la mappa Roborock alla piantina: confronta pavimento e muri visti dal robot con quelli del disegno.
// Unità della piantina: 118,1 = 1 m. Cella Roborock = 5 cm.
import { AREAS, DOORS } from './casa.js';
const G = 6, GX = 20, GY = 10, GW = 150, GH = 270; // griglia di confronto
const FREE = [...AREAS.map((a) => a.box), ...DOORS].map(([x, y, w, h]) => [x, y, x + w, y + h]);
const inside = new Uint8Array(GW * GH), dist = new Float32Array(GW * GH).fill(99);
for (const [a, b, c, d] of FREE) for (let y = b; y < d; y += 3) for (let x = a; x < c; x += 3) inside[Math.floor((y - GY) / G) * GW + Math.floor((x - GX) / G)] = 1;
{ // distanza da ogni punto al muro disegnato più vicino
  const at = (x, y) => (x < 0 || y < 0 || x >= GW || y >= GH ? 0 : inside[y * GW + x]);
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) if (at(x, y) !== at(x + 1, y) || at(x, y) !== at(x, y + 1)) dist[y * GW + x] = 0;
  const run = (y0, y1, x0, x1, s) => { for (let y = y0; y !== y1; y += s) for (let x = x0; x !== x1; x += s) { const i = y * GW + x; for (const [dx, dy, c] of [[-s, 0, 1], [0, -s, 1], [-s, -s, 1.41], [s, -s, 1.41]]) { const u = x + dx, v = y + dy; if (u >= 0 && v >= 0 && u < GW && v < GH) dist[i] = Math.min(dist[i], dist[v * GW + u] + c); } } };
  run(0, GH, 0, GW, 1); run(GH - 1, -1, GW - 1, -1, -1);
}
const FULL = inside.reduce((a, b) => a + b, 0) * G * G;

/** Grigio dei muri e degli ostacoli Roborock: (93, 109, 126) */
export const isWall = (d, i) => Math.abs(d[i] - 93) < 24 && Math.abs(d[i + 1] - 109) < 20 && Math.abs(d[i + 2] - 126) < 16;
/** Distanza (in unità della piantina) dal muro disegnato più vicino; 0 fuori casa */
export const fromWall = (x, y) => { const u = Math.floor((x - GX) / G), v = Math.floor((y - GY) / G); return u >= 0 && v >= 0 && u < GW && v < GH && inside[v * GW + u] ? dist[v * GW + u] * G : 0; };

/** px: RGBA della mappa (w x h). Restituisce { x, y, w, h, rot, score } nelle unità della piantina, o null se non c'è abbastanza mappa */
export function fitMap(px, w, h) {
  const step = Math.max(1, Math.round(Math.sqrt((w * h) / 26000))), F = [], M = [];
  for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
    const i = (y * w + x) * 4; if (px[i + 3] < 128) continue;
    F.push(x - w / 2, y - h / 2); if (isWall(px, i)) M.push(x - w / 2, y - h / 2);
  }
  if (F.length < 600) return null;
  const cell = step * step;
  const turn = (P, r) => { if (!r) return P; const o = new Array(P.length); for (let i = 0; i < P.length; i += 2) { const [a, b] = [P[i], P[i + 1]]; [o[i], o[i + 1]] = r === 90 ? [-b, a] : r === 180 ? [-a, -b] : [b, -a]; } return o; };
  const score = (A, W, cx, cy, s, k) => {
    let I = 0, n = 0;
    for (let i = 0; i < A.length; i += 2 * k) { n++; const u = Math.floor((cx + A[i] * s - GX) / G), v = Math.floor((cy + A[i + 1] * s - GY) / G); if (u >= 0 && v >= 0 && u < GW && v < GH && inside[v * GW + u]) I++; }
    const c = cell * s * s * k, iou = (I * c) / (FULL + (n - I) * c);
    let e = 0, m = 0;
    for (let i = 0; i < W.length; i += 2 * k) { m++; const u = Math.floor((cx + W[i] * s - GX) / G), v = Math.floor((cy + W[i + 1] * s - GY) / G); if (u >= 0 && v >= 0 && u < GW && v < GH) { const d = dist[v * GW + u]; e += Math.exp(-d * d / 5); } }
    return iou + (m ? .6 * e / m : 0);
  };
  let best = null;
  const mid = [450, 525], s0 = Math.sqrt(FULL / ((F.length / 2) * cell)); // scala di partenza: stessa superficie
  for (const rot of [0, 90, 180, 270]) {
    const A = turn(F, rot), W = turn(M, rot); let bx = [1e9, 1e9, -1e9, -1e9];
    for (let i = 0; i < A.length; i += 2) bx = [Math.min(bx[0], A[i]), Math.min(bx[1], A[i + 1]), Math.max(bx[2], A[i]), Math.max(bx[3], A[i + 1])];
    let p = null; const go = (cx, cy, s, k) => { const v = score(A, W, cx, cy, s, k); if (!p || v > p.v) p = { cx, cy, s, v }; };
    for (let s = s0 * .82; s <= s0 * 1.3; s *= 1.04) { const ox = mid[0] - (bx[0] + bx[2]) / 2 * s, oy = mid[1] - (bx[1] + bx[3]) / 2 * s; for (let dx = -120; dx <= 120; dx += 24) for (let dy = -120; dy <= 120; dy += 24) go(ox + dx, oy + dy, s, 9); }
    p.v = score(A, W, p.cx, p.cy, p.s, 2);
    for (let d = 16; d >= 1; d /= 2) for (let n = 0; n < 12; n++) { const q = p; for (const [dx, dy, ds] of [[d, 0, 0], [-d, 0, 0], [0, d, 0], [0, -d, 0], [0, 0, d], [0, 0, -d], [d, d, 0], [-d, -d, 0], [0, d, d], [0, -d, d], [0, d, -d], [0, -d, -d]]) go(q.cx + dx, q.cy + dy, q.s * (1 + ds / 900), 2); if (p === q) break; }
    if (!best || p.v > best.v) best = { ...p, rot };
  }
  return { x: best.cx - w * best.s / 2, y: best.cy - h * best.s / 2, w: w * best.s, h: h * best.s, rot: best.rot, score: best.v };
}
