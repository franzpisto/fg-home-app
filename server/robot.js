// Robot aspirapolvere (integrazione Roborock): stanze, pulizia per stanza, potenza e acqua
const SIMPLE = ['start', 'pause', 'return_to_base', 'locate'];

/** Stanze da roborock.get_maps: { "vacuum.x": { maps: [{ flag, name, rooms: { "16": "Cucina" } }] } } */
export const parseRooms = (res, id) => ((res?.[id] || res)?.maps || []).flatMap((m) => Object.entries(m.rooms || {}).map(([k, name]) => ({ id: Number(k), name: String(name || '').slice(0, 60), map: m.flag }))).filter((r) => Number.isInteger(r.id));

/** Traduce la richiesta dell'app in chiamate a HA: [dominio, servizio, dati]. null = richiesta non valida */
export function plan(body, states, rooms) {
  const { entity_id: id, service } = body || {}, v = states.get(id);
  if (typeof id !== 'string' || !id.startsWith('vacuum.') || !v) return null;
  if (SIMPLE.includes(service)) return ['vacuum', service, { entity_id: id }];
  if (service === 'fan') return (v.attributes.fan_speed_list || []).includes(body.value) ? ['vacuum', 'set_fan_speed', { entity_id: id, fan_speed: body.value }] : null;
  if (service === 'water') {
    const sel = `select.${id.slice(7)}_mop_intensity`;
    return (states.get(sel)?.attributes.options || []).includes(body.value) ? ['select', 'select_option', { entity_id: sel, option: body.value }] : null;
  }
  if (service === 'rooms') {
    const seg = body.segments, rep = body.repeat ?? 1;
    if (!Array.isArray(seg) || !seg.length || seg.length > 30 || ![1, 2, 3].includes(rep) || !seg.every((x) => rooms.some((r) => r.id === x))) return null;
    return ['vacuum', 'send_command', { entity_id: id, command: 'app_segment_clean', params: [{ segments: [...new Set(seg)], repeat: rep }] }];
  }
  return null;
}
