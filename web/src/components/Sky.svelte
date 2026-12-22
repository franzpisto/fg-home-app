<script>
  // Sole, luna, qualità dell'aria
  import { S } from '../lib/store.svelte.js';
  import { hhmm, fmt, sunTimes, sunEl } from '../lib/format.js';
  import { moon, moonPath, aqi } from '../lib/wmo.js';
  const s = $derived(sunTimes(S.now)), up = $derived(S.now > s.rise && S.now < s.set);
  const hm = (ms) => { const m = Math.round(ms / 60e3); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
  const next = $derived(S.now < s.rise ? ['All\'alba', s.rise - S.now] : up ? ['Al tramonto', s.set - S.now] : ['All\'alba', sunTimes(S.now + 864e5).rise - S.now]);
  const f = $derived(Math.max(0, Math.min(1, (S.now - s.rise) / (s.set - s.rise))));
  const delta = $derived(Math.round(((s.set - s.rise) - ((p) => p.set - p.rise)(sunTimes(S.now - 7 * 864e5))) / 60e3));
  const m = $derived(moon(S.now)), a = $derived(S.forecast?.air), q = $derived(a ? aqi(a.aqi) : null);
  const inD = (n) => (n <= 0 ? 'oggi' : n === 1 ? 'domani' : `tra ${n} giorni`);
</script>
<div class="g n">
  <div class="w c"><span class="sec l">{next[0]} mancano</span><b class="big">{hm(next[1])}</b>
    <svg viewBox="0 0 300 104" aria-hidden="true"><path d="M20 88Q150 -46 280 88z" fill="var(--orange)" opacity=".13" /><path d="M20 88Q150 -46 280 88" fill="none" stroke="var(--sec)" stroke-width="1.500" stroke-dasharray="4 4" /><path d="M6 88H294" stroke="var(--sep)" stroke-width="1.500" />
      {#if up}<circle cx={20 + 260 * f} cy={88 - 268 * f * (1 - f)} r="9" fill="#FFB52E" />{/if}</svg>
    <span class="rw"><span>{hhmm(s.rise)}</span><span>{hhmm(s.set)}</span></span>
    <span class="rw f"><span class="sec">Durata del giorno</span><b>{hm(s.set - s.rise)}</b></span><span class="rw"><span class="sec">Rispetto a 7 giorni fa</span><b>{delta === 0 ? 'uguale' : `${delta > 0 ? '+' : '−'}${Math.abs(delta)} min`}</b></span></div>
  {#if a}<div class="w c"><span class="sec l">Qualità dell'aria</span><span class="rw" style="align-items:baseline"><b class="big">{fmt(a.aqi, 0)}</b><b style="font-size:17px;color:{q[1]}">{q[0]}</b></span>
    <span class="sc" aria-hidden="true"><i style="left:{Math.min(98, a.aqi)}%"></i></span><span class="rw sec" style="font-size:12.5px"><span>0 buona</span><span>100 pessima</span></span>
    <span class="rw f p"><span><span class="sec">PM2.5</span><b>{fmt(a.pm25, 0)}</b></span><span><span class="sec">PM10</span><b>{fmt(a.pm10, 0)}</b></span><span><span class="sec">Ozono</span><b>{fmt(a.o3, 0)}</b></span><span class="sec" style="align-self:end">µg/m³</span></span></div>{/if}
  <div class="w c"><span class="rw"><span><span class="sec l">Luna</span><b class="big" style="font-size:22px">{m.name}</b><span class="sec" style="display:block">illuminata al {fmt(m.lit * 100, 0, '%')}</span></span>
    <svg viewBox="0 0 60 60" class="mo" style="width:64px" aria-hidden="true"><circle cx="30" cy="30" r="30" fill="#4A4C52" /><path d={moonPath(m.p, 30)} fill="#F2EEDF" /></svg></span>
    <span class="rw f"><span class="sec">Piena</span><b>{inD(m.full)}</b></span><span class="rw"><span class="sec">Nuova</span><b>{inD(m.fresh)}</b></span></div>
</div>
<style>
  .g { display: grid; gap: 10px; } .c { padding: 15px 16px; gap: 6px; font-size: 15px; } .l { display: block; font-size: 14px; } .big { font-size: 26px; font-weight: 600; letter-spacing: -.02em; line-height: 1.15; } svg { width: 100%; display: block; }
  .rw { display: flex; justify-content: space-between; gap: 10px; } .rw b { font-weight: 600; } .f { border-top: .5px solid var(--sep); padding-top: 11px; margin-top: 5px; } .p > span { display: flex; flex-direction: column; } .p b { font-size: 19px; }
  .sc { position: relative; height: 8px; border-radius: 4px; margin: 6px 0 2px; background: linear-gradient(90deg, #4CB860 0 20%, #E3C94A 20% 40%, #EE9A3E 40% 60%, #DB5141 60% 80%, #8E2F6B 80%); } .sc i { position: absolute; top: -4px; width: 16px; height: 16px; margin-left: -4px; box-sizing: border-box; border-radius: 8px; border: 3px solid var(--lbl); background: var(--cardsolid); }
  @media (min-width: 900px) { .g { grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; } .c > .f { margin-top: auto; } .c > svg { height: 96px; margin: auto 0; } .c .mo { width: 92px !important; } .sc { margin-top: 14px; } }
</style>
