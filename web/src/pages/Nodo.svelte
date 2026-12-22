<script>
  // Dettaglio di un nodo della mappa di Sistema
  import E from '../lib/entities.js';
  import { S } from '../lib/store.svelte.js';
  import { R, titleOf } from '../lib/router.svelte.js';
  import { num, raw, rate, uptime, backupInfo, tailscale, updates, plugs, plants, stale, lastSeen, ECO, roomIds } from '../lib/derive.js';
  import { fmt } from '../lib/format.js';
  import Detail from '../components/Detail.svelte';
  import Metrics from '../components/Metrics.svelte';
  import Machine from '../components/Machine.svelte';
  import Device from '../components/Device.svelte';
  const id = R.page.slice(5), title = titleOf(R.page), Y = E.sys; // fissati all'apertura
  const wan = $derived(raw(Y.wan)), ph = $derived(raw(Y.pihole)), ts = $derived(tailscale()), bk = $derived(backupInfo()), ups = $derived(updates()), srv = $derived(!S.offline), ha = $derived(srv && S.haOk);
  const mine = (re) => ups.filter((u) => re.test(u.id));
  const H = $derived({ rete: ['router', 'Router', wan === 'on', wan === 'on' ? 'Online' : wan === null ? 'Nessun dato' : 'Offline'], server: ['pc', 'homeserver', srv, srv ? `Acceso da ${uptime()}` : 'Non risponde'], ha: ['pc', 'Raccoglie tutti i dispositivi', ha, ha ? 'Collegato' : 'Scollegato'], pihole: ['pc', 'Blocca la pubblicità', ph === 'on', ph === 'on' ? 'Attivo' : ph === null ? 'Nessun dato' : 'Spento'], ecowitt: ['station', 'Ecowitt, giardino e loggia', !stale(ECO, 60), `Ultimo dato ${lastSeen(ECO)}`], netatmo: ['room', 'Netatmo', !stale([...roomIds(E.living), ...roomIds(E.bedroom)], 90), `Ultimo dato ${lastSeen([...roomIds(E.living), ...roomIds(E.bedroom)])}`], prese: ['plug', 'Matter su Wi-Fi', !plugs().some((p) => p.unavailable), `${plugs().length} collegate`], tailscale: ['mac', 'Rete privata tra i dispositivi', ts.fg !== 'off', `${ts.online} di ${ts.known} online`] }[id] || ['pc', '', true, '']);
  const cpu = $derived([{ k: 'c', name: 'CPU', icon: 'server', id: Y.cpu, lo: 0, color: 'var(--green)', v: fmt(num(Y.cpu), 0), u: '%' }, { k: 'r', name: 'RAM', icon: 'server', id: Y.ram, lo: 0, v: fmt(num(Y.ram), 0), u: '%' }, { k: 't', name: 'Temperatura', icon: 'thermo', id: Y.temp, color: 'var(--orange)', v: fmt(num(Y.temp), 0), u: '°C' }, { k: 'd', name: 'Disco', icon: 'box', id: Y.disk, lo: 0, hi: 100, color: 'var(--pur)', v: fmt(num(Y.disk), 0), u: '%' }]);
  const net = $derived([{ k: 'd', name: 'Download', icon: 'down', id: Y.down, lo: 0, cu: 'kB/s', color: 'var(--green)', v: rate(Y.down) }, { k: 'u', name: 'Upload', icon: 'up', id: Y.up, lo: 0, cu: 'kB/s', color: 'var(--orange)', v: rate(Y.up) }]);
  const bat = (v) => (v === null ? '—' : `batteria ${fmt(v, 0, '%')}`);
  const upd = (u) => (u.unknown ? '—' : u.on ? (u.latest ? `disponibile ${u.latest}` : 'disponibile') : 'aggiornato');
