<script>
  import { hhmm } from '../lib/format.js';
  import { evColor, dayLabel, span, spanLabel } from '../lib/when.js';
  let { items, day = false } = $props();
  const d = (s) => new Date(s.includes('T') ? s : s + 'T00:00:00');
  const when = (e) => span(e).multi ? spanLabel(e) : (day ? dayLabel(d(e.start)) + ', ' : '') + (e.all_day ? 'tutto il giorno' : `${hhmm(d(e.start))} – ${hhmm(d(e.end))}`);
</script>
{#each items as e (e.start + e.summary)}
  <span class="ev n"><i style="background:{evColor(e)}"></i><span style="min-width:0"><b>{e.summary}</b><span class="sec">{when(e)}{e.location ? ` · ${e.location}` : ''}</span></span></span>
{/each}
<style>
  .ev { display: flex; gap: 11px; font-size: 14px; } i { width: 4px; border-radius: 2px; flex-shrink: 0; }
  b { display: block; font-size: 16px; font-weight: 600; line-height: 1.25; }
</style>
