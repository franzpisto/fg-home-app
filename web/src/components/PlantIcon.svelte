<script>
  // Icona secondo il tipo di pianta (dal nome); se non si riconosce, una foglia
  import Icon from './Icon.svelte';
  let { name, s = 26 } = $props();
  const k = $derived(/rosmar/i.test(name) ? 'r' : /pino|abete|nordmann|albero/i.test(name) ? 'p' : '');
</script>
{#if k}<svg width={s} height={s} viewBox="0 0 32 32" aria-hidden="true">
  {#if k === 'p'}<path d="M14.700 20h2.600v5h-2.600z" fill="#7A5234" /><path d="M16 1.500l5 6.500h-2.400l4.200 5.500h-2.600L25 20.500H7l4.800-7H9.200L13.400 8H11z" fill="#2E8B57" stroke="#2E8B57" stroke-linejoin="round" />
  {:else}<g fill="none" stroke-linecap="round"><path d="M16 24V4M12.500 24C12 17 10.500 12 7.500 8M19.500 24C20 17 21.500 12 24.500 8" stroke="#6E7F55" stroke-width="1.600" /><path d="M16 8l-3-2.500M16 8l3-2.500M16 12l-3.300-2.500M16 12l3.300-2.500M16 16.500l-3-2.500M16 16.500l3-2.500M9.300 11l-3.600.3M9.300 11l.7-3.700M11 15.500l-3.800.2M11 15.500l.9-3.500M22.700 11l3.600.3M22.700 11l-.7-3.700M21 15.500l3.800.2M21 15.500l-.9-3.500M12 20l-3.400-.2M20 20l3.400-.2" stroke="#4F9A6B" stroke-width="2" /></g><circle cx="16" cy="3.600" r="1.700" fill="#8E7CE0" /><circle cx="7.300" cy="7.400" r="1.500" fill="#8E7CE0" /><circle cx="24.700" cy="7.400" r="1.500" fill="#8E7CE0" />{/if}
  <path d="M9 23h14v2.500H9z" fill="#D07A50" /><path d="M10 25.500h12L20.800 31h-9.600z" fill="#B9653E" /></svg>
{:else}<Icon n="leaf" s={s * .75} />{/if}
