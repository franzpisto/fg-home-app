<script>
  import { onMount } from 'svelte';
  import { S, MOCK, demo, refreshAll, loadTodo, loadSettings, saveSettings } from '../lib/store.svelte.js';
  import { P, pushInit, enablePush, disablePush, testPush, standalone } from '../lib/push.svelte.js';
  import { sunTimes } from '../lib/format.js';
  import Detail from '../components/Detail.svelte';
  import Icon from '../components/Icon.svelte';

  const installed = standalone();
  onMount(() => { pushInit(); loadSettings(); loadTodo(); });
  const lists = $derived(S.todo?.lists || []);
  const enabled = (id) => !S.settings.todoLists || S.settings.todoLists.includes(id);
  function toggleList(id) {
    const cur = S.settings.todoLists ?? lists.map((l) => l.entity_id);
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    saveSettings({ todoLists: next.length === lists.length ? null : next });
  }
  const state = $derived(!P.supported ? 'unsupported' : P.permission === 'denied' ? 'denied' : P.subscribed ? 'on' : 'off');
  let sc = $state({ offline: demo.offline, dry: demo.dry, rain: demo.rain, calm: demo.calm, nonet: demo.nonet });
  // istanti di oggi per provare il paesaggio, rispetto ad alba e tramonto veri
  const { rise, set } = sunTimes(), sky = $derived(S.demoSky?.[3] || 'Adesso');
  const SKIES = { Adesso: null, Alba: [rise + 5 * 60e3, 'Sereno', false], Giorno: [(rise + set) / 2, 'Soleggiato', false], Tramonto: [set - 5 * 60e3, 'Sereno', false], Notte: [set + 4 * 3600e3, 'Sereno', false], Pioggia: [(rise + set) / 2, 'Pioggia', true], Neve: [(rise + set) / 2, 'Neve', false], Nebbia: [(rise + set) / 2, 'Nebbia', false] };
</script>

