<script>
  import Icon from './Icon.svelte';
  import Fresh from './Fresh.svelte';
  import { ui } from '../lib/store.svelte.js';
  import { R, TABS, titleOf, back } from '../lib/router.svelte.js';
  let { title, subtitle = '', wide = false, live = true, aside, children } = $props();
  const label = titleOf(R.prev), tab = TABS.includes(R.page); // fissati all'apertura
</script>
<div class="page" class:narrow={!wide} class:wide>
  {#if !tab}<div class="navbar"><button class="back" onclick={back} aria-label="Indietro"><Icon n="chevL" s={24} sw={2.4} />{label}</button></div>{/if}
  <div class="th">
    <div><h1 class="title">{title}</h1>{#if subtitle}<div class="subtitle n">{subtitle}</div>{:else if live && !ui.wide}<Fresh />{/if}</div>
    {#if aside}<div>{@render aside()}</div>{/if}
  </div>
  {@render children()}
</div>
<style>
  .th { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; padding: 0 4px 4px; }
  @media (min-width: 900px) { .page.wide { max-width: 1280px; gap: 16px; } }
</style>
