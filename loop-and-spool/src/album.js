// Album (img11): an open book with the levels' pictures as cards, six to a spread. A level
// opens when the player reaches it (D101): the levels already won can be played again, the
// one the player is on can be played, the others wait as locked cards. Every spread can be
// turned to (D118); the page turns over the spine of the book, by the arrows or by dragging
// it: the leaf follows the finger (D113).
// A finished level shows its knit picture, the others their contour.
import { art, cssUrl, levelUrl, part, tune } from './assets.js';
import { play } from './audio.js';
import { STAGE_W } from './config.js';
import { T, animate, el, fit, heightOf, label, onTap, place, sprite } from './dom.js';
import { FAST } from './flags.js';
import { tapTarget } from './haptics.js';
import { TRIANGLE } from './home.js';
import { createNav } from './hud.js';
import { bubble, panel } from './popups.js';
import * as save from './store.js';

const PER_SPREAD = 6;
const BOOK_W = 392;
/** A turn of the page by the arrows, in ms; a turn let go half way takes its share of it. */
const TURN_MS = 560;
/** The width of one page of the book: what the numbers of a drag are measured against. */
const PAGE_W = BOOK_W / 2;
/**
 * Dragging a page (D113). All numbers here; they were set without a phone in the hand and
 * are meant to be tuned on one.
 *   start  stage units the finger moves before it is a drag and not a tap
 *   edge   a drag does not begin this close to the side of the screen (the phone's own
 *          back gesture lives there)
 *   span   the pull, as a share of the page's width, that lays the leaf flat on the other
 *          side; half of it stands the leaf upright. Smaller: the leaf follows faster.
 *   turn   let go past this angle (degrees), the page turns over
 *   far    or past this pull, as a share of the page's width
 *   swipe  or a short, clear swipe: faster than this (units a ms) over the last moments...
 *   short  ...and longer than this (units)
 *   limit  how far a page lifts that cannot be turned (degrees)
 */
export const DRAG = { start: 8, edge: 18, span: 0.6, turn: 60, far: 0.2, swipe: 0.2, short: 25, limit: 24 };

/**
 * The angle of the leaf (0: flat on its side, 180: flat on the other) when the finger has
 * pulled it `travel` units: it grows with the pull, so a pull across a third of the page
 * stands the leaf upright. A page that cannot be turned lifts a little and no further.
 */
export function leafAngle(travel, allowed = true) {
  const angle = 180 * Math.min(1, Math.max(0, travel) / (DRAG.span * PAGE_W));
  return allowed ? angle : DRAG.limit * (1 - Math.exp(-angle / 45));
}
/**
 * Does a page let go turn over? It does past `turn` degrees, after a pull of `far` of the
 * page, or after a short clear swipe; a page that cannot be turned never does.
 */
export function turnsOver(angle, travel, speed, allowed = true) {
  if (!allowed) return false;
  return angle > DRAG.turn || travel > DRAG.far * PAGE_W || (speed > DRAG.swipe && travel > DRAG.short);
}

