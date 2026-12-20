// Keeps the page and the database together. A change shows at once and is saved behind it, one at a
// time; if it can't be saved, the page goes back to what the database last said. Other people's
// changes wait until your own are saved and your drag is over.
import { call, live } from './api.js?v=20261220080718';

const SAID = {
  locked: 'Sign-ups are locked. No more changes.', closed: "That time isn't open.", past: 'That day is over.',
  gone: "That event isn't yours any more.",
  bad: 'Not saved. Check your connection.', offline: 'Not saved. Check your connection.',
};
const DOWN = "Can't reach the sign-up list. Trying again.";

// These two answer with another event than the one they were sent for
const MOVES = ['rp_new_event', 'rp_delete_event'];
const eventOf = (s) => s?.event?.id ?? null;

// event: the one the page should be on; `shown` is what it is on. Players have only one, with no number (null).
let me, on, event, line, queue, saving, changed, newest, shown, said, over = true;
let looking, again, lookTimer, lookedAt, minute, pumpTimer;

/**
 * key, session   who is asking
 * onState(s)     draw this (first load, others' changes, or going back after a failed save)
 * onGate(why)    'loading', 'down', 'none' (no such link), 'new' or 'password' (a host), 'empty' (a host with no event)
 * onSaid(text)   one line for the person, '' to clear it
 * dragging()     true while nothing may be redrawn
 * Returns a function that stops everything.
 */
export function start({ key, session, ...handlers }) {
  me = { p_key: key, p_session: session };
  on = handlers;
  queue = []; saving = changed = looking = again = over = false;
  event = newest = shown = null; said = ''; lookedAt = -Infinity; line = null;
  if (!key) { over = true; on.onGate('none'); return () => {}; }
  on.onGate('loading');
  document.addEventListener('visibilitychange', back);
  addEventListener('online', back);
  addEventListener('pageshow', back);
  minute = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60000);
  refresh();
  return stop;
}
function stop() {
  over = true;
  clearInterval(minute); clearTimeout(lookTimer); clearTimeout(pumpTimer);
  lookTimer = null;
  line?.stop();
  document.removeEventListener('visibilitychange', back);
  removeEventListener('online', back);
  removeEventListener('pageshow', back);
}
function back() { if (document.visibilityState === 'visible') { line?.wake(); refresh(); } }
const say = (text) => { if (text !== said) on.onSaid(said = text); };
function gate(why) { stop(); on.onGate(why); }

/** Hosts: show another of your events. */
export function go(id) {
  if (over || id === event) return;
  event = id;
  say('');
  clearTimeout(lookTimer);
  lookTimer = null; lookedAt = -Infinity;
  refresh();
}

/** Look at the database again: at once, but never twice within a second. */
export function refresh() {
  if (over || lookTimer) return;
  if (looking) { again = true; return; }
  lookTimer = setTimeout(look, Math.max(0, lookedAt + 1000 - Date.now()));
}
async function look() {
  lookTimer = null; looking = true; again = false; lookedAt = Date.now();
  const mine = me, asked = event;
  let s = null;
  try { s = await call('rp_state', { ...me, p_event: asked }); } catch { /* s stays empty */ }
  if (mine !== me || over) return;
  looking = false;
  if (asked !== event) return refresh(); // switched meanwhile
  if (!s) {
    if (!shown) on.onGate('down'); else if (said !== SAID.offline) say(DOWN);
    lookedAt = Date.now() + 4000; // try again in 5 seconds
    return refresh();
  }
  if (s.who === 'none' || s.need) return gate(s.need ?? 'none');
  // "Not saved" stays until the next save: that change is still gone, even if the connection is back
  if (said === DOWN || (said === SAID.locked && !s.event?.locked)) say('');
  line ??= live(refresh, refresh);
  event = eventOf(s); // the one asked for, unless it's gone
  if (s.event) take(s); else { newest = shown = null; on.onGate('empty'); }
  if (again) refresh();
}

function take(s) { if (!newest || eventOf(s) !== eventOf(newest) || s.rev >= newest.rev) newest = s; settle(); }

/** Draw what has arrived, unless your own change is still on its way or a drag is on. */
export function settle() {
  if (over || !newest || eventOf(newest) !== event || saving || queue.length || on.dragging()) return;
  const same = !changed && shown && eventOf(shown) === event && shown.rev === newest.rev && shown.today === newest.today;
  changed = false;
  shown = newest;
  if (!same) on.onState(shown);
}

/**
 * Save a change the page already shows. A newer change to the same target replaces one still
 * waiting; waiting settings are put together. `wait` holds it back while someone is typing.
 * Gives the database's answer, or null if it was replaced or not saved.
 */
export function save(what, fn, args, wait = 0) {
  if (over) return Promise.resolve(null);
  const p_event = eventOf(shown), target = `${p_event}/${what}`; // the event on the page, even if another is on its way
  changed = true;
  say('');
  return new Promise((done) => {
    const old = queue.find((j) => j.target === target);
    const job = { target, fn, done, at: Date.now() + wait, args: { p_event, ...args, ...(old && args.p && { p: { ...old.args.p, ...args.p } }) } };
    if (old) { old.done(null); queue[queue.indexOf(old)] = job; } else queue.push(job);
    pump();
  });
}
async function pump() {
  clearTimeout(pumpTimer);
  if (saving || over || !queue.length) return;
  const wait = queue[0].at - Date.now();
  if (wait > 0) { pumpTimer = setTimeout(pump, wait); return; }
  const job = queue.shift(), mine = me;
  saving = true;
  let s = null, why = null;
  try { s = await call(job.fn, { ...me, ...job.args }); } catch (e) { why = e.why; }
  if (mine !== me || over) return job.done(null);
  saving = false;
  if (why) {
    for (const j of queue.splice(0)) j.done(null);
    job.done(null);
    if (why === 'link') return gate('none');
    if (why === 'sign-in') return gate('password');
    if (why === 'gone') event = null; // whichever is next
    settle();
    say(SAID[why]);
    return refresh();
  }
  if (MOVES.includes(job.fn)) event = eventOf(s);
  if (eventOf(s) === event) take(s); else refresh();
  job.done(s);
  pump();
}
