<script>
  import { S } from '../lib/store.svelte.js';
  import { fmt } from '../lib/format.js';
  import { wmo } from '../lib/wmo.js';
  import Icon from './Icon.svelte';
  let { part } = $props(); // 'ore' | 'giorni'
  const hs = $derived((S.forecast?.hours || []).filter((h) => h.t > S.now - 3600e3).slice(0, 24));
  let cw = $state(0); const W = $derived(Math.max(cw > 700 ? 40 : 50, cw / (hs.length || 24)));
  const X = (i) => (i + .5) * W;
  /** Linea + area di una serie in un riquadro alto h, con spazio in alto per i numeri */
  const plot = (k, h, zero) => {
    const v = hs.map((x) => x[k] ?? 0), a = zero ? 0 : Math.min(...v), b = Math.max(...v, zero ? 20 : a + 3);
    const y = (n) => 24 + (1 - (n - a) / (b - a || 1)) * (h - 34), p = v.map((n, i) => `${i ? 'L' : 'M'}${X(i)} ${y(n).toFixed(1)}`).join('');
    return { y, p, area: `${p}L${X(v.length - 1)} ${h}L${X(0)} ${h}z` };
  };
  const T = $derived(plot('temp', 74)), V = $derived(plot('wind', 58, true));
  const ds = $derived(S.forecast?.days || []);
  const lo = $derived(Math.min(...ds.map((d) => d.min ?? 99))), hi = $derived(Math.max(...ds.map((d) => d.max ?? -99)));
  const dn = (t, i) => (i === 0 ? 'Oggi' : new Date(t).toLocaleDateString('it-IT', i < 7 ? { weekday: 'long' } : { weekday: 'short', day: 'numeric' })); // dopo una settimana serve la data
</script>
{#if !S.forecast}<div class="w sec">{S.forecastErr ? 'Previsioni non disponibili al momento.' : 'Caricamento…'}</div>
{:else if part === 'ore'}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="w hw n" bind:clientWidth={cw} style="--w:{W}px" tabindex="0" role="group" aria-label="Prossime 24 ore: temperatura, pioggia e vento. Scorri di lato">
    <div style="width:{hs.length * W}px">
      <div class="r">{#each hs as h, i}<span class:now={!i}>{i ? String(new Date(h.t).getHours()).padStart(2, '0') + ':00' : 'Ora'}<Icon n={wmo(h.code, h.day).icon} s={24} sw={1.7} /></span>{/each}</div>
      <div class="tt" style="color:var(--org-t)"><Icon n="thermo" s={15} />Temperatura</div>
      <svg width={hs.length * W} height="74" aria-hidden="true"><path d={T.area} fill="var(--orange)" opacity=".15" /><path d={T.p} fill="none" stroke="var(--orange)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" />{#each hs as h, i}<circle cx={X(i)} cy={T.y(h.temp)} r="3" fill="var(--orange)" /><text x={X(i)} y={T.y(h.temp) - 9} text-anchor="middle" class="b">{fmt(h.temp, 0, '°')}</text>{/each}</svg>
      <div class="tt" style="color:var(--link)"><Icon n="drop" s={15} />Probabilità di pioggia</div>
      <div class="r rn">{#each hs as h}<span><small class:dry={(h.prob ?? 0) < 30}>{fmt(h.prob, 0, '%')}</small><i><em style="height:{h.prob ?? 0}%"></em></i></span>{/each}</div>
      <div class="tt" style="color:var(--grn-t)"><Icon n="wind" s={15} />Vento, km/h</div>
      <svg width={hs.length * W} height="58" aria-hidden="true"><path d={V.area} fill="var(--green)" opacity=".15" /><path d={V.p} fill="none" stroke="var(--green)" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round" />{#each hs as h, i}<text x={X(i)} y={V.y(h.wind ?? 0) - 8} text-anchor="middle">{fmt(h.wind, 0)}</text>{/each}</svg>
    </div>
  </div>
{:else}
  <div class="w n" style="padding:4px 16px;gap:0">
    {#each ds as d, i (d.t)}{#if i}<div class="sep"></div>{/if}
      <div class="d"><span class="nm">{dn(d.t, i)}</span><span class="ic"><Icon n={wmo(d.code).icon} s={22} sw={1.7} />{#if (d.prob ?? 0) >= 30}<small>{fmt(d.prob, 0, '%')}</small>{/if}</span><span class="sec t">{fmt(d.min, 0, '°')}</span>
        <span class="b"><i style="left:{((d.min - lo) / (hi - lo || 1)) * 100}%;right:{(1 - (d.max - lo) / (hi - lo || 1)) * 100}%"></i></span><span class="t" style="font-weight:600">{fmt(d.max, 0, '°')}</span></div>{/each}
  </div>
{/if}
<style>
  .hw { padding: 14px 0 0; gap: 0; overflow-x: auto; scrollbar-width: none; display: block; } .hw svg { display: block; } text { font-size: 14px; fill: var(--lbl); } text.b { font-size: 16px; font-weight: 600; }
  .r { display: flex; } .r > span { width: var(--w); flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 7px; font-size: 13.500px; color: var(--sec); } .r > .now { color: var(--lbl); font-weight: 700; } .r :global(svg) { color: var(--lbl); }
  .tt { position: sticky; left: 0; width: max-content; display: flex; align-items: center; gap: 5px; font-size: 13.500px; font-weight: 600; padding: 14px 14px 2px; }
  .rn { padding-top: 4px; } .rn > span { gap: 4px; } .rn small { font-size: 14px; font-weight: 600; color: var(--link); } .rn .dry { color: var(--sec); font-weight: 400; } .rn i { width: 26px; height: 40px; border-radius: 7px; background: var(--fill); display: flex; align-items: flex-end; overflow: hidden; } em { display: block; width: 100%; background: var(--blue); }
  .d { display: flex; align-items: center; gap: 10px; padding: 11px 0; font-size: 16px; } .nm { width: 88px; } .nm::first-letter { text-transform: uppercase; }
  .ic { width: 58px; display: flex; align-items: center; gap: 5px; } .ic small { color: var(--link); font-size: 12px; font-weight: 600; } .t { width: 32px; text-align: right; }
  .d .b { flex: 1; height: 6px; border-radius: 3px; background: var(--fill); position: relative; } .d .b i { position: absolute; top: 0; bottom: 0; border-radius: 3px; background: linear-gradient(90deg, #5AA9E6, #F2A33A); min-width: 6px; }
</style>
