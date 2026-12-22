<script>
  // Paesaggio: Alpi, sponda opposta, lago e penisola; davanti il parapetto con le piante e la marmotta
  import Marmotta from './Marmotta.svelte';
  let { v, wide = false, w = 1170, m, hop = 0, still = false } = $props(); // v = skyView(), w = larghezza del disegno sul computer, m = marmotta()
  const uid = $props.id();
  const c = $derived(v.c), W = $derived(wide ? w : 390), panes = $derived(wide ? Math.ceil(W / 390) : 1), mx = $derived(Math.round(W * .56)), px = $derived(wide ? W - 520 : 0), cloudy = $derived(v.kind !== 'clear'), sun = $derived(!v.night && (v.kind === 'clear' || v.kind === 'partly'));
  const glow = $derived(v.light === 'dawn' || v.light === 'dusk' ? '#F2874A' : v.light === 'morning' || v.light === 'golden' ? '#F6AE3F' : '#F6C344');
  // il sole va da sinistra a destra; in alto resta a destra delle scritte
  const sy = $derived(Math.max(34, 100 - Math.max(-4, v.el) * 3.2)), sx = $derived.by(() => { const x = W * (.1 + v.frac * .8); return sy < 88 ? Math.max(wide ? W * .5 : 300, x) : x; });
  const lit = $derived(v.night || v.light === 'dawn' || v.light === 'dusk'), xmas = new Date().getMonth() === 11;
  const stars = [[40, 30], [96, 58], [150, 22], [214, 48], [262, 18], [372, 84], [70, 96], [186, 88], [330, 30], [20, 72]];
  const pts = $derived(Array.from({ length: panes }, (_, k) => stars.map(([x, y]) => [x + k * 391, y + (k % 2) * 5])).flat());
  const drops = $derived(Array.from({ length: 40 * panes }, (_, i) => [(i * 71) % W, (i * 47) % 200]));
