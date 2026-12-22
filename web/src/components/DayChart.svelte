<script>
  // Storico a giorni: si scorre col dito per leggere un giorno (o una settimana, sui periodi lunghi)
  import { fmt } from '../lib/format.js';
  let { days, metric: M, at = $bindable(null) } = $props();
  let w = $state(326), svg;
  const H = 190, L = 40, B = 22, T = 10;
  const nv = (v) => v !== null && v !== undefined && isFinite(v);
  const step = $derived(days.length > 120 ? 7 : 1);
  const pts = $derived.by(() => {
    const o = [];
    for (let i = 0; i < days.length; i += step) {
      const b = days.slice(i, i + step), v = b.map((d) => d[M.key]).filter(nv); if (!v.length) continue;
      const lo = M.band ? b.map((d) => d.tmin).filter(nv) : v, hi = M.band ? b.map((d) => d.tmax).filter(nv) : v, sum = v.reduce((a, x) => a + x, 0);
      o.push({ i: i / step, a: b[0].ts, b: b.at(-1).ts, v: M.bars ? sum : sum / v.length, lo: lo.length ? Math.min(...lo) : null, hi: hi.length ? Math.max(...hi) : null });
    }
    return o;
  });
  const n = $derived(Math.max(1, Math.ceil(days.length / step))), sw = $derived((w - L - 4) / n);
  const ys = $derived.by(() => {
    let a = M.bars ? 0 : Math.min(...pts.map((p) => p.lo ?? p.v)), b = Math.max(...pts.map((p) => (M.bars ? p.v : p.hi ?? p.v)));
    if (b - a < 1) b = a + 1;
    const raw = (b - a) / 4, mag = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map((k) => k * mag).find((k) => k >= raw);
    a = Math.floor(a / s) * s; b = Math.ceil(b / s) * s;
    return { a, b, dg: s % 1 ? 1 : 0, tk: Array.from({ length: Math.round((b - a) / s) + 1 }, (_, i) => a + i * s) };
  });
  const X = (p) => L + (p.i + .5) * sw, Y = (v) => T + (1 - (v - ys.a) / (ys.b - ys.a)) * (H - T - B);
  const path = (k) => pts.map((p, j) => `${j ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(p[k] ?? p.v).toFixed(1)}`).join('');
  const band = $derived(M.bars ? '' : path('hi') + pts.slice().reverse().map((p) => `L${X(p).toFixed(1)} ${Y(p.lo ?? p.v).toFixed(1)}`).join('') + 'z');
  const dt = (t, o) => new Date(t).toLocaleDateString('it-IT', o);
  const dm = (t) => dt(t, { day: 'numeric', month: 'short' });
  const xt = $derived.by(() => { const c = Math.min(pts.length, w > 420 ? 6 : 4); return c < 2 ? pts : Array.from({ length: c }, (_, k) => pts[Math.round((k + .5) / c * (pts.length - 1))]); });
  const cur = $derived(at === null || !pts.length ? null : pts.reduce((a, p) => (Math.abs(p.a - at) < Math.abs(a.a - at) ? p : a)));
  const when = (p) => (step > 1 ? `${dm(p.a)} – ${dm(p.b)}` : dt(p.a, { weekday: 'short', day: 'numeric', month: 'short' }));
  const vals = $derived(days.map((d) => d[M.key]).filter(nv)), tot = $derived(vals.reduce((a, x) => a + x, 0));
  const sum = $derived(!vals.length ? '' : M.bars ? `totale ${M.f(tot)}` : `media ${M.f(tot / vals.length)}`);
  const move = (e) => { if (!pts.length) return; const x = e.clientX - svg.getBoundingClientRect().left; at = pts.reduce((a, p) => (Math.abs(X(p) - x) < Math.abs(X(a) - x) ? p : a)).a; };
  const key = (e) => { if (!/^Arrow(Left|Right)$/.test(e.key) || !pts.length) return; e.preventDefault(); const i = cur ? pts.indexOf(cur) : pts.length; at = pts[Math.max(0, Math.min(pts.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))].a; };
</script>
<div class="w ch">
  <div class="top n"><b>{M.label}</b><span class="rd" class:sec={!cur}>{#if cur}{#if M.band}<b style="color:{M.c}">{M.f(cur.lo)} / {M.f(cur.hi)}</b>{:else}<b style="color:{M.c}">{M.f(cur.v)}</b>{/if} {when(cur)}{:else}{sum}{/if}</span></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="box" bind:clientWidth={w} tabindex="0" role="group" aria-label="Grafico {M.label}: frecce per leggere i valori" onkeydown={key} onpointerdown={move} onpointermove={(e) => { if (e.pointerType === 'mouse' || e.buttons) move(e); }} onpointerleave={() => (at = null)} onpointercancel={() => (at = null)}>
    <svg bind:this={svg} width={w} height={H} aria-hidden="true">{#if pts.length}
      {#each ys.tk as v}<line x1={L} x2={w - 4} y1={Y(v)} y2={Y(v)} class="gr" /><text x={L - 7} y={Y(v) + 4} text-anchor="end">{fmt(v, ys.dg)}</text>{/each}
      {#each xt as p}<text x={X(p)} y={H - 4} text-anchor="middle">{days.length > 120 ? dt(p.a, { month: 'short', year: '2-digit' }) : dm(p.a)}</text>{/each}
      {#if M.bars}{#each pts as p}<rect x={X(p) - sw * .38} width={Math.max(1, sw * .76)} y={Y(p.v)} height={Math.max(0, Y(ys.a) - Y(p.v))} rx={Math.min(3, sw * .2)} fill={M.c} opacity={cur && cur !== p ? .4 : 1} />{/each}
      {:else}{#if M.band}<path d={band} fill={M.c} opacity=".2" />{/if}<path d={path('v')} fill="none" stroke={M.c} stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" />{/if}
      {#if cur}<line x1={X(cur)} x2={X(cur)} y1={T} y2={H - B} class="cu" />{#if !M.bars}<circle cx={X(cur)} cy={Y(cur.v)} r="5.500" fill={M.c} stroke="var(--cardsolid)" stroke-width="2.500" />{/if}{/if}
    {/if}</svg>{#if !pts.length}<span class="no sec">Nessun dato in questo periodo</span>{/if}
  </div>
  {#if M.band || step > 1}<span class="sec" style="font-size:13px">{M.band ? 'Linea: media. Fascia: minima e massima.' : ''}{step > 1 ? ' Un punto per settimana.' : ''}</span>{/if}
</div>
<style>
  .ch { padding: 15px 16px; gap: 8px; } .top { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 14px; } .top > b { font-size: 16px; font-weight: 600; } .rd { text-align: right; } .rd b { font-size: 16px; font-weight: 700; margin-right: 3px; }
  .box { position: relative; touch-action: pan-y; cursor: crosshair; outline-offset: 4px; border-radius: 6px; } svg { display: block; } text { font-size: 12px; fill: var(--sec); font-variant-numeric: tabular-nums; } .gr { stroke: var(--sep); } .cu { stroke: var(--sec); } .no { position: absolute; inset: 0; display: grid; place-items: center; font-size: 15px; }
</style>
