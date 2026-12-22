// Piantina di esempio, inventata (unità: 118,1 = 1 metro). Sostituisci le stanze con le tue.
const m2 = (w, h) => Math.round(w * h / 1394.8) / 10;
const room = (id, name, [x, y, w, h], re, more = {}) => ({ id, name, box: [x, y, w, h], m2: m2(w, h), d: `M${x} ${y}h${w}v${h}h${-w}z`, at: [x + w / 2, y + h / 2], bot: [x + w / 2, y + h - 60], re, ...more });
export const VB = [30, 30, 840, 990];
export const AREAS = [
  room('cucina', 'Cucina', [520, 52, 328, 328], /cucina|kitchen|k[uü]che|pranzo|dining|ess/i),
  room('soggiorno', 'Soggiorno', [52, 52, 448, 508], /soggiorno|salotto|sala|living|wohn|lounge/i),
  room('bagno', 'Bagno', [520, 400, 328, 200], /bagno|bath|bad|wc|toilet/i),
  room('camera', 'Camera', [52, 580, 448, 418], /camera|bedroom|schlaf|zimmer|letto/i),
  room('loggia', 'Loggia', [520, 620, 328, 378], /loggia|balcon|terra/i, { out: true }),
];
/** Aperture tra le stanze: x y larghezza altezza */
export const DOORS = [[500, 180, 20, 100], [500, 450, 20, 90], [240, 560, 100, 20], [500, 740, 20, 100]];
export const WALLS = ['40 40 820 12', '40 40 12 970', '40 998 820 12', '848 40 12 970', '500 40 20 140', '500 280 20 170', '500 540 20 200', '500 840 20 170', '520 380 328 20', '520 600 328 20', '40 560 200 20', '340 560 160 20'];
export const WINDOWS = ['140 40 240 12', '600 40 160 12', '140 998 240 12', '848 450 12 90'];
/** Stanza della pianta per una stanza del robot: scelta a mano, altrimenti dal nome */
export const areaOf = (room, manual = {}) => { if (AREAS.at(-1).re.test(room.name)) return 'loggia'; const m = manual?.[room.id]; return m !== undefined ? m : AREAS.find((a) => a.re.test(room.name))?.id || ''; };
