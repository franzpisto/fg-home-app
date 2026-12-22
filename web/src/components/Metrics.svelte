<script>
  // Valori da toccare + un solo grafico che mostra quello scelto
  import Icon from './Icon.svelte';
  import Chart from './Chart.svelte';
  let { items, sel = $bindable(null), cols = 4 } = $props();
  const cur = $derived(items.find((i) => i.k === sel) || items[0]);
</script>
<div class="mx">
  <div class="g" style="--c:{cols}">
    {#each items.filter((i) => !i.hidden) as i (i.k)}
      <button class="w tap m n" class:on={cur.k === i.k} aria-pressed={cur.k === i.k} onclick={() => (sel = i.k)}>
        <span class="l sec"><span style="display:flex;color:{i.ic || 'inherit'}"><Icon n={i.icon} s={18} /></span>{i.name}</span><span class="v" style={i.vc ? `color:${i.vc}` : ''}>{i.v}{#if i.u}<small>{i.u}</small>{/if}</span>{#if i.sub}<span class="s sec">{i.sub}</span>{/if}
      </button>
    {/each}
  </div>
  <Chart id={cur.id} name={cur.title || cur.name} unit={cur.cu ?? cur.u ?? '°'} d={cur.d ?? 0} color={cur.color} lo={cur.lo ?? null} hi={cur.hi ?? null} bars={cur.bars} />
</div>
<style>
  .mx { display: flex; flex-direction: column; gap: 10px; } .g { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .m { border: 0; text-align: left; padding: 14px; gap: 0; border-radius: 22px; cursor: pointer; } .m.on { box-shadow: inset 0 0 0 2px var(--link); }
  .l { display: flex; align-items: center; gap: 7px; font-size: 14px; } .v { margin-top: 6px; font-size: 24px; font-weight: 600; letter-spacing: -.02em; }
  small { font-size: 15px; font-weight: 500; color: var(--sec); letter-spacing: 0; margin-left: 4px; } .s { font-size: 14px; }
  @media (min-width: 900px) { .g { grid-template-columns: repeat(var(--c), minmax(0, 1fr)); gap: 12px; } }
</style>
