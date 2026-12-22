<script>
  import { P } from '../lib/icons.js';
  let { n, s = 16, sw = 2, fill = 'none' } = $props();
</script>
<svg width={s} height={s} viewBox="0 0 24 24" {fill} stroke="currentColor" stroke-width={sw} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex-shrink:0"><path d={P[n]} /></svg>
