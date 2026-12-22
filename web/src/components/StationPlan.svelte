<script>
  import E from '../lib/entities.js';
  // I due binari della stazione con il marciapiede in mezzo, uno per direzione: il treno si avvicina col passare dei minuti
  import { S } from '../lib/store.svelte.js';
  import { hhmm } from '../lib/format.js';
  const list = $derived((S.trains || []).filter((t) => t.act >= S.now - 60e3));
  const up = $derived(list.find((t) => !t.zh)), dn = $derived(list.find((t) => t.zh));
  const mins = (t) => Math.max(0, Math.round((t.act - S.now) / 60e3));
  const off = (t) => Math.min(1, mins(t) / 15) * 150;
</script>
{#snippet row(t, bin, name, back)}<div class="r n"><span class="no"><small>Binario</small>{t?.platform || bin}</span><span class="to"><b>{t?.head || name}</b><span class="sec">{#if t}{hhmm(t.act)}{#if t.delay > 0}<span class="dl">{" "}(+{t.delay})</span>{/if}{#if t.arr}, arriva {hhmm(t.arr)}{/if}{:else}nessun treno a breve{/if}</span></span>
  {#if t}<span class="mn">{#if mins(t)}<b>{mins(t)}</b> min{:else}<b>ora</b>{/if}</span>{/if}</div>{/snippet}
{#snippet car(x, nose)}<g transform="translate({x} 0)">
    <path d={nose ? 'M8 -15H60V13H-2Q-8 13 -8 8Q-7 -6 8 -15z' : 'M-1 -15H60V13H-1z'} class="bd" /><path d={nose ? 'M8 -15H60V-11.500H2.500Q5 -13.500 8 -15z' : 'M-1 -15H60V-11.500H-1z'} class="rf" /><path d={nose ? 'M-8 8.500H60V13H-2Q-8 13 -8 8.500z' : 'M-1 8.500H60V13H-1z'} class="sk" />
    {#if nose}<path d="M7.500 -10H11V-1H-3.500Q-.5 -6.500 7.500 -10z" class="wi" /><circle cx="-5" cy="5.500" r="1.500" fill="#FFE9A6" />{/if}
    {#each nose ? [22, 31, 40, 49] : [3, 12, 22, 31, 40, 49] as w}<rect x={w} y="-9.500" width="7.500" height="6" rx="1" class="wi" />{/each}
    {#each nose ? [26, 35] : [3, 26, 35] as w}<rect x={w} y="0" width="7.500" height="6" rx="1" class="wi" />{/each}
    {#each nose ? [15, 46] : [14, 46] as w}<rect x={w} y="-1.500" width="8" height="12" rx=".8" class="do" /><path d="M{w + 4} -1.500v12" stroke="#fff" stroke-width=".7" /><rect x={w + 1.200} y=".2" width="2" height="5" class="wi" /><rect x={w + 4.800} y=".2" width="2" height="5" class="wi" />{/each}</g>{/snippet}
{#snippet train(t, y, s)}{#if t}<g class="mv" style="transform:translate({180 + s * off(t)}px,{y}px) scale({s},1)"><g transform="translate(-60 0)">{@render car(0, true)}{@render car(62, false)}<path d="M60 -10h2v20h-2z" fill="#20262E" /></g></g>{/if}{/snippet}
{#snippet track(y)}<rect y={y - 17} width="360" height="34" class="bal" />{#each { length: 46 } as _, i}<rect x={i * 8 + 1} y={y - 12} width="3.200" height="24" rx=".6" class="tie" />{/each}<path d="M0 {y - 7.500}H360M0 {y + 7.500}H360" class="rl" /><path d="M0 {y - 8.300}H360M0 {y + 6.700}H360" class="rs" />{/snippet}
<div class="w p">
  {@render row(up, E.trains.platforms.away, E.trains.away)}
  <svg viewBox="0 0 360 138" aria-hidden="true">
    {@render track(20)}{@render track(118)}
    <rect y="42" width="360" height="54" class="pf" /><path d="M0 44H360M0 94H360" class="edg" /><path d="M0 50H360M0 88H360" class="tac" /><path d="M0 41H360M0 97H360" class="lip" />
    <g class="sh"><rect x="34" y="59" width="62" height="20" rx="2" /><path d="M42 59v20M54 59v20M66 59v20M78 59v20M88 59v20" /></g><g class="be"><rect x="266" y="60" width="26" height="5" rx="1.500" /><rect x="266" y="73" width="26" height="5" rx="1.500" /><rect x="306" y="64" width="9" height="10" rx="2" /></g>
    <rect x="122" y="56" width="116" height="26" rx="3" class="sg" /><text x="180" y="74.500" text-anchor="middle">{E.trains.station.replace(/^Zürich /, '')}</text>
    {@render train(up, 20, -1)}{@render train(dn, 118, 1)}
  </svg>
  {@render row(dn, E.trains.platforms.towards, E.trains.towards)}
</div>
<style>
  .p { padding: 14px 0; gap: 12px; } svg { display: block; width: 100%; height: auto; --b: #CFC8BD; --w: #8B7B6A; --r: #6E7780; --p: #C9CCCF; --t: #F7F8FA; --o: #C4CAD1; } @media (prefers-color-scheme: dark) { svg { --b: #35312C; --w: #5F5245; --r: #98A1AA; --p: #4C5157; --t: #E9EDF1; --o: #E9EDF1; } }
  .r { display: flex; align-items: center; gap: 13px; padding: 0 16px; } .no { width: 56px; height: 60px; border-radius: 7px; background: #14409E; color: #fff; display: flex; flex-direction: column; justify-content: center; padding-left: 9px; font-size: 27px; line-height: 1; font-weight: 700; flex-shrink: 0; box-shadow: inset 0 0 0 2px #14409E, inset 0 0 0 3.500px rgba(255, 255, 255, .85); } .no small { font-size: 10.500px; font-weight: 600; margin-bottom: 4px; } .to { flex: 1; min-width: 0; font-size: 14.500px; } .to b { display: block; font-size: 20px; font-weight: 700; letter-spacing: -.015em; } .dl { color: var(--org-t); font-weight: 600; } .mn { font-size: 15px; white-space: nowrap; } .mn b { font-size: 30px; font-weight: 700; letter-spacing: -.03em; }
  .bal { fill: var(--b); } .tie { fill: var(--w); } .rl { stroke: var(--r); stroke-width: 2.600; } .rs { stroke: #fff; stroke-opacity: .55; stroke-width: .8; } .pf { fill: var(--p); } .edg { stroke: #fff; stroke-width: 2.500; } .tac { stroke: #fff; stroke-opacity: .6; stroke-width: 2; stroke-dasharray: 2 2.500; } .lip { stroke: var(--r); stroke-width: 2; opacity: .6; }
  .sh rect { fill: #8FA3B5; opacity: .75; } .sh path { stroke: #fff; stroke-opacity: .5; } .be rect { fill: #8C7660; } .sg { fill: #14409E; stroke: #fff; stroke-width: 1.500; } text { fill: #fff; font-size: 17px; font-weight: 700; } .bd { fill: var(--t); stroke: var(--o); stroke-width: .8; } .rf { fill: #59636E; } .sk { fill: #2467B8; } .do { fill: #F2A900; } .wi { fill: #1E2A36; }
  .mv { transition: transform 1.200s ease-in-out; } @media (prefers-reduced-motion: reduce) { .mv { transition: none; } }
</style>
