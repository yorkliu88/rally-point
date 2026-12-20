// Small helpers for drawing, shared by the files that draw.
export const $ = (id) => document.getElementById(id);
export const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt()};`);
export const fingers = () => matchMedia('(pointer:coarse)').matches;
export const phone = () => innerWidth <= 680; // one day at a time
export const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
/** Puts html in a box only if it's different, so a list that is open or being read isn't disturbed. */
const last = new WeakMap();
export function put(box, html) { if (last.get(box) !== html) { box.innerHTML = html; last.set(box, html); } }

/** Copies someone's private link. Gives the words to show beside the button. */
export async function copy(key) {
  const link = `${location.origin}${location.pathname}#k=${key}`;
  try { await navigator.clipboard.writeText(link); return '<span class="none">Copied</span>'; } catch { return `<input readonly value="${link}" aria-label="Link to copy">`; }
}
