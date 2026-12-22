<script>
  // Un solo paesaggio dietro a tutta l'app. In Casa si vede da lontano; aprendo Meteo lo stesso disegno (e la stessa temperatura) si avvicina
  import { S, ui } from '../lib/store.svelte.js';
  import { R } from '../lib/router.svelte.js';
  import { meteo } from '../lib/derive.js';
  import { skyView } from '../lib/sky.js';
  import { fmt } from '../lib/format.js';
  import { M, marmotta } from '../lib/marmotta.svelte.js';
  import Scene from './Scene.svelte';
  import Bubble from './Bubble.svelte';
  let cw = $state(0); const w = $derived(Math.max(760, Math.round(cw / 1.05 / 10) * 10)); // sul computer il disegno si allunga, non si ingrandisce
  const mt = $derived(marmotta());
  $effect(() => { if (cw) M.k = cw / (ui.wide ? w : 390); });
  const dark = $derived(v.night || ["dawn", "dusk"].includes(v.light));
  const m = $derived(meteo()), v = $derived(S.demoSky ? skyView(...S.demoSky) : skyView(S.now, m.sky, m.wet)), c = $derived(v.c);
  const near = $derived(R.page === 'meteo' || R.page === 'storico'), shown = $derived(near ? R.page === 'meteo' : !R.page);
  // scorrendo il paesaggio si sfoca: una copia già sfocata compare sopra (cambia solo la trasparenza, così resta fluido)
  let el;
  const depth = (l) => el?.style.setProperty('--s', Math.min(1, Math.max(0, (l?.scrollTop || 0) / 170)).toFixed(3));
  $effect(() => {
    let f = 0; const on = (e) => { if (e.target.matches?.('.layer.home,.layer.scenic')) { cancelAnimationFrame(f); f = requestAnimationFrame(() => depth(e.target)); } };
    document.addEventListener('scroll', on, { capture: true, passive: true }); return () => { cancelAnimationFrame(f); document.removeEventListener('scroll', on, true); };
  });
  $effect(() => { const n = near; requestAnimationFrame(() => depth(document.querySelector(n ? '.layer.scenic' : '.layer.home'))); });
  const mm = (v) => fmt(v, 1).replace('.0', '');
  const rain = $derived(m.rate > 0 ? `${mm(m.rate)} mm/h` : m.rain > 0 ? `${mm(m.rain)} mm oggi` : 'niente pioggia');
  // barra di stato del telefono dello stesso colore del bordo alto della pagina
  $effect(() => {
    const top = shown ? `color-mix(in srgb, ${c.s1} 38%, #0E2034)` : matchMedia('(prefers-color-scheme: dark)').matches ? '#211C17' : '#EAE3D8';
    const e = document.createElement('i'); e.style.color = top; document.body.append(e); const rgb = getComputedStyle(e).color; e.remove();
    const p = (rgb.match(/[\d.]+/g) || []).slice(0, 3).map(Number), k = rgb.startsWith('color') ? 255 : 1;
    if (p.length !== 3) return;
    // iOS a volte ignora il cambio di un meta già presente: lo si sostituisce, e si ripete a transizione finita
    const tone = `rgb(${p.map((x) => Math.round(x * k)).join(',')})`;
    document.documentElement.style.backgroundColor = document.body.style.backgroundColor = tone; // iOS 26 prende il colore dallo sfondo della pagina
    const set = () => { document.querySelectorAll('meta[name=theme-color]').forEach((x) => x.remove()); const t = document.createElement('meta'); t.name = 'theme-color'; t.content = tone; document.head.append(t); };
    set(); const again = setTimeout(set, 450); return () => clearTimeout(again);
  });
</script>
<div bind:this={el} bind:clientWidth={cw} class="bk n" class:near class:gone={ui.wide && !shown} style="background:{c.s1}" aria-hidden="true">
  <div class="sc"><Scene {v} wide={ui.wide} {w} m={mt} hop={M.hop} /></div><div class="sc bl"><Scene {v} wide={ui.wide} {w} m={mt} still /></div><div class="sh"></div><div class="fl"></div>
  {#if !mt.sleep}<div class="mb-at say" class:wd={ui.wide} style="--k:{M.k}"><Bubble it={mt.it} n={mt.n} at={mt.at} night={dark} /></div>{/if}
  <span class="t">{fmt(m.t, 1, '°')}</span>
  <span class="d"><b>{S.demoSky ? S.demoSky[1] : near || ui.wide ? m.sky : m.sky.replace(/^(Pioggia) .*/, '$1')}</b><span>{fmt(m.min, 0, '°')} / {fmt(m.max, 0, '°')}</span><span>{near ? `percepita ${fmt(m.feels, 1, '°')}` : rain}</span></span>
</div>
<style>
  .bk { position: absolute; inset: 0; overflow: hidden; color: #fff; pointer-events: none; transition: opacity .25s; --h: var(--hh); } .near { --h: var(--hm); } .gone { opacity: 0; }
  .sc, .fl, .t, .d { transition: transform .6s cubic-bezier(.3, .9, .3, 1); will-change: transform; }
  .sc { position: absolute; left: 0; right: 0; top: 0; transform-origin: 45% 100%; transform: translateY(calc(var(--h) - var(--beam) - 100%)); } .near .sc { transform-origin: 25% 100%; transform: translateY(calc(var(--h) - 100%)) scale(var(--zoom)); }
  .bl { opacity: var(--s, 0); filter: blur(9px); will-change: transform, opacity; } .t, .d { opacity: calc(1 - var(--s, 0) * .75); filter: blur(calc(var(--s, 0) * 6px)); }
  .fl { position: absolute; left: 0; right: 0; top: 0; height: 100%; background: var(--floor); transform: translateY(var(--h)); }
  .say > :global(.b) { opacity: calc(1 - var(--s, 0) * 1.6); transition: opacity .25s; } .near .say { visibility: hidden; }
  .sh { position: absolute; left: 0; right: 0; top: 0; height: calc(var(--safe-top) + 180px); background: linear-gradient(rgba(14, 38, 66, .5), rgba(14, 38, 66, .34) 58%, transparent); } @media (prefers-color-scheme: dark) { .sh { background: linear-gradient(rgba(6, 14, 24, .6), rgba(6, 14, 24, .42) 58%, transparent); } }
  .t, .d { position: absolute; left: calc(20px + var(--safe-left)); top: calc(var(--safe-top) + 16px); text-shadow: 0 1px 8px rgba(10, 25, 40, .35); }
  .t { font-size: 50px; font-weight: 600; letter-spacing: -.04em; line-height: 1; transform-origin: 0 0; } .near .t { transform: translateY(76px) scale(1.65); }
  .d { display: flex; flex-direction: column; gap: 1px; font-size: 14.500px; line-height: 1.300; transform: translate(136px, -1px); } .d b { font-size: 17px; font-weight: 600; } .near .d { transform: translate(224px, 84px); }
  @media (min-width: 900px) { .near .sc { transform-origin: 45% 100%; } .t, .d { left: 40px; top: calc(var(--safe-top) + 26px); } .t { font-size: 66px; } .d { font-size: 16px; transform: translate(182px, 2px); } .d b { font-size: 20px; } .near .t { transform: translateY(68px) scale(1.55); } .near .d { transform: translate(276px, 82px); } }
  @media (display-mode: standalone) and (min-width: 900px) { .t, .d { top: calc(max(var(--safe-top), env(titlebar-area-height, 0px)) + 34px); } }
  @media (prefers-reduced-motion: reduce) { .sc, .fl, .t, .d { transition: none; } }
</style>
