// Draws the page from the model. Nothing here changes the sign-ups or talks to the network.
import { S, ap, clock, days, hr, iso, long, rg, runs, sh, span } from './time.js?v=20261221055417';
import {
  K, ME, O, all, can, courts, eff, four, going, groups, inR, kept, mine, need, page, past, raw, short, week7, wk,
} from './model.js?v=20261221055417';
import { $, esc, fingers, many, phone } from './dom.js?v=20261221055417';
import { clearMenus, menus } from './menus.js?v=20261221055417';

const narrow = () => innerWidth <= 1000; // the panel sits over the calendar instead of beside it
export const crt = (n) => many(n, 'court', 'courts');
const myName = () => ME()?.n ?? '';
const dayName = (d) => `${days[d].w} ${days[d].m}`;
const press = (selector, on) => document.querySelectorAll(selector).forEach((b) => b.setAttribute('aria-pressed', on(b)));

export const BOX = '.grp,.ct';
export const boxAt = (d, s) => [...document.querySelectorAll(`[data-d="${d}"] :is(${BOX})`)].find((e) => s >= +e.dataset.a && s < +e.dataset.b);

// ---- The calendar ----

const box = (cls, z, inside, more = '') => `<div class="${cls}" style="--a:${z.a};--n:${z.b - z.a}" ${more}>${inside}</div>`;

/** Up to `room` lines of words for a box: its hours first, if they fit. */
const lines = (z, room, list) => (list.length < room ? [`<b>${sh(z.a, z.b)}</b>`, ...list] : list).slice(0, room).join('');

function groupBox(z, own, attrs) {
  // Keep the words clear of your outline: use the first roomy stretch of the box it doesn't cut through
  const cuts = own.flatMap((r) => [r.a, r.b]).filter((s) => s > z.a && s < z.b).sort((p, q) => p - q);
  const edges = [z.a, ...cuts, z.b], parts = edges.slice(1).map((b, i) => ({ a: edges[i], n: b - edges[i] }));
  const at = parts.find((x) => x.n > 2) || parts.find((x) => x.n > 1) || parts[0];
  const down = at.a - z.a, nudge = own.some((r) => r.a === at.a || r.b === at.a) ? (down ? 3 : 2) : 0;
  const push = down || nudge ? `<div style="height:calc(var(--s)*${down} + ${nudge}px)"></div>` : '';
  const words = [z.j ? `<span>${z.j} going</span>` : '', z.av ? `<span>${z.av} maybe</span>` : ''].filter(Boolean);
  return box(`grp${z.v === 2 ? '' : ' few'}${at.n === 1 ? ' s' : ''}`, z, push + lines(z, at.n, words), attrs(z, `${z.j} going, ${z.av} maybe`));
}

function courtBox(c, attrs, open) {
  const j = going(c.d, c.a, c.b), k = need(c);
  const words = [`<b>${crt(c.n)}</b>`, ...(k > c.n ? [`<b>Need ${k}</b>`] : []), `<span>${j}${c.max ? ` of ${c.n * c.max}` : ''} going</span>`];
  return box(`ct${open}`, c, lines(c, c.b - c.a, words), attrs(c, `${crt(c.n)} reserved, ${j} going${k > c.n ? `, need ${k}` : ''}`));
}

function column(d) {
  const { ui } = page, o = O(d), own = ui.m === 'me' ? mine(d) : [];
  // the one open in the panel: it has the grips, and a finger moves it at once
  const open = (z) => ui.on && !ui.dayOnly && d === ui.d && z.a === ui.sel?.a && can(d) ? ' on' : '';
  const attrs = (z, what) => `data-a="${z.a}" data-b="${z.b}" tabindex="0" role="button" aria-label="${dayName(d)}, ${rg(z.a, z.b)}, ${what}"`;
  const closed = o.some(Boolean) ? runs(o.map((v) => v ? 0 : 1)).map((z) => box('shut', z, '')) : [box('shut', page.vw, 'Closed')];
  return [
    ...closed,
    ...groups(d).map((z) => groupBox(z, own, attrs)),
    ...courts(d).map((c) => courtBox(c, attrs, ui.m === 'court' ? open(c) : '')),
    ...own.map((z) => box(`me${z.v === 2 ? '' : ' a'}${open(z)}`, z, '', attrs(z, `${esc(myName())} is ${z.v === 2 ? 'going' : 'a maybe'}`))),
  ].join('');
}

