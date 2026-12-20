// What hosts do around the calendar: switch events and pick whose time to add; the master also makes
// and deletes events, and adds, picks and removes hosts.
import { page } from './model.js?v=20261220111902';
import { go, save } from './sync.js?v=20261220111902';
import { $, copy } from './dom.js?v=20261220111902';
import { menus } from './menus.js?v=20261220111902';

const focus = (selector) => document.querySelector(selector)?.focus({ preventScroll: true });
const PICKED = (event) => `rally-point-player-${event}`;

/** Opens or closes the events, the hosts or the i. Only one is open at a time. */
export function menu(which) { Object.assign(page.ui, { menu: page.ui.menu === which ? null : which, hr: null, hp: null, hl: null }); menus(); }
export function closeMenu() { if (!page.ui.menu) return false; page.ui.menu = null; menus(); return true; }

/** Whose time you added last in this event, if this device kept it and they're still in it. */
export function lastPicked() {
  let id = null;
  try { id = Number(localStorage.getItem(PICKED(page.st.event))); } catch { /* not kept */ }
  return page.st.P.some((p) => p.id === id) ? id : null;
}
export function pickPlayer(id) {
  Object.assign(page.ui, { pick: id, sel: null, dr: null, msg: '' });
  try { localStorage.setItem(PICKED(page.st.event), id ?? ''); } catch { /* not kept */ }
}

async function newEvent() {
  page.next = 'set'; // the new event opens on its Settings
  if (!await save('event', 'rp_new_event', {})) page.next = null;
}
/** What a row of Hosts is asking or saying goes away when another button is pressed. */
const shut = () => Object.assign(page.ui, { hr: null, hp: null, hl: null, dq: false });

async function hostLink(id, back) {
  const { key } = page.st.hosts.find((h) => h.id === id);
  page.ui.hl = { id, html: await copy(key) };
  menus();
  focus(back);
}
let adds = 0; // each is saved on its own
/** Adds the host typed in `box`. Gives their id, or null if nothing was saved. */
async function addHost(box) {
  const p_name = box.value.trim();
  if (!p_name) { box.focus(); return null; }
  box.value = '';
  const s = await save(`add-host:${++adds}`, 'rp_add_host', { p_name });
  if (!s) box.value ||= p_name;
  return s;
}
async function addToList() {
  const s = await addHost($('hn'));
  if (!s) return;
  $('h-say').textContent = s.dup.length ? `${s.dup[0]} is already on the list.` : `Added ${s.added[0]}.`;
  focus('#hn');
}
async function resetPassword(id) {
  const { name } = page.st.hosts.find((h) => h.id === id);
  const s = await save(`host-${id}`, 'rp_reset_password', { p_id: id });
  $('h-say').textContent = s ? `Password reset. Ask ${name} to open their link and choose a new one.` : page.said;
}
function setHost(id) {
  page.st.hostId = id;
  page.ui.addHost = false;
  save('host', 'rp_set_host', { p_id: id });
  menus();
}
async function addInSettings() {
  const s = await addHost($('c-hn'));
  if (s) { setHost(s.id); focus('#c-link'); }
}
/** The Host box in Settings. */
export function hostPicked(value) {
  shut();
  if (value !== 'new') return setHost(Number(value));
  page.ui.addHost = true;
  menus();
  focus('#c-hn');
}
/** Enter in one of the two boxes for a host's name. */
export function hostTyped(id) { if (id === 'hn') addToList(); else addInSettings(); }

/** A button that belongs here was pressed. False if it's someone else's. */
export function hostingButton(b) {
  const { ui } = page, z = b.dataset;
  if (b.id === 'inf') menu('help');
  else if (b.id === 'out') page.signOut();
  else if (b.id === 'evb') menu('events');
  else if (z.ev) { closeMenu(); go(Number(z.ev)); }
  else if (b.id === 'newev') { closeMenu(); newEvent(); }
  else if (b.id === 'hosts') { $('h-say').textContent = ''; menu('hosts'); }
  else if (b.id === 'h-done') menu('events');
  else if (b.id === 'h-add') addToList();
  else if (b.id === 'c-add') addInSettings();
  else if (b.id === 'c-link') { shut(); hostLink(page.st.hostId, '#c-link'); }
  else if (z.hlink) { shut(); hostLink(Number(z.hlink), `[data-hlink="${z.hlink}"]`); }
  else if (z.hrm) { shut(); ui.hr = Number(z.hrm); menus(); focus('[data-hno]'); }
  else if (z.hno) { shut(); menus(); focus(`[data-hrm="${z.hno}"]`); }
  else if (z.hyes) { shut(); menus(); $('h-say').textContent = ''; save(`host-${z.hyes}`, 'rp_remove_host', { p_id: Number(z.hyes) }); focus('#hn'); }
  else if (z.hpw) { shut(); $('h-say').textContent = ''; ui.hp = Number(z.hpw); menus(); focus('[data-hpno]'); }
  else if (z.hpno) { shut(); menus(); focus(`[data-hpw="${z.hpno}"]`); }
  else if (z.hpyes) { shut(); menus(); resetPassword(Number(z.hpyes)); focus('#hn'); }
  else if (b.id === 'delev' || b.id === 'delno') { ui.dq = b.id === 'delev'; menus(); focus(ui.dq ? '#delno' : '#delev'); }
  else if (b.id === 'delyes') { ui.dq = false; menus(); save('event', 'rp_delete_event', {}); }
  else return false;
  return true;
}
