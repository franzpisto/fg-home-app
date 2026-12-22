<script>
  import { S, ui } from '../lib/store.svelte.js';
  import { rooms, alerts, lowBatteries } from '../lib/derive.js';
  import { fmt, hhmm, signed } from '../lib/format.js';
  import { ymd } from '../lib/when.js';
  import Chev from '../components/Chev.svelte';
  import Icon from '../components/Icon.svelte';
  import Fresh from '../components/Fresh.svelte';
  import Sect from '../components/Sect.svelte';
  import RoomTile from '../components/RoomTile.svelte';
  import DialClock from '../components/DialClock.svelte';
  import Trains from '../components/Trains.svelte';
  import Events from '../components/Events.svelte';
  import { M, marmotta, poke, pokePlant } from '../lib/marmotta.svelte.js';
  import { meteo, meteoExtra, plants } from '../lib/derive.js';
  import { cardinal, uvLabel } from '../lib/format.js';
  import Alerts from '../components/Alerts.svelte';

  const list = $derived(alerts());
  const low = $derived(lowBatteries());
  const rs = $derived(rooms());
  const stale = $derived(S.offline); // orari dei treni vecchi ingannerebbero: si nascondono
  const next = $derived((S.agenda || []).filter((e) => e.all_day ? e.end > ymd(new Date(S.now)) : Date.parse(e.end) > S.now));
  const today = $derived(next.filter((e) => e.start.slice(0, 10) <= ymd(new Date(S.now)) || (!e.all_day && ymd(new Date(e.start)) === ymd(new Date(S.now)))));
  const evs = $derived(today.length ? today : next.slice(0, 2));
  const due = $derived((S.todo?.items || []).filter((t) => t.due && t.due.slice(0, 10) <= ymd(new Date(S.now))));
  const first = $derived((S.trains || []).find((t) => t.act >= S.now - 60e3)), fm = $derived(first ? Math.round((first.act - S.now) / 60e3) : 0);
  // il parapetto della loggia porta i sei strumenti della stazione: toccandone uno si apre Meteo sul suo grafico
  const m = $derived(meteo()), x = $derived(meteoExtra()), mm = (v) => fmt(v, 1).replace('.0', ''), mt = $derived(marmotta());
  const beam = $derived([['h', 'drop', 'Umidità', fmt(x.hum, 0), '%', `rugiada ${fmt(m.dew, 1, '°')}`], ['r', 'rain', 'Pioggia', mm(m.rain), 'mm', x.rate > 0 ? `ora ${mm(x.rate)} mm/h` : 'oggi'], ['w', 'wind', 'Vento', fmt(m.wind, 0), 'km/h', `${cardinal(m.dir)}, raff. ${fmt(m.gustMax, 0)}`], ['p', 'gauge', 'Pressione', fmt(m.press, 0), 'hPa', m.pDelta === null ? '' : m.pDelta < -0.5 ? 'in calo' : m.pDelta > 0.5 ? 'in salita' : 'stabile'], ['s', 'sun', 'Sole', fmt(x.solar, 0), 'W/m²', x.energy === null ? '' : `${fmt(x.energy, 1)} kWh/m²`], ['u', 'sun', 'UV', fmt(x.uv, 0), '', uvLabel(x.uv)]]);
  const grave = $derived(list.filter((a) => a.retry)); // il resto lo dice la marmotta (e la campanella)
  let open = $state(false);
  const line = (p) => { const lo = Math.min(...p), hi = Math.max(...p), k = hi - lo || 1; return 'M' + p.map((v, i) => `${(1 + i / (p.length - 1) * 70).toFixed(1)} ${(24 - (v - lo) / k * 22).toFixed(1)}`).join('L'); };
</script>

<svelte:window onclick={(e) => { if (open && !e.target.closest?.('.bl')) open = false; }} onkeydown={(e) => { if (e.key === 'Escape') open = false; }} />

