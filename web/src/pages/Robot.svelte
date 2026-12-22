<script>
  import { untrack } from 'svelte';
  import { S, MOCK, robotDo, loadRobotRooms, loadSettings, saveSettings } from '../lib/store.svelte.js';
  import { robot } from '../lib/derive.js';
  import { AREAS, areaOf } from '../lib/casa.js';
  import { fmt, hhmm } from '../lib/format.js';
  import { dayLabel } from '../lib/when.js';
  import Detail from '../components/Detail.svelte';
  import Machine from '../components/Machine.svelte';
  import Icon from '../components/Icon.svelte';
  import { readMap, lastMap } from '../lib/robotMap.js';
  import FloorPlan from '../components/FloorPlan.svelte';
  const r = $derived(robot()), id = $derived(r?.id);
  loadSettings();
  $effect(() => { const x = id; if (x) untrack(() => loadRobotRooms(x)); });
  const FAN = { quiet: 'Silenziosa', silent: 'Silenziosa', balanced: 'Normale', standard: 'Normale', medium: 'Media', turbo: 'Turbo', max: 'Massima', max_plus: 'Massima +' };
  const WAT = { low: 'Poca', mild: 'Poca', slight: 'Minima', min: 'Minima', medium: 'Media', standard: 'Media', moderate: 'Media', high: 'Tanta', intense: 'Tanta', extreme: 'Massima', max: 'Massima' };
  const MODES = [['vac', 'Aspira', 'wind'], ['both', 'Aspira e lava', 'both'], ['mop', 'Lava', 'drop']];
  let sel = $state([]), rep = $state(1), msg = $state(''), view = $state('pianta'), miss = $state(false), placing = $state(false), al = $state(null);
  const cfg = $derived(S.settings.robot || {}), rooms = $derived((S.robotRooms || []).map((x) => ({ ...x, area: areaOf(x, cfg.rooms) })));
  const known = $derived([...new Set(rooms.map((x) => x.area).filter(Boolean))]), lost = $derived(rooms.filter((x) => !x.area));
  const busy = $derived(!!r && ['cleaning', 'paused'].includes(r.state)), away = $derived(!!r && !['docked', 'returning'].includes(r.state));
  const target = $derived(S.robotTarget ? rooms.filter((x) => S.robotTarget.includes(x.id)).map((x) => x.area) : []);
  const names = $derived(AREAS.filter((a) => sel.includes(a.id)).map((a) => a.name).join(', ').replace(/, ([^,]*)$/, ' e $1'));
  const m2 = $derived(AREAS.filter((a) => sel.includes(a.id)).reduce((a, x) => a + x.m2, 0));
  const say = (t) => { msg = t; setTimeout(() => { if (msg === t) msg = ''; }, 6000); };
  const go = async (s, x) => { if (!(await robotDo(r.id, s, x))) say('Il robot non ha ricevuto il comando. Riprova.'); };
  const tap = (a) => { if (!known.includes(a)) { say(S.robotRooms === null ? 'Sto leggendo le stanze dal robot…' : `${AREAS.find((x) => x.id === a).name} non risulta tra le stanze del robot: controlla che nell'app Roborock sia separata.`); return; } sel = sel.includes(a) ? sel.filter((x) => x !== a) : [...sel, a]; };
  function start() {
    if (r.state === 'paused') return go('start', { resume: true });
    const pick = sel.length ? rooms.filter((x) => sel.includes(x.area)) : rep > 1 ? rooms : [];
    go(pick.length ? 'rooms' : 'start', pick.length ? { segments: pick.map((x) => x.id), repeat: rep } : {}); sel = [];
  }
  // aspira = acqua chiusa; lava = aspirazione al minimo; entrambi = tutti e due
  async function mode(m) {
    const low = r.fanAll.find((f) => f === 'off') || r.fanAll.find((f) => f === 'gentle'), strong = /^(off|gentle)$/.test(r.fan || '');
    if (m === 'mop' && low) await go('fan', { value: low });
    if (m !== 'mop' && strong) await go('fan', { value: r.fans.includes('balanced') ? 'balanced' : r.fans[0] });
    if (m === 'vac') await go('water', { value: 'off' }); else if (!r.water || r.water === 'off') await go('water', { value: r.waters.includes('medium') ? 'medium' : r.waters[Math.floor(r.waters.length / 2)] });
  }
  const warn = $derived(!r || r.mode === 'vac' ? '' : r.tank === false ? 'Il serbatoio dell\'acqua non è montato.' : r.cloth === false ? 'Il panno non è montato: senza, il robot non lava.' : r.dry ? 'L\'acqua è finita: riempi il serbatoio.' : '');
  // la mappa si ricarica ogni 15 s mentre pulisce, altrimenti ogni 5 minuti
  const src = $derived(MOCK ? globalThis.__FG_MAP__ || '' : r?.map && !miss ? `/api/robot/map/${r.map}?t=${Math.floor(S.now / (r.on ? 15e3 : 300e3))}` : '');
  let map = $state.raw(lastMap()); // { ok, layer, robot, base }: allineata da sola alla piantina
  // si legge a pagina ferma: il calcolo non deve rallentare lo scorrimento di apertura
  const born = performance.now();
  $effect(() => { const u = src; if (!u) return; let off = false; const t = setTimeout(() => readMap(u).then((m) => { if (!off) map = m; }, () => { if (!off) map ??= { ok: false }; }), Math.max(0, 380 - (performance.now() - born))); return () => { off = true; clearTimeout(t); }; });
  const live = $derived(map?.ok ? map : null);
  const cur = $derived(al || (map && !map.ok ? cfg.align : null)), over = $derived(src && cur ? { ...cur, src } : null);
  const save = (x) => saveSettings({ robot: { ...cfg, ...x } });
