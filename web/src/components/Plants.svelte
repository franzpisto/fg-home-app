<script>
  // Una scheda per pianta con tutti i suoi valori; il grafico sotto mostra quello toccato
  import E from '../lib/entities.js';
  import { fmt } from '../lib/format.js';
  import Icon from './Icon.svelte';
  import Water from './Water.svelte';
  import PlantIcon from './PlantIcon.svelte';
  import Sect from './Sect.svelte';
  import Chart from './Chart.svelte';
  let { list, flat = false } = $props();
  const vals = (p) => [
    { k: p.name + 'v', l: 'Acqua', icon: 'drop', id: p.soil, v: fmt(p.v, 0), u: '%', color: 'var(--green)', lo: 0, hi: 40, tone: p.st.t },
    ...(p.temp ? [{ k: p.name + 't', l: 'Terreno', icon: 'thermo', id: p.temp, v: fmt(p.tv, 1, '°'), cu: '°', d: 1, color: 'var(--orange)' }] : []),
    ...(p.ec ? [{ k: p.name + 'e', l: 'Nutrimento', icon: 'leaf', id: p.ec, v: fmt(p.ecv, 0), u: 'µS/cm', color: 'var(--pur)', lo: 0 }] : []),
  ].map((x) => ({ ...x, plant: p.name }));
  let sel = $state(null);
  const all = $derived(list.flatMap(vals)), cur = $derived(all.find((x) => x.k === sel) || all[0]);
</script>
<Sect icon="leaf" title="Piante" color="var(--grn-t)" />
<div class="pl" class:flat>{#each list as p (p.name)}
  <div class="w c"><div class="h"><span style="align-self:center;display:flex"><PlantIcon name={p.name} s={34} /></span><b>{p.name}</b><span style="color:{p.st.t}">{p.st.txt}</span>{#if p.bat !== null && p.bat < E.batteryLow}<small class="n">batteria {fmt(p.bat, 0, '%')}</small>{/if}</div>
    <div style="padding:2px 2px 4px"><Water v={p.v} big /></div>
    <div class="g n">{#each vals(p) as x (x.k)}<button class:on={cur.k === x.k} aria-pressed={cur.k === x.k} onclick={() => (sel = x.k)}><span class="sec l"><Icon n={x.icon} s={15} />{x.l}</span><span class="v" style={x.tone ? `color:${x.tone}` : ''}>{x.v}{#if x.u}<small class="sec">{x.u}</small>{/if}</span></button>{/each}</div></div>
{/each}</div>
<Chart id={cur.id} name="{cur.plant}, {cur.l.toLowerCase()}" unit={cur.cu ?? cur.u} d={cur.d ?? 0} color={cur.color} lo={cur.lo ?? null} hi={cur.hi ?? null} />
<style>
  .pl { display: flex; flex-direction: column; gap: 12px; } .pl > div { min-width: 0; } .flat { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
  .c .g { margin-top: auto; }
  .c { padding: 14px; gap: 10px; } .h { display: flex; align-items: baseline; gap: 9px; font-size: 14px; font-weight: 600; padding: 0 2px; } .h b { font-size: 17px; flex: 1; } .h small { color: var(--org-t); font-size: 13px; }
  .g { display: grid; grid-template-columns: repeat(auto-fit, minmax(88px, 1fr)); gap: 8px; } button { border: 0; border-radius: 14px; background: var(--fill); padding: 10px; text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 3px; min-width: 0; } .on { box-shadow: inset 0 0 0 2px var(--link); }
  .l { display: flex; align-items: center; gap: 4px; font-size: 13px; } .v { font-size: 20px; font-weight: 600; letter-spacing: -.02em; white-space: nowrap; } .v small { font-size: 12px; font-weight: 500; margin-left: 3px; letter-spacing: 0; }
</style>
