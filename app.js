// Start-up: who you are (the key in your link), the way in, and drawing what the database sends.
import { call, keyFrom } from './api.js?v=20261220111035';
import { span, unIso } from './time.js?v=20261220111035';
import { clampD, draft, freshUi, fromState, mine, page, wk } from './model.js?v=20261220111035';
import { start } from './sync.js?v=20261220111035';
import { $, esc } from './dom.js?v=20261220111035';
import { lastPicked } from './hosting.js?v=20261220111035';
import { clear, hint, redraw, settings } from './view.js?v=20261220111035';
import { busy, goHome, listen, show } from './input.js?v=20261220111035';

// One per link, so a device can hold two hosts' links
const SESSION = () => `rally-point-session-${key.slice(0, 8)}`;
// Some browsers keep nothing (private windows): then the host signs in on every visit
const kept = { get: () => { try { return localStorage.getItem(SESSION()); } catch { return null; } }, set: (v) => { try { localStorage.setItem(SESSION(), v); } catch { /* not kept */ } }, drop: () => { try { localStorage.removeItem(SESSION()); } catch { /* not kept */ } } };
let key, session;

// ---- Before you're in ----

const GATE = { loading: 'Loading…', down: "Can't reach the sign-up list. Trying again.", none: 'Ask the host for your link.', empty: "You don't have an event yet. It will show here when you do." };
const WHY = { wrong: "That's not the password.", wait: 'Too many tries. Wait 15 minutes.', short: 'Type a password.', exists: 'A password is already set.', offline: "Can't reach the sign-up list. Try again." };
let choosing = false;

const bullets = (list) => `<ul>${list.map((x) => `<li>${x}</li>`).join('')}</ul>`;
/** Above the password: whose link this is, what they host, what they can do, and why there's a password. */
function welcome({ name, master, by, events }) {
  const n = esc(name), who = esc(by), theirs = events.length ? `<p class="evt">${events.map((e) => `<b>${esc(e.title)}</b>, ${span(unIso(e.first), unIso(e.last))}`).join('<br>')}</p>` : '';
  if (!choosing) return `<h1>Hi, ${n}</h1><p>This is your private link to ${master ? 'run Rally Point.' : events.length ? 'host:' : 'host.'}</p>${theirs}<p>Type your password to open it.</p>`;
  return `<h1>Welcome, ${n}</h1>${master ? '' : theirs ? `<p>${who} asked you to host:</p>${theirs}` : `<p>${who} made you a host. Your event shows here once ${who} gives you one.</p>`}
    <p>This is your private link to run ${master ? 'Rally Point' : events.length > 1 ? 'them' : 'it'}. With it you can:</p>
    ${bullets(master ? ['Make events and choose who hosts each one', 'Do everything a host can, in any event'] : ['Set the dates, location and open hours', 'Add players and send each one a link to sign up', 'See who’s coming and how many courts to book'])}
    <h2>Choose a password</h2><p>So only you can change ${master ? 'things' : events.length > 1 ? 'the events' : 'the event'}, even if this link gets forwarded. Any length is fine. You type it once on each device.</p>`;
}

function onGate(why, s) {
  if (page.st) { page.g = null; clear(); }
  const asks = why === 'new' || why === 'password';
  $('gate').hidden = asks;
  $('pass').hidden = !asks;
  if (!asks) { $('gate').innerHTML = `<p>${GATE[why]}</p>`; return; }
  choosing = why === 'new';
  $('p-top').innerHTML = welcome(s);
  $('p-lost').textContent = choosing || s.master ? '' : `Forgot it? Ask ${s.by} for a reset.`;
  $('p-say').textContent = '';
  $('p-again').hidden = !choosing;
  $('p-2').required = choosing;
  $('p-1').autocomplete = choosing ? 'new-password' : 'current-password';
  $('p-go').textContent = choosing ? 'Save' : 'Sign in';
  $('p-1').value = $('p-2').value = '';
  if (!choosing) $('p-1').focus(); // a keyboard would cover what a newcomer should read first
  else scrollTo(0, 0);
}

$('pass').addEventListener('submit', async (e) => {
  e.preventDefault();
  const say = (t) => { $('p-say').textContent = t; }, password = $('p-1').value;
  if (choosing && !password) return say(WHY.short);
  if (choosing && password !== $('p-2').value) return say("The two don't match.");
  say('');
  $('p-go').disabled = true;
  const r = await call('rp_password', { p_key: key, p_password: password, p_new: choosing }).catch((x) => x);
  $('p-go').disabled = false;
  if (r.why === 'exists') begin(); // chosen on another device meanwhile
  if (!r.ok) return say(WHY[r.why] ?? WHY.offline);
  kept.set(session = r.session);
  begin();
});

// ---- The page ----

/** The same sign-ups, apart from the count of changes? Then there's nothing to draw. */
function same(a, b) {
  const tidy = (st) => JSON.stringify({ ...st, rev: 0, open: sorted(st.open), P: st.P.map((p) => ({ ...p, s: sorted(p.s) })), C: [...st.C].sort((x, y) => x.d - y.d || x.a - y.a).map(({ d, a, b, n, max }) => [d, a, b, n, max]) });
  const sorted = (o) => Object.entries(o).filter(([, x]) => x.some(Boolean) || o === a.open || o === b.open).sort((x, y) => x[0] - y[0]);
  return tidy(a) === tidy(b);
}

function onState(s) {
  const next = fromState(s), first = !page.st;
  if (!first && same(page.st, next)) { page.st.rev = next.rev; return; }
  const other = !first && page.st.event !== next.event, tool = page.ui?.m;
  page.st = next;
  if (first || other) {
    page.ui = freshUi();
    if (page.next) page.ui.m = page.next; else if (other && tool !== 'set') page.ui.m = tool;
    page.ui.pick = lastPicked();
    goHome();
    $('gate').hidden = $('pass').hidden = true;
    document.querySelector('main').hidden = false;
    show();
    if (page.next) { settings(true); $('c-t').focus(); $('c-t').select(); }
    page.next = null;
    return;
  }
  const { ui } = page;
  ui.d = clampD(ui.d);
  ui.w = wk(ui.d);
  // what was picked may have changed on another device
  if (ui.on && ui.sel && ui.m === 'me') {
    const r = mine(ui.d).find((x) => x.a === ui.sel.a) ?? mine(ui.d).find((x) => x.a < ui.sel.b && x.b > ui.sel.a);
    if (r) { ui.sel = { a: r.a, b: r.b }; ui.v = r.v; } else { ui.dr = { ...ui.sel }; ui.sel = null; }
  } else if (ui.on && ui.sel) {
    const c = next.C.find((x) => x.d === ui.d && x.a === ui.sel.a);
    if (c) ui.sel = { ...c }; else { ui.dr = { ...ui.sel }; ui.sel = null; }
  }
  if (ui.on && !ui.dayOnly && !ui.sel && !ui.dr) ui.dr = draft(ui.d);
  redraw();
}

const onSaid = (text) => { page.said = text; if (page.st) hint(); };

/** Forgets the password on this device. */
page.signOut = () => { kept.drop(); location.reload(); };

function begin() { start({ key, session, onState, onGate, onSaid, dragging: busy }); }

key = keyFrom(location.hash);
session = key && kept.get();
addEventListener('hashchange', () => location.reload()); // another person's link opened in this tab
listen();
begin();