export function createAlbum(app) {
  const root = el('div', 'screen hidden', app.stage);
  const bg = el('div', 'bg', root);
  bg.style.backgroundImage = cssUrl('bg_album');
  const logo = sprite('logo', 214, '', root);
  const body = el('div', '', root);
  Object.assign(body.style, { position: 'absolute', inset: 0 });
  const total = app.levels.length;
  const spreads = Math.ceil(total / PER_SPREAD);
  let spread = 0;
  let turning = false;
  let nav = null;
  let scene = null;    // the book as it is drawn: { stand, bookH }
  let drag = null;     // a finger on the book, and the leaf it has lifted
  let dragged = false; // the touch that just ended moved a page: it is not a tap as well

  const isOpen = (id) => id <= save.currentLevel(total) || save.isDone(id);

  /** The open book with the cards of one spread, `bookH` high. */
  function book(index, bookH) {
    const { node } = panel('album_book', BOOK_W, 0.3, 0.3);
    Object.assign(node.style, { position: 'absolute', left: 0, top: 0, height: `${bookH}px` });
    const current = save.currentLevel(total);
    // A card holds a 2:1 picture, so its frame lies on its long side. A set that drew the
    // frame upright has it turned a quarter (layout.album.cardTurn). Three rows fit the page.
    const turned = tune('album.cardTurn', false);
    const fp = part('album_card_frame');
    const shape = turned ? fp.h / fp.w : fp.w / fp.h; // width against height, as it lies
    const cardH = Math.min(140 / shape, (bookH * 0.76 - 12) / 3), cardW = cardH * shape;
    const rowGap = (bookH * 0.76 - cardH * 3) / 2;
    // The opening of the frame, measured by the asset step; the picture reaches a little under the rope.
    const o = art().metrics.card ?? { left: 0.1, right: 0.9, top: 0.14, bottom: 0.86 };
    const open = turned ? { left: 1 - o.bottom, right: 1 - o.top, top: o.left, bottom: o.right } : o;
    const under = 0.03;
    const pages = el('div', '', node);
    Object.assign(pages.style, { position: 'absolute', inset: 0 });
    for (let k = 0; k < PER_SPREAD; k++) {
      const id = index * PER_SPREAD + k + 1;
      if (id > total) break;
      const col = k % 2, row = Math.floor(k / 2);
      const x = BOOK_W * (col ? 0.535 : 0.1) + (BOOK_W * 0.365 - cardW) / 2;
      const y = bookH * 0.075 + row * (cardH + rowGap);
      const card = el('div', isOpen(id) ? 'card' : 'card locked', pages);
      Object.assign(card.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${cardW}px`, height: `${cardH}px` });
      const pic = el('div', '', card);
      Object.assign(pic.style, { position: 'absolute', left: `${(open.left - under) * cardW}px`, top: `${(open.top - under) * cardH}px`, width: `${(open.right - open.left + 2 * under) * cardW}px`, height: `${(open.bottom - open.top + 2 * under) * cardH}px`, borderRadius: '9px', backgroundImage: `url("${levelUrl(id, save.isDone(id) ? 'pt' : 'ot')}")`, backgroundSize: 'cover', backgroundPosition: 'center' });
      const rim = sprite(id === current ? 'album_card_frame_current' : 'album_card_frame', turned ? cardH : cardW, '', card);
      if (turned) { place(rim, (cardW - cardH) / 2, (cardH - cardW) / 2); rim.style.height = `${cardW}px`; rim.style.transform = 'rotate(90deg)'; }
      else { place(rim, 0, 0); rim.style.height = `${cardH}px`; }
      const badge = sprite('badge_number', 30, '', card);
      place(badge, cardW - 25, -7);
      const n = label(String(id), 't-dark t-num', badge);
      Object.assign(n.style, { left: 0, right: 0, top: '8.5px', fontSize: '13px' });
      if (save.isDone(id)) { const c = sprite('badge_check', 24, '', card); place(c, cardW - 26, cardH - 26); }
      onTap(card, async () => {
        if (turning) return;
        if (!isOpen(id)) {
          const r = card.getBoundingClientRect();
          const at = app.toStage(r.left + r.width / 2, r.top);
          bubble(T('locked'), at.x, at.y + 8, 1100);
          return;
        }
        play('click');
        if (await app.needLife()) app.show('game', { level: id });
      });
    }
    return node;
  }
  /** One half of a book: the left or the right page, cut at the spine. */
  function half(node, right, parent) {
    const box = el('div', '', parent);
    Object.assign(box.style, { position: 'absolute', top: 0, left: 0, width: `${BOOK_W / 2}px`, height: node.style.height, overflow: 'hidden' });
    node.style.left = right ? `${-BOOK_W / 2}px` : '0';
    box.appendChild(node);
    return box;
  }

  /**
   * Lifts the page of spread `from` that turns `forward` or back. The page is a leaf with
   * two faces: the page of `from` on its front, the facing page of spread `under` on its
   * back. The other page of `from` lies where it was until the leaf comes down on it, and
   * `under` waits underneath. Returns the leaf.
   */
  function raise(stand, bookH, from, under, forward) {
    stand.textContent = '';
    stand.appendChild(book(under, bookH));
    const stay = half(book(from, bookH), !forward, stand);
    stay.style.left = forward ? '0' : `${BOOK_W / 2}px`;
    const leaf = el('div', 'leaf', stand);
    Object.assign(leaf.style, { position: 'absolute', top: 0, left: forward ? `${BOOK_W / 2}px` : '0', width: `${BOOK_W / 2}px`, height: `${bookH}px`, transformOrigin: forward ? '0 50%' : '100% 50%' });
    half(book(from, bookH), forward, leaf).classList.add('face');
    const back = half(book(under, bookH), !forward, leaf);
    back.classList.add('face');
    back.style.transform = 'rotateY(180deg)';
    return leaf;
  }
  const tilt = (forward, angle) => `rotateY(${forward ? -angle : angle}deg)`;

  /** `from`: the spread that was open, when a page is being turned to the one open now. */
  function draw(from = null) {
    body.textContent = '';
    const H = app.H;
    const navH = heightOf('nav_bar', STAGE_W);
    // The book is as tall as the screen allows: its middle band stretches, the corners do not.
    const btnW = 222, btnH = heightOf('btn_play', btnW);
    const room = H - navH - 132 - btnH - 50;
    const bookH = Math.max(heightOf('album_book', BOOK_W), Math.min(430, room));
    const bookY = 132 + Math.max(0, (room - bookH) * 0.4);
    const stand = el('div', 'book-stand', body);
    Object.assign(stand.style, { position: 'absolute', left: `${(STAGE_W - BOOK_W) / 2}px`, top: `${bookY}px`, width: `${BOOK_W}px`, height: `${bookH}px` });
    scene = { stand, bookH };
    if (from !== null && !FAST) {
      const forward = spread > from;
      const leaf = raise(stand, bookH, from, spread, forward);
      turning = true;
      animate(leaf, [{ transform: tilt(forward, 0) }, { transform: tilt(forward, 180) }], { duration: TURN_MS, easing: 'cubic-bezier(.45, 0, .3, 1)' }).then(() => {
        turning = false;
        if (scene?.stand === stand) { stand.textContent = ''; stand.appendChild(book(spread, bookH)); }
      });
    } else stand.appendChild(book(spread, bookH));
    const current = save.currentLevel(total);

    for (const side of [-1, 1]) {
      const arrow = sprite('btn_arrow', 44, '', body);
      place(arrow, side < 0 ? 0 : STAGE_W - 44, bookY + bookH / 2 - 22);
      if (side < 0) arrow.style.transform = 'scaleX(-1)';
      // Every spread can be turned to (D118): only the first and the last have nowhere to go.
      const off = (side < 0 && spread === 0) || (side > 0 && spread >= spreads - 1);
      arrow.style.opacity = off ? 0.35 : 1;
      arrow.style.cursor = 'pointer';
      arrow.style.zIndex = 2;
      arrow.addEventListener('click', () => turn(side));
      tapTarget(arrow);
    }
    const dotsY = bookY + bookH + 4;
    for (let d = 0; d < spreads; d++) {
      const on = d === spread;
      const dot = sprite(on ? 'page_dot_on' : 'page_dot_off', on ? 11 : 8, '', body);
      place(dot, STAGE_W / 2 + (d - (spreads - 1) / 2) * 16 - (on ? 5.5 : 4), dotsY - (on ? 1.5 : 0));
    }
    const btn = sprite('btn_play', btnW, '', body);
    place(btn, STAGE_W / 2 - btnW / 2, Math.min(H - navH - btnH - 10, dotsY + 18 + Math.max(0, (H - navH - dotsY - 18 - btnH) / 2)));
    const t = label(T('level', { n: current }), 't-btn', btn);
    Object.assign(t.style, { left: '30px', right: 0, top: `${btnH / 2 - 15}px`, fontSize: '27px' });
    fit(t, 30 + btnW - 2 * (btnW * TRIANGLE + 5));
    // Every level won: Play is pale and opens nothing; a tap says why (as on Home). A won
    // level can still be played again from its card.
    if (save.allDone(total)) {
      btn.classList.add('spent');
      onTap(btn, () => { play('click'); bubble(T('alldone'), STAGE_W / 2, parseFloat(btn.style.top) + btnH * 0.55, 2200); });
      return;
    }
    onTap(btn, async () => { play('click'); if (await app.needLife()) app.show('game', { level: current }); });
  }
  function turn(side) {
    const next = spread + side;
    if (turning || next < 0 || next >= spreads) return;
    play('select');
    const from = spread;
    spread = next;
    draw(from);
  }
  // ---- turning a page by dragging it (D113)
  // A finger that moves sideways on the book lifts the page on the side it pulls from: right
  // to left the next spread, left to right the one before. The leaf turns over the spine with
  // the finger. Let go past the middle, or pulled fast, the turn runs to its end; otherwise
  // the page falls back. Past the first or the last spread the page lifts a little and falls back.
  const speedOf = (d) => {
    // Units a ms over the last moments of the drag, counted in the direction of the turn.
    const last = d.trail[d.trail.length - 1];
    const first = d.trail.find((p) => last.t - p.t <= 90) ?? last;
    const dt = last.t - first.t;
    return dt > 0 ? ((first.x - last.x) * (d.forward ? 1 : -1)) / dt : 0;
  };
  function lift(d, x) {
    d.forward = x < d.x0; // pulled to the left: the right page, towards the next spread
    const to = spread + (d.forward ? 1 : -1);
    d.to = to;
    d.allowed = to >= 0 && to < spreads;
    // What shows under the lifted page: the spread it turns to, if the book has one.
    const under = to >= 0 && to < spreads ? to : spread;
    d.leaf = raise(scene.stand, scene.bookH, spread, under, d.forward);
    d.angle = 0; d.travel = 0;
    turning = true; dragged = true;
    try { body.setPointerCapture(d.id); } catch { /* the pointer is gone already */ }
  }
  body.addEventListener('pointerdown', (event) => {
    dragged = false;
    if (turning || drag || !scene || !event.target.closest?.('.book-stand')) return;
    const at = app.toStage(event.clientX, event.clientY);
    if (at.x < DRAG.edge || at.x > STAGE_W - DRAG.edge) return;
    drag = { id: event.pointerId, x0: at.x, y0: at.y, leaf: null, trail: [{ x: at.x, t: event.timeStamp }] };
  });
  body.addEventListener('pointermove', (event) => {
    const d = drag;
    if (!d || event.pointerId !== d.id) return;
    const at = app.toStage(event.clientX, event.clientY);
    if (!d.leaf) {
      // Not a drag yet: a tap may still come of it, and a move up or down is none of ours.
      if (Math.abs(at.y - d.y0) > Math.max(DRAG.start, Math.abs(at.x - d.x0))) { drag = null; return; }
      if (Math.abs(at.x - d.x0) < DRAG.start) return;
      lift(d, at.x);
    }
    d.trail.push({ x: at.x, t: event.timeStamp });
    if (d.trail.length > 8) d.trail.shift();
    d.travel = (d.x0 - at.x) * (d.forward ? 1 : -1);
    d.angle = leafAngle(d.travel, d.allowed);
    d.leaf.style.transform = tilt(d.forward, d.angle);
  });
  // The finger is lifted, or the browser took the touch away (pointercancel, a lost capture):
  // either way the page goes where the pull so far sends it and nothing is left half turned.
  function letGo(event) {
    const d = drag;
    if (!d || event.pointerId !== d.id) return;
    drag = null;
    if (!d.leaf) return; // a tap: the card under it gets its click
    const over = turnsOver(d.angle, d.travel, speedOf(d), d.allowed);
    const end = over ? 180 : 0;
    if (over) play('select');
    animate(d.leaf, [{ transform: tilt(d.forward, d.angle) }, { transform: tilt(d.forward, end) }], { duration: Math.max(110, (TURN_MS * Math.abs(end - d.angle)) / 180), easing: 'cubic-bezier(.25, .6, .3, 1)' }).then(() => {
      turning = false;
      if (over) spread = d.to;
      draw();
    });
  }
  body.addEventListener('pointerup', (event) => letGo(event));
  body.addEventListener('pointercancel', (event) => letGo(event));
  // Only the book's own capture: when the touch's capture moves from the card under the finger
  // to the book (lift), a browser may tell the card it lost it, and that must not drop the page.
  body.addEventListener('lostpointercapture', (event) => { if (event.target === body) letGo(event); });
  // The touch that moved a page ends in a click on whatever is under the finger: it is swallowed.
  body.addEventListener('click', (event) => { if (dragged) { dragged = false; event.stopPropagation(); event.preventDefault(); } }, true);

  function layout() {
    place(logo, STAGE_W / 2 - 107, 62);
    nav?.remove();
    nav = createNav(app, root, 'album');
    turning = false; drag = null;
    draw();
  }
  return {
    el: root, layout,
    enter() { spread = Math.floor((save.currentLevel(total) - 1) / PER_SPREAD); turning = false; drag = null; draw(); },
    /** For checks from outside. */
    debug: { get spread() { return spread; }, get turning() { return turning; }, get angle() { return drag?.angle ?? null; } },
  };
}
