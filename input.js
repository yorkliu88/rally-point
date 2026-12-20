// Everything you can do: tap, drag, swipe, type, press. Each change shows at once, then is saved (sync.js).
import { S, days, fill, iso, rg, runs, sh, unIso } from './time.js?v=20261220111035';
import {
  K, ME, O, can, clampD, courts, draft, eff, four, free, home, inR, kept, mine, page, plan, raw, setO, settingsOut, sg, slotsOut, wk,
} from './model.js?v=20261220111035';
import { save, settle } from './sync.js?v=20261220111035';
import { $, copy, phone } from './dom.js?v=20261220111035';
import { closeMenu, hostPicked, hostTyped, hostingButton, menu, pickPlayer } from './hosting.js?v=20261220111035';
import { hasEvents } from './menus.js?v=20261220111035';
import { BOX, boxAt, entry, far, hideNames, people, quiet, render, settings, showNames } from './view.js?v=20261220111035';

const cal = () => $('cal');
const focus = (selector) => document.querySelector(selector)?.focus({ preventScroll: true });
export function show() { render(); trail(); }

// ---- Saving ----

const saveDay = (d) => save(`day:${ME().id}:${d}`, 'rp_set_day', { p_player: ME().id, p_day: iso(d), p_slots: slotsOut(eff(ME(), d)) });
const saveHours = (d) => save(`open:${d}`, 'rp_set_open', { p_day: iso(d), p_slots: slotsOut(raw(d)) });
const saveCourts = (d) => save(`court:${d}`, 'rp_set_courts', { p_day: iso(d), p_courts: courts(d).map(({ a, b, n, max }) => ({ a, b, n, max })) });
function saveSettings(keys, wait) {
  const now = settingsOut();
  return save('settings', 'rp_settings', { p: Object.fromEntries(keys.map((k) => [k, now[k]])) }, wait);
}

// ---- Opening a day. What the panel holds depends on the host's tool (players only ever have "me") ----

/** Opens day d at half hour s, or at your first time that day. */
export function pick(d, s) {
  const { ui } = page;
  Object.assign(ui, { d, w: wk(d), sel: null, dr: null, dayOnly: false });
  if (ui.m === 'open' || ui.m === 'set') { ui.on = false; return show(); } // these two have no panel
  ui.on = true;
  ui.msg = '';
  if (ui.m === 'court') {
    const c = s == null ? courts(d)[0] : courts(d).find((x) => s >= x.a && s < x.b), t = c || draft(d);
    if (c) ui.sel = { ...c }; else if (t) ui.dr = plan(d, t.a, t.b);
  } else {
    const own = mine(d), r = s == null ? own[0] : own.find((x) => s >= x.a && s < x.b);
    if (r) { ui.sel = { a: r.a, b: r.b }; ui.v = r.v; } else ui.dr = s != null && O(d)[s] ? upTo2Hours(d, s) : draft(d);
  }
  show();
}
/** A date was picked. On a phone that only shows the day: the panel would cover it, so it waits for a box or a drag. */
function showDay(d) {
  if (!phone()) return pick(d);
  Object.assign(page.ui, { d, w: wk(d), on: page.ui.m !== 'open' && page.ui.m !== 'set', sel: null, dr: null, dayOnly: true, msg: '' });
  show();
}
function upTo2Hours(d, s) { const o = O(d); let b = s; while (b < s + 4 && o[b]) b++; return { a: s, b }; }
export function close() { const { ui } = page; if (ui.on) { ui.on = false; ui.sel = null; show(); } }
const sayInPanel = (d, s, text) => { pick(d, s); page.ui.msg = text; entry(); };
const CLOSED = "That time isn't open.", OVER = 'That day is over.';

// ---- A player's time: their own, or on a host's page the picked player's ----

