<script>
  import E from '../lib/entities.js';
  import { S, ui, loadTrains } from '../lib/store.svelte.js';
  import Detail from '../components/Detail.svelte';
  import Trains from '../components/Trains.svelte';
  import StationPlan from '../components/StationPlan.svelte';
  import DialClock from '../components/DialClock.svelte';
  import { hhmm } from '../lib/format.js';
  loadTrains();
  const day = $derived(new Date(S.now).toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' }));
  const first = $derived((S.trains || []).find((t) => t.act >= S.now - 60e3)), m = $derived(first ? Math.round((first.act - S.now) / 60e3) : 0);
</script>
<Detail title="Treni da {E.trains.station}" wide>
  {#if S.offline}<div class="w sec">Orari non disponibili senza il server.</div>
  {:else}<div class="t2"><div class="l">
    {#if ui.wide}<div class="w ck n"><DialClock size={204} /><span><span class="sec dy">{day}</span>{#if first}<b>{m <= 0 ? 'in partenza' : `tra ${m} min`}</b><span class="hd">{first.head}</span><span class="sec">{hhmm(first.act)}{first.platform ? `, binario ${first.platform}` : ''}</span>{/if}</span></div>{/if}
    <StationPlan /></div><Trains open /></div>{/if}
</Detail>
<style>
  .t2, .l { display: flex; flex-direction: column; gap: 12px; min-width: 0; } .ck { flex-direction: row; align-items: center; gap: 28px; padding: 26px 30px; } .ck > span { display: flex; flex-direction: column; font-size: 17px; } .ck b { font-size: 40px; font-weight: 700; letter-spacing: -.03em; line-height: 1.150; } .hd { font-size: 21px; font-weight: 600; } .dy::first-letter { text-transform: uppercase; }
  @media (min-width: 900px) { .t2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: start; } .l { gap: 16px; position: sticky; top: 16px; } }
</style>
