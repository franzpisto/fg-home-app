import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { start, MOCK } from './lib/store.svelte.js';
import { pushSync } from './lib/push.svelte.js';

mount(App, { target: document.getElementById('app') });
start();

if ('serviceWorker' in navigator && import.meta.env.PROD && !MOCK) {
  // Nuova versione installata: ricarica una sola volta per mostrarla subito
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController && !reloaded) { reloaded = true; location.reload(); }
  });
  const reg = () => navigator.serviceWorker.register('/sw.js').then((r) => {
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') r.update().catch(() => {}); });
  }).catch(() => {});
  document.readyState === 'complete' ? reg() : addEventListener('load', reg);
  pushSync();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pushSync(); });
}
