<script>
  import { slide } from 'svelte/transition';
  import { S, loadTodo, completeTodo } from '../lib/store.svelte.js';
  import { dueLabel } from '../lib/when.js';
  import { hhmm } from '../lib/format.js';
  import Icon from './Icon.svelte';

  loadTodo();
  let done = $state({});
  const key = (it) => it.list_entity + '|' + it.uid;
  const groups = $derived.by(() => {
    const items = S.todo?.items || [], out = [];
    for (const l of S.todo?.lists || []) { const its = items.filter((i) => i.list_entity === l.entity_id); if (its.length) out.push({ name: l.name, id: l.entity_id, items: its }); }
    return out;
  });
  const total = $derived(S.todo?.items.length ?? 0);

  function tick(it) {
    if (done[key(it)]) return;
    done[key(it)] = true;
    setTimeout(() => completeTodo(it), 450);
  }
</script>

  {#if S.todo?.enabled === false}
    <div class="w sec" style="line-height:1.4">Nessuna sorgente di promemoria collegata.</div>
  {:else if S.todo === null}
    <div class="w sec">{S.todoErr ? 'Promemoria non disponibili al momento.' : 'caricamento…'}</div>
  {:else if !groups.length}
    <div class="w sec" style="text-align:center;padding:28px 16px">Tutto fatto, nessun promemoria aperto.</div>
  {:else}
    <div class="gs">{#each groups as g (g.id)}
      <div class="g1">
        <div class="cap" style="padding:0 6px 6px">{g.name}</div>
        <div class="w" style="padding:2px 16px;gap:0">
          {#each g.items as it, i (key(it))}
            <div transition:slide={{ duration: 220 }}>
              {#if i}<div class="sep" style="margin-left:38px"></div>{/if}
              <div class="row" style="padding:11px 0;gap:12px;align-items:flex-start">
                {#if S.todo.source === 'apple'}<span class="chk ro" class:od={it.overdue}></span>{:else}<button class="chk" class:on={done[key(it)]} class:od={it.overdue} aria-label="Completa: {it.summary}" onclick={() => tick(it)}><Icon n="check" s={13} sw={3} /></button>{/if}
                <div style="min-width:0;flex:1;transition:opacity .3s;opacity:{done[key(it)] ? .45 : 1}">
                  <div style="font-size:16px;line-height:1.25;{done[key(it)] ? 'text-decoration:line-through' : ''}">{it.summary}</div>
                  {#if it.due}<div style="font-size:12.5px;margin-top:1px;color:{it.overdue ? 'var(--red-t)' : 'var(--sec)'};{it.overdue ? 'font-weight:600' : ''}">{it.overdue ? 'Scaduto · ' : ''}{dueLabel(it.due)}</div>{/if}
                  {#if it.description}<div class="sec" style="font-size:12.5px;margin-top:1px">{it.description}</div>{/if}
                </div>
              </div>
            </div>
          {/each}
        </div>
      </div>
    {/each}</div>
  {/if}

<style>
  .gs { display: flex; flex-direction: column; gap: 12px; } @media (min-width: 900px) { .gs { display: block; columns: 3 300px; column-gap: 16px; margin: 0 -6px; } .g1 { break-inside: avoid; padding: 0 6px 16px; } }
  .chk { width: 24px; height: 24px; border-radius: 12px; border: 1.6px solid var(--ter); background: transparent; color: transparent; padding: 0; margin-top: 1px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: background .2s, border-color .2s, color .2s, transform .15s; }
  .ro { cursor: default; }
  .chk:active { transform: scale(.9); }
  .chk.od { border-color: var(--red); }
  .chk.on { background: var(--blue); border-color: var(--blue); color: #fff; }
</style>
