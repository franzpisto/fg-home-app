<script>
  // Piantina di casa: si toccano le stanze da pulire; sopra, se allineata, la mappa viva del robot (percorso e posizione)
  import { VB, AREAS, WALLS, WINDOWS } from '../lib/casa.js';
  let { sel = [], known = [], tap = () => {}, base = null, busy = false, target = [], overlay = null, layer = null, robot = null, placing = false, place = () => {}, align = null, onalign = () => {} } = $props();
  let svg, drag = null;
  const pt = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return { x: Math.round(p.x), y: Math.round(p.y) }; };
  const box = (s) => { const [x, y, width, height] = s.split(' ').map(Number); return { x, y, width, height }; };
  // il robot disegnato: alla base, oppure nella stanza che sta pulendo (posizione vera solo con la mappa sovrapposta)
  const work = $derived(AREAS.find((a) => target.includes(a.id)));
  const pos = $derived(robot ? robot : busy ? (work ? { x: work.bot[0], y: work.bot[1] } : null) : base);
  const down = (e) => { if (!align) return; e.preventDefault(); svg.setPointerCapture(e.pointerId); const p = pt(e); drag = { dx: align.x - p.x, dy: align.y - p.y }; };
  const move = (e) => { if (!align || !drag) return; const p = pt(e); onalign({ ...align, x: Math.round(p.x + drag.dx), y: Math.round(p.y + drag.dy) }); };
  const hit = (a) => { if (!placing && !align) tap(a.id); };
