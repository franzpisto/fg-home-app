<script>
  // Una stanza = una tile con tutto quello che c'è dentro
  import { act } from '../lib/store.svelte.js';
  import { fmt } from '../lib/format.js';
  import Chev from './Chev.svelte';
  import Icon from './Icon.svelte';
  import Water from './Water.svelte';
  import PlantIcon from './PlantIcon.svelte';
  import Device from './Device.svelte';
  let { r, full = false } = $props();
  const lights = $derived(r.devices.filter((d) => d.kind === 'light'));
  const rest = $derived(r.devices.filter((d) => d.kind === 'plug'));
  const cams = $derived(r.devices.filter((d) => d.kind === 'camera').length);
  const on = $derived(lights.filter((l) => l.on).length);
  // più luci: un interruttore solo, il dettaglio è nella pagina della stanza
  const allLights = () => { const t = on > 0; for (const l of lights) if (!l.unavailable && l.on === t) act(l.id); };
  const air = $derived(r.co2 === null ? null : r.co2 > 1000 ? ['aria viziata', 'var(--org-t)'] : r.co2 > 800 ? ['aria discreta', 'var(--sec)'] : ['aria buona', 'var(--grn-t)']);
</script>
<div class="w rt" class:full class:split={full && r.plants.length}>
  <a class="top" href="#/stanza-{r.id}" aria-label="Apri {r.name}">
    <span class="nm"><span class="ic"><Icon n={r.icon} s={20} /></span>{r.name}{#if cams}<span class="sec" style="display:flex;margin-left:auto"><Icon n="camera" s={17} /></span>{/if}<span style="margin-left:{cams ? 0 : 'auto'}"><Chev /></span></span>
    {#if r.src}<span class="v n">{fmt(r.temp, 1, '°')}</span>
      <span class="s n sec">{fmt(r.hum, 0, '%')}{#if air}{' · '}<span style="color:{air[1]}">{air[0]}</span>{/if}</span>{/if}
  </a>
  {#if lights.length || rest.length || r.robot}
    <div class="dv">
      {#if lights.length === 1}<Device d={lights[0]} />{:else if lights.length}<Device d={{ kind: 'light', name: on ? `${on} di ${lights.length} accese` : `${lights.length} spente`, on: on > 0 }} toggle={allLights} />{/if}
      {#each rest as d (d.id)}<Device {d} />{/each}
      {#if r.robot}<a class="rb" class:on={r.robot.on} class:bad={r.robot.bad} href="#/robot" title="{r.robot.name}: {r.robot.txt}" aria-label="{r.robot.name}, {r.robot.txt}: apri"><Icon n="robot" s={26} sw={1.8} /></a>{/if}
    </div>
  {/if}
  {#if r.plants.length}
    <a class="pl n" href="#/stanza-loggia" aria-label="Piante della loggia">
      {#each r.plants as p (p.name)}<span class="p"><PlantIcon name={p.name} s={31} /><span class="pn"><span class="pr">{p.name}<b style="color:{p.st.t}">{fmt(p.v, 0, '%')}</b></span><Water v={p.v} /></span></span>{/each}
    </a>
  {/if}
</div>
<style>
  .rt { border-radius: 22px; padding: 14px; gap: 0; }
  .full { grid-column: 1 / -1; }
  .top { display: block; }
  .nm { display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; } .ic { color: var(--link); display: flex; }
  .v { display: block; margin-top: 7px; font-size: 30px; font-weight: 600; letter-spacing: -.03em; line-height: 1.1; }
  .s { display: block; margin-top: 3px; font-size: 14px; }
  .dv, .pl { border-top: .5px solid var(--sep); margin-top: 11px; padding-top: 11px; display: flex; flex-direction: column; gap: 9px; }
  .dv { flex-direction: row; flex-wrap: wrap; gap: 7px; } .rb { width: 44px; height: 44px; border-radius: 15px; background: var(--fill); color: var(--sec); display: grid; place-items: center; } .rb.on { background: #0A6CDB; color: #fff; } .rb.bad { background: var(--orange); color: #241600; }
  .p { display: flex; align-items: center; gap: 9px; font-size: 15px; } .pn { flex: 1; min-width: 0; } .pr { display: flex; justify-content: space-between; gap: 6px; white-space: nowrap; letter-spacing: -.01em; margin-bottom: 5px; } .p b { font-weight: 600; }
  .split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 14px; align-items: center; }
  .split .pl { border-top: 0; border-left: .5px solid var(--sep); margin: 0; padding: 6px 0 6px 16px; gap: 13px; }
</style>