/** Puts the player in for a stretch, open half hours only, in place of the time that was picked. */
function put(d, a, b, v) {
  const { ui } = page;
  if (!can(d)) return pick(d);
  const x = sg(ME(), d), o = O(d);
  if (ui.sel && ui.d === d) fill(x, ui.sel.a, ui.sel.b, 0);
  let first = -1;
  for (let s = a; s < b; s++) if (o[s]) { x[s] = v; if (first < 0) first = s; }
  saveDay(d);
  if (first >= 0) pick(d, first); else sayInPanel(d, null, CLOSED);
}

/** Deletes what's picked: the player's own time (or, for the host, a court). The panel keeps the time, so Add brings it back. */
function del() {
  const { st, ui } = page, t = ui.sel, d = ui.d;
  if (!ui.on || !t || !can(d)) return;
  if (ui.m === 'court') { st.C = st.C.filter((c) => !(c.d === d && c.a === t.a)); saveCourts(d); } else { fill(sg(ME(), d), t.a, t.b, 0); saveDay(d); }
  Object.assign(ui, { sel: null, dr: { ...t }, msg: 'Deleted' });
  show();
}

// ---- Courts ----

/** Puts court c in place of `old`, cutting back any others it runs into. */
function reserve(old, c) {
  const { st } = page;
  if (c.add) { // more courts on top of what's there, from the "Courts to reserve" list
    const { n, m } = kept(c.d);
    for (let s = c.a; s < c.b; s++) n[s] += c.n;
    const joined = runs(n.map((v, s) => v ? `${v},${m[s]}` : 0)).map((z) => { const [k, max] = z.v.split(',').map(Number); return { d: c.d, a: z.a, b: z.b, n: Math.min(9, k), max }; });
    st.C = st.C.filter((x) => x.d !== c.d).concat(joined);
  } else {
    const rest = st.C.filter((x) => !(old && x.d === old.d && x.a === old.a));
    st.C = rest.flatMap((x) => x.d !== c.d || x.a >= c.b || x.b <= c.a ? [x] : [{ ...x, b: c.a }, { ...x, a: c.b }].filter((y) => y.a < y.b));
    st.C.push(c);
  }
  saveCourts(c.d);
  if (old && old.d !== c.d) saveCourts(old.d);
  pick(c.d, c.a);
}

// ---- Dragging on the calendar ----

const slotAt = (col, y) => { const r = col.getBoundingClientRect(); return Math.max(page.vw.a, Math.min(page.vw.b - 1, Math.floor((y - r.top) / r.height * S))); };
const dayOf = (col) => +col.dataset.d;
/** The box you can take hold of at this spot: the player's time, or a court while the host is in Courts. */
const hold = (t) => { const b = t.closest(page.ui.m === 'me' ? '.me' : page.ui.m === 'court' ? '.ct' : 'none'); return b && can(dayOf(b.parentNode)) ? b : null; };
const edge = (box, touch) => Math.min(touch ? 18 : 11, box.height / 3);

// A finger has to rest this long before it drags or adds. Shorter, and people who rest a moment before scrolling add a time by accident
const HOLD = 450;
/** Where a new time ends if you only hold: one hour on, or where the open time stops. */
const anHour = (d, s) => O(d)[s] && !O(d)[s + 1] ? s + 1 : Math.min(page.vw.b, s + 2);

