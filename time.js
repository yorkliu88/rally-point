// Dates, hours, and stretches of half hours. Nothing here knows about players or the page.
// A day is a number, 0 = Monday 12/21/2026. A time is a half hour of the day, 0 to 48 (38 is 7 PM).

export const S = 48;
export const DT = (d) => new Date(2026, 11, 21 + d);
const two = (n) => String(n).padStart(2, '0');

/** days[5] is {w: 'Sat', m: '12/26', we: true}, worked out once each. */
export const days = new Proxy({}, {
  get: (seen, k) => seen[k] ??= ((d) => ({
    w: d.toLocaleDateString('en-US', { weekday: 'short' }),
    m: `${d.getMonth() + 1}/${d.getDate()}`,
    we: d.getDay() % 6 === 0,
  }))(DT(Number(k))),
});

export const iso = (d) => { const x = DT(d); return `${x.getFullYear()}-${two(x.getMonth() + 1)}-${two(x.getDate())}`; };
export function unIso(text) {
  const [y, m, d] = String(text).split('-').map(Number);
  return y >= 2024 && y < 2100 ? Math.round((new Date(y, m - 1, d) - DT(0)) / 864e5) : null;
}

export const md = (d) => DT(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
export const span = (a, b) => a === b ? md(a)
  : `${md(a)} to ${DT(a).getMonth() === DT(b).getMonth() && b - a < 31 ? DT(b).getDate() : md(b)}`;

export const hr = (s) => { const h = Math.floor(s / 2) % 24; return (h % 12 || 12) + (s % 2 ? ':30' : ''); };
export const ap = (s) => s % 48 >= 24 ? ' PM' : ' AM';
export const clock = (s) => hr(s) + ap(s);
export const rg = (a, b) => `${hr(a)}${ap(a) === ap(b) ? '' : ap(a)}–${hr(b)}${ap(b)}`;
export const sh = (a, b) => `${hr(a)}–${hr(b)}`;
export const long = (hours) => hours < 1 ? '30 min' : `${hours} hour${hours > 1 ? 's' : ''}`;

/** The stretches that aren't 0: runs([0,2,2,1]) is [{v:2,a:1,b:3},{v:1,a:3,b:4}]. */
export function runs(x) {
  const out = [];
  let a = 0;
  for (let i = 1; i <= x.length; i++) {
    if (x[i] === x[a]) continue;
    if (x[a]) out.push({ v: x[a], a, b: i });
    a = i;
  }
  return out;
}
export const fill = (x, a, b, v) => { for (let i = a; i < b; i++) x[i] = v; };
