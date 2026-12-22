import { markets as cfg, config } from './config.js';

// UA corto: con un UA da browser completo (senza cookie) Yahoo risponde 429
const UA = 'Mozilla/5.0';
const HOSTS = () => [config.yahooUrl, 'https://query2.finance.yahoo.com'].filter((h, i, a) => a.indexOf(h) === i);
const num = (x) => (typeof x === 'number' && isFinite(x) ? x : null);

async function chart(sym, range, interval) {
  let r, err;
  for (const h of HOSTS()) {
    try {
      r = await fetch(`${h}/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=${interval}`, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(8000) });
      if (r.ok) break;
      err = new Error(`yahoo ${r.status}`);
    } catch (e) { err = e; }
    r = null;
  }
  if (!r) throw err;
  const res = (await r.json()).chart?.result?.[0];
  if (!res?.meta) throw new Error('yahoo: risposta vuota');
  const ts = res.timestamp || [], cl = res.indicators?.quote?.[0]?.close || [];
  const pts = ts.map((t, i) => [t * 1000, num(cl[i])]).filter((p) => p[1] !== null);
  return { meta: res.meta, pts };
}

function isOpen(meta) {
  if (meta.instrumentType === 'CRYPTOCURRENCY') return true;
  const p = meta.currentTradingPeriod?.regular, now = Date.now() / 1000;
  return !!p && now >= p.start && now <= p.end;
}

async function quote(m) {
  const { meta, pts } = await chart(m.sym, '1d', '5m');
  const price = num(meta.regularMarketPrice) ?? pts.at(-1)?.[1] ?? null;
  const prev = num(meta.chartPreviousClose) ?? num(meta.previousClose);
  if (price === null) throw new Error('nessun prezzo');
  return { ...m, price, prevClose: prev, changePct: prev ? ((price - prev) / prev) * 100 : null, open: isOpen(meta), crypto: meta.instrumentType === 'CRYPTOCURRENCY', exchange: meta.fullExchangeName || meta.exchangeName || '', session: meta.currentTradingPeriod?.regular ? { start: meta.currentTradingPeriod.regular.start * 1000, end: meta.currentTradingPeriod.regular.end * 1000 } : null, time: (meta.regularMarketTime || 0) * 1000 || Date.now(), spark: pts.map((p) => p[1]), times: pts.map((p) => p[0]) };
}

async function btcFallback(m) {
  const r = await fetch(`${config.coingeckoUrl}/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true`, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`coingecko ${r.status}`);
  const b = (await r.json()).bitcoin, chg = num(b?.usd_24h_change);
  if (!num(b?.usd)) throw new Error('coingecko: risposta vuota');
  return { ...m, price: b.usd, prevClose: chg === null ? null : b.usd / (1 + chg / 100), changePct: chg, open: true, time: Date.now(), spark: [], times: [], source: 'coingecko' };
}

/** Mercati: cache 5 min (BTC 2 min), in caso di errore ultimo valore buono con stale:true */
export function createMarkets({ log }) {
  const last = new Map(), hist = new Map(), fail = new Map();
  const ttl = (m) => (m.sym.startsWith('BTC') ? 2 : 5) * 60e3;

  async function one(m) {
    const hit = last.get(m.sym);
    if (hit && Date.now() - hit.t < ttl(m)) return hit.v;
    const f = fail.get(m.sym); // dopo un errore non riprovare per 2 min (evita di peggiorare i 429)
    if (f && Date.now() - f < 120e3) return hit ? { ...hit.v, stale: true } : { ...m, error: true };
    let v;
    try { v = await quote(m); }
    catch (e) {
      log.warn(`mercati ${m.sym}: ${e.message}`);
      if (m.sym.startsWith('BTC')) { try { v = await btcFallback(m); } catch (e2) { log.warn(`mercati coingecko: ${e2.message}`); } }
    }
    if (v) { last.set(m.sym, { t: Date.now(), v }); fail.delete(m.sym); return v; }
    fail.set(m.sym, Date.now());
    return hit ? { ...hit.v, stale: true } : { ...m, error: true };
  }

  return {
    list: async () => Promise.all(cfg.map(one)),
    async history(sym, range) {
      const m = cfg.find((x) => x.sym === sym);
      if (!m || !['1mo', '1y'].includes(range)) return null;
      const key = sym + '|' + range, hit = hist.get(key);
      if (hit && Date.now() - hit.t < 3600e3) return hit.v;
      try { const { pts } = await chart(sym, range, '1d'); const v = { sym, range, points: pts }; hist.set(key, { t: Date.now(), v }); return v; }
      catch (e) { if (hit) return hit.v; throw e; }
    },
  };
}
