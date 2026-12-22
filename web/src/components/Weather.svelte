<script>
  // Le misure della stazione, toccandone una si apre il grafico (temperatura e paesaggio sono nello sfondo)
  import Icon from './Icon.svelte';
  let { items = [], sel = null, pick = () => {} } = $props();
</script>
<div class="full n">
  <div class="g">{#each items as i (i.k)}<button class="v" class:on={sel === i.k} aria-pressed={sel === i.k} aria-label="{i.name} {i.v} {i.u || ''}: mostra il grafico" onclick={() => pick(i.k)}><span class="l"><span style="color:{i.ic};display:flex"><Icon n={i.icon} s={17} /></span>{i.name}</span><b>{i.v}{#if i.u}<small>{i.u}</small>{/if}</b><span class="s">{i.sub}</span></button>{/each}</div></div>
<style>
  .full { border-radius: 22px; overflow: hidden; box-shadow: var(--sh); } button { font: inherit; border: 0; padding: 0; cursor: pointer; text-align: left; }
  .g { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1px; background: var(--sep); }
  .v { background: var(--cardsolid); color: var(--lbl); padding: 12px 6px 12px 14px; display: flex; flex-direction: column; gap: 2px; min-width: 0; } .v.on { background: color-mix(in srgb, var(--link) 14%, var(--cardsolid)); }
  .l { display: flex; align-items: center; gap: 5px; font-size: 14px; color: var(--sec); } .v b { font-size: 23px; font-weight: 600; letter-spacing: -.025em; white-space: nowrap; } small { font-size: 13px; font-weight: 500; margin-left: 3px; letter-spacing: 0; color: var(--sec); } .s { font-size: 13.500px; color: var(--sec); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-height: 1.200em; }
  @media (min-width: 900px) { .g { grid-template-columns: repeat(6, minmax(0, 1fr)); } .v { padding: 14px 18px; } .v b { font-size: 26px; } }
</style>