</script>
{#snippet box(t, rows)}{#if rows.length}<div class="w bx n"><b class="h">{t}</b>{#each rows as [k, v, warn], i}{#if i}<div class="sep"></div>{/if}<div class="kv"><span>{k}</span><span class="sec" style={warn ? 'color:var(--org-t);font-weight:600' : ''}>{v}</span></div>{/each}</div>{/if}{/snippet}
<Detail {title} wide>
  <div class="n2"><div class="l"><div class="w hd"><span class="pic"><Machine kind={H[0]} ok={H[2]} w={id === 'ecowitt' || id === 'netatmo' ? 84 : 104} />{#if id === 'ecowitt'}<Machine kind="gateway" ok={H[2]} w={64} />{:else if id === 'netatmo'}<Machine kind="module" ok={H[2]} w={84} />{/if}</span><span><b>{H[1]}</b><span class="sec st"><i style="background:{H[2] ? 'var(--green)' : 'var(--orange)'}"></i>{H[3]}</span></span></div>
  {#if id === 'server'}<Metrics items={cpu} />{:else if id === 'rete'}<Metrics items={net} cols={2} />{/if}</div><div class="l">
  {#if id === 'server'}{@render box('Backup', [['Ultimo', bk.text, !bk.ok]])}{@render box('Aggiornamenti', ups.map((u) => [u.name, upd(u), u.on]))}
  {:else if id === 'rete'}{@render box('Dettagli', [['IP pubblico', raw(Y.ip) ?? '—'], ['Temperatura', fmt(num(Y.routerTemp), 0, ' °C'), (num(Y.routerTemp) ?? 0) >= 95], ...mine(/router/).map((u) => ['Aggiornamento', upd(u), u.on])])}
  {:else if id === 'ha'}{@render box('Stato', [['Collegamento', ha ? 'attivo' : 'interrotto', !ha], ['Entità seguite dall\'app', String(Object.keys(S.states).length)], ['Ultimo backup', bk.text, !bk.ok]])}
  {:else if id === 'pihole'}{@render box('Oggi', [['Pubblicità bloccata', fmt(num(Y.pct), 1, '%')], ['Richieste', num(Y.queries) === null ? '—' : Math.round(num(Y.queries)).toLocaleString('de-CH')]])}{@render box('Aggiornamenti', mine(/pi_hole/).map((u) => [u.name, upd(u), u.on]))}
  {:else if id === 'ecowitt'}{@render box('Sensori', [['Stazione in giardino', bat(num(E.out.bat)), (num(E.out.bat) ?? 100) < E.batteryLow], ...plants().map((p) => [p.name, bat(p.bat), (p.bat ?? 100) < E.batteryLow])])}
  {:else if id === 'netatmo'}{@render box('Sensori', [['Soggiorno', E.living], ['Camera', E.bedroom], ['Loggia', E.loggia]].map(([n, s]) => [n, `${s === E.living ? 'a corrente' : bat(num(s.bat))}, ${lastSeen(roomIds(s))}`, stale(roomIds(s), 180) || (num(s.bat) ?? 100) < E.batteryLow]))}
  {:else if id === 'prese'}<div class="w" style="padding:3px 16px;gap:0">{#each plugs() as d, i (d.id)}{#if i}<div class="sep"></div>{/if}<div style="padding:10px 0"><Device {d} full /></div>{/each}</div>
  {:else if id === 'tailscale'}{@render box('Dispositivi', ts.list.map((d) => [d.label, d.exp !== null && d.exp < 30 ? `la chiave scade tra ${Math.max(0, d.exp)} giorni` : d.v === 'on' ? (d.upd ? 'online, da aggiornare' : 'online') : d.v === null ? 'nessun dato' : 'spento', d.exp !== null && d.exp < 14]))}{/if}</div></div>
</Detail>
<style>
  .n2, .l { display: flex; flex-direction: column; gap: 12px; min-width: 0; } @media (min-width: 900px) { .n2 { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr); gap: 16px; align-items: start; } .l { gap: 16px; } }
  .hd { flex-direction: row; align-items: center; gap: 18px; padding: 16px; } .hd span { display: flex; flex-direction: column; gap: 4px; font-size: 14.500px; } .hd b { font-size: 17px; font-weight: 600; } .hd .pic { flex-direction: row; align-items: flex-end; gap: 10px; flex-shrink: 0; } .hd .st { flex-direction: row; align-items: center; gap: 6px; } i { width: 8px; height: 8px; border-radius: 4px; }
  .bx { padding: 14px 16px 4px; gap: 0; } .h { font-size: 17px; font-weight: 600; } .kv { display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; font-size: 15.500px; } .kv span { min-width: 0; overflow-wrap: anywhere; } .kv span:last-child { text-align: right; }
</style>
