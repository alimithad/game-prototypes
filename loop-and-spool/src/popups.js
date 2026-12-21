// Windows, buttons, speech bubbles and the banner that crosses the screen. The structure
// follows the genre's usual windows (style-reference.md 13), the pieces are the art set's.
import { cssUrl, part, tune } from './assets.js';
import { play } from './audio.js';
import { STAGE_W } from './config.js';
import { OVERSHOOT, animate, el, fit, heightOf, label, onTap, sprite, textWidth, turnOn, wait } from './dom.js';
import { t as say } from './strings.js';

let host = null;
let stageHeight = () => 800;
export function initPopups(stage, heightFn) {
  host = el('div', 'overlay', stage);
  host.style.zIndex = 40;
  host.style.pointerEvents = 'none';
  stageHeight = heightFn;
}
export const overlayHost = () => host;

/**
 * A plate button with a text on it. `piece` is the plate (btn_primary, btn_negative, btn_price...).
 * `text` is a string or T(id). A text that is longer than the plate's flat part is drawn
 * smaller; `room` is that part's width when the caller puts more than the text on the plate.
 */
export function button(piece, width, text, { size = 20, cls = piece === 'btn_negative' ? 't-btn-red' : 't-btn', height = null, icon = null, iconW = 24, room = null } = {}) {
  const node = el('div', 'btn');
  node.style.backgroundImage = cssUrl(piece);
  node.style.width = `${width}px`;
  node.style.height = `${height ?? heightOf(piece, width)}px`;
  if (icon) { const i = sprite(icon, iconW, 'rel', node); i.style.marginTop = '-2px'; }
  if (text != null) {
    const t = label(text, `rel ${cls}`, node);
    t.style.fontSize = `${size}px`;
    t.style.marginTop = '-3px';
    fit(t, room ?? width * 0.8 - (icon ? iconW + 6 : 0));
    node.text = t;
  }
  return node;
}
/**
 * A panel piece that can be any height: its top and bottom keep their shape and only the
 * plain middle is stretched. `top` and `bottom` are the fractions of the image that stay
 * fixed. Returns the element and its three bands; content goes into `mid`.
 */
export function panel(piece, width, top, bottom) {
  const { node, bands, full } = bandPanel(piece, width, [top, 1 - bottom]);
  return { node, head: bands[0], mid: bands[1], foot: bands[2], topH: top * full, bottomH: bottom * full };
}
/**
 * The same with any number of bands. `cuts` are the fractions of the image height where a
 * band ends and the next begins; the bands are fixed and stretching in turn, the first one
 * fixed. [a, b] gives fixed, stretching, fixed; [a, b, c, d] gives two stretching bands.
 */
export function bandPanel(piece, width, cuts) {
  const p = part(piece);
  const full = (width * p.h) / p.w;
  const node = el('div', '');
  Object.assign(node.style, { width: `${width}px`, display: 'flex', flexDirection: 'column' });
  const img = cssUrl(piece);
  const edges = [0, ...cuts, 1];
  const bands = [];
  for (let i = 0; i + 1 < edges.length; i++) {
    const from = edges[i], to = edges[i + 1];
    const band = el('div', '', node);
    if (i % 2 === 0) {
      Object.assign(band.style, { flex: 'none', height: `${(to - from) * full}px`, backgroundImage: img, backgroundSize: `${width}px ${full}px`, backgroundPosition: `0 ${-from * full}px`, backgroundRepeat: 'no-repeat', position: 'relative' });
    } else {
      // A stretching band shows the image between its two neighbours, scaled to its own
      // height. It reaches a little under them so that no seam shows.
      Object.assign(band.style, { flex: '1 1 auto', minHeight: '2px', margin: '-1px 0', padding: '1px 0', backgroundImage: img, backgroundSize: `${width}px ${100 / (to - from)}%`, backgroundPosition: `0 ${(from / (1 - (to - from))) * 100}%`, backgroundRepeat: 'no-repeat', position: 'relative' });
    }
    bands.push(band);
  }
  // A stretching band that ends up shorter than it is in the image shows the image's upper
  // part at its own size instead of squeezing it: stitches along the sides keep their length.
  const fit = () => {
    for (let i = 1; i + 1 < edges.length; i += 2) {
      if (bands[i].offsetHeight >= (edges[i + 1] - edges[i]) * full) continue;
      Object.assign(bands[i].style, { backgroundSize: `${width}px ${full}px`, backgroundPosition: `0 ${-edges[i] * full + 1}px` });
    }
  };
  return { node, bands, full, fit };
}

