<script>
  // Disegno della marmotta, con braccio che indica, annaffiatoio, fischio e sonno
  let { m, hop = 0 } = $props();
</script>
{#if m.sleep}<g transform="translate(6 32) scale(.86)" class="mt"><g stroke="#4A3326" stroke-width="3" stroke-linejoin="round" class="br">
    <ellipse cx="70" cy="92" rx="56" ry="28" fill="#B98A5E" /><ellipse cx="74" cy="102" rx="36" ry="12" fill="#F4DDB8" stroke="none" /><ellipse cx="44" cy="106" rx="24" ry="9" fill="#8E6440" /><circle cx="120" cy="88" r="26" fill="#B98A5E" /><circle cx="106" cy="64" r="8" fill="#B98A5E" />
    <path d="M98 66Q118 30 142 66z" fill={m.acc.xmas ? '#C8323A' : '#46604E'} /><circle cx="146" cy="58" r="6" fill="#F2F2EE" /><ellipse cx="138" cy="98" rx="13" ry="10" fill="#F4DDB8" /><ellipse cx="147" cy="93" rx="5" ry="4" fill="#4A3326" stroke="none" /><path d="M114 86q6 5 12 0" stroke="#2B1F17" stroke-width="2.500" fill="none" stroke-linecap="round" /><ellipse cx="114" cy="98" rx="6" ry="4" fill="#F29C8F" stroke="none" opacity=".75" /></g>
    <g class="zz" font-weight="700" fill="#fff"><text x="160" y="50" font-size="18">z</text><text x="174" y="34" font-size="24">z</text><text x="190" y="14" font-size="31">Z</text></g></g>
{:else}{#key hop}<g class="mt" class:hop={hop > 0}><g transform={m.left ? 'translate(178 0) scale(-1 1)' : ''}><g stroke="#4A3326" stroke-width="3" stroke-linejoin="round" class="sw" class:puff={m.pose === 'whistle'}>
    <ellipse cx="50" cy="116" rx="17" ry="9" fill="#8E6440" transform="rotate(-24 50 116)" /><ellipse cx="76" cy="124" rx="12" ry="7" fill="#7A5536" /><ellipse cx="102" cy="125" rx="12" ry="7" fill="#8E6440" />
    <ellipse cx="86" cy="82" rx="31" ry="42" fill="#B98A5E" /><ellipse cx="97" cy="88" rx="17" ry="30" fill="#F4DDB8" stroke="none" />
    {#if m.acc.rain}<path d="M112 78V-28" stroke="#3E5A2E" stroke-width="4" stroke-linecap="round" fill="none" /><path d="M58 -28Q112 -66 166 -28 112 -36 58 -28z" fill="#6FA34A" />{/if}
    <ellipse cx="106" cy="86" rx="9" ry="7" fill="#8E6440" />
    {#if m.pose === 'water'}<g class="pour"><path d="M150 62l30 -2 2 27h-30z" fill="#4C8DF6" /><path d="M181 70l20-14M152 58q14-18 27-1" fill="none" stroke-width="5" stroke="#2F62B8" /><path d="M196 49l12 9" stroke-width="5" stroke="#2F62B8" /></g>{/if}
    {#if ['water', 'plants', 'point'].includes(m.pose)}<path d="M108 74Q128 82 {m.pose === 'water' ? '150 74' : '146 62'}" fill="none" stroke-width="17" stroke-linecap="round" /><path d="M108 74Q128 82 {m.pose === 'water' ? '150 74' : '146 62'}" fill="none" stroke="#8E6440" stroke-width="11.500" stroke-linecap="round" />{:else}<ellipse cx="112" cy="74" rx="9" ry="7" fill="#8E6440" />{/if}
    {#if m.acc.scarf}<rect x="72" y="44" width="42" height="11" rx="5.500" fill="#D2553C" /><path d="M80 50L62 68 72 72 88 56z" fill="#D2553C" />{/if}
    <circle cx="76" cy="0" r="9" fill="#B98A5E" /><circle cx="76" cy="0" r="4.500" fill="#E9A995" stroke="none" /><circle cx="96" cy="22" r="30" fill="#B98A5E" /><ellipse cx="116" cy="32" rx="15" ry="12" fill="#F4DDB8" /><ellipse cx="127" cy="25" rx="5.500" ry="4.500" fill="#4A3326" stroke="none" />
    {#if m.pose === 'whistle'}<ellipse cx="123" cy="42" rx="4" ry="5" fill="#4A3326" stroke-width="2" />{:else}<rect x="116" y="39" width="9" height="8" rx="2.500" fill="#fff" stroke-width="2" />{/if}
    <ellipse cx="96" cy="36" rx="6" ry="4" fill="#F29C8F" stroke="none" opacity=".75" /><g class="eye" stroke="none"><circle cx="104" cy="15" r="7" fill="#2B1F17" /><circle cx="106.500" cy="12.500" r="2.600" fill="#fff" /></g>
    {#if m.acc.shades}<g stroke="none"><rect x="95" y="8" width="23" height="13" rx="5" fill="#111" /><path d="M95 13L78 7" stroke="#111" stroke-width="3" /></g>{/if}
    {#if m.acc.hat}<path d="M66 6Q96 -40 128 2z" fill={m.acc.xmas ? '#C8323A' : '#46604E'} /><rect x="64" y="-2" width="66" height="10" rx="5" fill={m.acc.xmas ? '#F2F2EE' : '#36493D'} /><circle cx="96" cy="-26" r="7" fill="#F2F2EE" />{/if}
  </g>{#if m.pose === 'whistle'}<g class="wh" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M136 38q7-1 9-8" /><path d="M140 46q14-1 18-15" /><path d="M144 54q21-2 27-22" /></g>{/if}</g></g>{/key}{/if}
<style>
  .br, .sw { transform-box: fill-box; transform-origin: 50% 100%; } .br { animation: br 3.200s ease-in-out infinite; } .sw { animation: br 4s ease-in-out infinite; } @keyframes br { 50% { transform: scale(1.012, 1.025); } } .puff { animation: pf .6s ease-in-out infinite; } @keyframes pf { 40% { transform: scale(1.02, 1.05); } }
  .hop { animation: hop .55s cubic-bezier(.3, .7, .4, 1); } @keyframes hop { 0%, 100% { transform: none; } 15% { transform: translateY(5px) scale(1, .96); } 50% { transform: translateY(-34px); } 85% { transform: translateY(3px) scale(1, .98); } } .mt { transform-box: fill-box; transform-origin: 50% 100%; }
  .eye { transform-box: fill-box; transform-origin: center; animation: bl 5.500s infinite; } @keyframes bl { 0%, 95%, 100% { transform: none; } 97.500% { transform: scaleY(.1); } }
  .pour { transform-box: fill-box; transform-origin: 0 50%; animation: po 2.400s ease-in-out infinite; } @keyframes po { 0%, 30%, 100% { transform: none; } 55%, 80% { transform: rotate(16deg); } }
  .wh path { animation: wh .6s ease-out infinite; } .wh path:nth-child(2) { animation-delay: .12s; } .wh path:nth-child(3) { animation-delay: .24s; } @keyframes wh { 0% { opacity: 0; } 30% { opacity: 1; } 100% { opacity: 0; transform: translateX(6px); } }
  .zz text { animation: zz 3s ease-out infinite; opacity: 0; } .zz text:nth-child(2) { animation-delay: 1s; } .zz text:nth-child(3) { animation-delay: 2s; } @keyframes zz { 20% { opacity: 1; } 100% { transform: translate(10px, -16px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .br, .sw, .hop, .eye, .pour, .wh path, .zz text { animation: none; opacity: 1; } }
</style>
