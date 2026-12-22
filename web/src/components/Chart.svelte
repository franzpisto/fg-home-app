<script>
  import { untrack } from 'svelte';
  // Grafico interattivo: si scorre col dito per leggere i valori, si cambia periodo e si va indietro nel tempo
  import { loadHist, getHist, hasHist, S } from '../lib/store.svelte.js';
  import { hhmm, fmt } from '../lib/format.js';
  import Icon from './Icon.svelte';
  let { id, name, unit = '', d = 1, color = 'var(--blue)', lo = null, hi = null, bars = false, fixed = 0 } = $props();
  const RG = [[24, 'Giorno'], [168, 'Settimana'], [720, 'Mese']];
  // svelte-ignore state_referenced_locally
  let hours = $state(fixed || 24), back = $state(0), w = $state(326), at = $state(null), svg;
  const H = 168, L = 34, B = 22, T = 8;
  const ago = $derived(back * hours);
  // passo della finestra nel passato arrotondato all'ora: la stessa finestra non si ricarica a ogni istante
  const t1 = $derived(S.now - ago * 3600e3), t0 = $derived(t1 - hours * 3600e3);
  const hid = $derived(id); // 'id' arriva da un oggetto ricalcolato a ogni dato: così l'effetto scatta solo se cambia davvero
  $effect(() => { const a = [hid, hours, ago]; untrack(() => { if (!hasHist(...a) || !a[2]) loadHist([a[0]], a[1], a[2]); }); });
  const ready = $derived(hasHist(id, hours, ago));
  const src = $derived(getHist(id, hours, ago));
  const pts = $derived.by(() => {
    const p = src.filter((q) => q[0] >= t0 - 3600e3 && q[0] <= t1 + 60e3).map((q) => [Math.max(q[0], t0), q[1]]);
    if (!p.length) return [];
    if (!back && p.at(-1)[0] < t1) p.push([t1, p.at(-1)[1]]); // valore tenuto fino a ora
    const n = bars ? 48 : Math.max(40, Math.round(w / 2.5)), st = (t1 - t0) / n, m = new Map();
    for (const [t, v] of p) { const k = Math.min(n - 1, Math.floor((t - t0) / st)), b = m.get(k); if (!b) m.set(k, [t, v, 1, v]); else { b[0] = t; b[1] += v; b[2]++; if (v > b[3]) b[3] = v; } }
    return [...m].sort((a, b) => a[0] - b[0]).map(([k, b]) => (bars ? [t0 + (k + .5) * st, b[3]] : [b[0], b[1] / b[2]]));
  });
  const ys = $derived.by(() => {
    const v = pts.map((p) => p[1]); let a = Math.min(...v), b = Math.max(...v);
    if (lo !== null) a = Math.min(lo, a); if (hi !== null) b = Math.max(hi, b);
    if (b - a < 1) { const c = (a + b) / 2; a = lo !== null ? lo : c - .5; b = Math.max(b, a + 1); }
    const raw = (b - a) / 3, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw);
    a = Math.floor(a / step) * step; b = Math.ceil(b / step) * step;
    return { a, b, tk: Array.from({ length: Math.round((b - a) / step) + 1 }, (_, i) => a + i * step), dg: step < 1 ? (step < .1 ? 2 : 1) : step % 1 ? 1 : 0 };
  });
  const X = (t) => L + ((t - t0) / (t1 - t0)) * (w - L - 6), Y = (v) => T + (1 - (v - ys.a) / (ys.b - ys.a)) * (H - T - B);
  const line = $derived(pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(''));
  const dm = (t) => new Date(t).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
  const wd = (t) => new Date(t).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' });
  const xt = $derived.by(() => {
    const o = [], D = new Date(t0); D.setMinutes(0, 0, 0);
    if (hours === 24) { D.setHours(Math.ceil((D.getHours() + 1) / 6) * 6); for (; D < t1; D.setHours(D.getHours() + 6)) o.push([+D, hhmm(D)]); }
    else { D.setHours(24); const s = hours === 168 ? (w > 420 ? 1 : 2) : w > 420 ? 4 : 7; for (; D < t1; D.setDate(D.getDate() + s)) o.push([+D, hours === 168 ? wd(+D) : dm(+D)]); }
    return o.filter(([t]) => X(t) > L + 12 && X(t) < w - 20);
  });
  const cur = $derived(at === null || !pts.length ? null : pts.reduce((a, p) => (Math.abs(p[0] - at) < Math.abs(a[0] - at) ? p : a)));
  const val = (v) => fmt(v, d) + (unit === '°' || unit === '%' ? unit : unit ? ' ' + unit : '');
  const vs = $derived(src.filter((q) => q[0] >= t0 && q[0] <= t1).map((q) => q[1]));
  const label = $derived(hours === 24 ? (back ? `${dm(t0)} – ${dm(t1)}` : 'Ultime 24 ore') : back ? `${dm(t0)} – ${dm(t1)}` : hours === 168 ? 'Ultimi 7 giorni' : 'Ultimi 30 giorni');
  const move = (e) => { const r = svg.getBoundingClientRect(); at = Math.min(t1, Math.max(t0, t0 + ((e.clientX - r.left - L) / (w - L - 6)) * (t1 - t0))); };
  const key = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' || !pts.length) return;
    e.preventDefault(); const i = cur ? pts.indexOf(cur) : pts.length; at = pts[Math.max(0, Math.min(pts.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))][0];
  };
  const step = (n) => { back = Math.max(0, back + n); at = null; };