{#snippet casa()}
  <Sect icon="home" title="Casa" color="var(--link)" />
  <div class="rooms">{#each rs as r, i (r.id)}<RoomTile {r} full={!ui.wide && (r.plants.length > 0 || (rs.length % 2 === 0 && i === rs.length - 1 && !r.plants.length))} />{/each}</div>
{/snippet}
{#snippet treni()}{#if !stale}
  <Sect icon="train" title="Treni" color="var(--red)" />
  <a class="w tap" style="position:relative;padding:14px 14px;gap:14px" href="#/treni"><Chev abs />
    <div class="nx n"><DialClock />{#if first}<span><span class="sec">Prossimo treno</span><b>{fm <= 0 ? 'in partenza' : `tra ${fm} min`}</b><span class="fd">{first.head}</span><span class="tl">{hhmm(first.act)}{#if first.arr}<i></i>{hhmm(first.arr)}{/if}</span><span class="sec">{first.platform ? `Binario ${first.platform}` : ''}{#if first.delay > 0}<span style="color:var(--org-t);font-weight:600">{' '}(+{first.delay})</span>{/if}</span></span>{:else}<span class="sec">{S.trainsErr ? 'Orari non disponibili' : S.trains === null ? 'Caricamento…' : 'Nessuna partenza a breve'}</span>{/if}</div>
    {#if first}<Trains skip={1} n={ui.wide ? 3 : 2} />{/if}</a>{/if}
{/snippet}
{#snippet oggi()}
  <Sect icon="calendar" title={today.length || !next.length ? 'Oggi' : 'Prossimi impegni'} color="var(--org-t)" />
  <a class="w tap" style="position:relative;padding:15px 34px 15px 16px;gap:14px" href="#/agenda"><Chev abs />
    {#if S.agenda === null}<span class="sec">{S.agendaErr ? 'Calendario non disponibile' : 'Caricamento…'}</span>
    {:else if !evs.length}<span class="sec">Nessun impegno</span>
    {:else}<Events items={evs} day={!today.length} />{/if}
    {#if due.length}<span class="todo"><span class="ck"></span><span style="flex:1">{due.length === 1 ? due[0].summary : `${due.length} promemoria per oggi`}</span></span>{/if}
  </a>
{/snippet}
{#snippet mercati()}{#if S.markets?.length}
  <Sect icon="chart" title="Mercati" color="var(--grn-t)" />
  <div class="w mk n">{#each S.markets as m (m.sym)}<span class="mr"><span class="mn"><span class="sec">{m.name}</span>{#if ui.wide && m.price}<small class="sec">{{ USD: '$', EUR: '€' }[m.ccy] ?? ''}{m.price.toLocaleString('de-CH', { maximumFractionDigits: m.price > 999 ? 0 : 2 })}</small>{/if}</span>{#if ui.wide}<svg viewBox="0 0 72 26" width="56" height="24" preserveAspectRatio="none" aria-hidden="true">{#if m.spark?.length > 2}<path d={line(m.spark)} fill="none" stroke={m.changePct >= 0 ? 'var(--green)' : 'var(--red)'} stroke-width="1.800" stroke-linejoin="round" stroke-linecap="round" />{/if}</svg>{/if}<b style="color:{m.error || m.changePct == null ? 'var(--sec)' : m.changePct >= 0 ? 'var(--grn-t)' : 'var(--red-t)'}">{m.error ? '—' : signed(m.changePct ?? null, 2, '%')}</b></span>{/each}</div>{/if}
{/snippet}

<div class="vista" style="--k:{M.k}"><a class="vgo" href="#/meteo" aria-label="Apri il meteo: {fmt(m.t, 1)} gradi, {m.sky}"></a>
  {#if !S.offline}{#each plants() as p, i (p.name)}<button class="ht" style="--x:{i ? 71 : 30};--w:42;--t:{i ? 78 : 44}" aria-label="{p.name}: {p.st.txt}" onclick={() => pokePlant(p)}></button>{/each}{/if}
  <button class="ht" style="--x:{mt.left ? 134 : 138};--w:58;--t:72" aria-label="Marmotta: {mt.sleep ? 'dorme' : 'altro da dire'}" onclick={poke}></button>
  {#if !mt.sleep}<a class="mb-at" class:wd={ui.wide} href={mt.it.href} aria-label={mt.it.text}></a>{/if}
  <div class="hp"><h1 class="vh">Casa</h1><div class="hd"><div style="flex:1"></div>
    <div class="bl">
      <button class="rb tap" aria-expanded={open} aria-label="Avvisi: {list.length}" onclick={() => (open = !open)}><Icon n="bell" s={21} sw={1.9} />{#if list.length}<span class="bg n">{list.length}</span>{:else if low.length}<i class="od"></i>{/if}</button>
      {#if open}<div class="pop">
        {#if !list.length && !low.length}<span class="sec">Nessun avviso</span>{/if}
        <Alerts {list} />
        {#each low as b}<span class="lb n"><span>Batteria {b.name}</span><b>{fmt(b.v, 0, '%')}</b></span>{/each}
      </div>{/if}
    </div>
  </div></div>
  <nav class="beam n" aria-label="Stazione meteo">{#each beam as [k, ic, l, v, u, sub]}<a href="#/meteo" onclick={() => (S.pick = k)} aria-label="{l}: {v} {u}, {sub}"><span class="b1"><Icon n={ic} s={ui.wide ? 18 : 15} sw={2} />{#if ui.wide}{l}{/if}</span><span class="b2"><b>{v}{#if ui.wide && u}<small>{u}</small>{/if}</b><span class="su">{ui.wide ? sub : u || l}</span></span></a>{/each}</nav></div>
<div class="vsheet"><div class="page home-page">
  {#if grave.length}<div class="als"><Alerts list={grave} /></div>{/if}
  {#if ui.wide}
    <div class="dc"><div class="col">{@render casa()}<div class="lo"><div class="col">{@render oggi()}</div><div class="col">{@render mercati()}</div></div></div><div class="col">{@render treni()}</div></div>
  {:else}{@render casa()}{@render treni()}{@render oggi()}{@render mercati()}<div class="fh"><Fresh /></div>{/if}
</div></div>

<style>
  .page { gap: 10px; padding-top: 6px; width: 100%; } .hp { padding: calc(var(--safe-top) + 14px) calc(16px + var(--safe-right)) 0 calc(16px + var(--safe-left)); } .hd { position: relative; z-index: 2; pointer-events: none; } .hd a, .hd button, .hd .pop { pointer-events: auto; } .pop { color: var(--lbl); } .pop .sec { color: var(--sec); }
  .hd { display: flex; align-items: center; gap: 10px; padding: 0 2px 4px 4px; }
  .rb { position: relative; width: 44px; height: 44px; border: 0; padding: 0; border-radius: 22px; background: var(--card); box-shadow: var(--sh); color: var(--lbl); display: grid; place-items: center; cursor: pointer; }
  .bg { position: absolute; top: -3px; right: -3px; min-width: 19px; height: 19px; border-radius: 10px; background: #D92D20; color: #fff; font-size: 12px; font-weight: 700; display: grid; place-items: center; }
  .od { position: absolute; top: 9px; right: 10px; width: 8px; height: 8px; border-radius: 4px; background: var(--orange); }
  .bl { position: relative; }
  .pop { position: absolute; right: 0; top: 52px; z-index: 30; width: min(330px, calc(100vw - 32px)); background: var(--popbg); border-radius: 24px; box-shadow: 0 12px 40px rgba(0, 0, 0, .3), inset 0 0 0 .5px var(--sep); padding: 14px; display: flex; flex-direction: column; gap: 9px; }
  .lb { display: flex; justify-content: space-between; padding: 6px 4px; font-size: 15px; } .lb b { color: var(--org-t); }
  .als { display: flex; flex-direction: column; gap: 8px; }
  .rooms { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .todo { display: flex; align-items: center; gap: 11px; font-size: 15px; border-top: .5px solid var(--sep); padding-top: 13px; } .ck { width: 19px; height: 19px; border-radius: 10px; border: 2px solid var(--org-t); }
  .tl { display: flex; align-items: center; gap: 7px; color: var(--sec); } .tl i { position: relative; width: 58px; height: 2px; background: #C4231C; } .tl i::before, .tl i::after { content: ''; position: absolute; top: -3px; width: 8px; height: 8px; border-radius: 4px; box-sizing: border-box; background: #C4231C; } .tl i::before { left: -1px; background: var(--cardsolid); border: 2px solid #C4231C; } .tl i::after { right: -1px; }
  .nx { display: flex; align-items: center; gap: 16px; } .nx > span { display: flex; flex-direction: column; gap: 1px; font-size: 14.500px; min-width: 0; } .nx b { font-size: 25px; font-weight: 700; letter-spacing: -.025em; line-height: 1.150; } .fd { font-size: 17px; font-weight: 600; }
  .mk { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; padding: 13px 16px; }
  .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .fh { display: flex; justify-content: center; padding: 8px 0 2px; }
  /* zone da toccare sul disegno: x, larghezza e altezza in unità del disegno */
  .ht { position: absolute; left: calc((var(--x) - var(--w) / 2) * var(--k) * 1px); width: calc(var(--w) * var(--k) * 1px); bottom: calc(var(--beam) + 8px); height: calc(var(--t) * var(--k) * 1px); border: 0; padding: 0; background: none; border-radius: 14px; cursor: pointer; z-index: 1; } .ht:focus-visible, .mb-at:focus-visible, .beam a:focus-visible { outline: 3px solid #fff; outline-offset: -2px; } .mb-at { z-index: 1; border-radius: 15px; }
  .beam { position: absolute; left: 0; right: 0; bottom: 0; height: var(--beam); display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); padding: 0 calc(6px + var(--safe-right)) 0 calc(6px + var(--safe-left)); background: linear-gradient(#5E4533, #493426); box-shadow: inset 0 2px #7B5C44; z-index: 1; } .beam a { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; color: #fff; min-width: 0; position: relative; } .beam a + a::before { content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 1px; background: rgba(255, 255, 255, .16); } .beam :global(svg) { color: #F1D9BC; } .beam b { font-size: 16px; font-weight: 700; line-height: 1.100; } .b1, .b2 { display: contents; } .su { font-size: 11px; color: #EAD9C7; line-height: 1.200; }
  .mk > span { display: flex; flex-direction: column; gap: 2px; font-size: 14px; } .mk b { font-size: 16px; font-weight: 600; }
  @media (min-width: 900px) {
   .ht { left: calc((var(--x) + 300 - var(--w) / 2) * var(--k) * 1px); }
   .beam { padding: 0 24px; } .beam a { align-items: flex-start; padding: 0 14px; gap: 2px; } .b1 { display: flex; align-items: center; gap: 7px; font-size: 13px; color: #EAD9C7; } .b2 { display: flex; align-items: baseline; gap: 10px; max-width: 100%; } .beam b { font-size: 19px; white-space: nowrap; } .beam small { font-size: 12px; font-weight: 500; margin-left: 3px; color: #EAD9C7; } .su { font-size: 12.500px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
   .mk { display: flex; flex-direction: column; justify-content: space-evenly !important; gap: 0; padding: 8px 16px; } .mk > .mr { flex-direction: row; align-items: center; gap: 10px; } .mn { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 7px; } .mn .sec:first-child { color: var(--lbl); font-weight: 600; font-size: 15px; } .mn small { font-size: 12.500px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .mr b { min-width: 66px; text-align: right; }
   .hp { padding: calc(max(var(--safe-top), env(titlebar-area-height, 0px)) + 22px) 36px 0; } .page { padding-top: 14px; }
    .als { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    .dc { display: grid; grid-template-columns: minmax(0, 1.75fr) minmax(0, 1fr); gap: 30px; }
    .col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
    .lo { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 12px; flex: 1; } .lo:has(> .col:empty) { grid-template-columns: 1fr; } .col:empty { display: none; } .lo .col > :global(.w) { flex: 1; justify-content: center; align-content: center; }
    .rooms { grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
  }
  @media (min-width: 900px) and (max-width: 1180px) { .beam { padding: 0 10px; } .beam a { padding: 0 10px; } .su { display: none; } .dc { grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 18px; } .rooms { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rooms > :global(:last-child:nth-child(odd)) { grid-column: 1 / -1; } .lo { grid-template-columns: 1fr; } .nx { gap: 12px; } }
</style>
