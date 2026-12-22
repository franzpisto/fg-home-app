<script>
  // Fumetto di vetro: corpo e codina sono un'unica sagoma, ricalcolata sulla misura del testo
  import Icon from './Icon.svelte';
  let { it, n = 0, at = 0, night = false } = $props();
  const T = 13; // spazio della codina
  const LV = { red: ['#E5372B', 'alert'], orange: ['#EE8A00', 'alert'], info: ['#2B74E4', 'bell'], ok: ['#2E9E4C', 'check'] };
  const lv = $derived(LV[it.lv] || LV.info);
  let w = $state(0), h = $state(0);
  const r = $derived(Math.min(20, h / 2));
  const d = $derived(w && h ? `M${T + r} .5H${w - r - .5}A${r - .5} ${r - .5} 0 0 1 ${w - .5} ${r}V${h - r}A${r - .5} ${r - .5} 0 0 1 ${w - r - .5} ${h - .5}H${T + r}C${T + 11} ${h - .5} ${T + 8} ${h - 2} ${T + 5.5} ${h - 4.5}C${T} ${h - 1.2} ${T - 6} ${h - .3} 2.2 ${h - .6}C.6 ${h - .7} .5 ${h - 2} 1.8 ${h - 2.7}C${T - 4} ${h - 5.5} ${T + .5} ${h - 10} ${T + .5} ${h - r}V${r}A${r - .5} ${r - .5} 0 0 1 ${T + r} .5Z` : '');
</script>
{#key it.id}
<div class="b" class:night style="--lv:{lv[0]}" bind:offsetWidth={w} bind:offsetHeight={h}>
  <svg class="shd" width={w} height={h} aria-hidden="true"><mask id="out" maskUnits="userSpaceOnUse" x="-30" y="-30" width={w + 60} height={h + 60}><rect x="-30" y="-30" width={w + 60} height={h + 60} fill="#fff" /><path {d} fill="#000" /></mask><g mask="url(#out)"><path class="sp" {d} /></g></svg>
  <div class="gl" style={d ? `-webkit-clip-path:path('${d}');clip-path:path('${d}')` : ''}></div>
  <svg class="rim" width={w} height={h} aria-hidden="true"><defs><linearGradient id="rim" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".95" /><stop offset=".38" stop-color="#fff" stop-opacity=".22" /><stop offset=".7" stop-color="#fff" stop-opacity=".12" /><stop offset="1" stop-color="#fff" stop-opacity=".7" /></linearGradient></defs><path {d} fill="none" stroke="url(#rim)" stroke-width="1.1" /></svg>
  <span class="ic"><Icon n={lv[1]} s={14} sw={2.6} /></span><span class="tx">{it.text}</span>{#if n > 1 && at && at <= n}<span class="ct" aria-hidden="true">{#each Array(n) as _, i}<i class:on={i === at - 1}></i>{/each}</span>{/if}
</div>
{/key}
<style>
  .b { position: relative; box-sizing: border-box; width: fit-content; max-width: 100%; display: flex; align-items: center; gap: 9px; padding: 8px 14px 8px 21px; min-height: 40px; color: #15202E; font-size: 14px; font-weight: 600; line-height: 1.25; letter-spacing: -.01em; transform-origin: 0 100%; animation: pop .38s cubic-bezier(.2, 1.35, .4, 1); }
  .b > * { position: relative; } .b > svg, .gl { position: absolute; inset: 0; overflow: visible; }
  .gl { background: radial-gradient(120% 90% at 30% 0, rgba(255, 255, 255, .5), transparent 60%), rgba(255, 255, 255, .6); -webkit-backdrop-filter: blur(9px) saturate(2) brightness(1.18); backdrop-filter: blur(9px) saturate(2) brightness(1.18); }
  .night { color: #fff; text-shadow: 0 1px 3px rgba(6, 14, 28, .45); } .night .gl { background: radial-gradient(120% 90% at 30% 0, rgba(255, 255, 255, .2), transparent 60%), rgba(112, 140, 180, .3); -webkit-backdrop-filter: blur(9px) saturate(1.8) brightness(1.15); backdrop-filter: blur(9px) saturate(1.8) brightness(1.15); }
  /* solo attorno: sotto il vetro lo sporcherebbe */ .sp { fill: rgba(6, 16, 32, .34); filter: blur(7px); transform: translateY(5px); }
  .ic { display: grid; place-items: center; width: 24px; height: 24px; border-radius: 12px; background: var(--lv); color: #fff; flex-shrink: 0; box-shadow: inset 0 1px 1px rgba(255, 255, 255, .45); }
  .tx { min-width: 0; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
  .ct { display: flex; gap: 4px; flex-shrink: 0; } .ct i { width: 5px; height: 5px; border-radius: 3px; background: currentColor; opacity: .3; } .ct .on { opacity: .95; }
  @keyframes pop { from { transform: scale(.82); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .b { animation: none; } }
  @media (prefers-reduced-transparency: reduce) { .gl { background: #fff; } .night .gl { background: #2C3E5C; } }
</style>
