// Effects layer: one canvas over the stage for the things that are many or that follow a
// curve: confetti, sparkles, flying coins and the yarn strand (docs/game1-vfx.md). It only
// moves, turns, scales and fades images of the art set.
import { image, preload } from './assets.js';
import { COLOURS, STAGE_W } from './config.js';
import { FAST } from './flags.js';

let canvas = null;
let g = null;
let stageH = 800;
let ratio = 2;
let running = false;
let last = 0;
const particles = [];
const strands = new Set();
const tasks = new Set();
const cache = new Map(); // piece name -> HTMLImageElement, once loaded

const SMALL = ['yellow', 'purple', 'turquoise', 'pink', 'red', 'green', 'orange'].map((c) => `fx_confetti_small_${c}`);
const BIG = ['yarnball_pink', 'yarnball_turquoise', 'star_yellow', 'star_orange', 'loop_purple', 'loop_green', 'button_red', 'button_yellow'].map((c) => `fx_confetti_big_${c}`);
const STREAMERS = ['red', 'purple', 'turquoise'].map((c) => `fx_streamer_${c}`);
const LIGHT = ['fx_sparkle_big', 'fx_sparkle_small', 'fx_spark', 'fx_dust', 'fx_shine', 'fx_burst'];
const STRANDS = COLOURS.map((c) => `yarn_strand_${c}`);

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export async function initFx(parent) {
  canvas = document.createElement('canvas');
  canvas.className = 'layer';
  canvas.style.zIndex = 50;
  parent.appendChild(canvas);
  g = canvas.getContext('2d');
  const names = [...SMALL, ...BIG, ...STREAMERS, ...LIGHT, ...STRANDS, 'icon_coin', 'fx_check'];
  const loaded = await preload(names);
  names.forEach((name, i) => cache.set(name, loaded[i]));
}
/** Called by main.js when the stage size or its scale on screen changes. */
export function resizeFx(height, pixelsPerUnit) {
  stageH = height;
  ratio = Math.min(2, Math.max(1, pixelsPerUnit)); // twice the stage is sharp enough for moving pieces and spares the phone
  canvas.width = Math.round(STAGE_W * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${STAGE_W}px`;
  canvas.style.height = `${height}px`;
}
async function img(name) {
  if (!cache.has(name)) cache.set(name, await image(name));
  return cache.get(name);
}

function kick() {
  if (running) return;
  running = true;
  last = performance.now();
  requestAnimationFrame(loop);
}
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const task of [...tasks]) if (task(dt, now) === false) tasks.delete(task);
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, STAGE_W, stageH);
  for (const s of strands) drawStrand(s, dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age < 0) continue; // delayed start
    if (p.age >= p.life) { particles.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt;
    const t = p.age / p.life;
    let alpha = p.alpha;
    if (p.fadeIn && t < p.fadeIn) alpha *= t / p.fadeIn;
    if (t > p.fadeOut) alpha *= 1 - (t - p.fadeOut) / (1 - p.fadeOut);
    const scale = p.scale0 + (p.scale1 - p.scale0) * (p.pop ? Math.sin(Math.PI * t) : t);
    g.save();
    g.globalAlpha = Math.max(0, alpha);
    if (p.add) g.globalCompositeOperation = 'lighter';
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    // A flutter around the long axis makes flat confetti read as paper.
    g.scale(scale * (p.flip ? Math.cos(p.age * p.flip) : 1), scale);
    if (p.src) g.drawImage(p.img, p.src[0], p.src[1], p.src[2], p.src[3], -p.w / 2, -p.h / 2, p.w, p.h);
    else g.drawImage(p.img, -p.w / 2, -p.h / 2, p.w, p.h);
    g.restore();
  }
  if (particles.length || strands.size || tasks.size) requestAnimationFrame(loop);
  else { running = false; g.clearRect(0, 0, STAGE_W, stageH); }
}
function spawn(name, w, o) {
  const im = cache.get(name);
  if (!im || FAST) return null;
  const p = { img: im, w, h: (w * im.naturalHeight) / im.naturalWidth, x: 0, y: 0, vx: 0, vy: 0, gravity: 0, drag: 0, rot: 0, spin: 0, age: 0, life: 1, alpha: 1, fadeIn: 0, fadeOut: 0.7, scale0: 1, scale1: 1, pop: false, add: false, flip: 0, src: null, ...o };
  particles.push(p);
  kick();
  return p;
}

/** Runs fn(t) with t from 0 to 1 over `ms`, on the effects clock. */
export function tween(ms, fn, ease = (t) => t) {
  if (FAST) { fn(1); return Promise.resolve(); }
  return new Promise((resolve) => {
    let t = 0;
    fn(0);
    tasks.add((dt) => {
      t += (dt * 1000) / ms;
      if (t >= 1) { fn(1); resolve(); return false; }
      fn(ease(t));
      return true;
    });
    kick();
  });
}
export const easeOut = (t) => 1 - (1 - t) * (1 - t);
export const easeIn = (t) => t * t;
export const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t));

// ---------------------------------------------------------------- particles
/** V03: a small burst of paper confetti from the top of a completed spool; `power` grows it (D123, combo). */
export function confettiSmall(x, y, power = 1) {
  for (let i = 0; i < Math.round(22 * power); i++) {
    const angle = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
    const speed = rnd(90, 250) * (1 + (power - 1) * 0.45);
    spawn(pick(SMALL), rnd(4, 6), { x: x + rnd(-10, 10), y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, gravity: 620, drag: 1.2, rot: rnd(0, 6), spin: rnd(-10, 10), life: rnd(0.6, 0.85), flip: rnd(8, 16) });
  }
}
/** V04: confetti and streamers thrown up from both bottom corners; `power` throws more and longer (D123, the final level). */
export function celebrate(power = 1) {
  for (const side of [0, 1]) {
    const x0 = side ? STAGE_W + 10 : -10;
    for (let i = 0; i < Math.round(46 * power); i++) {
      const angle = side ? rnd(-Math.PI * 0.9, -Math.PI * 0.55) : rnd(-Math.PI * 0.45, -Math.PI * 0.1);
      const speed = rnd(520, 1150);
      const kind = i % 6 === 0 ? 'streamer' : i % 3 === 0 ? 'small' : 'big';
      const name = kind === 'streamer' ? pick(STREAMERS) : kind === 'small' ? pick(SMALL) : pick(BIG);
      const w = kind === 'streamer' ? rnd(18, 26) : kind === 'small' ? rnd(5, 8) : rnd(13, 19);
      spawn(name, w, { x: x0, y: stageH + 10, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, gravity: 780, drag: 1.1, rot: rnd(0, 6), spin: rnd(-5, 5), life: rnd(1.6, 2.5) * (1 + (power - 1) * 0.3), fadeOut: 0.82, age: -rnd(0, 0.25 * power), flip: kind === 'big' ? 0 : rnd(5, 11) });
    }
  }
}
/** Four-point twinkles around a point (V10, V14, V16, V21). */
export function sparkles(x, y, count = 5, spread = 20) {
  for (let i = 0; i < count; i++) {
    const big = Math.random() < 0.45;
    spawn(big ? 'fx_sparkle_big' : 'fx_sparkle_small', big ? rnd(18, 28) : rnd(9, 15), { x: x + rnd(-spread, spread), y: y + rnd(-spread, spread), life: rnd(0.35, 0.65), age: -rnd(0, 0.2), scale0: 0.2, scale1: 1, pop: true, fadeOut: 0.6, add: false, rot: rnd(-0.3, 0.3) });
  }
}
/** V15: small sparks dropping where a ribbon was cut. */
export function sparks(x, y) {
  for (let i = 0; i < 9; i++) spawn('fx_spark', rnd(8, 14), { x: x + rnd(-12, 12), y: y + rnd(-4, 4), vx: rnd(-70, 70), vy: rnd(-120, -30), gravity: 460, life: rnd(0.35, 0.6), fadeOut: 0.4 });
}
/** V05: gold dust where a coin lands. */
export function dust(x, y) {
  spawn('fx_dust', 46, { x, y, life: 0.45, scale0: 0.5, scale1: 1.25, fadeOut: 0.3, rot: rnd(0, 6) });
}
/** V15: a piece of an image (a cut ribbon) falls away, turning. `rect` is in stage units. */
export async function dropPiece(name, rect, src, kick_) {
  const im = await img(name);
  spawn(name, rect.w, { img: im, h: rect.h, x: rect.x + rect.w / 2, y: rect.y + rect.h / 2, src: [src.x * im.naturalWidth, src.y * im.naturalHeight, src.w * im.naturalWidth, src.h * im.naturalHeight], vx: kick_.vx, vy: kick_.vy, gravity: 900, spin: kick_.spin, life: 0.85, fadeOut: 0.75 });
}
/**
 * V05: coins scatter at `from`, then fly one after another along a curve to `to`.
 * onArrive(i) is called for each coin as it lands. Resolves when the last one has landed.
 */
export function coinsFly(from, to, count, onArrive) {
  const coin = cache.get('icon_coin');
  const jobs = [];
  for (let i = 0; i < count; i++) {
    const p = spawn('icon_coin', 22, { x: from.x, y: from.y, life: 1e6, fadeOut: 1, scale0: 1, scale1: 1 });
    if (!p || !coin) continue;
    const rest = { x: from.x + rnd(-34, 34), y: from.y + rnd(-22, 22) };
    const bend = { x: (rest.x + to.x) / 2 + rnd(-60, 60), y: Math.min(rest.y, to.y) - rnd(10, 70) };
    jobs.push((async () => {
      await tween(240, (t) => { p.x = from.x + (rest.x - from.x) * t; p.y = from.y + (rest.y - from.y) * t; p.scale0 = p.scale1 = 0.4 + 0.6 * t; }, easeOut);
      await tween(160 + i * 70, () => {});
      await tween(430, (t) => {
        const u = 1 - t;
        p.x = u * u * rest.x + 2 * u * t * bend.x + t * t * to.x;
        p.y = u * u * rest.y + 2 * u * t * bend.y + t * t * to.y;
        p.scale0 = p.scale1 = 1 - 0.25 * t;
      }, easeIn);
      p.life = 0;
      dust(to.x, to.y);
      onArrive?.(i);
    })());
  }
  return Promise.all(jobs);
}

// ---------------------------------------------------------------- yarn strand
/**
 * A strand of yarn drawn along a curve between two moving points (V20, V21).
 * from() and to() give stage coordinates on every frame. The strand shows between `tail`
 * and `head` (0..1 along the curve) and its twist runs towards the head.
 */
export function strand(colour, from, to, { lift = 60, thickness = 6.5, swing = 1 } = {}) {
  if (FAST) return { extend: () => Promise.resolve(), retract: () => Promise.resolve(), thicken: () => Promise.resolve(), remove() {} };
  const s = { img: cache.get(`yarn_strand_${COLOURS[colour]}`), from, to, lift, thickness, head: 0, tail: 0, phase: 0, flow: 90, age: 0, swing };
  strands.add(s);
  kick();
  return {
    extend: (ms) => tween(ms, (t) => { s.head = t; }, easeOut),
    // Letting go gives the yarn one more, smaller swing.
    retract: (ms) => { s.swing = Math.max(s.swing, SWAY.release); return tween(ms, (t) => { s.tail = t; }, easeIn).then(() => strands.delete(s)); },
    remove: () => strands.delete(s),
    /** D123: the strand grows thicker (to `to` units) over `ms`. */
    thicken: (to, ms) => { const from = s.thickness; return tween(ms, (t) => { s.thickness = from + (to - from) * t; }, easeOut); },
    set flow(v) { s.flow = v; },
  };
}
/**
 * How the yarn sways on its way (D104; the user's words: "İp salınım yaparak gitsin"). The
 * strand is not a stiff arc: a wave runs along it, largest in the middle, none at the two
 * points it hangs from, and it dies down once the yarn is there. Everything that can be
 * tuned is here.
 *   amp      how far the yarn swings to the side, against the height of its arc (lift)
 *   waves    how many waves lie on the strand at one time
 *   speed    how many waves pass a point in a second
 *   settle   seconds in which the swing falls to about a third
 *   release  how much of the swing comes back when the yarn lets go (0..1)
 * A player who asked the system for less motion gets the plain arc.
 */
export const SWAY = { amp: 0.25, waves: 1.4, speed: 2.6, settle: 0.32, release: 0.55 };
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawStrand(s, dt) {
  if (!s.img || s.head <= s.tail) return;
  s.phase += s.flow * dt;
  s.age += dt;
  s.swing *= Math.exp(-dt / SWAY.settle);
  const [x0, y0] = s.from();
  const [x2, y2] = s.to();
  // The curve rises above both ends, like yarn pulled over the spools.
  const cx = (x0 + x2) / 2;
  const cy = Math.min(y0, y2) - s.lift;
  const N = 28;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const t = s.tail + ((s.head - s.tail) * i) / N;
    const u = 1 - t;
    let x = u * u * x0 + 2 * u * t * cx + t * t * x2, y = u * u * y0 + 2 * u * t * cy + t * t * y2;
    if (!calm && SWAY.amp > 0) {
      // Sideways from the arc: across its direction at this point.
      const tx = 2 * u * (cx - x0) + 2 * t * (x2 - cx), ty = 2 * u * (cy - y0) + 2 * t * (y2 - cy);
      const len = Math.hypot(tx, ty) || 1;
      const side = s.lift * SWAY.amp * s.swing * Math.sin(Math.PI * t) * Math.sin(2 * Math.PI * (SWAY.waves * t - SWAY.speed * s.age));
      x += (-ty / len) * side; y += (tx / len) * side;
    }
    pts.push([x, y]);
  }
  const tile = (s.thickness * s.img.naturalWidth) / s.img.naturalHeight;
  let offset = ((-s.phase % tile) + tile) % tile; // where in the tile the strand starts
  for (let i = 0; i < N; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 0.01) continue;
    const angle = Math.atan2(by - ay, bx - ax);
    g.save();
    g.translate(ax, ay);
    g.rotate(angle);
    let done = 0;
    while (done < len - 0.01) {
      const piece = Math.min(tile - offset, len - done);
      g.drawImage(s.img, (offset / tile) * s.img.naturalWidth, 0, (piece / tile) * s.img.naturalWidth, s.img.naturalHeight, done - 0.3, -s.thickness / 2, piece + 0.6, s.thickness);
      done += piece;
      offset = (offset + piece) % tile;
    }
    g.restore();
  }
}
