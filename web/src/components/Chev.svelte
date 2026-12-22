<script>
  import Icon from './Icon.svelte';
  let { abs = false } = $props(); // abs: in alto a destra nella scheda
</script>
<span class="chv" class:abs aria-hidden="true"><Icon n="chevR" s={14} sw={2.4} /></span>