</script>
{#snippet chips(list, now, L, svc)}<div class="fn">{#each list as f}<button class:on={now === f} aria-pressed={now === f} onclick={() => go(svc, { value: f })}>{L[f] || f.replace(/_/g, ' ')}</button>{/each}</div>{/snippet}
<Detail title={r?.name || 'Robot'} wide>
  {#if !r}<div class="w sec" style="padding:18px 16px">Il robot non è ancora collegato a Home Assistant. Aggiungi lì l'integrazione Roborock: comparirà qui da solo.</div>
  {:else}
    <div class="lay">
      <div class="w hero"><span class:go={r.on} style="display:flex"><Machine kind="robot" ok={!r.bad} w={132} /></span>
        <span class="tx"><b class="st" style={r.bad ? 'color:var(--org-t)' : ''}>{r.txt}</b><span class="sec n">{r.err || [r.on && r.prog !== null ? `${fmt(r.prog, 0, '%')} fatto` : '', r.bat !== null ? `batteria ${fmt(r.bat, 0, '%')}` : ''].filter(Boolean).join(', ')}</span></span>
        <span class="bt"><button disabled={r.off || !away} onclick={() => go('return_to_base')} aria-label="Torna alla base"><i><Icon n="home" s={23} /></i>Base</button><button disabled={r.off} onclick={() => go('locate')} aria-label="Fai suonare il robot"><i><Icon n="sound" s={23} /></i>Trova</button></span></div>

      <div class="w plan"><div class="ph"><b>{view === 'mappa' ? 'Mappa del robot' : al ? 'Allinea la mappa' : placing ? 'Tocca dove sta la base' : 'Cosa pulire'}</b>{#if (r.map || MOCK) && !al && !placing}<div class="seg">{#each [['pianta', 'Pianta'], ['mappa', 'Roborock']] as [k, l]}<button class:on={view === k} aria-pressed={view === k} onclick={() => (view = k)}>{l}</button>{/each}</div>{/if}</div>
        {#if view === 'mappa' && !al}
          {#if src}<img {src} alt="Mappa vista dal robot" onerror={() => (miss = true)} />{#if map && !map.ok}<button class="btn alt" onclick={() => { view = 'pianta'; al = cfg.align ? { ...cfg.align } : { x: 40, y: 380, w: 830, rot: 0 }; }}>Sovrapponi alla pianta</button>{/if}
          {:else}<span class="em sec">{miss ? 'La mappa non risponde al momento.' : 'Qui, nell\'app vera, vedi la mappa del robot e la puoi sovrapporre alla pianta.'}</span>{/if}
        {:else}
          <div class="fp"><FloorPlan {sel} known={S.robotRooms === null ? AREAS.map((a) => a.id) : known} {tap} base={live?.base || (map || !src ? cfg.base : null)} layer={cfg.hide ? null : live?.layer} robot={live && !MOCK ? live.robot : live && !busy ? live.robot : null} {busy} {target} overlay={over} {placing} place={(p) => { placing = false; save({ base: p }); }} align={al} onalign={(x) => (al = x)} /></div>
          {#if al}<span class="sec sm">Trascina la mappa finché i muri combaciano, poi regola la grandezza.</span>
            <label class="sl"><span>Grandezza</span><input type="range" min="300" max="2600" step="5" value={al.w} oninput={(e) => { const w = +e.target.value, d = (al.w - w) / 2; al = { ...al, w, x: Math.round(al.x + d), y: Math.round(al.y + d) }; }} /></label>
            <div class="rw"><button class="btn alt" onclick={() => (al = { ...al, rot: (al.rot + 90) % 360 })}>Ruota</button><button class="btn alt" onclick={() => (al = null)}>Annulla</button><button class="btn" onclick={() => { save({ align: al }); al = null; }}>Salva</button></div>
          {:else if placing}<button class="btn alt" onclick={() => (placing = false)}>Annulla</button>
          {:else}<div class="lk">{#if map && !live?.base}<button onclick={() => (placing = true)}>{cfg.base ? 'Sposta la base' : 'Segna dove sta la base'}</button>{/if}{#if live}<button onclick={() => save({ hide: !cfg.hide })}>{cfg.hide ? 'Mostra il percorso' : 'Nascondi il percorso'}</button>{:else if cfg.align}<button onclick={() => save({ align: null })}>Togli la mappa sovrapposta</button>{/if}</div>{/if}
          {#each lost as x (x.id)}<label class="as"><span>Dov'è «{x.name || `Stanza ${x.id}`}»?</span><select onchange={(e) => save({ rooms: { ...cfg.rooms, [x.id]: e.target.value } })}><option value="">Scegli</option>{#each AREAS as a}<option value={a.id}>{a.name}</option>{/each}</select></label>{/each}
          {#if S.robotRoomsErr}<span class="sec sm">Non riesco a leggere le stanze dal robot: per ora si può pulire solo tutta la casa.</span>{/if}
        {/if}</div>

      <div class="col">
        <div class="w bx">{#if r.hasMop}<div class="md">{#each MODES as [k, l, ic]}<button class:on={r.mode === k} aria-pressed={r.mode === k} onclick={() => mode(k)}><span>{#if ic === 'both'}<Icon n="wind" s={22} /><Icon n="drop" s={22} />{:else}<Icon n={ic} s={24} />{/if}</span>{l}</button>{/each}</div>{/if}
          {#if warn}<span class="wn"><Icon n="alert" s={18} />{warn}</span>{/if}
          {#if r.mode !== 'mop' && r.fans.length}<b>Aspirazione</b>{@render chips(r.fans, r.fan, FAN, 'fan')}{/if}
          {#if r.mode !== 'vac' && r.waters.length}<b>Acqua</b>{@render chips(r.waters, r.water, WAT, 'water')}{/if}
          <b>Passate</b><div class="fn">{#each [1, 2, 3] as n}<button class:on={rep === n} aria-pressed={rep === n} disabled={n > 1 && !rooms.length} onclick={() => (rep = n)}>{n === 1 ? 'Una' : n === 2 ? 'Due' : 'Tre'}</button>{/each}</div>
          {#if r.on}<button class="btn big" onclick={() => go('pause')}><Icon n="pause" s={20} />Pausa</button>
          {:else}<button class="btn big" disabled={r.off || r.state === 'returning'} onclick={start}><Icon n="play" s={20} />{r.state === 'paused' ? 'Riprendi' : sel.length ? `Pulisci ${names}` : 'Pulisci tutta la casa'}</button>{/if}
          <span class="sec sm" role="status">{msg || (r.state === 'paused' || r.on ? (target.length ? `In lavorazione: ${AREAS.filter((a) => target.includes(a.id)).map((a) => a.name).join(', ')}` : '') : sel.length ? `${fmt(m2, 0)} m²${rep > 1 ? `, ${rep} passate` : ''}` : 'Tocca le stanze sulla pianta per sceglierne solo alcune')}</span></div>
        <div class="w bx n"><b>{r.on ? 'Pulizia in corso' : 'Ultima pulizia'}</b><div class="g">{#if !r.on && r.end}<span><small class="sec">Finita</small><b>{dayLabel(new Date(r.end))}, {hhmm(new Date(r.end))}</b></span>{/if}<span><small class="sec">Superficie</small><b>{fmt(r.area, 0, ' m²')}</b></span><span><small class="sec">Durata</small><b>{fmt(r.mins, 0, ' min')}</b></span></div>
          {#if r.totN !== null}<span class="sec sm">In totale {fmt(r.totN, 0)} pulizie{r.totArea !== null ? `, ${Math.round(r.totArea).toLocaleString('de-CH')} m²` : ''}</span>{/if}</div>
        {#if r.parts.length}<div class="w bx n"><b>Ricambi</b>{#each r.parts as p}{@const low = p.left < p.life * .1}<div class="pt"><span>{p.name}</span><span class="sec" style={low ? 'color:var(--org-t);font-weight:600' : ''}>{p.left <= 0 ? 'da fare ora' : `ancora ${fmt(p.left, 0, ' ore')}`}</span><i><em style="width:{Math.max(2, Math.min(100, (p.left / p.life) * 100))}%;background:{low ? 'var(--orange)' : 'var(--green)'}"></em></i></div>{/each}</div>{/if}
      </div>
    </div>
  {/if}
</Detail>
<style>
  .lay, .col { display: flex; flex-direction: column; gap: 12px; min-width: 0; } button { font: inherit; border: 0; cursor: pointer; color: var(--lbl); } button:focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; } button:disabled { opacity: .35; }
  .hero { flex-direction: row; align-items: center; gap: 13px; padding: 14px; } .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 14px; } .st { font-size: 20px; font-weight: 700; letter-spacing: -.02em; line-height: 1.150; } .bt { display: flex; gap: 8px; } .bt button { background: none; padding: 0; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 13px; } .bt i { width: 44px; height: 44px; border-radius: 15px; background: var(--fill); color: var(--link); display: grid; place-items: center; }
  .go { animation: go 3s ease-in-out infinite; } @keyframes go { 25% { transform: translateX(-5px) rotate(-3deg); } 75% { transform: translateX(5px) rotate(3deg); } } @media (prefers-reduced-motion: reduce) { .go { animation: none; } }
  .plan { padding: 14px 16px; gap: 12px; } .ph { display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 34px; } .ph b, .bx > b { font-size: 17px; font-weight: 600; } .ph .seg { width: 176px; } .fp { height: min(128vw, 520px); } img { width: 100%; border-radius: 14px; display: block; } .em { min-height: 160px; border-radius: 14px; background: var(--fill); display: grid; place-items: center; font-size: 15px; padding: 0 24px; text-align: center; }
  .sm { font-size: 14px; } .lk { display: flex; flex-wrap: wrap; gap: 4px 18px; } .lk button { background: none; padding: 4px 0; color: var(--link); font-size: 15px; font-weight: 600; } .rw { display: flex; gap: 8px; } .rw .btn { flex: 1; padding: 11px 6px; } .btn { color: #fff; } .btn.alt { color: var(--link); } .sl { display: flex; align-items: center; gap: 12px; font-size: 15px; } .sl input { flex: 1; } .as { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 15px; } select { font: inherit; padding: 9px 10px; border-radius: 11px; border: 0; background: var(--fill); color: var(--lbl); }
  .bx { padding: 15px 16px; gap: 11px; } .fn { display: grid; grid-template-columns: repeat(auto-fit, minmax(74px, 1fr)); gap: 8px; } .fn button, .md button { padding: 11px 4px; border-radius: 13px; background: var(--fill); font-size: 14px; font-weight: 600; color: var(--sec); } .fn .on, .md .on { background: var(--cardsolid); color: var(--lbl); box-shadow: 0 0 0 2px var(--link); }
  .md { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .md button { display: flex; flex-direction: column; align-items: center; gap: 5px; padding: 12px 2px 10px; } .md span { display: flex; height: 24px; align-items: center; } .md .on span { color: var(--link); } .wn { display: flex; gap: 8px; align-items: center; font-size: 14px; font-weight: 600; color: var(--org-t); } .big { margin-top: 4px; font-size: 17px; padding: 15px; background: #1F66D6; }
  .g { display: flex; flex-wrap: wrap; gap: 12px 26px; } .g span { display: flex; flex-direction: column; } .g small { font-size: 13px; } .g b { font-size: 18px; font-weight: 600; } .pt { display: grid; grid-template-columns: 1fr auto; gap: 6px; font-size: 15px; } .pt i { grid-column: 1 / -1; height: 6px; border-radius: 3px; background: var(--fill); overflow: hidden; } em { display: block; height: 100%; border-radius: 3px; }
  @media (min-width: 900px) { .lay { display: grid; grid-template-rows: auto 1fr; grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr); gap: 16px; align-items: start; } .hero { grid-column: 2; padding: 16px 20px; gap: 20px; } .st { font-size: 24px; } .plan { grid-column: 1; grid-row: 1 / span 2; } .fp { height: min(78vh, 860px); } .col { grid-column: 2; gap: 16px; } }
</style>
