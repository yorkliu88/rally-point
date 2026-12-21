// Talking to the database: the key in the link, one call at a time, and the live "changed" pings.
import { DB } from './config.js?v=20261221055417';

const TOPIC = 'realtime:rally-point';
const REFUSALS = ['link', 'sign-in', 'locked', 'past', 'closed', 'gone', 'bad'];

/** The private key in a link, whatever a chat app stuck on the end of it. */
export const keyFrom = (hash) => /[#&]k=([0-9a-f]{32})/i.exec(hash)?.[1].toLowerCase() ?? null;

/** Runs one of the database's functions. Throws {why}: one of the refusals, or 'offline'. */
export async function call(fn, args) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 10000);
  let why = 'offline';
  try {
    const res = await fetch(`${DB.url}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: DB.key, 'content-type': 'application/json' },
      body: JSON.stringify(args), cache: 'no-store', credentials: 'omit', signal: stop.signal,
    });
    const body = await res.json();
    if (res.ok) return body;
    if (REFUSALS.includes(body?.message)) why = body.message;
  } catch { /* no connection, no answer in time, or not our database answering */ } finally { clearTimeout(timer); }
  throw Object.assign(new Error(why), { why });
}

/**
 * Listens for pings (Supabase Realtime, plain web socket). onPing: something changed.
 * onUp: the line is up, or back up, so look for what was missed. Called again when the line says
 * it really carries pings: after a few quiet minutes that comes a moment after "connected".
 */
export function live(onPing, onUp) {
  let socket, beat, retry, waiting = null, ref = 0, tries = 0, over = false;
  const send = (topic, event, payload) => { const r = String(++ref); socket.send(JSON.stringify({ topic, event, payload, ref: r, join_ref: '1' })); return r; };

  function open() {
    clearTimeout(retry);
    clearInterval(beat);
    waiting = null;
    const s = socket = new WebSocket(`${DB.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(DB.key)}&vsn=1.0.0`);
    s.onopen = () => {
      send(TOPIC, 'phx_join', { config: { broadcast: { ack: false, self: false, replication_ready: true }, presence: { key: '' }, postgres_changes: [], private: false } });
      beat = setInterval(() => { if (waiting) return drop(s); waiting = send('phoenix', 'heartbeat', {}); }, 25000);
    };
    s.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.ref && m.ref === waiting) waiting = null;
      if (m.topic !== TOPIC) return;
      if (m.event === 'broadcast') onPing();
      else if (m.event === 'phx_reply' && m.payload?.status === 'ok') { tries = 0; onUp(); }
      else if (m.event === 'system' && m.payload?.status === 'ok') onUp();
      else if (m.event === 'phx_error' || m.event === 'phx_close' || m.payload?.status === 'error') drop(s);
    };
    s.onclose = () => drop(s);
  }
  // Each line is dropped once; the next try waits 1 second, then 2, 4, up to 30
  function drop(s) {
    if (s !== socket || over) return;
    socket = null;
    clearInterval(beat);
    s.close();
    retry = setTimeout(open, Math.min(30000, 1000 * 2 ** tries++));
  }
  open();
  return {
    /** The page is back in front: don't sit out a long wait. */
    wake() { if (!socket && !over) { tries = 0; open(); } else if (socket && socket.readyState > 1) drop(socket); },
    stop() { over = true; clearTimeout(retry); clearInterval(beat); socket?.close(); },
  };
}