// page.g: col and d where it is and where it began, s0 the half hour it began, how: new, a or b (an end), move.
// held: a finger holding still adds an hour, as in the iPhone's calendar; not in Hours, where it would close time
function begin(col, y, target, touch) {
  const { ui } = page, box = hold(target), d = dayOf(col), s0 = slotAt(col, y);
  const g = page.g = { col, target, d, s0, moved: false, how: 'new', v: ui.v, m: ui.m, closing: ui.m === 'open' && O(d)[s0], held: touch && !box && ui.m !== 'open' && can(d), el: document.createElement('div') };
  if (box) {
    const q = box.getBoundingClientRect(), e = edge(q, touch);
    g.from = (g.m === 'me' ? mine(d) : courts(d)).find((r) => r.a === +box.dataset.a);
    g.v = g.from.v;
    g.how = y < q.top + e ? 'a' : y > q.bottom - e ? 'b' : 'move';
    g.box = box;
  }
  g.el.className = `gh${g.m === 'court' ? ' c' : g.m === 'open' ? (g.closing ? ' x' : ' o') : g.v === 2 ? '' : ' a'}`;
  col.append(g.el);
  drag(y);
}
function drag(y, x) {
  const { g, vw } = page, r = g.from;
  if (!can(g.how === 'new' ? g.d : undefined)) { g.el.style.display = 'none'; return; }
  if (g.how === 'move' && x != null) {
    const to = [...document.querySelectorAll('.col')].find((c) => { const q = c.getBoundingClientRect(); return q.width && x >= q.left && x < q.right; });
    if (to && to !== g.col) { g.col = to; to.append(g.el); g.moved = true; }
  }
  const s = slotAt(g.col, y);
  if (s !== g.s0) g.moved = true;
  if (g.how === 'new') { g.a = Math.min(s, g.s0); g.b = g.held && s === g.s0 ? anHour(g.d, s) : Math.max(s, g.s0) + 1; }
  else if (g.how === 'a') { g.a = Math.min(r.a + s - g.s0, r.b - 1); g.b = r.b; }
  else if (g.how === 'b') { g.a = r.a; g.b = Math.max(r.b + s - g.s0, r.a + 1); }
  else { const n = r.b - r.a; g.a = Math.max(vw.a, Math.min(vw.b - n, r.a + s - g.s0)); g.b = g.a + n; }
  g.a = Math.max(vw.a, g.a);
  g.b = Math.min(vw.b, g.b);
  if (g.moved) { g.box?.classList.add('up'); cal().classList.remove('pick'); }
  g.el.style.cssText = `--a:${g.a};--n:${g.b - g.a};visibility:${g.moved || g.held ? '' : 'hidden'}`;
  g.el.textContent = (g.m === 'open' ? (g.closing ? 'Close ' : 'Open ') : '') + sh(g.a, g.b);
}
function drop() { const { g } = page; if (!g) return null; page.g = null; g.el.remove(); g.box?.classList.remove('up'); return g; }
function finish() {
  const g = drop(), d = dayOf(g.col), { ui } = page;
  if (!g.moved && !g.held) { tap(g.target, g.d, g.s0); return showNames(boxAt(g.d, g.s0)); }
  if (g.m === 'open') return finishHours(g, d);
  if (g.m === 'court') {
    if (!free(d, g.a, g.b)) return sayInPanel(g.d, g.from?.a, CLOSED);
    return reserve(g.from, g.from ? { ...g.from, d, a: g.a, b: g.b } : plan(d, g.a, g.b));
  }
  if (!g.from) { ui.sel = null; return put(d, g.a, g.b, g.v); }
  if (!can(d)) return sayInPanel(g.d, g.from.a, OVER);
  if (g.how === 'move' && !free(d, g.a, g.b)) return sayInPanel(g.d, g.from.a, CLOSED);
  fill(sg(ME(), g.d), g.from.a, g.from.b, 0);
  ui.sel = null;
  put(d, g.a, g.b, g.v); // the new day is saved first, so a lost connection can't lose the time
  if (g.d !== d) saveDay(g.d);
}
function finishHours(g, d) {
  const had = g.closing ? page.st.P.filter((p) => eff(p, d).slice(g.a, g.b).some(Boolean)).length : 0;
  const court = g.closing && courts(d).some((c) => c.a < g.b && c.b > g.a);
  fill(setO(d), g.a, g.b, g.closing ? 0 : 1);
  saveHours(d);
  const what = had ? `${had} ${had > 1 ? 'people' : 'person'} had signed up for` : 'A court is reserved for';
  page.ui.msg = had || court ? `${what} ${days[d].w} ${days[d].m}, ${rg(g.a, g.b)}.${had && court ? ' A court is reserved too.' : ''}` : '';
  pick(d);
}

