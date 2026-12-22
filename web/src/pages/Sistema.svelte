<script>
  // Mappa di casa: Internet → router → server e sensori; fuori casa tramite Tailscale. Ogni nodo si apre
  import E from '../lib/entities.js';
  import { S, ui } from '../lib/store.svelte.js';
  import { num, raw, rate, backupInfo, tailscale, updates, plugs, stale, ECO, roomIds, plants, lights, lightInfo, robot } from '../lib/derive.js';
  import { fmt } from '../lib/format.js';
  import Detail from '../components/Detail.svelte';
  import Chev from '../components/Chev.svelte';
  import Icon from '../components/Icon.svelte';
  import PlantIcon from '../components/PlantIcon.svelte';
  import Machine from '../components/Machine.svelte';
  const Y = E.sys;
  const wan = $derived(raw(Y.wan)), ph = $derived(raw(Y.pihole)), ts = $derived(tailscale()), bk = $derived(backupInfo()), nu = $derived(updates().filter((u) => u.on).length), pg = $derived(plugs());
  const ha = $derived(!S.offline && S.haOk), srv = $derived(!S.offline);
  const load = $derived(Math.max(num(Y.cpu) ?? 0, num(Y.ram) ?? 0, num(Y.disk) ?? 0) > 85 || (num(Y.temp) ?? 0) > 80);
  const eco = $derived(!stale(ECO, 60)), net = $derived(!stale([...roomIds(E.living), ...roomIds(E.bedroom)], 90)), prs = $derived(!pg.some((p) => p.unavailable));
  // dei sensori qui solo stato e batteria: le misure stanno in Casa, Meteo e nelle stanze
  const cell = (b, live, dead = 'fermo', on = 'attivo') => (!live ? { t: dead, ok: false } : b === null || b === undefined ? { t: on, ok: true } : { t: fmt(b, 0, '%'), b, ok: b >= E.batteryLow });
  const lows = $derived([['stazione meteo', num(E.out.bat)], ...plants().map((p) => [p.name, p.bat]), ['camera', num(E.bedroom.bat)], ['loggia', num(E.loggia.bat)]].filter(([, b]) => b !== null && b !== undefined && b < E.batteryLow).map(([n]) => n));
  const sv = $derived([['ha', 'home', 'Home Assistant', ha ? 'collegato' : 'scollegato', ha], ['pihole', 'shield', 'Pi-hole', ph === null ? '—' : ph === 'on' ? `${fmt(num(Y.pct), 0, '%')} bloccato` : 'spento', ph !== 'off'], ['server', 'box', 'Backup', bk.none ? 'non configurato' : bk.short, bk.ok], ['server', 'refresh', 'Aggiornamenti', nu ? `${nu} da fare` : 'nessuno', true]]);
  const away = $derived(ts.list.filter((d) => d.label !== 'homeserver'));
  const kind = (l) => (/iphone|ipad|telefono/i.test(l) ? 'phone' : 'mac');
  // un ramo per tecnologia: come il dispositivo parla e da dove passano i dati
  const room = (n, r, k, min = 90) => { const ok = !stale(roomIds(r), min); return { k, n, a: ok, ...cell(num(r.bat), ok) }; };
  const rb = $derived(robot());
  const nets = $derived([
    { hub: 'gateway', name: 'Radio Ecowitt', icon: 'cloudsun', via: 'Dal gateway GW2000', col: 'var(--green)', href: '#/nodo-ecowitt', list: [{ k: 'station', n: 'Giardino', a: eco, ...cell(num(E.out.bat), eco, 'ferma', 'attiva') }, ...plants().map((p) => ({ p: p.name, n: p.name, ...cell(p.bat, p.v !== null, 'nessun dato') }))] },
    { name: 'Matter', icon: 'link', via: 'Sul Wi-Fi di casa', col: 'var(--green)', href: '#/nodo-prese', list: [...pg.map((p) => ({ k: 'plug', n: p.name, t: p.unavailable ? 'non risponde' : p.on ? 'accesa' : 'spenta', ok: !p.unavailable })), ...lights().map((l) => ({ i: 'bulb', n: lightInfo(l).rest || 'Luce', t: l.state === 'on' ? 'accesa' : l.state === 'off' ? 'spenta' : 'non risponde', ok: l.state === 'on' || l.state === 'off' }))] },
    { name: 'Netatmo', icon: 'wifi', via: 'Passa dal cloud di Netatmo', col: 'var(--blue)', href: '#/nodo-netatmo', list: [room('Soggiorno', E.living, 'room'), room('Camera', E.bedroom, 'module'), room('Loggia', E.loggia, 'module', 180)] },
    { name: 'Roborock', icon: 'robot', via: 'Wi-Fi, con il cloud Roborock', col: 'var(--blue)', href: '#/robot', list: rb ? [{ k: 'robot', n: rb.name, t: rb.txt.toLowerCase(), ok: !rb.bad && !rb.off }] : [] },
    { name: 'Tailscale', icon: 'globe', via: 'Rete privata, da fuori casa', col: 'var(--blue)', href: '#/nodo-tailscale', list: away.map((d) => ({ k: kind(d.label), n: d.label, t: d.v === 'on' ? 'online' : d.v === null ? 'nessun dato' : 'spento', ok: d.v === 'on' ? true : null })) },
  ].filter((n) => n.list.length));
  const bad = $derived(S.offline ? 'Server non raggiungibile' : [wan === 'off' && 'Internet', !ha && 'Home Assistant', ph === 'off' && 'Pi-hole', !bk.ok && 'backup', load && 'server sotto sforzo', !eco && 'stazione meteo', lows.length && `${lows.length > 1 ? 'batterie scariche' : 'batteria scarica'} (${lows.join(', ')})`, !net && 'sensori delle stanze', !prs && 'prese'].filter(Boolean).join(', '));