</script>

<div class="w ch">
  <div class="top n"><b>{name}</b>
    <span class="rd" class:sec={!cur}>{#if cur}<b style="color:{color}">{val(cur[1])}</b> {hours === 24 && !back ? hhmm(cur[0]) : `${dm(cur[0])}, ${hhmm(cur[0])}`}{:else if vs.length}min {fmt(Math.min(...vs), d)}{unit === '°' ? '°' : ''} · max {val(Math.max(...vs))}{/if}</span></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="box" bind:clientWidth={w} tabindex="0" role="group" aria-label="Grafico {name}: frecce per leggere i valori" onkeydown={key}
    onpointerdown={move} onpointermove={(e) => { if (e.pointerType === 'mouse' || e.buttons) move(e); }} onpointerleave={() => (at = null)} onpointerup={(e) => { if (e.pointerType !== 'mouse') at = null; }} onpointercancel={() => (at = null)}>
    <svg bind:this={svg} width={w} height={H} aria-hidden="true">
      {#if pts.length > 1 || (bars && pts.length)}
        {#each ys.tk as v}<line x1={L} x2={w - 6} y1={Y(v)} y2={Y(v)} class="gr" /><text x={L - 7} y={Y(v) + 4} text-anchor="end">{fmt(v, ys.dg)}</text>{/each}
        {#each xt as [t, l]}<text x={X(t)} y={H - 4} text-anchor="middle">{l}</text>{/each}
        {#if bars}{#each pts as p}<rect x={X(p[0]) - (w - L) / 48 / 2 + 1} width={(w - L) / 48 - 2} y={Y(p[1])} height={Math.max(0, Y(ys.a) - Y(p[1]))} rx="1.5" fill={color} opacity={cur && cur !== p ? .45 : 1} />{/each}
        {:else}<path d="{line}L{X(pts.at(-1)[0])} {H - B}L{X(pts[0][0])} {H - B}z" fill={color} opacity=".14" /><path d={line} fill="none" stroke={color} stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />{/if}
        {#if cur}<line x1={X(cur[0])} x2={X(cur[0])} y1={T} y2={H - B} class="cu" />{#if !bars}<circle cx={X(cur[0])} cy={Y(cur[1])} r="5.500" fill={color} stroke="var(--cardsolid)" stroke-width="2.500" />{/if}
        {:else if !back && !bars}<circle cx={X(pts.at(-1)[0])} cy={Y(pts.at(-1)[1])} r="4" fill={color} />{/if}
      {/if}
    </svg>
    {#if !pts.length}<span class="no sec">{ready ? 'Nessun dato in questo periodo' : 'Caricamento…'}</span>{/if}
  </div>
  <div class="nv">
    <button onclick={() => step(1)} aria-label="Periodo precedente"><Icon n="chevL" s={18} sw={2.4} /></button><span class="n">{label}</span>
    <button onclick={() => step(-1)} disabled={!back} aria-label="Periodo successivo"><Icon n="chevR" s={18} sw={2.4} /></button>
  </div>
  {#if !fixed}<div class="seg" role="group" aria-label="Periodo">{#each RG as [h, l]}<button class:on={hours === h} aria-pressed={hours === h} onclick={() => { hours = h; back = 0; at = null; }}>{l}</button>{/each}</div>{/if}
</div>
<style>
  .ch { padding: 15px 16px; gap: 8px; }
  .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 14px; } .top > b { font-size: 16px; font-weight: 600; } .rd { text-align: right; } .rd b { font-size: 16px; font-weight: 700; margin-right: 3px; }
  .box { position: relative; touch-action: pan-y; cursor: crosshair; outline-offset: 4px; border-radius: 6px; } svg { display: block; }
  text { font-size: 12px; fill: var(--sec); font-variant-numeric: tabular-nums; } .gr { stroke: var(--sep); } .cu { stroke: var(--sec); stroke-width: 1; }
  .no { position: absolute; inset: 0; display: grid; place-items: center; font-size: 15px; }
  .nv { display: flex; align-items: center; justify-content: space-between; font-size: 14px; font-weight: 600; } .nv button { width: 44px; height: 36px; border: 0; border-radius: 11px; background: var(--fill); color: var(--link); display: grid; place-items: center; cursor: pointer; } .nv button:disabled { opacity: .3; }
</style>