function dateButton(d) {
  const { ui } = page, label = `<small>${days[d].w}</small> ${days[d].m}`;
  if (!inR(d)) return `<span class="nod">${label}</span>`;
  const still = (ui.m === 'open' || ui.m === 'set') && !phone();
  return `<button data-day="${d}" class="${d === ui.d ? 'vis' : ''}" aria-pressed="${ui.on && d === ui.d}"${still ? ' disabled' : ''}>${label}</button>`;
}
function dayColumn(d) {
  if (!inR(d)) return '<div class="vd off"></div>';
  return `<div class="col${d === page.ui.d ? ' now' : ' off'}${!page.st.host && past(d) ? ' old' : ''}" data-d="${d}">${column(d)}</div>`;
}

const HINTS = {
  set: () => 'Changes show on the calendar right away.',
  me: () => ME() ? `${phone() ? 'Press and hold' : 'Pick a date, or drag on the calendar,'} to add ${myName()}'s time.` : page.st.P.length ? 'Pick a player to add their time.' : 'Add the players first, under Players.',
  open: () => `${fingers() ? 'Press and hold, then drag' : 'Drag'} over open time to close it, or over closed time to open it.`,
  court: () => `Pick a box, or ${fingers() ? 'press and hold' : 'drag over a time'}, to reserve courts.`,
  who: () => 'Send each player their own link. They can only change their own time.',
};
/** The line above the calendar. `said` is about saving (sync.js) and comes first. */
export function hint() {
  const { st, ui, said } = page, locked = !st.host && K().lock, loud = said || (ui.m === 'open' && ui.msg);
  $('hint').className = loud ? 'on' : '';
  $('hint').textContent = loud || (locked ? 'Sign-ups are locked. No more changes.' : HINTS[ui.m]());
  far();
}
/** What `said` says, over the calendar, while the line above it is scrolled off the screen. */
export function far() {
  const text = $('hint').getBoundingClientRect().bottom <= 0 && page.said || '', dates = document.querySelector('.days')?.getBoundingClientRect().bottom ?? 0;
  $('far').textContent = text;
  $('far').hidden = !text;
  $('far').style.top = `${Math.max(0, dates) + 8}px`;
}

export function calendar() {
  const { st, ui } = page, players = ui.m === 'who', week = week7(ui.w), inside = week.filter(inR);
  const vw = page.vw = { a: K().h0 * 2, b: K().h1 * 2 }; // always the hours in Settings, whatever is open
  $('cal').hidden = $('key').hidden = document.querySelector('nav').hidden = players;
  $('people').hidden = !players;
  $('ky').hidden = ui.m !== 'me' || !ME();
  for (const e of $('ky').querySelectorAll('em')) e.textContent = myName();
  $('adm').hidden = $('tools').hidden = $('kc').hidden = !st.host;
  $('ttl').textContent = K().title;
  $('when').innerHTML = span(K().from, K().to) + (K().place && ` · <span>${esc(K().place)}</span>`);
  $('whose').textContent = st.host ? `${st.name}'s page, the ${st.master ? 'master' : 'host'}` : `${myName()}'s page`;
  $('wk').textContent = span(inside[0], inside.at(-1));
  $('back').disabled = !ui.w;
  $('next').disabled = ui.w >= wk(K().to);
  $('set').setAttribute('aria-pressed', ui.m === 'set');
  press('[data-lock]', (b) => b.dataset.lock === String(Number(K().lock)));
  press('[data-m]', (b) => b.dataset.m === ui.m);
  hint();

  $('cal').className = `cal m-${ui.m}${ui.on ? ' pick' : ''}${can() ? '' : ' lock'}`;
  const hours = Array.from({ length: S / 2 }, (_, i) => i * 2).filter((s) => s >= vw.a && s < vw.b).concat(vw.b)
    .map((s) => `<span${s === vw.a ? ' class="tp"' : s === vw.b ? ' class="bt"' : ''} style="top:calc(var(--s)*${s})">${hr(s)}${s === vw.a || s === 24 || s === vw.b ? ap(s) : ''}</span>`);
  $('cal').innerHTML = `<div class="days"><i></i>${week.map(dateButton).join('')}</div>
    <div class="grid" style="--off:${vw.a};--end:${S - vw.b}"><div class="ax">${hours.join('')}</div>${week.map(dayColumn).join('')}</div>`;
}