</script>
{#snippet dot(ok)}<i class="dt" style="background:{ok === null ? 'var(--ter)' : ok ? 'var(--green)' : 'var(--orange)'}"></i>{/snippet}
{#snippet row(href, icon, label, val, col = 'var(--sec)')}<a class="r" {href}><span style="color:{col};display:flex"><Icon n={icon} s={21} /></span><span style="flex:1">{label}</span><span class="sec" style="font-size:15px">{val}</span><span class="ter" style="display:flex"><Icon n="chevR" s={14} sw={2.4} /></span></a>{/snippet}
<Detail title="Sistema" wide>
  <div class="ok" class:bad><Icon n={bad ? 'alert' : 'shield'} s={24} /><span>{bad ? (S.offline ? bad : `Da controllare: ${bad}`) : 'Funziona tutto'}</span></div>
  <div class="map"><div class="top">
    <a class="w tap in n" href="#/nodo-rete"><Icon n="globe" s={22} /><b>Internet</b><span class="sec">↓ {rate(Y.down)}</span><span class="sec">↑ {rate(Y.up)}</span>{#if !ui.wide}<Chev />{/if}</a>
    <span class="vl" class:off={wan === 'off'}></span>
    <a class="w tap hub n" href="#/nodo-rete"><Machine kind="router" ok={wan !== 'off'} w={116} /><span class="tx"><b>Router</b><span class="sec">Rete di casa</span><span class="sec st">{@render dot(wan === null ? null : wan === 'on')}{wan === null ? 'nessun dato' : wan === 'on' ? 'online' : 'offline'}</span></span><Chev /></a>
    <span class="vl" class:off={!srv}></span>
    <div class="w srv"><a class="hub n" href="#/nodo-server"><Machine kind="pc" ok={srv} w={116} /><span class="tx"><b>homeserver</b><span class="sec">Il cervello di casa</span><span class="sec st">{@render dot(srv && !load)}{srv ? `CPU ${fmt(num(Y.cpu), 0, '%')}, ${fmt(num(Y.temp), 0, ' °C')}` : 'non risponde'}</span></span><Chev /></a>
      <div class="sv">{#each sv as [id, ic, l, v, ok]}<a class="n" href="#/nodo-{id}"><Icon n={ic} s={18} /><span><b>{l}</b><span class="sec st">{@render dot(ok)}{v}</span></span><Chev /></a>{/each}</div></div>
    </div><div class="tree">{#each nets as n (n.name)}
      <div class="bn" style="--l:{n.col}" class:dash={n.dash}><svelte:element this={n.href ? 'a' : 'div'} class="w net n" class:tap={n.href} href={n.href}>
        <span class="nh">{#if n.hub}<Machine kind={n.hub} ok={eco} w={52} />{:else}<span class="ni"><Icon n={n.icon} s={20} /></span>{/if}<span class="nt"><b>{n.name}</b><span class="sec">{n.via}</span></span>{#if n.href}<span class="ter" style="display:flex"><Icon n="chevR" s={14} sw={2.4} /></span>{/if}</span>
        <span class="dv">{#each n.list as d}<span class="dd"><span class="di">{#if d.k}<Machine kind={d.k} ok={(d.a ?? d.ok) !== false} w={d.k === 'plug' || d.k === 'phone' || d.k === 'robot' ? 76 : 58} />{:else if d.p}<PlantIcon name={d.p} s={40} />{:else}<Icon n={d.i} s={25} sw={1.6} />{/if}</span><b>{d.n}</b>{#if d.t}<span class="sec st">{#if d.b !== undefined}<svg width="23" height="12" viewBox="0 0 23 12" role="img" aria-label="batteria"><rect x=".6" y=".6" width="18.8" height="10.8" rx="3.2" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".55" /><rect x="21" y="4" width="1.8" height="4" rx=".9" fill="currentColor" opacity=".55" /><rect x="2.2" y="2.2" width={Math.max(2, 15.6 * Math.min(100, d.b) / 100)} height="7.6" rx="1.8" fill={d.ok ? 'var(--green)' : 'var(--orange)'} /></svg>{:else}{@render dot(d.ok)}{/if}{d.t}</span>{/if}</span>{/each}</span></svelte:element></div>{/each}</div>
    <div class="lg sec"><span><i style="--l:var(--green)"></i>diretto, in casa</span><span><i style="--l:var(--blue)"></i>via Internet</span></div>
  </div>
  <div class="w" style="padding:2px 16px;gap:0">{@render row('#/impostazioni', 'bell', 'Notifiche e impostazioni', '')}</div>
</Detail>
<style>
  .ok { display: flex; align-items: center; gap: 12px; border-radius: 22px; padding: 15px 16px; font-size: 17px; font-weight: 600; background: rgba(48, 209, 88, .16); } .ok :global(svg) { color: var(--grn-t); } .bad { background: var(--chip); } .bad :global(svg) { color: var(--org-t); }
  .map { display: flex; flex-direction: column; align-items: stretch; } b { font-weight: 600; } .st { display: flex; align-items: center; gap: 6px; } .dt { width: 8px; height: 8px; border-radius: 4px; flex-shrink: 0; }
  .in { flex-direction: row; align-items: center; justify-content: center; gap: 10px; align-self: center; padding: 11px 18px; font-size: 14px; border-radius: 99px; } .in b { font-size: 16px; }
  .vl { width: 3px; height: 22px; background: var(--green); align-self: center; } .vl.off { background: repeating-linear-gradient(var(--orange) 0 5px, transparent 5px 9px); }
  .hub { display: flex; flex-direction: row; align-items: center; gap: 16px; padding: 13px 16px; } .hub > .tx { flex: 1; display: flex; flex-direction: column; gap: 2px; font-size: 14px; } .hub b { font-size: 19px; } .srv { padding: 0; gap: 0; }
  .sv { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; padding: 0 12px 12px; } .sv a { display: flex; gap: 7px; align-items: center; background: var(--fill); border-radius: 14px; padding: 10px 8px 10px 10px; font-size: 13px; white-space: nowrap; min-width: 0; } .sv a > :global(svg) { flex-shrink: 0; color: var(--link); } .sv a > span:nth-of-type(1) { flex: 1; min-width: 0; } .sv b { font-size: 13.500px; letter-spacing: -.02em; display: block; white-space: nowrap; }
  /* tronco a sinistra dal server, un ramo per rete */
  .tree { display: flex; flex-direction: column; } .bn { position: relative; padding: 12px 0 0 26px; } .bn::before, .bn::after { content: ''; position: absolute; left: 11px; border: 0 solid var(--l); } .bn::before { border-color: var(--tr); top: 0; height: 44px; border-left-width: 3px; } .bn::after { top: 41px; width: 15px; border-top-width: 3px; } .bn:not(:last-child)::before { height: 100%; }
  .bn { --tr: color-mix(in srgb, var(--sec) 45%, transparent); } .bn.dash::after { border-style: dashed; }
  .net { position: static; padding: 13px 12px 14px; gap: 12px; } .nh { display: flex; align-items: center; gap: 11px; } .ni { width: 36px; height: 36px; border-radius: 11px; display: grid; place-items: center; color: var(--l); background: var(--fill); } .nt { flex: 1; display: flex; flex-direction: column; font-size: 13.500px; } .nt b { font-size: 17px; }
  .dv { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .dd { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 13px; background: var(--fill); border-radius: 14px; padding: 9px 3px; min-width: 0; text-align: center; } .dd b { font-size: 14px; } .di { height: 58px; display: grid; place-items: center; color: var(--grn-t); } .dash .di, .dash .ni { color: var(--sec); }
  .lg { display: flex; flex-wrap: wrap; gap: 5px 16px; padding: 13px 4px 0 26px; font-size: 13px; } .lg span { display: flex; align-items: center; gap: 7px; } .lg i { width: 18px; border-top: 3px solid var(--l); } .lg .dash { border-top-style: dashed; }
  .r { display: flex; align-items: center; gap: 12px; padding: 13px 0; font-size: 16px; }
  .top { display: flex; flex-direction: column; }
  /* desktop: Internet, router e server in riga; dal server scende il tronco, con le reti ai due lati */
  @media (min-width: 900px) {
    .top { display: grid; grid-template-columns: 168px 28px minmax(0, 1fr) 28px minmax(0, 2.1fr); align-items: center; } .in { align-self: center; border-radius: 22px; flex-wrap: wrap; justify-content: flex-start; padding: 16px 18px; } .in { position: relative; } .in b { flex: 1; } .vl { width: 28px; height: 3px; } .vl.off { background: repeating-linear-gradient(90deg, var(--orange) 0 5px, transparent 5px 9px); }
    .tree { position: relative; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 56px; padding-top: 6px; } .tree::before { content: ''; position: absolute; left: calc(50% - 1.5px); top: 0; bottom: calc(100% - 100%); border-left: 3px solid color-mix(in srgb, var(--sec) 45%, transparent); }
    .bn { padding: 14px 0 0; display: flex; } .bn > .net { flex: 1; min-width: 0; } .bn::before { display: none; } .bn::after { left: auto; right: -28px; width: 28px; top: 44px; } .bn:nth-child(even)::after { right: auto; left: -28px; }
    .lg { justify-content: center; padding-left: 0; }
  }
  @media (min-width: 900px) and (max-width: 1240px) { .top { grid-template-columns: 128px 18px minmax(0, 1fr) 18px minmax(0, 1.9fr); } .top .hub { gap: 10px; padding: 12px; } .top .hub :global(img) { max-width: 72px; } .top > .hub > :global(:first-child) { display: none; } .top .hub b { font-size: 17px; } .in { padding: 14px 12px; } .vl { width: 18px; } .sv { grid-template-columns: 1fr 1fr; } }
</style>
