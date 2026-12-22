<script>
  import { R } from '../lib/router.svelte.js';
  import { ui } from '../lib/store.svelte.js';
  import { rooms } from '../lib/derive.js';
  import { fmt } from '../lib/format.js';
  import Machine from '../components/Machine.svelte';
  import Icon from '../components/Icon.svelte';
  import Detail from '../components/Detail.svelte';
  import Metrics from '../components/Metrics.svelte';
  import Plants from '../components/Plants.svelte';
  import Device from '../components/Device.svelte';
  import CameraTile from '../components/CameraTile.svelte';
  const id = R.page.slice(7); // fissata all'apertura
  const r = $derived(rooms().find((x) => x.id === id));
  const items = $derived(!r?.src ? [] : [
    { k: 't', name: 'Temperatura', icon: 'thermo', id: r.src.temp, color: 'var(--orange)', d: 1, cu: '°', v: fmt(r.temp, 1, '°') },
    { k: 'h', name: 'Umidità', icon: 'drop', id: r.src.hum, v: fmt(r.hum, 0), u: '%' },
    ...(r.src.co2 ? [{ k: 'c', name: 'Aria (CO₂)', icon: 'wind', id: r.src.co2, color: r.co2High ? 'var(--orange)' : 'var(--green)', v: fmt(r.co2, 0), u: 'ppm', sub: r.co2 > 1000 ? 'viziata: apri la finestra' : r.co2 > 800 ? 'discreta' : 'buona' }] : []),
    ...(r.src.noise ? [{ k: 'n', name: 'Rumore', icon: 'sound', id: r.src.noise, color: 'var(--pur)', v: fmt(r.noise, 0), u: 'dB' }] : []),
  ]);
  const dev = $derived((r?.devices || []).filter((d) => d.kind !== 'camera'));
</script>
<Detail title={r?.name || 'Stanza'} wide>
  <div class="s2" class:eq={!!r?.plants.length}><div class="l" class:none={!r?.devices?.length && !r?.robot}>
  {#if dev.length}<div class="w" style="padding:3px 16px;gap:0">{#each dev as d, i (d.id)}{#if i}<div class="sep"></div>{/if}<div style="padding:10px 0"><Device {d} full /></div>{/each}</div>{/if}
  {#each (r?.devices || []).filter((d) => d.kind === 'camera') as c (c.id)}<CameraTile id={c.id} name={c.name} />{/each}
  {#if r?.robot}<a class="w tap" style="flex-direction:row;align-items:center;gap:14px;padding:13px 16px" href="#/robot"><Machine kind="robot" ok={!r.robot.bad} w={58} /><span style="flex:1"><b style="font-size:17px;font-weight:600;display:block">{r.robot.name}</b><span class="sec n" style="font-size:14px">{r.robot.txt}{r.robot.bat !== null ? `, batteria ${fmt(r.robot.bat, 0, '%')}` : ''}</span></span><span class="ter" style="display:flex"><Icon n="chevR" s={14} sw={2.4} /></span></a>{/if}
  </div>
  <div class="l">{#if items.length}<Metrics {items} cols={items.length} />{/if}</div>{#if r?.plants.length}<div class="l"><Plants list={r.plants} flat={ui.wide} /></div>{/if}</div>
</Detail>
<style>
  .s2, .l { display: flex; flex-direction: column; gap: 12px; min-width: 0; } .none { display: none; }
  @media (min-width: 900px) { .s2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr); gap: 16px; align-items: start; } .s2.eq { grid-template-columns: repeat(2, minmax(0, 1fr)); } .s2 .l:only-child { grid-column: 1 / -1; } }
</style>
