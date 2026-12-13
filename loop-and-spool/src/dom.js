// Small DOM helpers. Code lays pieces out and moves them; every visible piece is an image
// from the art set (COORDINATION.md, D008).
import { cssUrl, part } from './assets.js';
import { FAST } from './flags.js';
import { tapTarget } from './haptics.js';
import { language, onLanguage, t } from './strings.js';

export function el(tag, cls, parent) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (parent) parent.appendChild(node);
  return node;
}
/** A piece of the art set as an element `width` stage units wide; the height follows the image. */
export function sprite(name, width, cls, parent) {
  const node = el('div', `spr${cls ? ` ${cls}` : ''}`, parent);
  setSprite(node, name, width);
  return node;
}
export function setSprite(node, name, width) {
  const p = part(name);
  node.style.backgroundImage = cssUrl(name);
  if (width != null) {
    node.style.width = `${width}px`;
    node.style.height = `${(width * p.h) / p.w}px`;
  }
  node.dataset.piece = name;
  return node;
}
export const heightOf = (name, width) => (width * part(name).h) / part(name).w;
/**
 * A text element. `text` is a plain string (a number, a name) or T(id) for a text of the
 * table in strings.js, which follows the language.
 */
export function label(text, cls, parent) {
  const node = el('div', `txt${cls ? ` ${cls}` : ''}`, parent);
  write(node, text);
  return node;
}

// ---- texts of the table (strings.js)
/** A text of the table by its id, for label(), button() and write(). */
export const T = (id, vars = null) => ({ t: id, vars });
const said = new WeakMap(); // node -> the T() it shows
const fits = new WeakMap(); // node -> { room, size }: the width it has and the size it was given
/** Puts a text into a node: a plain string, or T(id), which is written again when the language changes. */
export function write(node, text) {
  if (text && typeof text === 'object') {
    said.set(node, text);
    node.dataset.t = text.t;
    node.textContent = t(text.t, text.vars);
  } else {
    said.delete(node);
    delete node.dataset.t;
    node.textContent = text;
  }
  refit(node);
  return node;
}
let ruler = null, family = '';
/** Width of a text at a font size, in stage units: the widest of its lines. */
export function textWidth(text, size, spacing = 0) {
  if (typeof document === 'undefined') return 0;
  ruler ??= document.createElement('canvas').getContext('2d');
  family ||= getComputedStyle(document.body).fontFamily;
  ruler.font = `700 ${size}px ${family}`;
  return Math.max(...String(text).split('\n').map((line) => ruler.measureText(line).width + spacing * line.length));
}
/**
 * Keeps a text inside `room` units of width: a text that is longer at the node's font size
 * is drawn smaller, on the same line and around the same middle. Call it after the node has
 * its size and place; the text is measured again whenever it or the language changes.
 */
export function fit(node, room) {
  fits.set(node, { room, size: parseFloat(node.style.fontSize) || 16 });
  refit(node);
  return node;
}
function refit(node) {
  const f = fits.get(node);
  if (!f) return;
  const wide = textWidth(node.textContent, f.size, parseFloat(node.style.letterSpacing) || 0);
  const size = wide > f.room ? (f.size * f.room) / wide : f.size;
  node.style.fontSize = `${+size.toFixed(2)}px`;
  // A placed text hangs from its upper edge: a smaller one moves down by half of what it lost.
  if (!node.classList.contains('rel')) node.style.marginTop = size < f.size ? `${+((f.size - size) * 0.5).toFixed(2)}px` : '';
}
if (typeof document !== 'undefined') {
  onLanguage(() => {
    family = '';
    for (const node of document.querySelectorAll('[data-t]')) {
      const text = said.get(node);
      if (!text) continue;
      node.textContent = t(text.t, text.vars);
      refit(node);
    }
  });
}
/** A month and a year as the chosen language writes them ("Dec 2026"). */
export function monthYear(time) {
  try { return new Intl.DateTimeFormat(language(), { month: 'short', year: 'numeric' }).format(new Date(time)); } catch { return new Date(time).toISOString().slice(0, 7); }
}
export function place(node, x, y) { node.style.left = `${x}px`; node.style.top = `${y}px`; return node; }
export const wait = (ms) => (FAST ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms)));
export const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Writes the last keyframe of an animation into the element's own style. */
function settle(node, frames) {
  for (const [key, value] of Object.entries(frames[frames.length - 1])) if (key !== 'offset' && key !== 'easing') node.style[key] = value;
}
/**
 * Web Animations wrapper: resolves when the animation ends; the last keyframe stays.
 * How an element rests never hangs on how its animation ended: whether it ran to its end,
 * was cancelled, or the browser could not keep its last frame (an iPhone left yarn layers
 * unseen that way), the last keyframe is written into the element's style here, by hand.
 * While an animation waits for its `delay`, the element shows the first keyframe.
 */
export function animate(node, frames, options) {
  const opts = typeof options === 'number' ? { duration: options } : options;
  if (FAST) { settle(node, frames); return Promise.resolve(); }
  let a;
  try { a = node.animate(frames, { fill: 'both', easing: 'ease-out', ...opts }); } catch { settle(node, frames); return Promise.resolve(); }
  const end = () => { settle(node, frames); try { a.cancel(); } catch { /* gone already */ } };
  return a.finished.then(end, end);
}
/** Easing that passes its target once and settles (style-reference.md, "aşıp geri oturur"). */
export const OVERSHOOT = 'cubic-bezier(.3,1.5,.5,1)';

/** Calls fn on a tap. Buttons get a short press-in, and on an iPhone the tap's haptic (D100). */
export function onTap(node, fn) {
  node.classList.add('tap');
  node.addEventListener('click', (event) => { event.stopPropagation(); fn(event); });
  tapTarget(node);
  return node;
}
/** Starts a CSS transition that hangs on a class: lays the node out first, then adds the class. */
export function turnOn(node, cls = 'on') { if (FAST) node.style.transition = 'none'; void node.offsetWidth; node.classList.add(cls); }
export function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
export const fmt = (n) => n.toLocaleString('en-US');
/** Font size for a coin count on the coin plate: long numbers get smaller. */
export const coinSize = (text) => (text.length <= 4 ? 15 : text.length <= 5 ? 13.5 : text.length <= 6 ? 12 : 10.5);
export function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
