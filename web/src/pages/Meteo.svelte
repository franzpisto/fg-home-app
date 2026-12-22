<script>
  import E from '../lib/entities.js';
  import { S, ui, loadMeteoHist } from '../lib/store.svelte.js';
  import { meteo, meteoExtra } from '../lib/derive.js';
  import { fmt, hhmm, cardinal, uvLabel } from '../lib/format.js';
  import Fresh from '../components/Fresh.svelte';
  import Icon from '../components/Icon.svelte';
  import Sect from '../components/Sect.svelte';
  import Weather from '../components/Weather.svelte';
  import Forecast from '../components/Forecast.svelte';
  import Chart from '../components/Chart.svelte';
  import Sky from '../components/Sky.svelte';
  loadMeteoHist();
  const m = $derived(meteo()), x = $derived(meteoExtra()), o = E.out;
  const mm = (v) => fmt(v, 1).replace('.0', '');
  const items = $derived([
    { k: 't', name: 'Temperatura', hidden: true, id: o.temp, d: 1, u: '°', color: 'var(--orange)' }, // il valore è già nel paesaggio in alto
    { k: 'h', ic: 'var(--link)', name: 'Umidità', icon: 'drop', id: o.hum, v: fmt(x.hum, 0), u: '%', sub: `rugiada ${fmt(m.dew, 1, '°')}` },
    { k: 'r', ic: 'var(--link)', name: 'Pioggia', title: 'Intensità della pioggia', icon: 'rain', id: o.rate, bars: true, lo: 0, d: 1, cu: 'mm/h', v: mm(m.rain), u: 'mm', sub: x.rate > 0 ? `ora ${mm(x.rate)} mm/h` : 'oggi' },
    { k: 'w', ic: 'var(--grn-t)', name: 'Vento', icon: 'wind', id: o.wind, lo: 0, color: 'var(--green)', v: fmt(m.wind, 0), u: 'km/h', sub: `${cardinal(m.dir)}, raff. ${fmt(m.gustMax, 0)}` },
    { k: 'p', ic: 'var(--pur)', name: 'Pressione', icon: 'gauge', id: o.press, color: 'var(--green)', v: fmt(m.press, 0), u: 'hPa', sub: m.pDelta === null ? '' : m.pDelta < -0.5 ? 'in calo' : m.pDelta > 0.5 ? 'in salita' : 'stabile' },
    { k: 's', ic: 'var(--org-t)', name: 'Sole', icon: 'sun', id: o.solar, color: 'var(--orange)', lo: 0, v: fmt(x.solar, 0), u: 'W/m²', sub: x.energy === null ? '' : `${fmt(x.energy, 1)} kWh/m²` },
    { k: 'u', ic: 'var(--org-t)', name: 'UV', title: 'Raggi UV', icon: 'sun', id: o.uv, color: 'var(--pur)', lo: 0, hi: 3, cu: '', v: fmt(x.uv, 0), sub: uvLabel(x.uv) },
  ]);
  let sel = $state(S.pick); S.pick = null; // grafico chiuso finché non si tocca un dato (sul Mac parte dalla temperatura)
  const cur = $derived(items.find((i) => i.k === (sel ?? (ui.wide ? 't' : null))));
  const pick = (k) => { sel = sel === k && !ui.wide ? null : k; };
</script>
{#snippet chart()}{#if cur}<Chart id={cur.id} name={cur.title || cur.name} unit={cur.cu ?? cur.u ?? ''} d={cur.d ?? 0} color={cur.color} lo={cur.lo ?? null} hi={cur.hi ?? null} bars={cur.bars} />{/if}{/snippet}
{#snippet giorni()}<Sect icon="calendar" title="Prossimi giorni" color="var(--org-t)" /><Forecast part="giorni" />{/snippet}
{#snippet storico()}<a class="w tap hs" href="#/storico"><span style="color:var(--link);display:flex"><Icon n="chart" s={21} /></span><span style="flex:1">Tutto lo storico</span><span class="ter" style="display:flex"><Icon n="chevR" s={14} sw={2.4} /></span></a>{/snippet}
<div class="vista"><button class="vgo" aria-pressed={cur?.k === 't'} aria-label="Temperatura {fmt(m.t, 1)} gradi, {m.sky}: mostra il grafico" onclick={() => pick('t')}></button><div class="hp"><h1 class="title">Meteo</h1>{#if !ui.wide}<Fresh />{/if}</div></div>
<div class="vsheet"><div class="page mp">
  <Weather items={items.filter((i) => !i.hidden)} sel={cur?.k} {pick} />
  {#if !cur}<span class="sec hint">Tocca un dato, o il cielo, per vedere il grafico</span>{/if}
  <div class="a"><div class="col">{#if ui.wide}<Sect icon="chart" title="La tua stazione" color="var(--grn-t)" />{/if}{@render chart()}{#if ui.wide}{@render storico()}{/if}{#if !ui.wide}<Sect icon="cloud" title="Prossime ore" color="var(--link)" /><Forecast part="ore" />{/if}</div>
    <div class="col">{@render giorni()}</div></div>
  {#if ui.wide}<Sect icon="cloud" title="Prossime ore" color="var(--link)" /><Forecast part="ore" />{/if}
  <Sect icon="moon" title="Cielo e aria" color="var(--pur)" /><Sky />
  {#if !ui.wide}{@render storico()}{/if}
  <div class="sec" style="font-size:13px;padding:0 6px">{#if S.forecast?.source === 'MeteoSvizzera'}Previsioni: MeteoSvizzera{#if S.forecast.run}, dati delle {hhmm(S.forecast.run)}{/if}. Aria: Open-Meteo, CAMS.{:else}Previsioni e aria: Open-Meteo, CAMS.{/if} Misure: la tua stazione.</div>
</div></div>
<style>
  .mp { width: 100%; max-width: 1280px; padding-top: 10px; } .hp { position: relative; pointer-events: none; padding: calc(var(--safe-top) + 14px) calc(20px + var(--safe-right)) 0 calc(20px + var(--safe-left)); }
  @media (min-width: 900px) { .hp { padding: calc(max(var(--safe-top), env(titlebar-area-height, 0px)) + 22px) 40px 0; } .mp { padding-top: 14px; } }
  .a, .col { display: flex; flex-direction: column; gap: 10px; min-width: 0; } .hint { text-align: center; font-size: 14px; } .hs { flex-direction: row; align-items: center; gap: 12px; font-size: 16px; }
  @media (min-width: 900px) { .a { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; } .a .col:last-child > :global(.w) { flex: 1; justify-content: space-around; } }
</style>