/** A press that didn't move: open the box under it, or close the day. */
function tap(target, d, s) {
  const { ui } = page;
  if (ui.m === 'open' || ui.m === 'set') return;
  const z = target.closest(`${BOX},.me`);
  if (!z) return close();
  const a = +z.dataset.a, b = +z.dataset.b;
  if (ui.m === 'court') { pick(d, a); if (!ui.sel) { ui.dr = plan(d, a, b); entry(); } return; }
  const own = mine(d), m = own.find((r) => s >= r.a && s < r.b) || own.find((r) => r.a < b && r.b > a);
  pick(d, m ? m.a : a);
  if (!m) { ui.dr = { a, b: Math.min(b, a + 4) }; entry(); }
}

// ---- Weeks, days, and the browser's Back ----

function week(w) {
  const { ui } = page;
  if (w < 0 || w > wk(K().to) || w === ui.w) return;
  Object.assign(ui, { d: clampD(ui.d + (w - ui.w) * 7), w, on: false, sel: null });
  show();
}
function swipeTo(d) { const { ui } = page; if (!inR(d)) return; if (ui.on) return showDay(d); Object.assign(ui, { msg: '', d, w: wk(d) }); show(); }
export function goHome() { const { ui } = page; ui.d = home(); ui.w = wk(ui.d); }

// The browser's Back steps back inside the page (close the day, then return to today) before it leaves the page
let stepped = false, skip = false;
function trail() {
  const { ui } = page, away = ui.on || ui.w !== wk(home()) || ui.m === 'who' || ui.m === 'set';
  if (skip) return;
  if (away && !stepped) { history.pushState({ rally: 1 }, ''); stepped = true; } else if (!away && stepped) { stepped = false; skip = true; history.back(); }
}
function wentBack() {
  if (!page.st) return;
  if (skip) { skip = false; return trail(); }
  stepped = false;
  const { ui } = page;
  if (ui.on) close();
  else if (ui.m === 'who' || ui.m === 'set') { tool('me'); show(); }
  else if (ui.w !== wk(home())) { goHome(); ui.sel = null; show(); }
}

// ---- Players and settings ----

const shut = () => Object.assign(page.ui, { rm: null, nl: null, lk: null, hl: null, dq: false, addHost: false });
function tool(m) { const { ui } = page; ui.m = m; ui.sel = ui.dr = null; shut(); }

let adds = 0; // each is saved on its own: a later one must not take the place of one still waiting
async function addPlayers() {
  const { ui } = page, box = $('nm'), given = box.value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  shut();
  ui.msg = '';
  box.value = ''; // ready for the next one at once
  if (!given.length) { people(); return; }
  const s = await save(`add:${++adds}`, 'rp_add_players', { p_names: given });
  if (!s) { box.value = [...given, box.value].filter(Boolean).join(', '); return; } // not saved: the line above says so, and the names are back in the box
  if (page.ui.m !== 'who') return;
  page.ui.msg = [s.added.length ? `Added ${s.added.join(', ')}.` : '', s.dup.length ? `${s.dup.join(', ')} ${s.dup.length > 1 ? 'are' : 'is'} already on the list.` : ''].filter(Boolean).join(' ');
  box.value ||= s.dup.join(', ');
  people();
  box.focus({ preventScroll: true });
}
const person = (id) => page.st.P.find((p) => p.id === id);
function removePlayer(id) {
  const p = person(id);
  page.st.P = page.st.P.filter((x) => x !== p);
  save(`remove:${id}`, 'rp_remove_player', { p_id: id });
  page.ui.msg = `Removed ${p.n}.`;
}
async function copyLink(id) {
  const words = await copy(page.st.keys[id]);
  page.ui.lk = { id, html: words.includes('<input') ? words : `${words} <button class="small" data-asknew="${id}">New link</button>` };
  people();
  focus(`[data-link="${id}"]`);
}
async function newLink(id) {
  if (await save(`link:${id}`, 'rp_new_link', { p_id: id })) page.ui.lk = { id, html: '<span class="none">New link ready to copy</span>' };
  people();
  focus(`[data-link="${id}"]`);
}

