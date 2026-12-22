<script>
  import { fly } from 'svelte/transition';
  import { cubicOut } from 'svelte/easing';
  import { R, TABS, keep } from './lib/router.svelte.js';
  import { ui } from './lib/store.svelte.js';
  import Home from './pages/Home.svelte';
  import Meteo from './pages/Meteo.svelte';
  import Treni from './pages/Treni.svelte';
  import Sistema from './pages/Sistema.svelte';
  import Agenda from './pages/Agenda.svelte';
  import Impostazioni from './pages/Impostazioni.svelte';
  import Storico from './pages/Storico.svelte';
  import Stanza from './pages/Stanza.svelte';
  import Robot from './pages/Robot.svelte';
  import Nodo from './pages/Nodo.svelte';
  import Backdrop from './components/Backdrop.svelte';
  import Nav from './components/Nav.svelte';

  const pages = { meteo: Meteo, treni: Treni, sistema: Sistema, agenda: Agenda, impostazioni: Impostazioni, storico: Storico };
  const tab = (p) => TABS.includes(p);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // letta al momento: con il gesto di iOS (R.snap) la pagina cambia di colpo, perché l'animazione l'ha già fatta il telefono
  const move = (node, o) => fly(node, R.snap ? { ...o, duration: 0 } : o);
  // la pagina uscente non deve mai intercettare tocchi
  const noTouch = (e) => { e.currentTarget.style.pointerEvents = 'none'; };
</script>

<!-- le voci del menu cambiano senza animazione, i dettagli scorrono da destra -->
<div class="main" class:wide={ui.wide} class:snap={R.snap}>
  <Backdrop />
  <div class="layer home" class:away={R.page === 'meteo'} class:under={!!R.page && !tab(R.page)} class:hid={tab(R.page) && !!R.page && R.page !== 'meteo'} inert={!!R.page}><Home /></div>
  {#each R.page ? [R.page] : [] as p (p)}
    {@const Page = p.startsWith('stanza-') ? Stanza : p.startsWith('nodo-') ? Nodo : p === 'robot' ? Robot : pages[p]}
    {@const ms = reduce || tab(p) ? 0 : ui.wide ? 150 : 240}
    <div class="layer detail" class:scenic={p === 'meteo'} style:z-index={tab(p) ? 1 : 2} onoutrostart={noTouch} use:keep transition:move={p === 'meteo' ? { y: -130, duration: reduce ? 0 : 420, easing: cubicOut, opacity: 0 } : ui.wide ? { x: 24, duration: ms, easing: cubicOut, opacity: 0 } : { x: '100%', duration: ms, easing: cubicOut, opacity: 1 }}><Page /></div>
  {/each}
</div>
<Nav />
