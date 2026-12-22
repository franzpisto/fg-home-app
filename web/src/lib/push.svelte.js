import { MOCK } from './mock.js';

export const standalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const hasNotif = 'Notification' in window;
export const P = $state({
  supported: !MOCK && 'serviceWorker' in navigator && 'PushManager' in window && hasNotif,
  permission: hasNotif ? Notification.permission : 'denied', // 'default' | 'granted' | 'denied' (subito, senza attese)
  subscribed: false,   // esiste una iscrizione locale valida e il server la conosce
  busy: false,
  error: '',
});

const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const sameKey = (sub, key) => {
  const k = sub.options?.applicationServerKey;
  if (!k) return true; // non verificabile
  const a = new Uint8Array(k), b = b64(key);
  return a.length === b.length && a.every((v, i) => v === b[i]);
};
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
const registration = () => withTimeout(navigator.serviceWorker.ready, 5000);
const getKey = async () => (await (await fetch('/api/push/key')).json()).key;

/** Allinea lo stato: permesso + iscrizione del browser + iscrizione nota al server (la ripara in silenzio) */
export async function pushSync() {
  if (!P.supported) return;
  P.permission = Notification.permission;
  try {
    const reg = await registration();
    let sub = await reg.pushManager.getSubscription();
    if (sub && P.permission === 'granted') {
      if (!sameKey(sub, await getKey())) { await sub.unsubscribe(); sub = null; }   // chiave VAPID cambiata
    }
    if (sub && P.permission === 'granted') {
      const st = await (await fetch('/api/push/status?endpoint=' + encodeURIComponent(sub.endpoint))).json();
      if (!st.known) await post('/api/push/subscribe', sub.toJSON());                // il server l'aveva persa
      P.subscribed = true;
    } else P.subscribed = false;
  } catch { /* offline o SW non pronto: si riprova al prossimo ritorno in primo piano */ }
}
export const pushInit = pushSync;

// Va chiamata direttamente dal click: requestPermission() è la PRIMA cosa, prima di qualsiasi await
export async function enablePush() {
  const asked = Notification.requestPermission();
  P.busy = true; P.error = '';
  try {
    P.permission = await asked;
    if (P.permission !== 'granted') throw new Error(P.permission === 'denied' ? 'Notifiche bloccate dal sistema' : 'Permesso non concesso');
    const reg = await registration(), key = await getKey();
    let sub = await reg.pushManager.getSubscription();
    if (sub && !sameKey(sub, key)) { await sub.unsubscribe(); sub = null; }
    sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
    const r = await post('/api/push/subscribe', sub.toJSON());
    if (!r.ok) throw new Error('Il server ha rifiutato l\'iscrizione');
    P.subscribed = true;
  } catch (e) { P.error = e.message || String(e); P.subscribed = false; }
  P.busy = false;
}

export async function disablePush() {
  P.busy = true; P.error = '';
  try {
    const sub = await (await registration()).pushManager.getSubscription();
    if (sub) { await post('/api/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
    P.subscribed = false;
  } catch (e) { P.error = e.message || String(e); }
  P.busy = false;
}

export async function testPush() {
  P.busy = true; P.error = '';
  try {
    const sub = await (await registration()).pushManager.getSubscription();
    if (!sub) throw new Error('Nessuna iscrizione attiva');
    let r = await post('/api/push/test', { endpoint: sub.endpoint });
    if (r.status === 404) { await post('/api/push/subscribe', sub.toJSON()); r = await post('/api/push/test', { endpoint: sub.endpoint }); } // ripara e riprova
    if (!r.ok) throw new Error('Invio non riuscito');
  } catch (e) { P.error = e.message || String(e); }
  P.busy = false;
}
