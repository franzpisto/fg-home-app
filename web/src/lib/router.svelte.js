const PAGES = ['meteo', 'treni', 'sistema', 'agenda', 'impostazioni', 'storico', 'robot'];
export const TABS = ['', 'meteo', 'sistema']; // voci del menu
const ALIAS = { promemoria: 'agenda', piante: 'stanza-loggia', dettagli: 'sistema' }; // vecchi indirizzi (notifiche, scorciatoie)
const TITLES = { '': 'Casa', meteo: 'Meteo', treni: 'Treni', sistema: 'Sistema', agenda: 'Calendario', impostazioni: 'Impostazioni', storico: 'Storico', robot: 'Robot' };
const NODI = { rete: 'Router', server: 'Server', ha: 'Home Assistant', pihole: 'Pi-hole', ecowitt: 'Stazione meteo', netatmo: 'Sensori stanze', prese: 'Prese', tailscale: 'Tailscale' };
export const titleOf = (p) => TITLES[p] || NODI[p.slice(5)] || (p.startsWith('stanza-') ? p[7].toUpperCase() + p.slice(8) : 'Casa');
/** Voce di menu a cui appartiene una pagina */
export const tabOf = (p) => (['meteo', 'storico'].includes(p) ? 'meteo' : p.startsWith('nodo-') || ['sistema', 'impostazioni'].includes(p) ? 'sistema' : '');
const MEM = !!globalThis.__FG_MOCK__; // demo in un solo file: niente indirizzi, la cronologia sta in memoria
const stack = [];
const parse = (h = location.hash) => { const p = h.replace(/^#\/?/, ''); return ALIAS[p] || (PAGES.includes(p) || /^(stanza|nodo)-[a-z]+$/.test(p) ? p : ''); };

export const R = $state({ page: parse(), prev: '', inApp: false, snap: false }); // snap: cambio senza animazione (gesto di iOS, che ha già la sua)
const pos = {}; // dove si era arrivati in ogni pagina
let want = 0;
const layer = () => [...document.querySelectorAll('.layer.detail')].at(-1);
/** Riporta la pagina riaperta "indietro" al punto in cui era; se il contenuto arriva dopo, aspetta che ci stia */
export function keep(node) {
  const y = want; want = 0; if (!y) return;
  const go = () => { node.scrollTop = y; return node.scrollTop >= y - 2; };
  if (go()) return;
  const ro = new ResizeObserver(() => { if (go()) end(); }), end = () => { ro.disconnect(); clearTimeout(t); node.removeEventListener('touchstart', end); }, t = setTimeout(end, 1500);
  if (node.firstElementChild) ro.observe(node.firstElementChild); node.addEventListener('touchstart', end, { passive: true });
  return { destroy: end };
}

let st;
const setPage = (next, prev = R.page, { back = false, snap = false } = {}) => {
  if (next === R.page) return;
  if (R.page) pos[R.page] = layer()?.scrollTop || 0;
  want = back ? pos[next] || 0 : 0;
  if (snap) { R.snap = true; clearTimeout(st); st = setTimeout(() => { R.snap = false; }, 120); }
  R.prev = prev; R.page = next;
};

const url = (page) => location.pathname + location.search + (page ? '#/' + page : '');
let waiting = false, queued = null, wt; // history.back() è asincrono: un tocco subito dopo non deve essere annullato

function endWait() {
  waiting = false; clearTimeout(wt);
  if (queued !== null) { history.pushState({ from: R.prev }, '', url(queued)); queued = null; }
}

// Il cambio di pagina è immediato (stato prima, history dopo): niente attese di hashchange/animazioni
export function navigate(href) {
  const next = parse(href);
  if (next === R.page) return;
  if (MEM) { stack.push(R.page); setPage(next); return; }
  R.inApp = true;
  if (waiting) { queued = next; setPage(next); return; }
  history.pushState({ from: R.page }, '', url(next));
  setPage(next);
}

export function back() {
  if (MEM) { const p = stack.pop() ?? ''; setPage(p, stack.at(-1) ?? '', { back: true }); return; }
  if (R.inApp) {
    if (R.prev === '') setPage('', '', { back: true });   // si torna alla Home subito; history.back() riallinea l'indirizzo
    waiting = true; wt = setTimeout(endWait, 500);
    history.back();
  } else { history.replaceState(null, '', url('')); setPage(''); }
}

// tasto indietro / gesto di sistema / link esterni
addEventListener('popstate', (e) => { const had = queued !== null, ours = waiting; if (waiting) endWait(); if (!had) setPage(parse(), e.state?.from ?? '', { back: true, snap: !ours }); });
addEventListener('hashchange', () => setPage(parse()));

// ogni <a href="#/..."> naviga subito, senza aspettare l'evento hashchange
document.addEventListener('click', (e) => {
  const a = e.target instanceof Element ? e.target.closest('a[href^="#/"]') : null;
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  navigate(a.getAttribute('href'));
});