</script>
{#snippet clouds(dx)}<g transform="translate({dx} 0)" fill={c.cloud} opacity={v.kind === 'partly' ? .75 : .95}><ellipse cx="90" cy="54" rx="48" ry="16" /><ellipse cx="116" cy="44" rx="30" ry="18" /><ellipse cx="66" cy="48" rx="24" ry="13" /><ellipse cx="270" cy="40" rx="56" ry="17" /><ellipse cx="298" cy="30" rx="32" ry="19" /><ellipse cx="244" cy="34" rx="26" ry="13" />{#if v.kind !== 'partly'}<ellipse cx="184" cy="80" rx="46" ry="13" /><ellipse cx="206" cy="71" rx="28" ry="15" /><ellipse cx="160" cy="75" rx="22" ry="11" /><ellipse cx="352" cy="70" rx="40" ry="12" /><ellipse cx="366" cy="62" rx="24" ry="12" />{/if}</g>{/snippet}
<svg viewBox="0 0 {W} 216" aria-hidden="true">
  <defs><linearGradient id="s{uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={c.s1} /><stop offset="1" stop-color={c.s2} /></linearGradient></defs>
  <rect width={W} height="142" fill="url(#s{uid})" />
  {#if v.night && v.kind === 'clear'}{#each pts as [x, y], i}<circle cx={x} cy={y} r={1 + (i % 3) * .2} fill="#E8E2CC" opacity=".8" />{/each}{/if}
  {#if v.night && (v.kind === 'clear' || v.kind === 'partly')}<circle cx={wide ? mx : 300} cy="50" r="15" fill="#F2EBD3" /><circle cx={wide ? mx + 8 : 308} cy="44" r="13" fill={c.s1} />{/if}
  {#if sun}<circle cx={sx} cy={sy} r="32" fill={glow} opacity=".2" /><circle cx={sx} cy={sy} r="19" fill={glow} />{/if}
  {#if cloudy}{#each { length: panes } as _, k}{@render clouds(k * 390)}{/each}{/if}
  <g id="l{uid}">
    <path d="M0 116L34 90 58 102 92 66 122 94 150 78 178 98 214 60 246 88 272 74 304 98 340 68 372 92 390 84V126H0z" fill={c.alps} opacity={v.kind === 'fog' ? .3 : 1} />
    <path d="M80 77L92 66 104 77 98 75 92 80 86 74zM202 72L214 60 227 73 220 71 214 76 208 70zM330 77L340 68 351 78 345 76 340 80 335 75z" fill={c.cap} opacity={v.kind === 'fog' ? .3 : 1} />
    <path d="M0 134Q60 116 120 126T240 120T390 128V142H0z" fill={c.far} />
    {#each [38, 74, 88, 132, 168, 214, 236, 290] as x, i}{@const y = [128, 125, 127, 129, 126, 128, 125, 129][i]}<path d="M{x} {y}v-3.500l3-2.500 3 2.500v3.500z" fill={c.wall} /><path d="M{x - .8} {y - 3.200}l3.800-3.200 3.800 3.200z" fill="#B5553E" />{#if lit}<rect x={x + 2} y={y - 2.500} width="2" height="1.800" fill="#F6D27A" />{/if}{/each}
  </g>
  {#each { length: panes - 1 } as _, k}<use href="#l{uid}" transform={k % 2 ? `translate(${(k + 1) * 390} 0)` : `translate(${(k + 2) * 390} 0) scale(-1 1)`} />{/each}
  <rect y="140" width={W} height="66" fill={c.lake} />
  <g stroke="#fff" stroke-width="1.400" stroke-linecap="round" opacity={v.night ? .16 : .5}><path id="w{uid}" d="M30 153h18M96 162h26M164 154h14M60 175h20M200 168h24M146 183h16M232 152h14M176 194h26" />{#each { length: panes - 1 } as _, k}<use href="#w{uid}" x={270 + k * 390} /><use href="#w{uid}" x={390 + k * 390} y="3" />{/each}</g>
  {#if sun || (v.night && v.kind === 'clear')}{@const x = v.night ? (wide ? mx : 300) : sx}<path d="M{x - 7} 145h14M{x - 11} 151h22M{x - 8} 158h16M{x - 12} 166h24" stroke={v.night ? '#F2EBD3' : glow} stroke-opacity=".55" stroke-width="2" stroke-linecap="round" />{/if}
  <ellipse cx={wide ? W * .45 : 178} cy="144" rx="20" ry="4" fill={c.near} />
  {#if !v.night && v.kind !== 'rain'}<g transform="translate({wide ? W * .58 : 196} 164) scale(1.250)"><path d="M0 0h12l-2 4H2z" fill="#F2F2EE" /><path d="M6 -1v-15l7 14z" fill="#fff" /><path d="M5 -2v-11l-5 11z" fill="#fff" opacity=".8" /></g>{/if}
  <!-- penisola -->
  <g transform="translate({px} 0)">
    <path d="M226 158Q262 120 318 126 362 130 400 146{wide ? 'Q470 158 530 150V206H262' : 'V206H262'}Q236 190 226 158z" fill={c.near} />
    <path d="M258 168l42-9M260 176l46-10M264 184l48-10M270 192l48-10" stroke={c.vine} stroke-width="1.500" stroke-linecap="round" />
    <g fill={c.tree}><circle cx="324" cy="127" r="9" /><circle cx="338" cy="131" r="11" /><circle cx="354" cy="135" r="9" /><circle cx="370" cy="139" r="10" /><circle cx="386" cy="143" r="9" /><circle cx="286" cy="137" r="6" /><circle cx="277" cy="141" r="5" /></g>
    <g><path d="M300 124h16v13h-16z" fill={c.wall} /><path d="M298 125l10-8 10 8z" fill="#B5553E" /><path d="M312 116h6v21h-6z" fill={c.wall} /><path d="M311 117l4-7 4 7z" fill="#B5553E" /><path d="M303.500 128.500h2.500v3h-2.500zM308 128.500h2.500v3h-2.500z" fill={lit ? '#F6D27A' : '#7C8A92'} /></g>
  </g>
  {#if v.kind === 'rain'}<g stroke="#E6F0FA" stroke-opacity=".6" stroke-width="1.300" stroke-linecap="round">{#each drops as [x, y]}<path d="M{x} {y}l-3 11" />{/each}</g>{:else if v.kind === 'snow'}<g fill="#fff">{#each drops as [x, y], i}<circle cx={x} cy={y} r={1.200 + (i % 3) * .5} />{/each}</g>{/if}
  <!-- la loggia -->
  <rect y="204" width={W} height="5" fill={c.ledt} /><rect y="209" width={W} height="7" fill={c.led} />{#if v.kind === 'snow'}<rect y="202" width={W} height="3.500" rx="1.700" fill="#fff" />{/if}
  <g transform="translate({wide ? 300 : 0} 0)">
    <g transform="translate(30 204)"><g stroke={m.thirsty.includes('Rosmarino') ? '#A8994F' : v.night ? '#4B6F5C' : '#6E9A78'} stroke-width="2.800" stroke-linecap="round" fill="none">{#each [-4, -3, -2, -1, 0, 1, 2, 3, 4] as i}<path d="M{i * 1.300} -10Q{i * 2.200} -20 {i * 3.200} {-29 + Math.abs(i) * 2.200}" />{/each}</g><path d="M-9 -11h18l-2 11H-7z" fill="#D9D3C7" /></g>
    <g transform="translate(71 204)"><path d="M-3 -18h6v8h-6z" fill="#6B4A2E" /><path d="M0 -41L-21 -16H21zM0 -52L-17.500 -29H17.500zM0 -62L-13 -41H13z" fill={v.night ? '#23512D' : '#2F6B3A'} stroke={v.night ? '#173820' : '#1F4A28'} stroke-width="1.100" stroke-linejoin="round" /><path d="M-11 -12h22l-3 12H-8z" fill="#B5623F" /><path d="M-13 -14h26v4h-26z" fill="#C97550" />
      {#if xmas}<g><circle cx="-8" cy="-22" r="2.300" fill="#E5484D" /><circle cx="8" cy="-24" r="2.300" fill="#F6C344" /><circle cx="0" cy="-31" r="2.100" fill="#4C8DF6" /><circle cx="-7" cy="-37" r="2" fill="#F6C344" /><circle cx="6.500" cy="-40" r="2" fill="#E5484D" /><circle cx="0" cy="-49" r="1.800" fill="#3FA34D" /><path d="M0 -70l2 4.300 4.700.5-3.500 3.100 1 4.600-4.200-2.400-4.200 2.400 1-4.600-3.500-3.100 4.700-.5z" fill="#F6C344" /></g>{/if}</g>
    {#each [['Rosmarino', 11, 176], ['Pino Alpino', 50, 158]] as [n, x, y]}{#if m.thirsty.includes(n)}<g transform="translate({x} {y})"><path class="dr" d="M0 -9Q7 0 7 4.500A7 7 0 0 1 -7 4.500Q-7 0 0 -9z" fill="#3E9BFF" stroke="#fff" stroke-width="1.800" /></g>{/if}{/each}
    <g transform="translate(103 157) scale(.37)" class:still><Marmotta {m} {hop} /></g>
  </g>
</svg>
<style>svg { display: block; width: 100%; height: auto; } .dr { animation: dr 1.800s ease-in-out infinite; } @keyframes dr { 50% { transform: translateY(-4px); } } .still :global(*) { animation: none !important; } @media (prefers-reduced-motion: reduce) { .dr { animation: none; } }</style>
