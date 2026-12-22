import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import * as webpush from 'web-push';

const readJSON = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { writeFileSync(f + '.tmp', JSON.stringify(v, null, 2)); renameSync(f + '.tmp', f); };

/** Web Push: chiavi VAPID persistite, iscrizioni in /data/subscriptions.json */
export function createPush({ dataDir, subject, log }) {
  mkdirSync(dataDir, { recursive: true });
  const vapidFile = join(dataDir, 'vapid.json'), subsFile = join(dataDir, 'subscriptions.json');
  let vapid = readJSON(vapidFile, null);
  if (!vapid?.publicKey) { vapid = webpush.generateVAPIDKeys(); writeJSON(vapidFile, vapid); log.info('Chiavi VAPID generate'); }
  webpush.setVapidDetails(subject, vapid.publicKey, vapid.privateKey);

  let subs = readJSON(subsFile, []);
  const save = () => writeJSON(subsFile, subs);
  const valid = (s) => s && typeof s.endpoint === 'string' && s.endpoint.startsWith('https://') && s.endpoint.length < 1000
    && typeof s.keys?.p256dh === 'string' && typeof s.keys?.auth === 'string';

  async function sendTo(list, payload) {
    const body = JSON.stringify(payload);
    const dead = new Set();
    const res = await Promise.allSettled(list.map((s) => webpush.sendNotification(s, body, { TTL: 3600 }).catch((e) => {
      if (e.statusCode === 404 || e.statusCode === 410) dead.add(s.endpoint);
      else log.warn(`push fallito (${e.statusCode || e.message})`);
      throw e;
    })));
    if (dead.size) { subs = subs.filter((s) => !dead.has(s.endpoint)); save(); }
    return { sent: res.filter((r) => r.status === 'fulfilled').length, failed: res.length - res.filter((r) => r.status === 'fulfilled').length, removed: dead.size };
  }

  return {
    publicKey: vapid.publicKey,
    count: () => subs.length,
    valid,
    has: (endpoint) => subs.some((s) => s.endpoint === endpoint),
    add(sub) {
      const clean = { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } };
      subs = subs.filter((s) => s.endpoint !== clean.endpoint);
      subs.push(clean);
      if (subs.length > 50) subs = subs.slice(-50);
      save();
    },
    remove(endpoint) { const n = subs.length; subs = subs.filter((s) => s.endpoint !== endpoint); if (n !== subs.length) save(); },
    sendAll: (payload) => sendTo(subs, payload),
    sendOne: (endpoint, payload) => sendTo(subs.filter((s) => s.endpoint === endpoint), payload),
  };
}
