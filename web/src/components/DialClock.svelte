<script>
  // Orologio analogico da parete, disegno nostro: quadrante con i numeri, lancette arrotondate, secondi che scorrono in modo continuo
  import { onMount } from 'svelte';
  let { size = 112 } = $props();
  let t = $state(Date.now());
  let k = $state(0); // cambia quando l'app torna in primo piano: la lancetta dei secondi riparte dal punto giusto
  onMount(() => {
    const tick = () => { if (document.visibilityState === 'visible') t = Date.now(); }, back = () => { tick(); k++; };
    const id = setInterval(tick, 2000); document.addEventListener('visibilitychange', back);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', back); };
  });
  const d = $derived(new Date(t)), m = $derived(d.getMinutes()), h = $derived(d.getHours()), mf = $derived(m + d.getSeconds() / 60);
  const P = (n, r) => [100 + r * Math.sin(n * Math.PI / 6), 100 - r * Math.cos(n * Math.PI / 6)];
</script>
<svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label="Ore {h}:{String(m).padStart(2, '0')}">
  <defs><linearGradient id="dcm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F2F4F6" /><stop offset=".45" stop-color="#A9B0B8" /><stop offset=".7" stop-color="#D5DADF" /><stop offset="1" stop-color="#868E97" /></linearGradient></defs>
  <circle cx="100" cy="100" r="94" class="f" />
  {#each { length: 60 } as _, i}<path d="M100 {i % 5 ? 13 : 12}V{i % 5 ? 17 : 21}" class="tk" class:h={!(i % 5)} transform="rotate({i * 6} 100 100)" />{/each}
  {#each [3, 6, 9, 12] as n}<text x={P(n, 64)[0]} y={P(n, 64)[1] + 10} text-anchor="middle">{n}</text>{/each}
  <path d="M100 100V60" class="hh" transform="rotate({((h % 12) + mf / 60) * 30} 100 100)" /><path d="M100 100V34" class="mh" transform="rotate({mf * 6} 100 100)" />
  {#key k}<path d="M100 118V26" class="sh" style="animation-delay:-{Date.now() % 60000}ms" />{/key}<circle cx="100" cy="100" r="7" class="pin" />
</svg>
<style>
  svg { display: block; flex-shrink: 0; --k: #17345C; --f: #fff; --s: #F2A900; } @media (prefers-color-scheme: dark) { svg { --k: #DCE8F8; --f: #14233A; } }
  .f { fill: var(--f); stroke: url(#dcm); stroke-width: 9; } text { font-size: 28px; font-weight: 700; fill: var(--k); } .tk { stroke: var(--k); stroke-width: 1.600; opacity: .5; } .tk.h { stroke-width: 2.600; opacity: .85; }
  path { stroke-linecap: round; } .hh { stroke: var(--k); stroke-width: 10; } .mh { stroke: var(--k); stroke-width: 6.500; } .sh { stroke: var(--s); stroke-width: 3; transform-origin: 100px 100px; animation: sec 60s linear infinite; } @keyframes sec { to { transform: rotate(360deg); } } .pin { fill: var(--s); stroke: var(--f); stroke-width: 2; }
</style>
