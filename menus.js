// Draws what hosts have around the calendar: the events under the title, the master's Hosts list, whose
// time is being added, an event's host in Settings, and (for everyone) the i that explains the page.
import { span } from './time.js?v=20261220101825';
import { ME, page } from './model.js?v=20261220101825';
import { $, esc, fingers, many, phone, put } from './dom.js?v=20261220101825';

const option = (value, text) => `<option value="${value}">${esc(text)}</option>`;
/** Fills a drop-down and picks one, without closing it if it's open and nothing changed. */
function choices(box, html, value) { put(box, html); if (box.value !== value) box.value = value; }

/** A host with one event has nothing to switch to; the master always has New event and Hosts. */
export const hasEvents = () => page.st.master || page.st.events.length > 1;

function events() {
  const { st, ui } = page, open = ui.menu === 'events' || ui.menu === 'hosts';
  $('evw').className = hasEvents() ? 'can' : '';
  $('evb').hidden = !hasEvents();
  $('evb').setAttribute('aria-expanded', open);
  $('evs').hidden = !open;
  $('e-l').hidden = ui.menu !== 'events';
  $('h-w').hidden = ui.menu !== 'hosts';
  $('evs').className = ui.menu === 'hosts' ? 'wide' : '';
  put($('e-l'), st.events.map((e) => `<button data-ev="${e.id}" aria-current="${e.id === st.event}">${esc(e.title)}
    <span>${span(e.from, e.to)} · ${many(e.players, 'player', 'players')}${st.master ? ` · Host ${esc(e.host)}` : ''}</span></button>`).join('')
    + (st.master ? '<hr><button id="newev">New event</button><button id="hosts">Hosts</button>' : ''));
}

// One row of Hosts. ui.hr holds the host "Remove" was pressed for, ui.hp "Reset password", ui.hl "Copy link".
function hostRow(h, i) {
  const { ui } = page, name = esc(h.name);
  if (!i) return `<li><div><b>${name}</b>You</div></li>`;
  if (ui.hr === h.id) return `<li><div><b>${name}</b>${h.events ? 'You take over their events.' : 'Remove?'}</div><button class="yes" data-hyes="${h.id}">Yes, remove</button><button data-hno="${h.id}">Keep</button></li>`;
  if (ui.hp === h.id) return `<li><div><b>${name}</b>They choose a new one with the same link.</div><button class="yes" data-hpyes="${h.id}">Yes, reset</button><button data-hpno="${h.id}">Keep</button></li>`;
  const status = ui.hl?.id === h.id ? ui.hl.html : h.events ? many(h.events, 'event', 'events') : 'No events yet';
  return `<li><div><b>${name}</b>${status}</div><button data-hlink="${h.id}" aria-label="Copy ${name}'s link">Copy link</button>${h.password ? `<button data-hpw="${h.id}" aria-label="Reset ${name}'s password">Reset password</button>` : ''}<button data-hrm="${h.id}" aria-label="Remove ${name}">Remove</button></li>`;
}
function hosts() { put($('h-l'), page.ui.menu === 'hosts' ? page.st.hosts.map(hostRow).join('') : ''); }

/** Whose time a host is adding. */
function player() {
  const { st, ui } = page;
  $('fw').hidden = !(st.host && ui.m === 'me' && st.P.length);
  choices($('for'), option('', 'Pick a player') + st.P.map((p) => option(p.id, p.n)).join(''), String(ME()?.id ?? ''));
}

/** In Settings, for the master: who hosts this event, their link, and deleting the event. */
function master() {
  const { st, ui } = page, host = st.hosts.find((h) => h.id === st.hostId);
  $('c-hl').hidden = !st.master;
  $('c-d').hidden = !st.master || st.events.length < 2;
  choices($('c-h'), st.hosts.map((h, i) => option(h.id, i ? h.name : `${h.name} (you)`)).join('') + option('new', 'Add a host'), ui.addHost ? 'new' : String(st.hostId));
  $('c-link').hidden = ui.addHost || !host?.key;
  $('c-new').hidden = !ui.addHost;
  put($('c-hs'), !ui.addHost && ui.hl?.id === st.hostId ? ui.hl.html : '');
  put($('c-d'), ui.dq ? `<p>Delete ${esc(st.cfg.title)}, with all its sign-ups?</p><button class="yes" id="delyes">Yes, delete</button><button id="delno">Keep</button>` : '<button id="delev">Delete event</button>');
}

// ---- The i: who you are here, what you can do, and how ----

const list = (rows) => `<dl>${rows.map(([what, how]) => `<dt>${what}</dt><dd>${how}</dd>`).join('')}</dl>`;
function words() {
  const { st } = page, touch = fingers(), tap = touch ? 'Tap' : 'Click', n = esc(ME()?.n ?? '');
  if (!st.host) {
    return `<h2>${n}’s page</h2><p>Shows when ${n} can play. Everyone in this event sees who’s in.</p>${list([
      ['Add a time', phone() ? 'Pick a date, then press and hold on a time. Keep holding and drag to make it longer. Or tap a blue box, then Add.' : `Pick a date, choose Going or Maybe, then Add. Or ${touch ? 'press and hold, then drag' : 'drag'} over a time.`],
      ['Change it', touch ? 'Press and hold the pink box, then drag it, or drag its top or bottom edge.' : 'Drag the pink box to move it, or drag its top or bottom edge.'],
      ['Delete it', `${tap} the pink box, then Delete.`],
      ['Who’s in', `${touch ? 'Tap' : 'Point at'} a blue box to see names.`],
      ['This link', `Keep it private. Anyone who has it can change ${n}’s time.`]])}`;
  }
  const run = [
    ['Players', 'Add names, then copy each player’s link and send it to them.'],
    ['Sign up', 'Pick a player, then add their time: your kid, yourself if you play, or anyone in the event.'],
    ['Hours', `${touch ? 'Press and hold, then drag' : 'Drag'} on the calendar to open or close times.`],
    ['Courts', 'Shows how many courts are needed and when. Book them, then mark them here.'],
    ['Open, Locked', 'Locked means players can’t change anything. You still can.'],
    ['Settings', 'Title, location, dates and calendar hours.']];
  const out = '<div class="out"><button id="out">Sign out</button><span>This device asks for your password again. Nothing else changes.</span></div>';
  if (!st.master) return `<h2>Host</h2><p>Runs this event: adds players, sets the hours and reserves courts.</p>${list([...(hasEvents() ? [['Your events', 'The arrow by the title switches between them.']] : []), ...run])}${out}`;
  return `<h2>Master</h2><p>Sees every event and picks who hosts each one.</p>${list([
    ['Events', 'The arrow by the title switches events. New event is there too.'],
    ['Hosts', 'Pick or add an event’s host in its Settings, then copy their link and send it to them. The arrow by the title lists all hosts, and resets a forgotten password.'],
    ['Delete', 'At the bottom of an event’s Settings.']])}<h3>In any event, the same as a host</h3>${list(run)}${out}`;
}
function help() {
  const open = page.ui.menu === 'help';
  $('inf').setAttribute('aria-expanded', open);
  $('help').hidden = !open;
  put($('help'), open ? words() : '');
}

export function menus() { events(); hosts(); player(); master(); help(); }
export function clearMenus() { for (const id of ['e-l', 'h-l', 'for', 'c-h', 'c-hs', 'c-d', 'help']) put($(id), ''); }