</script>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<svg bind:this={svg} viewBox={VB.join(' ')} class:grab={align} class:cross={placing} onclick={(e) => placing && place(pt(e))} onpointerdown={down} onpointermove={move} onpointerup={() => (drag = null)} onpointercancel={() => (drag = null)}>
  <path d="M46 46H854V1004H46z" class="sub" />
  {#each AREAS as a (a.id)}{@const on = sel.includes(a.id)}{@const ok = known.includes(a.id)}
    <path d={a.d} class="rm" class:out={a.out} class:on class:no={!ok} class:run={busy && target.includes(a.id)} role="button" tabindex={placing || align ? -1 : 0} aria-pressed={on} aria-label="{a.name}, {a.m2} metri quadri" onclick={() => hit(a)} onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); hit(a); } }} />{/each}
  {#if layer}<clipPath id="fgp">{#each AREAS as a (a.id)}<path d={a.d} />{/each}</clipPath><g clip-path="url(#fgp)" pointer-events="none" class="ly"><image href={layer.src} x={layer.x} y={layer.y} width={layer.w} height={layer.h} preserveAspectRatio="none" transform="rotate({layer.rot} {layer.x + layer.w / 2} {layer.y + layer.h / 2})" /></g>{/if}
  <g class="fur"><rect x="66" y="90" width="110" height="230" rx="10" class="so" /><path d="M96 100V310M96 205H176" /><rect x="250" y="150" width="110" height="110" rx="8" class="un" /><rect x="600" y="180" width="170" height="110" rx="6" class="un" /><path d="M530 62H838V112H530z" />
    <rect x="534" y="414" width="180" height="80" rx="12" /><circle cx="790" cy="560" r="24" /><rect x="160" y="730" width="240" height="250" rx="10" class="un" /><path d="M176 900h96v64h-96zM288 900h96v64h-96z" /><circle cx="780" cy="920" r="40" /></g>
  {#each WINDOWS as w}<rect {...box(w)} class="win" />{/each}{#each WALLS as w}<rect {...box(w)} class="wl" />{/each}
  {#if overlay}<image href={overlay.src} x={overlay.x} y={overlay.y} width={overlay.w} height={overlay.w} preserveAspectRatio="xMidYMid meet" transform="rotate({overlay.rot} {overlay.x + overlay.w / 2} {overlay.y + overlay.w / 2})" opacity={align ? .65 : .8} pointer-events="none" />{/if}
  <g class="tx" pointer-events="none">{#each AREAS as a (a.id)}{@const i = sel.includes(a.id)}{@const w = i || (busy && target.includes(a.id))}<text x={a.at[0]} y={a.at[1]} class:w>{a.name}</text><text x={a.at[0]} y={a.at[1] + 32} class="m" class:w>{a.m2} m²</text>{#if i}<g transform="translate({a.at[0]} {a.at[1] - 62})"><circle r="21" fill="#fff" /><path d="M-9 0l6 7 12-14" class="ck" /></g>{/if}{/each}</g>
  {#if base}<g transform="translate({base.x} {base.y})" pointer-events="none"><rect x="-26" y="-12" width="52" height="24" rx="8" class="bs" /></g>{/if}
  {#if pos && !(overlay && busy && !robot)}<g style="transform:translate({pos.x}px,{pos.y}px)" class="rb" class:glide={busy} pointer-events="none"><g class:mv={busy && !robot}><circle r="25" class="r1" /><path d="M-17 -8a19 19 0 0 1 34 0" class="r2" /><circle cy="4" r="7" class="r3" /></g></g>{/if}
</svg>
<style>
  svg { display: block; width: 100%; height: 100%; touch-action: manipulation; user-select: none; -webkit-user-select: none; --w: #3A3F46; --r: #F3EEE5; --f: #B9AE9C; --o: #E4EBDD; --t: #2B2F35; } .grab { cursor: grab; touch-action: none; } .cross { cursor: crosshair; } @media (prefers-color-scheme: dark) { svg { --w: #8A919B; --r: #2C2A27; --f: #5E574C; --o: #262C24; --t: #F1EEE9; } }
  .sub { fill: var(--r); } .rm { fill: var(--r); cursor: pointer; transition: fill .18s; } .rm.out { fill: var(--o); } .out.no { opacity: 1; cursor: default; } .so { fill: var(--r); } .un { fill: var(--r); fill-opacity: .5; } .rm:focus-visible { outline: none; stroke: var(--blue); stroke-width: 10; } .rm.on { fill: #2F6FE0; } .rm.no { opacity: .75; } .rm.run { fill: #2F6FE0; animation: p 1.800s ease-in-out infinite alternate; } @keyframes p { to { fill: #6E9DF0; } } .grab .rm, .cross .rm { cursor: inherit; }
  .fur { fill: none; stroke: var(--f); stroke-width: 3; pointer-events: none; } .mon { stroke: var(--w); stroke-width: 7; stroke-linecap: round; } .tv { stroke: var(--w); stroke-width: 7; } .wl { fill: var(--w); } .win { fill: #9CC3E0; } .dr { fill: none; stroke: var(--f); stroke-width: 3; pointer-events: none; }
  text { text-anchor: middle; font-size: 34px; font-weight: 700; fill: var(--t); letter-spacing: -.02em; paint-order: stroke; stroke: var(--r); stroke-width: 9; } .m { font-size: 26px; font-weight: 500; } text.w { fill: #fff; stroke: #2F6FE0; } .ck { fill: none; stroke: #2F6FE0; stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
  .bs { fill: var(--w); } .glide { transition: transform 1.200s; } .ly { animation: ly .35s ease-out; } @keyframes ly { from { opacity: 0; } } .r1 { fill: #fff; stroke: #2B2F35; stroke-width: 4; } .r2 { fill: none; stroke: #2B2F35; stroke-width: 4; stroke-linecap: round; } .r3 { fill: #E4572E; } .mv { animation: m 5s linear infinite; } @keyframes m { 0%, 100% { transform: translate(-50px, 0); } 25% { transform: translate(50px, 0) rotate(8deg); } 50% { transform: translate(50px, 50px) rotate(180deg); } 75% { transform: translate(-50px, 50px) rotate(188deg); } }
  @media (prefers-reduced-motion: reduce) { .mv, .rm.run { animation: none; } }
</style>
