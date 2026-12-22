<script>
  import E from '../lib/entities.js';
  import { S, ui, MOCK, loadDaily, loadMeteoHist, getHist } from '../lib/store.svelte.js';
  import { fmt, dmy } from '../lib/format.js';
  import Detail from '../components/Detail.svelte';
  import Icon from '../components/Icon.svelte';
  import Chart from '../components/Chart.svelte';
  import DayChart from '../components/DayChart.svelte';
  loadDaily(); loadMeteoHist();

  const RANGES = [[1, '24 ore'], [7, '7 g'], [30, '30 g'], [91, '3 mesi'], [365, '1 anno'], [0, 'Tutto']];
  const o = E.out;
  // c = colore; key = campo del giorno; h = entità e opzioni del grafico delle ultime 24 ore
  const METRICS = {
    temp: { key: 'tavg', label: 'Temperatura', c: 'var(--orange)', band: true, f: (v) => fmt(v, 1, '°'), h: { id: o.temp, unit: '°', d: 1 } },
    hum: { key: 'hum', label: 'Umidità', c: 'var(--blue)', f: (v) => fmt(v, 0, '%'), h: { id: o.hum, unit: '%', d: 0 } },
    rain: { key: 'rain', label: 'Pioggia', c: 'var(--blue)', bars: true, f: (v) => fmt(v, 1) + ' mm', h: { id: o.rate, name: 'Intensità della pioggia', unit: 'mm/h', d: 1, lo: 0, bars: true } },
    gust: { key: 'gust', label: 'Raffiche', c: 'var(--green)', f: (v) => fmt(v, 0) + ' km/h', h: { id: o.gust, unit: 'km/h', d: 0, lo: 0 } },
    pres: { key: 'pres', label: 'Pressione', c: 'var(--pur)', f: (v) => fmt(v, 0) + ' hPa', h: { id: o.press, unit: 'hPa', d: 0 } },
    sun: { key: 'sun', label: 'Sole', c: 'var(--orange)', bars: true, f: (v) => fmt(v, 1) + ' kWh/m²', h: { id: o.solar, unit: 'W/m²', d: 0, lo: 0 } },
  };
  const wide = $derived(ui.wide), nv = (v) => v !== null && v !== undefined && isFinite(v);
  let range = $state(1), metrics = $state(['temp']), sortKey = $state('ts'), dir = $state(-1), all_ = $state(false), openRow = $state(null), at = $state(null);
  const sel = $derived(wide ? metrics : metrics.slice(-1)), hourly = $derived(range === 1);
  const all = $derived((S.daily?.days || []).map((d) => ({ ...d, ts: new Date(d.date + 'T12:00:00').getTime(), tavg: d.tmean ?? (nv(d.tmin) && nv(d.tmax) ? (d.tmin + d.tmax) / 2 : null) })));
  const days = $derived(hourly ? all.slice(-1) : range ? all.slice(-range) : all);
  const setRange = (r) => { range = r; all_ = false; openRow = null; at = null; sortKey = 'ts'; dir = -1; };
  function pick(k) {
    if (!wide) { metrics = [k]; return; }
    if (metrics.includes(k)) { if (metrics.length > 1) metrics = metrics.filter((x) => x !== k); } else metrics = [...metrics, k].slice(-2);
  }
  // ultime 24 ore, una riga per ora
  const hours = $derived.by(() => {
    const H = 3600e3, top = Math.floor(S.now / H) * H, g = (id) => getHist(id, 24, 0) || [];
    const src = { t: g(o.temp), hum: g(o.hum), r: g(o.rain), wind: g(o.wind), gust: g(o.gust), pres: g(o.press), sun: g(o.solar) };
    const inH = (a, t) => a.filter((p) => p[0] >= t && p[0] < t + H).map((p) => p[1]);
    const held = (a, t) => { const v = a.filter((p) => p[0] < t); return v.length ? v.at(-1)[1] : null; }; // nessun cambio nell'ora: vale l'ultimo valore
    const avg = (a, t) => { const v = inH(a, t); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : held(a, t); };
    const max = (a, t) => { const v = inH(a, t); return v.length ? Math.max(...v) : held(a, t); };
    // la stazione dà il totale del giorno: si sommano gli aumenti, l'azzeramento di mezzanotte non conta
    const rain = (t) => { let p = held(src.r, t), s = 0; const v = inH(src.r, t); if (p === null && !v.length) return null; for (const x of v) { if (p !== null) s += x >= p ? x - p : x; p = x; } return s; };
    return Array.from({ length: 24 }, (_, i) => top - i * H).map((t) => ({ ts: t, t: avg(src.t, t), hum: avg(src.hum, t), rain: rain(t), wind: avg(src.wind, t), gust: max(src.gust, t), pres: avg(src.pres, t), sun: avg(src.sun, t) }));
  });

  const ext = (k, gt) => days.reduce((a, d) => (nv(d[k]) && (!a || (gt ? d[k] > a[k] : d[k] < a[k])) ? d : a), null);
  const records = $derived.by(() => {
    if (hourly || !days.length) return [];
    const R = [['Più caldo', 'tmax', 1, 'temp'], ['Più freddo', 'tmin', 0, 'temp'], ['Più piovoso', 'rain', 1, 'rain'], ['Raffica più forte', 'gust', 1, 'gust'], ['Più soleggiato', 'sun', 1, 'sun']].map(([l, k, gt, m]) => { const d = ext(k, gt); return d && { l, v: METRICS[m].f(d[k]), d: dmy(d.ts) }; }).filter(Boolean);
    return [...R, { l: 'Giorni di pioggia', v: String(days.filter((d) => d.rain > 0.2).length), d: `su ${days.length}` }];
  });

  // tabella: sul telefono 4 colonne che entrano nello schermo, il resto si apre toccando la riga
  const g1 = (v) => fmt(v, 1, '°'), g0 = (v) => fmt(v, 0), mm = (v) => (v > 0.04 ? fmt(v, 1) : '0');
  const COL = $derived(hourly
    ? [['t', 'Temp.', g1, ''], ['rain', 'Pioggia', mm, 'mm'], ['wind', 'Vento', g0, 'km/h'], ['hum', 'Umidità', g0, '%'], ['gust', 'Raffica', g0, 'km/h'], ['pres', 'Pressione', g0, 'hPa'], ['sun', 'Sole', g0, 'W/m²']]
    : [['tmin', 'Min', g1, ''], ['tmax', 'Max', g1, ''], ['rain', 'Pioggia', mm, 'mm'], ['tavg', 'Media', g1, ''], ['hum', 'Umidità', g0, '%'], ['gust', 'Raffica', g0, 'km/h'], ['pres', 'Pressione', g0, 'hPa'], ['sun', 'Sole', (v) => fmt(v, 1), 'kWh/m²']]);
  const main = $derived(wide ? COL : COL.slice(0, 3)), more = $derived(wide ? [] : COL.slice(3));
  const rows = $derived((hourly ? hours : days).slice().sort((a, b) => { const x = a[sortKey], y = b[sortKey]; return !nv(x) ? (nv(y) ? 1 : 0) : !nv(y) ? -1 : (x - y) * dir; }));
  const limit = $derived(hourly ? 24 : wide ? 25 : 14), shown = $derived(all_ ? rows : rows.slice(0, limit));
  const sort = (k) => { if (sortKey === k) dir = -dir; else { sortKey = k; dir = -1; } };
  const when = (t) => (hourly ? `${String(new Date(t).getHours()).padStart(2, '0')}:00` : new Date(t).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', ...(range === 0 || range === 365 ? { year: '2-digit', weekday: undefined } : {}) }));
  const cell = (r, c) => (nv(r[c[0]]) ? c[2](r[c[0]]) : '—');

  function exportCsv() {
    const q = (v) => (nv(v) ? String(v) : '');
    const head = ['Data', 'T min (°C)', 'T max (°C)', 'T media (°C)', 'Umidità (%)', 'Pioggia (mm)', 'Raffica (km/h)', 'Pressione (hPa)', 'Sole (kWh/m²)'];
    const rows = (hourly ? all : days).map((d) => [d.date, q(d.tmin), q(d.tmax), q(d.tavg !== null ? Math.round(d.tavg * 10) / 10 : null), q(d.hum), q(d.rain), q(d.gust), q(d.pres), q(d.sun)].join(','));
    const blob = new Blob(['\uFEFF' + [head.join(','), ...rows].join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    const n = new Date(), p = (x) => String(x).padStart(2, '0');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `fg-stazione-${n.getFullYear()}${p(n.getMonth() + 1)}${p(n.getDate())}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  const subtitle = $derived(all.length ? `Dal ${dmy(all[0].ts, true)}${MOCK ? ' · dati di esempio' : ''}` : '');
</script>
{#snippet exportBtn()}<button class="pill" onclick={exportCsv} disabled={!all.length} aria-label="Esporta CSV"><Icon n="download" s={15} sw={2.2} />CSV</button>{/snippet}
{#snippet head(k, l)}<th scope="col" aria-sort={sortKey === k ? (dir < 0 ? 'descending' : 'ascending') : 'none'}><button onclick={() => sort(k)}>{l}<i>{sortKey === k ? (dir < 0 ? '↓' : '↑') : ''}</i></button></th>{/snippet}
<Detail title="Storico" {subtitle} {wide} aside={exportBtn}>
  <div class="seg" role="group" aria-label="Periodo">{#each RANGES as [r, l]}<button class:on={range === r} aria-pressed={range === r} onclick={() => setRange(r)}>{l}</button>{/each}</div>
  <div class="chips" role="group" aria-label="Grandezza">{#each Object.entries(METRICS) as [k, m]}{@const on = sel.includes(k)}<button class:on aria-pressed={on} onclick={() => pick(k)}><i style="background:{m.c}"></i>{m.label}</button>{/each}</div>
  {#if !hourly && !all.length}<div class="w sec" style="padding:30px 16px;text-align:center">{S.dailyErr ? 'Storico non disponibile al momento.' : S.daily === null ? 'Caricamento…' : 'Nessun dato ancora disponibile.'}</div>
  {:else}
    {#each sel as k (k + (hourly ? 'h' : 'd'))}{@const m = METRICS[k]}{#if hourly}<Chart id={m.h.id} name={m.h.name || m.label} unit={m.h.unit} d={m.h.d} lo={m.h.lo ?? null} bars={m.h.bars} color={m.c} fixed={24} />{:else}<DayChart {days} metric={m} bind:at />{/if}{/each}
    {#if records.length}<div class="rec n">{#each records as r}<div class="w"><span class="sec">{r.l}</span><b>{r.v}</b><span class="sec">{r.d}</span></div>{/each}</div>{/if}
    {#if S.daily?.source === 'ha' && !hourly}<span class="sec" style="font-size:13px;padding:0 6px">Solo gli ultimi giorni: lo storico completo non risponde.</span>{/if}
    <div class="w tb"><table class="n">
      <thead><tr>{@render head('ts', hourly ? 'Ora' : 'Giorno')}{#each main as c}{@render head(c[0], c[1])}{/each}{#if more.length}<th class="cv"></th>{/if}</tr>{#if wide}<tr class="un"><td></td>{#each main as c}<td>{c[3]}</td>{/each}</tr>{/if}</thead>
      <tbody>{#each shown as r (r.ts)}{@const op = openRow === r.ts}
        <tr class:op onclick={() => { if (more.length) openRow = op ? null : r.ts; }}><th scope="row">{when(r.ts)}</th>{#each main as c}<td>{cell(r, c)}{#if !wide && c[3]}<small>{c[3]}</small>{/if}</td>{/each}{#if more.length}<td class="cv"><button aria-expanded={op} aria-label="Altri dati, {when(r.ts)}"><Icon n="chevR" s={13} sw={2.4} /></button></td>{/if}</tr>
        {#if op}<tr class="ex"><td colspan="5"><div>{#each more as c}<span><span class="sec">{c[1]}</span><b>{cell(r, c)}{#if nv(r[c[0]]) && c[3]}<small>{c[3]}</small>{/if}</b></span>{/each}</div></td></tr>{/if}{/each}</tbody>
    </table>{#if !all_ && rows.length > limit}<button class="more" onclick={() => (all_ = true)}>Mostra tutti i {rows.length} giorni</button>{/if}</div>
  {/if}
</Detail>
<style>
  .seg button { font-size: 13.500px; font-weight: 600; padding: 8px 0; white-space: nowrap; } button:focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; } i { font-style: normal; }
  .pill { display: flex; align-items: center; gap: 6px; border: 0; background: var(--fill); color: var(--link); font: inherit; font-size: 14px; font-weight: 600; padding: 9px 14px; border-radius: 99px; cursor: pointer; } .pill:disabled { opacity: .5; }
  .chips { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .chips button { display: flex; align-items: center; justify-content: center; gap: 7px; border: 0; font: inherit; font-size: 14px; font-weight: 600; padding: 10px 4px; border-radius: 13px; cursor: pointer; background: var(--fill); color: var(--sec); } .chips i { width: 9px; height: 9px; border-radius: 5px; opacity: .55; } .chips .on { background: var(--cardsolid); color: var(--lbl); box-shadow: 0 0 0 2px var(--link); } .on i { opacity: 1; }
  .rec { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .rec .w { padding: 11px 12px; gap: 1px; font-size: 13px; } .rec b { font-size: 17px; font-weight: 600; letter-spacing: -.02em; white-space: nowrap; }
  .tb { padding: 0; gap: 0; overflow: hidden; } table { width: 100%; border-collapse: collapse; font-size: 15.500px; } th { font-weight: 500; text-align: left; } td { text-align: right; } thead th:not(:first-child) { text-align: right; }
  thead button { all: unset; cursor: pointer; padding: 13px 6px 11px; font-size: 13.500px; font-weight: 600; color: var(--sec); white-space: nowrap; } thead i { display: inline-block; width: 14px; text-align: right; color: var(--link); } thead button:focus-visible { outline: 2px solid var(--blue); }
  tbody tr:not(.ex) { border-top: .5px solid var(--sep); } tbody th, tbody td { padding: 12px 6px; white-space: nowrap; } tr > :first-child { padding-left: 16px; } thead th:first-child button { padding-left: 0; } small { font-size: 12px; color: var(--sec); margin-left: 3px; font-weight: 400; }
  .cv { width: 34px; padding: 0 !important; } .cv button { all: unset; display: grid; place-items: center; width: 34px; height: 42px; color: var(--ter); cursor: pointer; } .cv :global(svg) { transition: transform .2s; } .op .cv :global(svg) { transform: rotate(90deg); } .un td { font-size: 12px; color: var(--sec); padding: 0 17px 8px 6px; } .op { background: var(--fill); }
  .ex { background: var(--fill); } .ex td { padding: 0 16px 14px; } .ex div { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 12px; } .ex div > span { display: flex; flex-direction: column; text-align: left; font-size: 13px; } .ex b { font-size: 16px; font-weight: 600; }
  .more { width: 100%; border: 0; border-top: .5px solid var(--sep); background: transparent; color: var(--link); font: inherit; font-size: 15px; font-weight: 600; padding: 14px; cursor: pointer; }
  @media (min-width: 900px) { .chips, .rec { grid-template-columns: repeat(6, minmax(0, 1fr)); } tbody td { padding-right: 17px; } tbody tr:not(.ex):hover { background: var(--fill); } }
</style>
