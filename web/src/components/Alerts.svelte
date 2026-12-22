<script>
  import { S, refreshAll } from '../lib/store.svelte.js';
  import Chev from './Chev.svelte';
  import Icon from './Icon.svelte';
  let { list } = $props();
</script>
{#snippet body(a)}<span class="ic"><Icon n={a.icon} s={22} sw={1.9} /></span><span class="t">{a.title}</span>{/snippet}
{#each list as a (a.id)}
  {#if a.retry}<button class="al {a.tone}" onclick={refreshAll} disabled={S.refreshing}>{@render body(a)}<b>{S.refreshing ? 'Provo…' : 'Riprova'}</b></button>
  {:else}<a class="al tap {a.tone}" href={a.href}>{@render body(a)}<span class="v n">{a.val}</span><Chev /></a>{/if}
{/each}
<style>
  .al { display: flex; align-items: center; gap: 12px; border: 0; border-radius: 20px; padding: 13px 16px; font-size: 16px; text-align: left; width: 100%; cursor: pointer; }
  .red { background: var(--chipr); --c: var(--red-t); } .orange { background: var(--chip); --c: var(--org-t); }
  .ic, b { color: var(--c); display: flex; } b { font-weight: 600; }
  .t { flex: 1; font-weight: 600; min-width: 0; } .v { color: var(--sec); font-size: 15px; }
</style>