<Detail title="Impostazioni" live={false}>
  {#if MOCK}
    <div class="w" style="gap:0">
      <div class="wh" style="color:var(--org-t)"><Icon n="alert" s={16} /><span>Prova degli scenari (solo demo)</span></div>
      {#each [['calm', 'Tutto a posto'], ['dry', 'Rosmarino a secco'], ['nonet', 'Internet giù'], ['offline', 'Server non raggiungibile'], ['rain', 'Pioggia in corso']] as [k, l], i}
        {#if i}<div class="sep"></div>{/if}
        <div class="row" style="justify-content:space-between;height:46px;font-size:15px"><span>{l}</span><button class="sw" class:on={sc[k]} aria-pressed={sc[k]} aria-label={l} onclick={() => { sc[k] = demo[k] = !demo[k]; refreshAll(); }}></button></div>
      {/each}
      <div class="sep"></div><div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;padding:12px 0 2px">{#each Object.entries(SKIES) as [k, v]}<button aria-pressed={sky === k} style="border:0;border-radius:12px;padding:10px 2px;font-size:14px;font-weight:600;cursor:pointer;background:{sky === k ? 'var(--link)' : 'var(--fill)'};color:{sky === k ? '#fff' : 'var(--lbl)'}" onclick={() => (S.demoSky = v && [...v, k])}>{k}</button>{/each}</div>
    </div>
  {/if}
  <div class="w" style="gap:0">
    <div class="wh" style="color:var(--blue)"><Icon n="bell" s={16} /><span>Notifiche</span><span class="sp"></span>
      <span class="meta">{state === 'on' ? 'attive' : state === 'off' ? 'non attive' : state === 'denied' ? 'bloccate' : 'non disponibili'}</span></div>
    <div style="margin-top:12px;display:flex;flex-direction:column;gap:10px">
      {#if state === 'on'}<div style="font-size:14px;font-weight:600;color:var(--grn-t)">Attive su questo dispositivo</div>{/if}
      {#if state === 'off'}
        <div class="sec" style="font-size:13.5px;line-height:1.4">Ricevi un avviso quando le piante hanno sete, la CO₂ è alta o il backup di Home Assistant non funziona.</div>
        <button class="btn" disabled={P.busy} onclick={enablePush}>Attiva notifiche</button>
      {:else if state === 'on'}
        <button class="btn" disabled={P.busy} onclick={testPush}>Invia notifica di prova</button>
        <button class="btn alt" disabled={P.busy} onclick={disablePush}>Disattiva notifiche</button>
      {:else if state === 'denied'}
        <div class="sec" style="font-size:13.5px;line-height:1.4"><b>Bloccate dal sistema.</b> Riattivale da Impostazioni di Sistema › Notifiche › F&amp;G Home (su iPhone: Impostazioni › Notifiche › F&amp;G Home), poi riapri l'app.</div>
      {:else}
        <div class="sec" style="font-size:13.5px;line-height:1.4">{MOCK ? 'Non disponibili in modalità demo (?mock=1).' : installed ? 'Questo browser non supporta le notifiche push.' : 'Per attivare le notifiche aggiungi prima l\'app alla schermata Home (vedi sotto), poi riaprila da lì.'}</div>
      {/if}
      {#if P.error}<div style="color:var(--red-t);font-size:13px">{P.error}</div>{/if}
    </div>
  </div>

  <div class="w" style="gap:0">
    <div class="wh" style="color:var(--orange)"><Icon n="calendar" s={16} /><span>Agenda e promemoria</span></div>
    <div class="row" style="justify-content:space-between;height:48px;font-size:15px;margin-top:4px"><span>Avviso prima degli eventi</span>
      <button class="sw" class:on={S.settings.eventReminders} aria-pressed={S.settings.eventReminders} aria-label="Avviso prima degli eventi" onclick={() => saveSettings({ eventReminders: !S.settings.eventReminders })}></button></div>
    <div class="seg" aria-disabled={!S.settings.eventReminders} role="group" aria-label="Minuti di anticipo">
      {#each [10, 15, 30, 60] as m}<button class:on={S.settings.reminderMinutes === m} onclick={() => saveSettings({ reminderMinutes: m })}>{m} min</button>{/each}
    </div>
    <div class="sec" style="font-size:12px;margin:6px 2px 4px">Ricevi una notifica {S.settings.reminderMinutes} minuti prima di ogni evento (serve aver attivato le notifiche).</div>
    {#if lists.length && S.todo?.source !== 'apple'}
      <div class="cap" style="margin:12px 0 2px">Liste promemoria</div>
      {#each lists as l}
        <div class="sep"></div>
        <div class="row" style="justify-content:space-between;height:46px;font-size:15px"><span>{l.name}</span>
          <button class="sw" class:on={enabled(l.entity_id)} aria-pressed={enabled(l.entity_id)} aria-label={l.name} onclick={() => toggleList(l.entity_id)}></button></div>
      {/each}
    {/if}
  </div>

  {#if !installed}
    <div class="w" style="gap:0">
      <div class="wh" style="color:var(--orange)"><Icon n="home" s={16} /><span>Installa l'app</span></div>
      <div style="margin-top:10px;font-size:13.5px;line-height:1.5">
        <b>iPhone / iPad</b> · apri questa pagina in Safari › tocca <b>Condividi</b> › <b>Aggiungi alla schermata Home</b> › apri «F&amp;G Home» dall'icona.<br>
        <b>Mac</b> · Safari › menu <b>File</b> › <b>Aggiungi al Dock</b>.
      </div>
    </div>
  {/if}

  <div class="w" style="gap:0">
    <div class="wh" style="color:var(--sec)"><Icon n="gear" s={16} /><span>Informazioni</span></div>
    <div style="height:6px"></div>
    {#each [['Versione app', __APP_VERSION__], ['Server fg-home', MOCK ? 'demo' : S.offline ? 'non raggiungibile' : 'ok'], ['Home Assistant', MOCK ? 'demo' : S.haOk ? 'collegato' : 'non collegato'], ['Aggiornamenti live', MOCK ? '—' : S.stream ? 'attivi' : 'non attivi'], ['Modalità', installed ? 'app installata' : 'browser']] as [k, v], i}
      {#if i}<div class="sep"></div>{/if}
      <div class="row" style="justify-content:space-between;height:40px;font-size:15px"><span>{k}</span><span class="n sec">{v}</span></div>
    {/each}
  </div>
</Detail>
