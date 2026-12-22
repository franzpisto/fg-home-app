<script>
  // Menu: capsula di vetro sospesa + pulsante aggiorna (telefono), barra laterale (schermo largo)
  import { S, ui, refreshAll } from '../lib/store.svelte.js';
  import { R, tabOf } from '../lib/router.svelte.js';
  import Icon from './Icon.svelte';
  import Fresh from './Fresh.svelte';
  const F = {
    home: 'M12.7 3.3a1 1 0 0 0-1.4 0l-8 7.3A1 1 0 0 0 3 11.3V19a2 2 0 0 0 2 2h3.5v-5.5a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5V21H19a2 2 0 0 0 2-2v-7.7a1 1 0 0 0-.3-.7z',
    cloud: 'M7 19a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 11.5 1.26A3.9 3.9 0 0 1 17.5 19z',
    server: 'M6 4h12a2.5 2.5 0 0 1 2.5 2.5v2A2.500 2.500 0 0 1 18 11H6a2.500 2.500 0 0 1-2.500-2.500v-2A2.500 2.500 0 0 1 6 4zm1.500 2.400a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200zM6 13h12a2.500 2.500 0 0 1 2.500 2.500v2A2.500 2.500 0 0 1 18 20H6a2.500 2.500 0 0 1-2.500-2.500v-2A2.500 2.500 0 0 1 6 13zm1.500 2.400a1.100 1.100 0 1 0 0 2.200 1.100 1.100 0 0 0 0-2.200z',
  };
  const items = [['', 'Casa', 'home'], ['meteo', 'Meteo', 'cloud'], ['sistema', 'Sistema', 'server']];
  const cur = $derived(tabOf(R.page));
  const top = (id) => { if (R.page === id) document.querySelector(id ? '.layer.detail' : '.layer.home')?.scrollTo({ top: 0, behavior: 'smooth' }); };
</script>

{#snippet links(z)}
  {#each items as [id, label, ic] (id)}
    <a href="#/{id}" class="it" aria-current={cur === id ? 'page' : undefined} onclick={() => top(id)}>
      <svg width={z} height={z} viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd" aria-hidden="true"><path d={F[ic]} /></svg><span>{label}</span>
    </a>
  {/each}
{/snippet}

{#if ui.wide}
  <nav class="side" aria-label="Menu">
    <div class="brand"><img src="/icons/fg-icon-192.png" alt="" width="34" height="34" />F&amp;G Home</div>
    {@render links(21)}
    <div class="foot">
      <span style="padding-left:12px"><Fresh /></span>
      <button class="upd" onclick={refreshAll} disabled={S.refreshing}><span class="ri" class:spin={S.refreshing}><Icon n="refresh" s={19} /></span>Aggiorna</button>
    </div>
  </nav>
{:else}
  <div class="dock">
    <nav class="caps glass" aria-label="Menu">{@render links(24)}</nav>
    <button class="rf glass" onclick={refreshAll} disabled={S.refreshing} aria-label="Aggiorna tutti i dati"><span class="ri" class:spin={S.refreshing}><Icon n="refresh" s={25} /></span></button>
  </div>
{/if}

<style>
  .dock { position: fixed; z-index: 20; left: calc(14px + var(--safe-left)); right: calc(14px + var(--safe-right)); bottom: max(calc(var(--safe-bottom) - 6px), 14px); height: 64px; display: flex; gap: 12px; max-width: 460px; margin: 0 auto; }
  .glass { background: var(--glass); -webkit-backdrop-filter: blur(22px) saturate(1.8); backdrop-filter: blur(22px) saturate(1.8); box-shadow: inset 0 1px 0 var(--glass-hi), inset 0 0 0 .5px var(--glass-edge), 0 8px 28px rgba(0, 0, 0, .18), 0 1px 3px rgba(0, 0, 0, .08); }
  .caps { flex: 1; padding: 6px; border-radius: 32px; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .caps .it { border-radius: 26px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-size: 11px; font-weight: 600; color: var(--sec); transition: background .2s, color .2s; }
  .caps .it[aria-current] { color: var(--link); background: var(--pill); }
  .it:active, .rf:active { transform: scale(.96); }
  .rf { width: 64px; border: 0; padding: 0; border-radius: 32px; color: var(--link); display: grid; place-items: center; cursor: pointer; }
  .ri { display: flex; }
  .spin { animation: s .8s linear infinite; }
  @keyframes s { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 3s; } }
  .side { position: absolute; inset: 0 auto 0 0; width: 236px; padding: calc(var(--safe-top) + 26px) 16px 22px; border-right: .5px solid var(--sep); display: flex; flex-direction: column; gap: 3px; }
  @media (display-mode: standalone) { .side { padding-top: calc(max(var(--safe-top), env(titlebar-area-height, 0px)) + 58px); } }
  .brand { display: flex; align-items: center; gap: 10px; font-size: 21px; font-weight: 700; letter-spacing: -.02em; margin: 0 0 20px 8px; }
  .brand img { border-radius: 9px; }
  .side .it { display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 11px; font-size: 16px; font-weight: 500; color: var(--sec); }
  .side .it:hover { background: var(--fill); }
  .side .it[aria-current] { background: var(--cardsolid); color: var(--lbl); box-shadow: var(--sh); font-weight: 600; }
  .side .it[aria-current] svg { color: var(--link); }
  .foot { margin-top: auto; display: flex; flex-direction: column; gap: 12px; }
  .upd { display: flex; align-items: center; justify-content: center; gap: 9px; border: 0; border-radius: 13px; padding: 12px; background: var(--cardsolid); box-shadow: var(--sh); color: var(--link); font-size: 15px; font-weight: 600; cursor: pointer; }
</style>
