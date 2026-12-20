// What the page knows, and everything worked out from it. No drawing and no network here.
import { S, DT, days, fill, iso, runs, unIso } from './time.js?v=20261220111035';

// st  the event on the page: {cfg, open, P, C, me, host, master, today, rev, keys ...}, made by fromState
//     host means a host's page (the master's too); me is the player's own id, on a player's page
// ui  what you're looking at: week, day, tool, what's picked in the panel, dayOnly (a phone's day with no panel), the player a host picked, the open menu
// g   the drag going on now, if any
// vw  the hours the calendar shows, as half hours
export const page = { st: null, ui: null, g: null, vw: { a: 0, b: S } };

export const freshUi = () => ({ w: 0, d: 0, on: false, v: 2, sel: null, dr: null, msg: '', m: 'me', rm: null, lk: null, dayOnly: false, pick: null, menu: null });

const slotsIn = (text) => Array.from(text, Number);
export const slotsOut = (x) => x.join('');
const byDay = (o) => Object.fromEntries(Object.entries(o).map(([day, text]) => [unIso(day), slotsIn(text)]));

/** The database's answer as the page's model. */
export const fromState = (s) => ({
  cfg: { title: s.event.title, place: s.event.place ?? '', from: unIso(s.event.first), to: unIso(s.event.last), h0: s.event.h0, h1: s.event.h1, ws: s.event.ws, lock: s.event.locked },
  open: byDay(s.open),
  P: s.players.map((p) => ({ id: p.id, n: p.name, s: byDay(p.days) })),
  C: (s.courts ?? []).map(({ day, a, b, n, max }) => ({ d: unIso(day), a, b, n, max })),
  keys: s.keys ?? {}, me: s.me, host: s.who !== 'player', master: s.who === 'master', today: unIso(s.today), rev: s.rev,
  name: s.name ?? null, event: s.event.id ?? null, hostId: s.event.host ?? null, hosts: s.hosts ?? [],
  events: (s.events ?? []).map(({ first, last, ...e }) => ({ ...e, from: unIso(first), to: unIso(last) })),
});

// ---- Days and weeks ----

export const K = () => page.st.cfg;
export const inR = (d) => d >= K().from && d <= K().to;
export const clampD = (d) => Math.max(K().from, Math.min(K().to, d));
export const all = () => Array.from({ length: K().to - K().from + 1 }, (_, i) => K().from + i);
/** The first day of the calendar's first week, which can be before the event starts. */
export const W0 = () => K().from - (DT(K().from).getDay() - K().ws + 7) % 7;
export const wk = (d) => Math.floor((d - W0()) / 7);
export const week7 = (w) => Array.from({ length: 7 }, (_, i) => W0() + w * 7 + i);
/** Where the page opens: today, or the nearest day of the event. */
export const home = () => clampD(page.st.today);
export const past = (d) => d < page.st.today;

// ---- Open hours ----

// A day nobody has set: 9 AM to 6 PM on weekends, 2 to 10 PM on weekdays. The database has the same rule (rp.hours).
const usual = (d) => { const x = Array(S).fill(0); if (days[d].we) fill(x, 18, 36, 1); else fill(x, 28, 44, 1); return x; };
export const raw = (d) => page.st.open[d] || usual(d);
export const setO = (d) => page.st.open[d] ??= usual(d);
/** The half hours people can use: days and hours outside the settings count as closed, but nothing is lost. */
export const O = (d) => inR(d) ? raw(d).map((v, s) => s >= K().h0 * 2 && s < K().h1 * 2 ? v : 0) : Array(S).fill(0);
export const free = (d, a, b) => O(d).slice(a, b).every(Boolean);

// ---- People ----

/** Whose time is being added: on a player's page the player, on a host's page whoever the host picked (maybe nobody). */
export const ME = () => page.st.P.find((p) => p.id === (page.st.host ? page.ui.pick : page.st.me));
/** A person's half hours for a day, to write in. */
export const sg = (p, d) => p.s[d] ??= Array(S).fill(0);
/** A person's half hours for a day, open time only. */
export const eff = (p, d) => { const o = O(d), x = p.s[d]; return o.map((v, s) => v && x ? x[s] : 0); };
export const mine = (d) => ME() ? runs(eff(ME(), d)) : [];

/** Can you change this day (or, with no day, anything)? Nobody drags while Settings is open. */
export const can = (d) => page.ui.m !== 'set' && (page.st.host ? page.ui.m !== 'me' || Boolean(ME()) : !K().lock && !(d != null && past(d)));

// ---- Groups and courts ----

export const four = 4; // players to a court
const peak = (x, a, b) => Math.max(0, ...x.slice(a, b));
const count = (d, v) => { const P = page.st.P.map((p) => eff(p, d)); return Array.from({ length: S }, (_, s) => P.filter((x) => x[s] === v).length); };

/** Courts are the host's business: players never see them. */
export const courts = (d) => page.st.host ? page.st.C.filter((c) => c.d === d) : [];

/** The day's boxes: v 2 where four or more are going, 1 where anyone is in; j going and av maybe at the most. */
export function groups(d) {
  const J = count(d, 2), A = count(d, 1), taken = courts(d);
  const level = J.map((j, s) => taken.some((c) => s >= c.a && s < c.b) ? 0 : j >= four ? 2 : j + A[s] ? 1 : 0);
  return runs(level).map((z) => ({ ...z, j: peak(J, z.a, z.b), av: peak(A, z.a, z.b) }));
}

export const going = (d, a, b) => peak(count(d, 2), a, b);
const courtsFor = (j, max) => max ? Math.ceil(j / max) : Math.floor(j / four);
export const need = (c) => courtsFor(going(c.d, c.a, c.b), c.max);
/** A new reservation for a stretch, with the number of courts it calls for. */
export const plan = (d, a, b) => ({ d, a, b, n: Math.max(1, Math.floor(going(d, a, b) / four)), max: 0 });

/** Per half hour: courts reserved (n) and their max per court (m). */
export function kept(d) {
  const n = Array(S).fill(0), m = Array(S).fill(0);
  for (const c of page.st.C) if (c.d === d) { fill(n, c.a, c.b, c.n); fill(m, c.a, c.b, c.max); }
  return { n, m };
}

/** Courts still to reserve on a day. A second court is listed only for the hours it's needed. */
export function short(d) {
  if (past(d)) return [];
  const { n, m } = kept(d), out = [];
  const missing = count(d, 2).map((j, s) => Math.max(0, courtsFor(j, m[s]) - n[s]));
  for (let k = 1; k <= Math.max(...missing); k++) {
    for (const z of runs(missing.map((v) => Number(v >= k)))) {
      const same = out.find((e) => e.a === z.a && e.b === z.b);
      if (same) same.n++;
      else out.push({ a: z.a, b: z.b, n: 1, more: k > 1 || n.slice(z.a, z.b).some(Boolean) });
    }
  }
  return out.sort((p, q) => p.a - q.a || q.b - p.b);
}

/** A time to start from: the court, else where others play, else 7 to 9 PM, else the first open hours. */
export function draft(d) {
  const o = O(d), g = groups(d), z = courts(d)[0] || g.find((x) => x.v === 2) || g[0], first = o.indexOf(1);
  if (first < 0) return null;
  const a = z ? z.a : o[38] && o[41] ? 38 : first;
  let b = a;
  while (b < a + 4 && o[b]) b++;
  return { a, b };
}

/** The settings as the database wants them. */
export const settingsOut = () => ({ title: K().title, place: K().place, first: iso(K().from), last: iso(K().to), h0: K().h0, h1: K().h1, ws: K().ws, locked: K().lock });
