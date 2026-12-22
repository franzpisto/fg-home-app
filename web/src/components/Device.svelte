<script>
  // Luce o presa: un solo pulsante con la sua icona. Colorato = acceso (luce gialla, presa verde), grigio = spento
  import { act } from '../lib/store.svelte.js';
  import { fmt } from '../lib/format.js';
  import Icon from './Icon.svelte';
  let { d, full = false, toggle = null } = $props();
  const light = $derived(d.kind === 'light'), what = $derived(light ? 'Luce' : 'Presa');
  const st = $derived(d.unavailable ? 'non risponde' : d.on ? (d.pct ? `accesa al ${d.pct}%` : d.hasPower && d.power !== null ? `accesa, ${fmt(d.power, 0)} W` : 'accesa') : 'spenta');
</script>
<button class="d" class:full class:on={d.on} class:light title="{what} {d.name}, {st}" aria-label="{what} {d.name}, {st}" aria-pressed={d.on} disabled={d.unavailable} onclick={() => (toggle ? toggle() : act(d.id))}>
  <span class="i"><Icon n={light ? 'bulb' : d.icon || 'plug'} s={full ? 33 : 28} sw={light || d.icon !== 'plug' ? 1.6 : 2} /></span>
  {#if full}<span class="t"><b>{d.name}</b><small class="n">{what}, {st}</small></span>{/if}
</button>
<style>
  .d { border: 0; padding: 0; background: none; color: inherit; font: inherit; cursor: pointer; border-radius: 15px; transition: transform .12s; } .d:active { transform: scale(.93); } .d:disabled { opacity: .4; } .d:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
  .i { width: 44px; height: 44px; border-radius: 15px; background: var(--fill); color: var(--sec); display: grid; place-items: center; flex-shrink: 0; transition: background .2s, color .2s; } .on .i { background: #1F9D4D; color: #fff; } .on.light .i { background: #FFCC33; color: #3D2E00; }
  .full { display: flex; align-items: center; gap: 14px; width: 100%; text-align: left; } .full .i { width: 58px; height: 58px; border-radius: 18px; } b { display: block; font-size: 17px; font-weight: 600; } small { font-size: 14px; color: var(--sec); }
</style>
