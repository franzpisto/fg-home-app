import { EventEmitter } from 'node:events';
import WebSocket from 'ws';

// Attributi che servono al frontend (il resto non esce dal server)
const KEEP = ['friendly_name', 'unit_of_measurement', 'device_class', 'brightness', 'title', 'installed_version', 'latest_version', 'fan_speed', 'fan_speed_list', 'battery_level', 'options'];
const compact = (s) => {
  const attributes = {};
  for (const k of KEEP) if (s.attributes && s.attributes[k] !== undefined) attributes[k] = s.attributes[k];
  return { entity_id: s.entity_id, state: s.state, attributes, last_changed: s.last_changed, last_updated: s.last_updated };
};

/** Una sola connessione WebSocket a Home Assistant, con stato in memoria per le sole entità ammesse. */
export class HA extends EventEmitter {
  constructor({ url, token, isAllowed, prepare = () => {}, log }) {
    super();
    Object.assign(this, { url, token, isAllowed, prepare, log });
    this.states = new Map();
    this.connected = false;
    this.#delay = 1000;
  }
  #pending = new Map(); #ws; #delay; #timer; #ping; #lastRx = 0; #fails = 0; #seq = 10;

  start() {
    if (!this.token) { this.log.warn('HA_TOKEN mancante: connessione a Home Assistant disattivata'); return; }
    this.#connect();
  }

  #connect() {
    const ws = new WebSocket(this.url.replace(/^http/, 'ws') + '/api/websocket');
    this.#ws = ws;
    ws.on('open', () => { this.#lastRx = Date.now(); });
    ws.on('message', (raw) => { this.#lastRx = Date.now(); try { this.#onMessage(JSON.parse(raw)); } catch (e) { this.log.error(e); } });
    ws.on('error', (e) => { if (this.#fails++ % 10 === 0) this.log.warn(`HA websocket: ${e.message}`); });
    ws.on('close', () => this.#onClose());
  }

  #send(o) { if (this.#ws?.readyState === WebSocket.OPEN) this.#ws.send(JSON.stringify(o)); }

  #onMessage(m) {
    switch (m.type) {
      case 'auth_required': return this.#send({ type: 'auth', access_token: this.token });
      case 'auth_invalid': this.log.error('HA: token non valido'); return;
      case 'auth_ok':
        this.log.info('HA: connesso');
        this.#send({ id: 1, type: 'get_states' });
        this.#send({ id: 2, type: 'subscribe_events', event_type: 'state_changed' });
        clearInterval(this.#ping);
        this.#ping = setInterval(() => {
          if (Date.now() - this.#lastRx > 75000) return this.#ws?.terminate();
          this.#send({ id: this.#seq++, type: 'ping' });
        }, 30000);
        return;
      case 'result':
        if (this.#pending.has(m.id)) {
          const p = this.#pending.get(m.id); this.#pending.delete(m.id); clearTimeout(p.t);
          return m.success ? p.res(m.result) : p.rej(new Error(m.error?.message || 'errore HA'));
        }
        if (m.id === 1 && m.success) {
          this.states.clear();
          this.prepare(m.result);
          const changed = [];
          for (const s of m.result) if (this.isAllowed(s.entity_id, s)) { const c = compact(s); this.states.set(c.entity_id, c); changed.push(c); }
          this.#delay = 1000; this.#fails = 0;
          this.#setConnected(true);
          this.emit('change', changed);
        }
        return;
      case 'event': {
        const d = m.event?.data;
        if (!d) return;
        if (!d.new_state) { this.states.delete(d.entity_id); return; }
        if (!this.isAllowed(d.entity_id, d.new_state)) { this.states.delete(d.entity_id); return; }
        const c = compact(d.new_state);
        this.states.set(c.entity_id, c);
        this.emit('change', [c]);
      }
    }
  }

  #onClose() {
    clearInterval(this.#ping);
    for (const p of this.#pending.values()) { clearTimeout(p.t); p.rej(new Error('HA disconnesso')); }
    this.#pending.clear();
    this.#setConnected(false);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.#connect(), this.#delay);
    this.#delay = Math.min(this.#delay * 2, 30000);
  }

  #setConnected(v) { if (this.connected !== v) { this.connected = v; this.emit('status', v); } }

  #headers() { return { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' }; }

  /** Chiama un servizio via WebSocket e restituisce la risposta (return_response) */
  request(msg) {
    return new Promise((res, rej) => {
      if (!this.connected) return rej(new Error('HA non connesso'));
      const id = this.#seq++;
      const t = setTimeout(() => { this.#pending.delete(id); rej(new Error('timeout')); }, 20000);
      this.#pending.set(id, { res, rej, t });
      this.#send({ ...msg, id });
    });
  }
  async serviceResponse(domain, service, entity_id, data) {
    const r = await this.request({ type: 'call_service', domain, service, target: { entity_id }, service_data: data, return_response: true });
    return r?.response || {};
  }

  async callService(domain, service, data) {
    const r = await fetch(`${this.url}/api/services/${domain}/${service}`, { method: 'POST', headers: this.#headers(), body: JSON.stringify(data), signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`HA ${r.status}`);
  }

  /** Immagine di una telecamera o di un'entità image (mappa del robot): { type, buf } */
  async cameraSnapshot(entity) {
    const r = await fetch(`${this.url}/api/${entity.startsWith('image.') ? 'image' : 'camera'}_proxy/${encodeURIComponent(entity)}`, { headers: { Authorization: `Bearer ${this.token}` }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`HA ${r.status}`);
    return { type: r.headers.get('content-type') || 'image/jpeg', buf: Buffer.from(await r.arrayBuffer()) };
  }

  /** Storico di una entità: [{state, last_changed}] (minimal_response) */
  async history(entity, hours, ago = 0) {
    const end = new Date(Date.now() - ago * 3600e3), start = new Date(end.getTime() - hours * 3600e3);
    const q = new URLSearchParams({ filter_entity_id: entity, end_time: end.toISOString(), minimal_response: '', no_attributes: '' });
    const r = await fetch(`${this.url}/api/history/period/${encodeURIComponent(start.toISOString())}?${q}`, { headers: this.#headers(), signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`HA ${r.status}`);
    const j = await r.json();
    return (j && j[0]) || [];
  }
}
