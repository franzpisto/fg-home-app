<script>
  import { MOCK } from '../lib/store.svelte.js';
  import Icon from './Icon.svelte';
  let { id, name } = $props();
  let src = $state(''), failed = $state(false), el;
  const url = () => `/api/camera/${encodeURIComponent(id)}?t=${Date.now()}`;

  // istantanea ogni 10 s, solo mentre la scheda è visibile (schermata e viewport)
  $effect(() => {
    if (MOCK) return;
    let visible = true, timer = 0;
    const load = () => {
      if (!visible || document.visibilityState !== 'visible') return;
      const im = new Image();
      im.onload = () => { src = im.src; failed = false; };
      im.onerror = () => { failed = true; };
      im.src = url();
    };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) load(); });
    io.observe(el);
    load();
    timer = setInterval(load, 10000);
    return () => { clearInterval(timer); io.disconnect(); };
  });
</script>

<div class="cam" bind:this={el}>
  {#if src && !failed}<img {src} alt="Telecamera {name}" />{:else}<span class="ph"><Icon n="camera" s={26} sw={1.6} /></span>{/if}
  <span class="nm">{name}</span>
  {#if MOCK}<span class="tg">anteprima</span>{:else if failed}<span class="tg">non raggiungibile</span>{/if}
</div>

<style>
  .cam { position: relative; aspect-ratio: 16 / 9; border-radius: 14px; background: linear-gradient(160deg, #2c2c2e, #151517); overflow: hidden; display: flex; align-items: center; justify-content: center; color: rgba(235, 235, 245, .6); }
  img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .nm { position: absolute; left: 12px; bottom: 10px; font-size: 13px; font-weight: 600; color: #fff; text-shadow: 0 1px 3px rgba(0, 0, 0, .6); }
  .tg { position: absolute; right: 12px; top: 10px; font-size: 11px; font-weight: 600; color: #fff; background: rgba(0, 0, 0, .55); border-radius: 99px; padding: 2px 8px; }
</style>
