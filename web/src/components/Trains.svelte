<script>
  import E from '../lib/entities.js';
  // Tabellone delle partenze: linea, ora, destinazione e fermate, viaggio, binario. Con open=true ogni riga mostra tutte le fermate
  import { S } from '../lib/store.svelte.js';
  import { hhmm } from '../lib/format.js';
  import Icon from './Icon.svelte';
  let { n = 99, skip = 0, open = false } = $props();
  let sel = $state(null);
  const list = $derived((S.trains || []).filter((t) => t.act >= S.now - 60e3).slice(skip, skip + n));
  const left = (t) => { const m = Math.round((t.act - S.now) / 60e3); return m <= 0 ? 'ora' : m < 100 ? `${m} min` : ''; };
  const via = (t) => { const i = t.stops.findIndex((s) => s.name === t.head); return (i < 0 ? t.stops : t.stops.slice(0, i)).map((s) => s.name).join('  '); };
  const id = (t) => t.dep + t.to;
</script>
{#snippet body(t)}
  <span class="ln">{t.line}</span>
  <span class="tm"><b>{hhmm(t.dep)}</b><small>{#if t.delay > 0}<em>+{t.delay}</em>{/if}{left(t)}</small></span>
  <span class="to"><b>{t.head}</b>{#if open && via(t)}<span class="vi">{via(t)}</span>{/if}{#if t.arr}<span class="jr"><i></i>{hhmm(t.arr)}</span>{/if}</span>
  <span class="pl">{t.platform || '–'}</span>
{/snippet}
<div class="bd n" class:open>
  {#if open}<div class="hd"><span>Partenze</span><span>{hhmm(S.now)}</span><span class="r">Binario</span></div>{/if}
  {#if !list.length}<div class="m">{S.trainsErr ? 'Orari non disponibili' : S.trains === null ? 'Caricamento…' : 'Nessuna partenza a breve'}</div>{/if}
  {#each list as t (id(t))}
    {#if open && t.stops.length}
      <button class="tr" aria-expanded={sel === id(t)} onclick={() => (sel = sel === id(t) ? null : id(t))}>{@render body(t)}<span class="cv" class:up={sel === id(t)}><Icon n="chevR" s={14} sw={2.6} /></span></button>
      {#if sel === id(t)}<ol>{#each [{ name: E.trains.station, t: t.act }, ...t.stops] as s (s.name)}<li class:hd2={s.name === t.head || s.name === E.trains.station}><span>{hhmm(s.t)}</span>{s.name}</li>{/each}</ol>{/if}
    {:else}<div class="tr">{@render body(t)}</div>{/if}{/each}
</div>
<style>
  .bd { background: #14409E; color: #fff; border-radius: 15px; overflow: hidden; --y: #FFD84A; --ro: rgba(255, 255, 255, .38); } .open { border-radius: 22px; box-shadow: var(--sh); } @media (prefers-color-scheme: dark) { .bd { background: #12357F; } }
  .hd { display: flex; align-items: baseline; justify-content: space-between; padding: 14px 16px 11px; font-size: 14px; background: rgba(6, 18, 52, .42); } .hd span:first-child { font-size: 21px; font-weight: 700; letter-spacing: -.02em; } .hd span:nth-child(2) { flex: 1; padding-left: 12px; font-size: 17px; opacity: .85; } .r { font-weight: 600; }
  .m { padding: 16px; font-size: 15px; } .tr { display: flex; align-items: center; gap: 9px; padding: 10px 12px; width: 100%; border: 0; background: none; color: inherit; font: inherit; text-align: left; } .open .tr { padding: 13px 14px 13px 16px; } .tr:not(:first-child), .tr + ol, .open .tr { border-top: 1px solid var(--ro); } .open .hd + .tr { border-top: 0; } button.tr { cursor: pointer; } button:focus-visible { outline: 3px solid var(--y); outline-offset: -3px; }
  .ln { background: #fff; color: #10203F; font-size: 14px; font-weight: 800; border-radius: 4px; padding: 3px 0; width: 32px; text-align: center; align-self: flex-start; margin-top: 1px; }
  .tm { width: 65px; align-self: flex-start; } .tm b { display: block; font-size: 19px; font-weight: 700; letter-spacing: -.01em; line-height: 1.250; } small { font-size: 13px; opacity: .92; white-space: nowrap; } em { font-style: normal; color: var(--y); font-weight: 700; margin-right: 4px; }
  .to { flex: 1; min-width: 0; align-self: flex-start; } .to b { display: block; font-size: 18px; font-weight: 700; letter-spacing: -.01em; line-height: 1.320; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .vi { display: block; font-size: 14px; opacity: .92; white-space: pre; overflow: hidden; text-overflow: ellipsis; }
  .jr { display: flex; align-items: center; gap: 9px; font-size: 14px; margin-top: 1px; } .open .jr { margin-top: 5px; } .jr i { position: relative; width: 64px; height: 2px; background: #fff; margin: 0 1px; } .jr i::before, .jr i::after { content: ''; position: absolute; top: -3px; width: 8px; height: 8px; box-sizing: border-box; border-radius: 4px; border: 2px solid #fff; background: #14409E; } .jr i::before { left: -1px; } .jr i::after { right: -1px; background: #fff; }
  .pl { width: 32px; height: 32px; border: 1.500px solid #fff; border-radius: 6px; display: grid; place-items: center; font-size: 18px; font-weight: 700; flex-shrink: 0; } .cv { display: flex; transition: transform .15s; opacity: .8; } .up { transform: rotate(90deg); }
  ol { list-style: none; margin: 0; padding: 10px 16px 14px 27px; font-size: 15px; background: rgba(6, 18, 52, .3); } li { position: relative; display: flex; gap: 28px; padding: 4px 0; opacity: .94; } li span { width: 42px; } .hd2 { font-weight: 700; }
  li::before { content: ''; position: absolute; left: 51px; top: 0; bottom: 0; width: 3px; background: #fff; } li:first-child::before { top: 50%; } li:last-child::before { bottom: 50%; } li::after { content: ''; position: absolute; left: 48px; top: 50%; margin-top: -4.500px; width: 9px; height: 9px; box-sizing: border-box; border-radius: 5px; border: 2px solid #fff; background: #14409E; }
</style>
