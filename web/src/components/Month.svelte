<script>
  import { S, ui, loadMonth } from '../lib/store.svelte.js';
  import { untrack } from 'svelte';
  import { ymd, evColor, longDay, span, bars } from '../lib/when.js';
  import Icon from './Icon.svelte';
  import Events from './Events.svelte';
  import { hhmm } from '../lib/format.js';
  const now = new Date();
  const max = $derived(ui.wide ? 4 : 3); // righe per casella
  let y = $state(now.getFullYear()), m = $state(now.getMonth()), sel = $state(ymd(now));
  const first = $derived(new Date(y, m, 1 - ((new Date(y, m, 1).getDay() + 6) % 7))); // lunedì
  const n = $derived(Math.ceil((((new Date(y, m, 1).getDay() + 6) % 7) + new Date(y, m + 1, 0).getDate()) / 7) * 7);
  const day = (i) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
  const key = $derived(ymd(first)), end = $derived(ymd(day(n)));
  $effect(() => { const a = key, b = end; S.agenda; untrack(() => loadMonth(a, b)); }); // si ricarica anche quando cambia l'agenda
  const evs = $derived(S.months[key]);
  const at = (d) => (evs || []).filter((e) => { const p = span(e); return p.from <= d && p.to >= d; }).sort((a, b) => b.all_day - a.all_day || (a.start < b.start ? -1 : 1));
  // eventi di più giorni: una barra sola che attraversa le caselle; gli altri stanno sotto, dentro il loro giorno
  const weeks = $derived(Array.from({ length: n / 7 }, (_, w) => {
    const ds = Array.from({ length: 7 }, (_, i) => day(w * 7 + i)), ks = ds.map(ymd), all = bars(evs || [], ks);
    const days = ds.map((d, i) => {
      const k = ks[i], e = at(k), on = all.filter((x) => x.a <= i && x.b >= i), one = e.filter((x) => !span(x).multi), used = on.length ? Math.max(...on.map((x) => x.lane)) + 1 : 0;
      const lanes = Math.min(used, max - 1), hid = on.filter((x) => x.lane >= lanes).length, room = max - lanes, show = one.length + hid > room || hid ? one.slice(0, Math.max(0, room - 1)) : one;
      return { d, k, e, i, lanes, show, more: one.length - show.length + hid };
    });
    return { days, bars: all.filter((x) => x.lane < max - 1) };
  }));
  const go = (k) => { const d = new Date(y, m + k, 1); y = d.getFullYear(); m = d.getMonth(); sel = y === now.getFullYear() && m === now.getMonth() ? ymd(now) : ymd(d); };
  const today = $derived(ymd(new Date(S.now))), list = $derived(at(sel));
  const title = $derived(new Date(y, m, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' }));
</script>
<div class="lay"><div class="w c">
  <div class="h"><b>{title}</b>{#if sel !== today}<button class="tdy" onclick={() => { y = now.getFullYear(); m = now.getMonth(); sel = today; }}>Oggi</button>{/if}
    <button onclick={() => go(-1)} aria-label="Mese precedente"><Icon n="chevL" s={19} sw={2.4} /></button><button onclick={() => go(1)} aria-label="Mese successivo"><Icon n="chevR" s={19} sw={2.4} /></button></div>
  <div class="g wk sec" aria-hidden="true">{#each ['L', 'M', 'M', 'G', 'V', 'S', 'D'] as d}<span>{d}</span>{/each}</div>
  {#each weeks as wk}<div class="g n wr">
    {#each wk.days as { d, k, e, i, lanes, show, more } (k)}<button class="d" class:out={d.getMonth() !== m} class:we={i > 4} class:sel={k === sel} class:td={k === today} aria-pressed={k === sel} aria-label="{longDay(d)}{e.length ? `, ${e.length} ${e.length === 1 ? 'impegno' : 'impegni'}` : ''}" onclick={() => (sel = k)}>
      <span class="nu">{d.getDate()}</span>{#if lanes}<span class="gap" style="--n:{lanes}"></span>{/if}
      <span class="es" class:one={show.length === 1 && !more && !lanes} class:two={show.length === 2 && !more && !lanes}>{#each show as x}<span class="ti" class:all={x.all_day} style="--c:{evColor(x)}">{#if ui.wide && !x.all_day}<span class="hh">{hhmm(new Date(x.start))}</span> {/if}{x.summary}</span>{/each}{#if more}<span class="mo sec">+{more}</span>{/if}</span>
    </button>{/each}
    {#each wk.bars as x (x.e.start + x.e.summary)}<span class="bar2" class:head={x.head} class:tail={x.tail} style="--c:{evColor(x.e)};--a:{x.a};--w:{x.b - x.a + 1};--r:{x.lane}" aria-hidden="true">{#if ui.wide && x.head && !x.e.all_day}<span class="hh">{hhmm(new Date(x.e.start))}</span>{/if}<span class="bn2">{x.e.summary}</span>{#if ui.wide && x.tail && !x.e.all_day && x.b > x.a}<span class="hh fine">fino alle {hhmm(new Date(x.e.end))}</span>{/if}</span>{/each}
  </div>{/each}
</div>
<div class="w dy"><b class="sd">{longDay(new Date(sel + 'T00:00:00'))}</b>
  {#if !evs}<span class="sec">{S.agendaErr ? 'Calendario non disponibile' : 'Caricamento…'}</span>{:else if !list.length}<span class="sec">Nessun impegno</span>{:else}<Events items={list} />{/if}</div></div>
<style>
  .c { padding: 14px 12px 10px; gap: 6px; } .h { display: flex; align-items: center; gap: 6px; padding-left: 6px; } .h b { flex: 1; font-size: 19px; font-weight: 700; } .h b::first-letter, .sd::first-letter { text-transform: uppercase; }
  .h button { height: 38px; min-width: 38px; border: 0; border-radius: 19px; background: none; color: var(--link); display: grid; place-items: center; cursor: pointer; } .h .tdy { font-size: 15px; font-weight: 600; padding: 0 12px; background: var(--fill); }
  .g { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); } .wk { font-size: 12.5px; font-weight: 600; text-align: center; padding: 4px 0; }
.lay { display: flex; flex-direction: column; gap: 12px; } .dy { padding: 15px 16px; gap: 13px; }
  .d { border: 0; border-top: .5px solid var(--sep); background: none; color: var(--lbl); font: inherit; padding: 3px 1px 4px; height: 92px; display: flex; flex-direction: column; align-items: stretch; gap: 2px; cursor: pointer; min-width: 0; overflow: hidden; text-align: left; } .d:focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }
  .nu { width: 26px; height: 26px; border-radius: 13px; display: grid; place-items: center; font-size: 15px; align-self: center; flex-shrink: 0; } .we { background: var(--hov, rgba(120, 120, 128, .06)); } .we .nu { color: var(--sec); } .out { opacity: .4; } .sel { background: color-mix(in srgb, var(--link) 13%, transparent); } .sel .nu { font-weight: 700; } .td .nu { background: #D8261C; color: #fff; font-weight: 700; }
  .es { display: flex; flex-direction: column; gap: 2px; min-width: 0; } .ti { font-size: 11px; font-weight: 600; line-height: 13px; letter-spacing: -.025em; padding: 1px 2px 1px 3px; border-radius: 4px; background: color-mix(in srgb, var(--c) 20%, transparent); box-shadow: inset 2px 0 var(--c); padding-left: 5px; white-space: nowrap; overflow: hidden; } .all { background: color-mix(in srgb, var(--c) 34%, transparent); }
  .one .ti, .two .ti { white-space: normal; overflow-wrap: anywhere; hyphens: auto; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; line-clamp: 4; } .two .ti { -webkit-line-clamp: 2; line-clamp: 2; } .mo { font-size: 11px; font-weight: 600; line-height: 13px; padding-left: 5px; } .sd { font-size: 16px; font-weight: 600; } .hh { margin-right: 4px; color: var(--sec); font-weight: 500; }
  .wr + .wr { margin-top: -6px; } .wr { position: relative; --top: 32px; --bh: 17px; } .gap { flex-shrink: 0; height: calc(var(--n) * (var(--bh) + 2px) - 2px); }
  .bar2 { position: absolute; top: calc(var(--top) + var(--r) * (var(--bh) + 2px)); height: var(--bh); left: calc(100% / 7 * var(--a)); width: calc(100% / 7 * var(--w)); box-sizing: border-box; display: flex; align-items: center; gap: 5px; padding: 0 4px; pointer-events: none; overflow: hidden; white-space: nowrap; font-size: 11px; font-weight: 600; letter-spacing: -.02em; color: var(--lbl); background: color-mix(in srgb, var(--c) 34%, var(--cardsolid)); }
  .bar2.head { left: calc(100% / 7 * var(--a) + 2px); width: calc(100% / 7 * var(--w) - 2px); border-radius: 5px 0 0 5px; box-shadow: inset 3px 0 var(--c); padding-left: 7px; } .bar2.tail { width: calc(100% / 7 * var(--w) - 2px); border-radius: 0 5px 5px 0; } .bar2.head.tail { width: calc(100% / 7 * var(--w) - 4px); border-radius: 5px; } .bn2 { overflow: hidden; text-overflow: ellipsis; } .bar2 .hh { margin: 0; flex-shrink: 0; } .fine { margin-left: auto !important; padding-left: 8px; }
  @media (max-width: 899px) { .c { margin: 0 -10px; padding: 14px 4px 6px; } .h { padding: 0 6px 0 12px; } }
  @media (min-width: 900px) { .wr { --top: 35px; --bh: 21px; } .bar2 { font-size: 13px; letter-spacing: -.01em; padding: 0 9px; } .bar2.head { padding-left: 11px; } }
  @media (min-width: 900px) { .lay { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 20px; align-items: start; } .d { height: 122px; padding: 6px 4px; } .nu { align-self: flex-start; } .ti { font-size: 13px; line-height: 17px; padding: 1px 4px 1px 7px; box-shadow: inset 3px 0 var(--c); letter-spacing: -.01em; } .mo { font-size: 12.500px; } .one .ti { -webkit-line-clamp: 3; line-clamp: 3; } }
</style>