function changeSetting(e) {
  const k = K(), { ui } = page, v = e.target.value, id = e.target.id;
  if (id === 'c-t') { k.title = v.trim() || 'Open Play'; saveSettings(['title'], e.type === 'input' ? 600 : 0); }
  else if (id === 'c-l') { k.place = v.trim(); saveSettings(['place'], e.type === 'input' ? 600 : 0); }
  else if (id === 'c-x') { k.h0 = +v; saveSettings(['h0']); }
  else if (id === 'c-y') { k.h1 = +v; saveSettings(['h1']); }
  else return;
  ui.d = clampD(ui.d);
  ui.w = wk(ui.d);
  show();
}
/** Leaving a date box, or Enter in it. Not before: on the way to 12/31 a typed date, or an iPhone's wheel, passes through others. */
function changeDate(e) {
  const k = K(), { ui } = page, id = e.target.id, d = id === 'c-a' || id === 'c-b' ? unIso(e.target.value) : null;
  if (d == null || d === (id === 'c-a' ? k.from : k.to)) return;
  if (id === 'c-a') { k.from = d; k.to = Math.min(d + 120, Math.max(d, k.to)); } else { k.to = d; k.from = Math.max(d - 120, Math.min(d, k.from)); }
  saveSettings(['first', 'last']);
  ui.d = d;
  ui.w = wk(d);
  show();
}

// ---- Buttons ----

function buttonPressed(b) {
  const { ui } = page, z = b.dataset, t = ui.sel || ui.dr, d = ui.d;
  ui.msg = '';
  if (hostingButton(b)) return;
  if (z.day) { if (ui.on && +z.day === ui.d) close(); else if (inR(+z.day)) showDay(+z.day); return; }
  if (z.m) { const open = ui.on && z.m !== 'who'; tool(z.m); if (!open) ui.on = false; return open ? showDay(d) : show(); }
  if (z.lock) { K().lock = z.lock === '1'; saveSettings(['locked']); return show(); }
  if (z.ws) { K().ws = +z.ws; ui.w = wk(ui.d); saveSettings(['ws']); return show(); }
  if (b.id === 'set' || b.id === 'done') {
    const opening = ui.m !== 'set';
    tool(opening ? 'set' : 'me');
    if (!opening) goHome();
    ui.on = false;
    show();
    return settings(true);
  }
  if (b.id === 'add') return addPlayers();
  if (z.link) { shut(); return copyLink(+z.link); }
  if (z.rm) { shut(); ui.rm = +z.rm; people(); return focus('#list [data-no]'); }
  if (z.asknew) { shut(); ui.nl = +z.asknew; people(); return focus('#list [data-no]'); }
  if (z.no) { const back = ui.nl ? 'link' : 'rm'; shut(); people(); return focus(`#list [data-${back}="${z.no}"]`); }
  if (z.yes) { shut(); removePlayer(+z.yes); return people(); }
  if (z.newlink) { shut(); return newLink(+z.newlink); }
  if (z.need) {
    const [day, a, e, n] = z.need.split(',').map(Number);
    Object.assign(ui, { d: day, w: wk(day), on: true, dayOnly: false, sel: null, dr: { d: day, a, b: e, n, max: 0, add: 1 } });
    show();
    return focus('#go');
  }
  if (b.id === 'x') return phone() ? showDay(d) : close(); // a phone keeps the day as it was, so nothing moves
  if (b.id === 'back') return week(ui.w - 1);
  if (b.id === 'next') return week(ui.w + 1);
  if (!t) return;
  if (z.v) { ui.v = +z.v; return ui.sel ? put(d, t.a, t.b, ui.v) : entry(); }
  if (z.k) return nudge(z.k, t, d);
  if (b.id === 'go') { if (ui.sel) del(); else if (ui.m === 'court') reserve(null, { ...t, d }); else put(d, t.a, t.b, ui.v); focus('#go'); }
}
/** The − and + buttons: a start, b end, n courts, m max per court. */
function nudge(k, t, d) {
  const { ui } = page, by = k[1] === '+' ? 1 : -1, c = { ...t, d };
  if (k[0] === 'a') c.a += by;
  if (k[0] === 'b') c.b += by;
  if (k[0] === 'n') c.n += by;
  if (k[0] === 'm') c.max = by > 0 ? (c.max ? c.max + 1 : four) : c.max > four ? c.max - 1 : 0;
  if (ui.m === 'court') { if (ui.sel) reserve(ui.sel, c); else { ui.dr = c; entry(); } }
  else if (ui.sel) put(d, c.a, c.b, ui.v);
  else { ui.dr = { a: c.a, b: c.b }; entry(); }
  focus(`#entry [data-k="${k}"]`);
}