// ---- The panel ----

const step = (k, name, value, less, more, words = ['earlier', 'later']) => `<div class="st"><button data-k="${k}-" aria-label="${name} ${words[0]}"${less ? '' : ' disabled'}>−</button>
  <div><span>${name}</span><br><b>${value}</b></div><button data-k="${k}+" aria-label="${name} ${words[1]}"${more ? '' : ' disabled'}>+</button></div>`;
const X = '<button id="x" aria-label="Close"><svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button>'; // out, without changing anything
const head = (sub, button = '') => `<div class="top"><h2>${dayName(page.ui.d)}<br><span class="mut" style="font:500 14px var(--font)" role="status">${esc(page.ui.msg) || sub}</span></h2>${button}${X}</div>`;
const goButton = (picked, add) => `<button id="go" class="${picked ? 'rm' : ''}">${picked ? 'Delete' : add}</button>`;

const panel = () => page.ui.on && !page.ui.dayOnly;
export function entry() {
  const { ui } = page, d = ui.d, t = ui.sel || ui.dr, o = O(d);
  $('entry').hidden = !panel();
  const fill = (html) => { $('entry').innerHTML = html; };
  if (!panel()) return fill('');
  if (!can(d)) return fill(head(mine(d).map((r) => `${r.v === 2 ? 'Going' : 'Maybe'} ${rg(r.a, r.b)}`).join(', ') || (ME() ? `${esc(myName())} hasn't signed up` : 'Pick a player first')));
  if (!t) return fill(head('Closed this day. Pick another day.'));
  const longer = t.b - t.a > 1;
  const times = step('a', 'Start', clock(t.a), o[t.a - 1], longer) + step('b', 'End', clock(t.b), longer, o[t.b]);
  if (ui.m === 'court') {
    const j = going(d, t.a, t.b), have = t.add ? Math.min(...kept(d).n.slice(t.a, t.b)) : 0, k = t.add ? 0 : need({ ...t, d });
    return fill(`${head(ui.sel ? 'Reserved' : 'Not reserved yet', goButton(ui.sel, 'Reserve'))}
      <div id="time" style="margin-top:10px">${times}${step('n', 'Courts', t.n, t.n > 1, t.n < 9, ['fewer', 'more'])}${step('m', 'Max per court', t.max || 'No limit', t.max, t.max < 12, ['lower', 'higher'])}</div>
      <p class="warn">${j} going${t.max ? ` of ${t.n * t.max} spots` : ''}${have ? `, ${crt(have)} already reserved` : ''}${k > t.n ? `, need ${crt(k)}` : ''}</p>`);
  }
  const state = ui.sel ? `${esc(myName())} is ${ui.v === 2 ? 'going' : 'a maybe'}` : 'Add or drag a time';
  fill(`${head(state, goButton(ui.sel, 'Add'))}
    <div id="kind"><button data-v="2" aria-pressed="${ui.v === 2}">Going</button><button data-v="1" aria-pressed="${ui.v === 1}">Maybe</button></div>
    <div id="time">${times}</div>`);
}

