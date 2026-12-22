<script>
  // Disegni dei dispositivi; la spia segue lo stato
  let { kind, ok = true, w = 84 } = $props();
  const g = $derived(ok ? '#3CC466' : '#FF9F0A');
</script>
<svg viewBox="0 0 96 60" width={w} height={w * .625} class:off={!ok} aria-hidden="true">
      {#if kind === 'router'}<path d="M22 30V8M74 30V8" stroke="#8D949D" stroke-width="3" stroke-linecap="round" /><rect x="12" y="28" width="72" height="22" rx="6" fill="#F4F5F7" stroke="#B4BAC2" stroke-width="1.200" /><path d="M24 39h22" stroke="#B4BAC2" stroke-width="2" stroke-linecap="round" /><circle cx="70" cy="39" r="2.600" fill={g} />
    {:else if kind === 'pc'}<rect x="16" y="20" width="64" height="26" rx="5" fill="#3A3F46" /><path d="M24 28h26M24 33h26M24 38h26" stroke="#6B727B" stroke-width="2" stroke-linecap="round" /><circle cx="70" cy="33" r="3" fill={g} />
    {:else if kind === 'station'}<path d="M48 34v22" stroke="#8D949D" stroke-width="4" /><rect x="34" y="16" width="28" height="22" rx="6" fill="#F4F5F7" stroke="#B4BAC2" stroke-width="1.200" /><path d="M34 12h28l-4-6H38z" fill="#5E86B8" /><circle cx="48" cy="29" r="2.600" fill={g} />
    {:else if kind === 'gateway'}<path d="M66 26V8" stroke="#8D949D" stroke-width="3" stroke-linecap="round" /><rect x="22" y="24" width="52" height="28" rx="6" fill="#F4F5F7" stroke="#B4BAC2" stroke-width="1.200" /><circle cx="34" cy="38" r="2.600" fill={g} />
    {:else if kind === 'room' || kind === 'module'}<rect x="37" y={kind === 'room' ? 5 : 20} width="22" height={kind === 'room' ? 50 : 35} rx="10" fill="#C9CED5" stroke="#A9B1BA" stroke-width="1.200" /><path d="M48 {kind === 'room' ? 20 : 32}v12" stroke={g} stroke-width="3" stroke-linecap="round" />
    {:else if kind === 'robot'}<circle cx="48" cy="30" r="26" fill="#F4F5F7" stroke="#B4BAC2" stroke-width="1.400" /><circle cx="48" cy="23" r="8" fill="#DDE1E6" stroke="#B4BAC2" /><circle cx="48" cy="44" r="2.600" fill={g} />
    {:else if kind === 'plug'}<rect x="26" y="8" width="44" height="44" rx="12" fill="#F4F5F7" stroke="#B4BAC2" stroke-width="1.200" /><path d="M48 18l13 7.500v9L48 42l-13-7.500v-9z" fill="none" stroke="#B4BAC2" stroke-width="1.500" /><circle cx="41" cy="30" r="2.400" fill="#4A5058" /><circle cx="55" cy="30" r="2.400" fill="#4A5058" /><circle cx="48" cy="34.500" r="2.400" fill="#4A5058" /><circle cx="63" cy="15" r="2.600" fill={g} />
    {:else if kind === 'phone'}<rect x="35" y="5" width="26" height="50" rx="6" fill="#2C2F35" /><rect x="37.500" y="7.500" width="21" height="45" rx="4" fill="#5E86B8" /><circle cx="48" cy="30" r="4" fill={g} />
  {:else}<rect x="21" y="9" width="54" height="35" rx="4" fill="#2C2F35" /><rect x="24" y="12" width="48" height="29" rx="2" fill="#5E86B8" /><circle cx="48" cy="26.500" r="4" fill={g} /><path d="M13 47h70l-4 5H17z" fill="#A9B1BA" />{/if}
</svg>
<style> svg { display: block; flex-shrink: 0; } .off { filter: grayscale(1) opacity(.55); } </style>
