<script>
  // Livello dell'acqua nel terreno: la tacca segna la soglia sotto cui annaffiare
  import { plantStatus } from '../lib/derive.js';
  import { fmt } from '../lib/format.js';
  let { v, big = false } = $props();
  const MAX = 70, MIN = 20; // barra piena = troppa acqua
  const w = $derived(v === null ? 0 : Math.max(3, Math.min(100, (v / MAX) * 100)));
  const c = $derived(plantStatus(v).c);
</script>
<span class="wt" class:big role="img" aria-label="Acqua nel terreno {fmt(v, 0, '%')}, da annaffiare sotto il {MIN}%"><span class="b"><i style="width:{w}%;background:{c}"></i></span><em style="left:{(MIN / MAX) * 100}%"></em>
  {#if big}<span class="lb sec" aria-hidden="true"><small></small><small style="position:absolute;left:{(MIN / MAX) * 100}%;transform:translateX(-50%)">annaffia sotto {MIN}%</small><small>troppa</small></span>{/if}</span>
<style>
  .wt { position: relative; display: block; } .b { display: block; height: 8px; border-radius: 4px; background: var(--fill); overflow: hidden; } i { display: block; height: 100%; border-radius: 4px; transition: width .4s; } em { position: absolute; top: -2px; width: 2px; height: 12px; border-radius: 1px; background: var(--lbl); opacity: .55; }
  .big .b { height: 16px; border-radius: 8px; } .big i { border-radius: 8px; } .big em { height: 20px; } .lb { position: relative; display: flex; justify-content: space-between; margin-top: 6px; } small { font-size: 13px; }
</style>