/** Everyone in between two times of a day, Going beside Maybe. */
function who(d, a = 0, b = S) {
  const list = { 2: [], 1: [] };
  for (const p of page.st.P) {
    const z = runs(eff(p, d)).filter((q) => q.a < b && q.b > a);
    if (z.length) list[z.some((q) => q.v === 2) ? 2 : 1].push(`<li><b>${esc(p.n)}</b> ${z.map((q) => `<span class="nb">${sh(q.a, q.b)}</span>`).join(', ')}</li>`);
  }
  return `<div class="two"><div><h3><i class="j"></i>Going</h3><ul>${list[2].join('') || '<li>No one yet</li>'}</ul></div>
    <div><h3><i class="a"></i>Maybe</h3><ul>${list[1].join('') || '<li>No one</li>'}</ul></div></div>`;
}
function names() {
  $('names').hidden = !page.ui.on;
  $('names').innerHTML = page.ui.on ? `<h2>Who's in ${dayName(page.ui.d)}</h2>${who(page.ui.d)}` : '';
}

// ---- Names when you point at a box (or tap it). Only to look at: it can't be clicked and never covers the box ----

let pointed = null;
export function hideNames() { pointed = null; $('pop').hidden = true; }
export function showNames(e) {
  if (!e) return hideNames();
  if (e === pointed) return;
  pointed = e;
  const pop = $('pop'), d = +e.parentNode.dataset.d, a = +e.dataset.a, b = +e.dataset.b, c = e.matches('.ct') && courts(d).find((x) => x.a === a);
  pop.innerHTML = `<h3>${dayName(d)}, ${rg(a, b)}</h3>${c ? `<p>${crt(c.n)} reserved${c.max ? `, max ${c.max} each` : ''}</p>` : ''}${who(d, a, b)}`;
  pop.hidden = false;
  const q = e.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, gap = 8;
  const right = narrow() ? innerWidth : $('cal').getBoundingClientRect().right + 8; // stay off the panel
  const beside = q.right + gap + w <= right - gap ? q.right + gap : q.left - gap - w >= gap ? q.left - gap - w : null;
  const x = beside ?? Math.max(gap, Math.min(right - w - gap, q.left));
  const y = beside != null ? Math.max(gap, Math.min(innerHeight - h - gap, q.top))
    : q.top - gap - h >= gap ? q.top - gap - h : Math.min(innerHeight - h - gap, q.bottom + gap);
  pop.style.left = `${x}px`;
  pop.style.top = `${y}px`;
}

// ---- The host's lists and settings ----

/** Courts to reserve: shown in Courts while the panel is closed. */
function needs() {
  const X = $('need'), aside = document.querySelector('aside'), home = phone() ? $('left') : aside;
  if (X.parentNode !== home) home.insertBefore(X, phone() ? $('cal') : aside.firstChild);
  X.hidden = !(page.st.host && page.ui.m === 'court' && !panel());
  if (X.hidden) { X.innerHTML = ''; return; }
  const list = week7(page.ui.w).filter(inR).flatMap((d) => short(d).map((z) => `<li><button data-need="${d},${z.a},${z.b},${z.n}"><b>${dayName(d)}</b>
    <b>${z.more ? `${z.n} more court${z.n > 1 ? 's' : ''}` : crt(z.n)}</b><span>${rg(z.a, z.b)}</span><span>${long((z.b - z.a) / 2)}</span></button></li>`));
  X.innerHTML = `<h2>Courts to reserve</h2>${list.length ? `<ul>${list.join('')}</ul>` : '<p class="mut">Nothing to reserve this week.</p>'}`;
}

// One row of Players. ui.rm, ui.lk and ui.nl hold the player a button was pressed for.
function playerRow(p) {
  const { ui } = page, name = esc(p.n);
  const ask = (text, key, yes) => `<li><div><b>${name}</b>${text}</div><button class="yes" data-${key}="${p.id}">${yes}</button><button data-no="${p.id}">Keep</button></li>`;
  if (ui.rm === p.id) return ask('Remove, with all sign-ups?', 'yes', 'Yes, remove');
  if (ui.nl === p.id) return ask('The old link stops working.', 'newlink', 'New link');
  const n = all().filter((d) => eff(p, d).some(Boolean)).length;
  const status = ui.lk?.id === p.id ? ui.lk.html : n ? `Signed up for ${many(n, 'day', 'days')}` : '<span class="none">No sign-ups yet</span>';
  return `<li><div><b>${name}</b>${status}</div><button data-link="${p.id}" aria-label="Copy ${name}'s link">Copy link</button><button data-rm="${p.id}" aria-label="Remove ${name}">Remove</button></li>`;
}
export function people() {
  if (page.ui.m !== 'who') { $('list').innerHTML = ''; return; }
  $('say').textContent = page.ui.msg;
  $('list').innerHTML = page.st.P.map(playerRow).join('');
}

