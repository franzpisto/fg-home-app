// Prova di MeteoSvizzera dal server: docker exec fg-home node server/meteoswiss-check.js
import { config } from './config.js';
import { createMeteoSwiss, stamp } from './meteoswiss.js';
let bytes = 0, calls = 0;
const counted = async (u, o) => { calls++; const r = await fetch(u, o); if (!r.body) return r; return new Response(r.body.pipeThrough(new TransformStream({ transform(c, k) { bytes += c.length; k.enqueue(c); } })), { status: r.status, headers: r.headers }); };
const t0 = Date.now(), f = (t, o) => new Date(t).toLocaleString('it-CH', { timeZone: 'Europe/Zurich', ...o });
try {
  const m = await createMeteoSwiss({ plz: config.plz, fetchFn: counted }).refresh();
  console.log(`OK, CAP ${config.plz}, corsa delle ${f(stamp(m.run))}. ${m.hours.length} ore, ${m.days.length} giorni, ${(bytes / 1e6).toFixed(1)} MB in ${calls} richieste, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  for (const h of m.hours.filter((x) => x.t > Date.now()).slice(0, 6)) console.log(f(h.t, { hour: '2-digit', minute: '2-digit' }), `${h.temp}°  pioggia ${h.prob}%  vento ${h.wind}  codice ${h.code}`);
  for (const d of m.days) console.log(f(d.t, { weekday: 'short', day: 'numeric', month: 'numeric' }), `${d.min}° / ${d.max}°  ${d.rain} mm  ${d.prob}%  codice ${d.code}`);
} catch (e) { console.log(`NON FUNZIONA: ${e.message} (${calls} richieste). L'app usa Open-Meteo.`); process.exitCode = 1; }
