<script>
  import { fresh } from '../lib/derive.js';
  const f = $derived(fresh());
</script>
<span class="fr n" class:old={!f.ok} role="status"><i class:busy={f.busy}></i>{f.txt}</span>
<style>
  .fr { display: inline-flex; align-items: center; gap: 6px; font-size: 13.5px; color: var(--sec); }
  .old { color: var(--org-t); font-weight: 600; }
  i { width: 7px; height: 7px; border-radius: 4px; background: var(--green); flex-shrink: 0; }
  .old i { background: var(--orange); }
  .busy { animation: p .7s ease-in-out infinite alternate; }
  @keyframes p { to { opacity: .25; } }
</style>