/** The settings boxes are filled in, except the one you're typing in (force fills that one too). */
export function settings(force) {
  const X = $('cfg'), aside = document.querySelector('aside'), home = narrow() ? $('left') : aside;
  if (X.parentNode !== home) home.insertBefore(X, narrow() ? $('cal') : aside.firstChild);
  X.hidden = page.ui.m !== 'set';
  if (X.hidden) return;
  if (!$('c-x').length) {
    const hours = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => `<option value="${a + i}">${a + i === 24 ? 'Midnight' : hr((a + i) * 2) + ap((a + i) * 2)}</option>`).join('');
    $('c-x').innerHTML = hours(5, 12);
    $('c-y').innerHTML = hours(13, 24);
  }
  const values = { 'c-t': K().title, 'c-l': K().place, 'c-a': iso(K().from), 'c-b': iso(K().to), 'c-x': K().h0, 'c-y': K().h1 };
  for (const [id, v] of Object.entries(values)) if (force || $(id) !== document.activeElement) $(id).value = v;
  press('[data-ws]', (b) => +b.dataset.ws === K().ws);
  const hidden = page.st.P.filter((p) => Object.entries(p.s).some(([d, x]) => { const o = O(+d), w = raw(+d); return x.some((v, s) => v && w[s] && !o[s]); })).length;
  $('c-w').textContent = hidden ? `${many(hidden, 'person', 'people')} signed up for time that's now off the calendar.` : '';
}

// ---- All of it ----

let quietUntil = 0;
/** True while the page scrolls itself, so names stay up. */
export const quiet = () => performance.now() < quietUntil;
/** On a small screen the panel sits over the calendar: scroll just enough to keep the chosen time in view. */
function reveal() {
  const t = page.ui.on && narrow() && (page.ui.sel || page.ui.dr), c = t && document.querySelector('.col.now');
  if (!c) return;
  const q = c.getBoundingClientRect(), y = q.top + q.height * t.b / S + 10 - $('entry').getBoundingClientRect().top;
  if (y > 0) { quietUntil = performance.now() + 200; scrollBy(0, y); }
}

/** What has the keyboard, in a form that can be found again after drawing. */
function keyboardAt() {
  const e = document.activeElement;
  if (!e || !e.closest('main')) return null;
  if (e.id) return `#${e.id}`;
  if (e.dataset.a) return `[data-d="${e.parentNode.dataset.d}"] .${e.classList[0]}[data-a="${e.dataset.a}"]`;
  const [k, v] = Object.entries(e.dataset)[0] ?? [];
  return k ? `[data-${k}="${v}"]` : null;
}

export function render() {
  const before = $('cal').getBoundingClientRect().top, listed = $('need').hidden, at = keyboardAt();
  hideNames();
  calendar(); menus(); entry(); names(); people(); needs(); settings();
  if (phone() && listed !== $('need').hidden && !$('cal').hidden && scrollY) scrollBy(0, $('cal').getBoundingClientRect().top - before);
  reveal();
  if (at && document.activeElement === document.body) document.querySelector(at)?.focus({ preventScroll: true });
}

/** Someone else changed something: draw it, and put back the names you were looking at. */
export function redraw() {
  const was = pointed && { d: +pointed.parentNode.dataset.d, a: +pointed.dataset.a }, y = scrollY;
  render();
  if (scrollY !== y) scrollTo(0, y);
  if (was) showNames(boxAt(was.d, was.a));
}

/** Takes everything off the page, for when the link stops working. */
export function clear() {
  hideNames();
  document.querySelector('main').hidden = true;
  for (const id of ['cal', 'entry', 'names', 'list', 'need', 'pop', 'ttl', 'when', 'whose', 'wk', 'say', 'hint']) $(id).textContent = '';
  clearMenus();
  page.st = page.ui = null;
}
