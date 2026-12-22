<script>
  import Icon from './Icon.svelte';
  let { icon, title, color, href = '' } = $props();
</script>
<svelte:element this={href ? 'a' : 'div'} class="sc" href={href || undefined}><span style="color:{color};display:flex"><Icon n={icon} s={20} /></span><h2>{title}</h2>{#if href}<span class="ter" style="display:flex"><Icon n="chevR" s={14} sw={2.6} /></span>{/if}</svelte:element>
<style>
  .sc { display: flex; align-items: center; gap: 8px; margin: 10px 4px 0; } h2 { margin: 0; font-size: 18px; font-weight: 700; letter-spacing: -.01em; }
</style>