/**
 * The dark layer under a window and the way a window comes and goes (V17). add(box) puts
 * the window in the middle of the layer, show() opens it, close(result) ends it and
 * resolves `done` with the result.
 */
export function openLayer(dim = 0.78) {
  const layer = el('div', 'overlay', host);
  layer.style.pointerEvents = 'auto';
  const shade = el('div', 'dim', layer);
  shade.style.background = `rgba(24, 12, 30, ${dim})`;
  let box = null, resolve;
  const done = new Promise((r) => { resolve = r; });
  let closed = false;
  const close = async (result) => {
    if (closed) return;
    closed = true;
    play('close');
    shade.classList.remove('on');
    await animate(box, [{ transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }, { transform: 'translate(-50%, -50%) scale(.9)', opacity: 0 }], 120);
    layer.remove();
    resolve(result);
  };
  const add = (node) => {
    box = node;
    box.classList.add('popup');
    layer.appendChild(box);
    box.style.transform = 'translate(-50%, -50%)';
  };
  const show = () => {
    play('open');
    turnOn(shade);
    animate(box, [{ transform: 'translate(-50%, -50%) scale(.9)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 }], { duration: 200, easing: OVERSHOOT });
  };
  return { layer, done, close, add, show };
}

/**
 * Opens a window (V17). build(content, close) fills it; close(result) ends it.
 * Returns { done, close } where done resolves with the result.
 * A set whose window has a field for the content and a plain part below it names its bands in
 * layout.popup (tools/sort/sets): the content goes into the field, and the buttons that end
 * the content go below it.
 */
export function openPopup({ title = '', hard = false, width = 316, closable = true, build, dim = 0.78 }) {
  const { done, close, add, show } = openLayer(dim);
  const piece = hard ? 'panel_popup_hard' : 'panel_popup';
  const field = tune('popup.field', null);
  width *= tune('popup.widen', 1);
  let box, band, content, actions = null, settle = null;
  if (field) {
    const { node, bands, full, fit: fitBands } = bandPanel(piece, width, field.cuts);
    settle = fitBands;
    box = node; band = bands[0];
    const head = label(title, 't-title', band);
    Object.assign(head.style, { left: '0', right: '0', top: `${field.title * full - 15}px`, fontSize: '23px' });
    fit(head, width - 96);
    content = el('div', 'content col', bands[1]);
    // The field begins in the band above and ends in the band below.
    Object.assign(content.style, { margin: `${-(field.cuts[0] - field.top) * full}px ${field.side * width}px ${-(field.bottom - field.cuts[1]) * full}px`, gap: '10px', zIndex: 1 });
    actions = el('div', 'content col', bands[3]);
    Object.assign(actions.style, { margin: `${-(field.cuts[2] - field.below) * full}px 18px ${-(field.end - field.cuts[3]) * full}px`, gap: '10px', zIndex: 1 });
  } else {
    const { node, head: top, mid, topH, bottomH } = panel(piece, width, 0.3, 0.12);
    box = node; band = top;
    const head = label(title, 't-title', band);
    Object.assign(head.style, { left: '0', right: '0', top: `${topH * 0.27}px`, fontSize: '23px' });
    fit(head, width - 96);
    content = el('div', 'content col', mid);
    // The cream of the panel goes on under the bottom band; the content may use part of it.
    Object.assign(content.style, { margin: `2px 18px ${-bottomH * 0.42}px`, gap: '10px', zIndex: 1 });
  }
  add(box);
  if (closable) {
    const x = sprite('btn_close', 42, '', band);
    Object.assign(x.style, { right: '-10px', top: '-10px' });
    onTap(x, () => close(null));
  }
  build(content, close);
  if (actions) {
    // What ends the content goes below the field: the last buttons, and a note under them.
    // The field is never left empty.
    const kids = [...content.children];
    const isBtn = (k) => k.classList.contains('btn');
    let from = kids.length;
    if (from > 0 && !isBtn(kids[from - 1])) from--;
    while (from > 0 && isBtn(kids[from - 1])) from--;
    const tail = kids.slice(Math.max(1, from));
    if (tail.some(isBtn)) for (const k of tail) actions.appendChild(k);
    settle();
  }
  show();
  return { done, close };
}

/**
 * V13: a speech bubble above the point (x, y) of the stage; it goes away by itself. `text`
 * is a string or T(id). The plate is as wide as its text, up to the width of the stage; a
 * text that is longer still is drawn smaller.
 */
export function bubble(text, x, y, ms = 1900) {
  host.querySelectorAll('.bubble').forEach((n) => n.remove());
  const node = el('div', 'bubble', host);
  // A bubble is one line: a text written on two lines for elsewhere is measured as one.
  const words = (typeof text === 'object' ? say(text.t, text.vars) : String(text)).replace(/\n/g, ' ');
  const w = Math.min(STAGE_W - 12, Math.max(120, 34 + textWidth(words, 14)));
  const h = 46;
  const left = Math.max(6, Math.min(STAGE_W - w - 6, x - w / 2));
  Object.assign(node.style, { position: 'absolute', width: `${w}px`, height: `${h}px`, left: `${left}px`, top: `${y - h - 4}px`, zIndex: 5 });
  // The plate keeps its shape at any width: its two ends and the tail in the middle are shown
  // at their own size, and the stretches between them repeat a piece of the image, so the
  // stitches keep their length.
  const p = part('bubble_tooltip');
  const nat = (h * p.w) / p.h;
  const img = cssUrl('bubble_tooltip');
  const END = 0.2, TAIL = [0.4, 0.6];
  const room = (w - (2 * END + TAIL[1] - TAIL[0]) * nat) / 2;
  const tiles = Math.max(1, Math.round(room / ((TAIL[0] - END) * nat)));
  let at = 0;
  const put = (from, to, width) => {
    const k = width / ((to - from) * nat);
    const s = el('div', '', node);
    // Half a unit wider than its place, so that no seam shows between two pieces.
    Object.assign(s.style, { position: 'absolute', left: `${at}px`, top: 0, width: `${width + 0.5}px`, height: `${h}px`, backgroundImage: img, backgroundSize: `${nat * k}px ${h}px`, backgroundPosition: `${-from * nat * k}px 0`, backgroundRepeat: 'no-repeat' });
    at += width;
  };
  put(0, END, END * nat);
  for (let i = 0; i < tiles; i++) put(END, TAIL[0], room / tiles);
  put(TAIL[0], TAIL[1], (TAIL[1] - TAIL[0]) * nat);
  for (let i = 0; i < tiles; i++) put(TAIL[1], 1 - END, room / tiles);
  put(1 - END, 1, END * nat - 0.5);
  const t = label(text, 't-plum', node);
  Object.assign(t.style, { left: 0, right: 0, top: '11px', fontSize: '14px' });
  fit(t, w - 30);
  play('bubble');
  animate(node, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 90 });
  setTimeout(() => { animate(node, [{ opacity: 1 }, { opacity: 0 }], 150).then(() => node.remove()); }, ms);
  return node;
}

/** V09: the strip that drops across the screen when a hard level opens. */
export async function banner(text, theme) {
  const layer = el('div', 'overlay', host);
  layer.style.pointerEvents = 'auto';
  const shade = el('div', 'dim', layer);
  const piece = theme === 'superhard' ? 'banner_superhard' : 'banner_hard';
  const h = heightOf(piece, STAGE_W);
  const strip = sprite(piece, STAGE_W, '', layer);
  const mid = stageHeight() / 2 - h / 2;
  Object.assign(strip.style, { left: 0, top: `${mid}px` });
  const t = label(text, 't-light', strip);
  Object.assign(t.style, { left: 0, right: 0, top: `${h / 2 - 15}px`, fontSize: '28px' });
  fit(t, STAGE_W - 70);
  play('banner');
  turnOn(shade);
  await animate(strip, [{ transform: `translateY(${-mid - h}px)` }, { transform: 'translateY(0)' }], { duration: 280, easing: OVERSHOOT });
  // Does not make the player wait: a tap sends it away (docs/game1-vfx.md, "Bekletme").
  await Promise.race([wait(900), new Promise((r) => layer.addEventListener('pointerdown', r, { once: true }))]);
  shade.classList.remove('on');
  await animate(strip, [{ transform: 'translateY(0)' }, { transform: `translateY(${stageHeight()}px)` }], { duration: 220, easing: 'ease-in' });
  layer.remove();
}