// ---- Listening ----

let pressing = false;
/** Nothing may be redrawn under a drag or a press: the press would be lost. */
export const busy = () => Boolean(page.g) || pressing;
const released = () => setTimeout(() => { pressing = false; settle(); }, 50);

export function listen() {
  const C = cal(), on = (what, f, options) => addEventListener(what, (e) => { if (page.st) f(e); }, options);
  on('pointerdown', () => { pressing = true; }, true);
  for (const x of ['pointerup', 'pointercancel']) addEventListener(x, released, true);

  // mouse and pen
  C.addEventListener('pointerdown', (e) => {
    const col = e.target.closest('.col');
    if (e.pointerType === 'touch' || e.button || !col) return;
    e.preventDefault();
    hideNames();
    begin(col, e.clientY, e.target);
  });
  on('pointermove', (e) => { if (page.g && e.pointerType !== 'touch') drag(e.clientY, e.clientX); });
  on('pointerup', (e) => { if (page.g && e.pointerType !== 'touch') finish(); });
  C.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || page.g) return;
    showNames(document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches?.(BOX)));
    const box = hold(e.target);
    if (box) { const q = box.getBoundingClientRect(), k = edge(q); box.style.cursor = e.clientY < q.top + k || e.clientY > q.bottom - k ? 'ns-resize' : 'grab'; }
  });
  C.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') hideNames(); });

  // a click or tap anywhere that isn't a day or the panel empties the panel
  let outside = null;
  on('pointerdown', (e) => { if (!e.target.closest('#evw,#inf,#help')) closeMenu(); }, true);
  on('pointerdown', (e) => { outside = e.target.closest('.col,.days button,.card,nav,.seg,#fw,#evw.can,#inf,#help') ? null : [e.clientX, e.clientY]; }, true);
  on('pointerup', (e) => { if (outside && Math.hypot(e.clientX - outside[0], e.clientY - outside[1]) < 9) close(); outside = null; });
  on('pointercancel', () => { outside = null; });

  // fingers: tap, swipe to another day or week, press and hold to drag
  let touch = null, scrolled = 0; // scrolled: when the page last moved
  const letGo = () => { if (touch) clearTimeout(touch.timer); touch = null; };
  C.addEventListener('touchstart', (e) => {
    letGo(); drop();
    if (e.touches.length > 1) return;
    const p = e.touches[0], col = e.target.closest('.col'), q = touch = { x: p.clientX, y: p.clientY, col, target: e.target, open: hold(e.target)?.classList.contains('on') };
    if (Date.now() - scrolled < 80) q.moved = true; // still gliding from a scroll: this finger only stops it
    else if (col && !q.open) q.timer = setTimeout(() => { begin(col, q.y, q.target, true); navigator.vibrate?.(12); }, HOLD);
  }, { passive: true });
  C.addEventListener('touchmove', (e) => {
    const p = e.touches[0], far = touch ? Math.hypot(p.clientX - touch.x, p.clientY - touch.y) : 0;
    if (touch?.open && !touch.moved && !page.g && e.cancelable) { // the open one needs no hold
      e.preventDefault();
      if (far > 4) { begin(touch.col, touch.y, touch.target, true); drag(p.clientY, p.clientX); }
    } else if (page.g && !e.cancelable) { drop(); touch.moved = true; } // the phone is scrolling with this finger instead
    else if (page.g) { e.preventDefault(); drag(p.clientY, p.clientX); } else if (far > 9) { clearTimeout(touch.timer); touch.moved = true; }
  }, { passive: false });
  C.addEventListener('touchend', (e) => {
    const p = e.changedTouches[0], q = touch;
    if (!q) return;
    letGo();
    if (page.g) { e.preventDefault(); finish(); return released(); }
    const x = p.clientX - q.x, y = p.clientY - q.y;
    if (Math.abs(x) > 55 && Math.abs(x) > 1.5 * Math.abs(y)) { const by = x < 0 ? 1 : -1; if (phone() && q.col) swipeTo(page.ui.d + by); else week(page.ui.w + by); }
    else if (!q.moved && q.col) { e.preventDefault(); const d = dayOf(q.col), s = slotAt(q.col, q.y); tap(q.target, d, s); showNames(boxAt(d, s)); }
    released();
  });
  C.addEventListener('touchcancel', () => { letGo(); drop(); released(); });
  C.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('touchstart', hideNames, { passive: true, capture: true });
  addEventListener('scroll', () => { scrolled = Date.now(); if (!quiet()) hideNames(); if (page.st) far(); }, { passive: true });

  // keyboard
  C.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) showNames(e.target.closest(BOX)); });
  C.addEventListener('focusout', hideNames);
  C.addEventListener('keydown', (e) => {
    const box = e.target.closest(`${BOX},.me`);
    if (!box || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault();
    tap(box, dayOf(box.parentNode), +box.dataset.a);
  });
  on('keydown', (e) => {
    if (e.key === 'Escape') { if (closeMenu()) return; hideNames(); close(); }
    else if ((e.key === 'Delete' || e.key === 'Backspace') && !page.g && page.ui.on && page.ui.sel && !e.target.closest('input,select')) { e.preventDefault(); del(); }
  });

  on('click', (e) => { const b = e.target.closest('main button'); if (b) buttonPressed(b); });
  $('nm').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); page.ui.msg = ''; addPlayers(); } });
  $('list').addEventListener('focusin', (e) => e.target.matches('input') && e.target.select());
  $('ttl').addEventListener('click', () => { if (page.st && hasEvents()) menu('events'); });
  $('for').addEventListener('change', (e) => { pickPlayer(e.target.value ? +e.target.value : null); if (page.ui.on && !page.ui.dayOnly) pick(page.ui.d); else show(); });
  $('c-h').addEventListener('change', (e) => hostPicked(e.target.value));
  for (const id of ['hn', 'c-hn']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); hostTyped(id); } });
  for (const id of ['c-t', 'c-l']) $(id).addEventListener('input', changeSetting);
  $('cfg').addEventListener('change', changeSetting);
  $('cfg').addEventListener('focusout', (e) => { if (page.st) changeDate(e); setTimeout(() => page.st && settings()); });
  $('cfg').addEventListener('keydown', (e) => { if (e.key === 'Enter') changeDate(e); });
  history.scrollRestoration = 'manual'; // Back closes the panel; the browser would also jump to where it was opened
  on('popstate', wentBack);
  let width = innerWidth;
  on('resize', () => { if (innerWidth !== width) { width = innerWidth; if (page.ui.dayOnly && !phone()) { page.ui.dayOnly = false; if (page.ui.on) return pick(page.ui.d); } render(); } });
}
