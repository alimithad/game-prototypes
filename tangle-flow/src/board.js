// The board: paints a level on a canvas, turns taps into moves and plays the animations.
// The rules live in rules.js; this file only shows what they decide.

import { pointAt, slicePath } from './geometry.js';
import * as rules from './rules.js';
import { drawLine, drawBall, drawSprite, drawNumber, drawIceBack, drawIceFront, drawBomb, markedRadius } from './render.js';

/** Speed of a moving ball in board units per second, and the limits of one move in seconds. */
// Half of what it was (the user, 13 December 2026: "topu seçince gidiş hızını yarıya indir"); the limits doubled with it.
const SPEED = 115;
const MIN_MOVE = 0.4;
const MAX_MOVE = 1.4;
const POP = 0.34;
const IMPACT = 0.16;
const IMPACT_SHOWN = 0.36;
const NUDGE = 0.32;
const BREAK = 0.45;
const INTRO = 0.5;
const INTRO_STEP = 0.035;
/** The trail of a moving ball: how many seconds of its way stay lit, and the star dust it drops. */
const TRAIL = 0.13;
const STAR_EVERY = 1.9; // one star per this many ball radii travelled
const STAR_LIFE = 0.55;
/** How far the board can be zoomed in, and how far a finger may slip and still count as a tap. */
const MAX_ZOOM = 2.5;
const TAP_SLIP = 10;
/**
 * The camera (the user, 13 December 2026, after the free panning of line puzzle games): the board may be dragged at any zoom
 * until the farthest remaining ball or line reaches the opposite edge of the play area, never
 * further. After this long without a touch, a drag or a zoom, the remaining puzzle glides back to the
 * middle of the play area at the same zoom, over GLIDE ms; a touch stops the glide at once.
 */
const IDLE_MS = 2000;
const GLIDE_MS = 500;
const GLIDE_SKIP = 2; // px: closer than this to the middle is already there

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const easeInOut = (t) => t * t * (3 - 2 * t);
const easeIn = (t) => t * t;
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const leaving = (anim) => anim?.type === 'clear' || anim?.type === 'cut';

export class Board {
  /**
   * handlers: onClear(i), onHit(lives, cost, why), onRefuse(type), onWin(), onOutOfLives(),
   * onLaunch(type) when a ball sets off, onGone(i, anim) when a line has left the board,
   * onPick(mode, line, run) when a line was picked for Scissors or Ghost Line: `run` clears it,
   * onOpen(kind) when a lock opens ('unlock'), ice breaks ('thaw') or a bolt falls ('bolt'),
   * onChange(state), onView(), onZoom() when the player zooms,
   * onTouch() when a finger lands: returning true keeps that touch from counting as a tap
   */
  constructor(canvas, handlers = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.handlers = handlers;
    this.model = null;
    this.state = null;
    this.anims = new Map(); // line id -> animation
    this.effects = []; // pops, impacts and breaking locks that outlive their line
    this.look = null; // which lines show a lock or ice and which pegs stand
    this.cracked = new Set(); // balls ("line:end") that were in a collision that cost a life
    this.pickMode = null; // 'scissors' | 'ghost' | null
    this.locked = false;
    this.frame = 0;
    this.view = { k: 1, ox: 0, oy: 0, w: 0, h: 0 };
    this.fit = 0; // the scale at which the whole board fits; 0 until a level is laid out
    this.fingers = new Map(); // pointer id -> where it is on the canvas
    this.gesture = null;
    canvas.addEventListener('pointerdown', (e) => this.fingerDown(e));
    canvas.addEventListener('pointermove', (e) => this.fingerMove(e));
    canvas.addEventListener('pointerup', (e) => this.fingerUp(e, true));
    canvas.addEventListener('pointercancel', (e) => this.fingerUp(e, false));
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.002)), this.spot(e));
        this.handlers.onZoom?.();
      },
      { passive: false },
    );
    canvas.addEventListener('wheel', () => this.poke(), { passive: true });
    new ResizeObserver(() => this.resize()).observe(canvas);
  }

  setLevel(level, { intro = true } = {}) {
    this.model = rules.buildModel(level);
    this.state = rules.makeState(this.model);
    this.anims.clear();
    this.effects = [];
    this.cracked.clear();
    this.pickMode = null;
    this.busy = false; // a booster is on its way to the line that was picked
    this.locked = false;
    this.outShown = false;
    this.look = this.status();
    this.token = (this.token ?? 0) + 1;
    this.introStart = intro ? performance.now() : -Infinity;
    this.fit = 0; // every level opens with the whole board in view
    this.box = null;
    this.stopGlide();
    this.resize();
    this.poke();
    this.handlers.onChange?.(this.state);
  }

  resize() {
    const { canvas } = this;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    this.dpr = dpr;
    if (this.model) {
      // Keep the zoom and the point in the middle of the screen when the canvas changes size.
      const was = this.view;
      const zoom = this.fit ? was.k / this.fit : 1;
      const middle = this.fit ? [(was.w / 2 - was.ox) / was.k, (was.h / 2 - was.oy) / was.k] : [this.model.w / 2, this.model.h / 2];
      this.fit = Math.min(w / this.model.w, h / this.model.h);
      this.view = { ...was, w, h };
      this.place(this.fit * zoom, middle, [w / 2, h / 2]);
    }
    this.requestDraw();
  }

  // ---- zoom and pan ------------------------------------------------------------------------

  /** How far the board is zoomed in: 1 is the whole board. */
  get zoom() {
    return this.fit ? this.view.k / this.fit : 1;
  }

  /**
   * The part of the board that the remaining lines and the standing bolts take, in board units
   * (ball centres). Cleared lines and fallen bolts no longer count; the whole board when nothing is left.
   */
  activeBox() {
    const { model, state } = this;
    if (this.box?.state === state) return this.box;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const take = ([x, y]) => {
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    };
    for (const l of model.lines) if (state.alive[l.id]) l.p.forEach(take);
    model.pegs.forEach((peg, k) => rules.pegStands(model, state, k) && take(peg.at));
    if (x0 > x1) [x0, y0, x1, y1] = [0, 0, model.w, model.h];
    this.box = { state, x0, y0, x1, y1 };
    return this.box;
  }

  /**
   * Shows the board at scale k with board point q under canvas point s. It may slide until the
   * farthest remaining ball or line reaches the opposite edge of the play area (the canvas, which
   * leaves out the bars above and below), so that part of the puzzle always stays in view.
   */
  place(k, q, s) {
    const { fit } = this;
    const { w, h } = this.view;
    k = clamp(k, fit, fit * MAX_ZOOM);
    const b = this.activeBox();
    this.view = { k, ox: clamp(s[0] - q[0] * k, -b.x1 * k, w - b.x0 * k), oy: clamp(s[1] - q[1] * k, -b.y1 * k, h - b.y0 * k), w, h };
    this.handlers.onView?.();
    this.requestDraw();
  }

  /** A touch, a drag or a zoom: the idle count starts again and a glide in progress stops. */
  poke() {
    clearTimeout(this.idleTimer);
    this.stopGlide();
    this.idleTimer = setTimeout(() => this.centre(), IDLE_MS);
  }

  stopGlide() {
    if (this.glide) cancelAnimationFrame(this.glide.raf);
    this.glide = null;
  }

  /** Glides the remaining puzzle to the middle of the play area, keeping the zoom. */
  centre() {
    if (!this.model || !this.fit || this.fingers.size || this.locked) return;
    const b = this.activeBox();
    const { k, w, h, ox, oy } = this.view;
    const to = [w / 2 - ((b.x0 + b.x1) / 2) * k, h / 2 - ((b.y0 + b.y1) / 2) * k];
    if (Math.hypot(to[0] - ox, to[1] - oy) < GLIDE_SKIP) return;
    const from = [ox, oy];
    const t0 = performance.now();
    const step = (now) => {
      const u = easeInOut(clamp((now - t0) / GLIDE_MS, 0, 1));
      this.view = { ...this.view, ox: from[0] + (to[0] - from[0]) * u, oy: from[1] + (to[1] - from[1]) * u };
      this.handlers.onView?.();
      this.requestDraw();
      if (u < 1 && this.glide) this.glide.raf = requestAnimationFrame(step);
      else this.glide = null;
    };
    this.glide = { raf: requestAnimationFrame(step) };
  }

  /** Zooms by a factor around a point of the canvas, and slides that point by `move`. */
  zoomBy(factor, s, move = [0, 0]) {
    if (!this.model || !this.fit) return;
    const { view } = this;
    const q = [(s[0] - view.ox) / view.k, (s[1] - view.oy) / view.k];
    this.place(view.k * factor, q, [s[0] + move[0], s[1] + move[1]]);
  }

  /** Shows the board z times larger around a point of the canvas, as if pinched there from the whole view. */
  showZoom(z, s) {
    if (!this.model || !this.fit) return;
    const { fit, model } = this;
    const { w, h } = this.view;
    const q = [(s[0] - (w - model.w * fit) / 2) / fit, (s[1] - (h - model.h * fit) / 2) / fit];
    this.place(fit * z, q, s);
  }

  /** Where a pointer event is on the canvas. */
  spot(e) {
    const rect = this.canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  fingerDown(e) {
    e.preventDefault();
    this.poke();
    try {
      this.canvas.setPointerCapture(e.pointerId); // a finger that slides off the board still ends here
    } catch {
      // the pointer is already gone
    }
    const at = this.spot(e);
    this.fingers.set(e.pointerId, at);
    // One finger may be a tap; a second finger makes it a pinch for as long as any finger stays.
    if (this.fingers.size === 1) this.gesture = { start: at, tap: !this.handlers.onTouch?.() };
    else if (this.gesture) this.gesture.tap = false;
  }

  fingerMove(e) {
    const was = this.fingers.get(e.pointerId);
    if (!was || !this.gesture) return;
    this.poke();
    const before = [...this.fingers.values()];
    const at = this.spot(e);
    this.fingers.set(e.pointerId, at);
    const now = [...this.fingers.values()];
    if (now.length === 1) {
      const g = this.gesture;
      // The board slides at any zoom now; a finger that moves less than TAP_SLIP still taps.
      const still = Math.hypot(at[0] - g.start[0], at[1] - g.start[1]) < TAP_SLIP;
      if (g.tap && still) return;
      g.tap = false;
      this.zoomBy(1, was, [at[0] - was[0], at[1] - was[1]]);
    } else if (now.length === 2) {
      const mid = (p) => [(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2];
      const gap = (p) => Math.max(Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]), 1);
      const from = mid(before);
      const to = mid(now);
      this.zoomBy(gap(now) / gap(before), from, [to[0] - from[0], to[1] - from[1]]);
      this.handlers.onZoom?.();
    }
  }

  fingerUp(e, lifted) {
    if (!this.fingers.delete(e.pointerId) || this.fingers.size) return;
    this.poke();
    const g = this.gesture;
    this.gesture = null;
    if (lifted && g?.tap) this.tapAt(g.start[0], g.start[1]);
  }

  // ---- special features --------------------------------------------------------------------

  /** What the features look like right now. A line that is still sliding away counts as there. */
  status() {
    const { model } = this;
    const seen = { ...this.state, alive: this.state.alive.map((a, i) => a || leaving(this.anims.get(i))) };
    return {
      locked: model.lines.map((l) => rules.isLocked(model, seen, l.id)),
      frozen: model.lines.map((l) => rules.isFrozen(model, seen, l.id)),
      pegs: model.pegs.map((p) => rules.pegStands(model, seen, p.id)),
    };
  }

  /** After a line has left: locks that open, ice that breaks and pegs that fall get their effect. */
  refresh() {
    const was = this.look;
    const now = performance.now();
    const opened = new Set();
    this.look = this.status();
    for (const l of this.model.lines) {
      if (!this.state.alive[l.id]) continue;
      const kind = was.locked[l.id] && !this.look.locked[l.id] ? 'unlock' : was.frozen[l.id] && !this.look.frozen[l.id] ? 'thaw' : null;
      if (kind) for (const e of l.ends) this.effects.push({ type: kind, t0: now, dur: BREAK, x: e[0], y: e[1], art: `lock-${l.lock}` });
      if (kind) opened.add(kind);
    }
    this.model.pegs.forEach((peg, k) => {
      if (!was.pegs[k] || this.look.pegs[k]) return;
      this.effects.push({ type: 'pegpop', t0: now, dur: BREAK, x: peg.at[0], y: peg.at[1], c: peg.c });
      opened.add('bolt');
    });
    for (const kind of opened) this.handlers.onOpen?.(kind);
  }

  /**
   * Countdowns that ran out: a flash on both balls of the line, since both are bombs (the user,
   * 12 December 2026: only one of the two went off). The life is already gone, and it is one life.
   */
  expire(ids) {
    for (const i of ids) {
      this.model.lines[i].ends.forEach((at, end) => {
        this.effects.push({ type: 'impact', t0: performance.now(), dur: IMPACT_SHOWN, x: at[0], y: at[1], ball: { line: i, end } });
      });
      this.handlers.onHit?.(this.state.lives, 1, 'bomb');
    }
    if (ids.length && rules.isOutOfLives(this.state)) this.locked = true;
  }

  // ---- input -------------------------------------------------------------------------------

  /** The ball under a point of the canvas, as its line and end, or null. Only balls answer a tap, lines do not. */
  pick(px, py) {
    const { model, state, view } = this;
    if (!model) return null;
    const q = [(px - view.ox) / view.k, (py - view.oy) / view.k];
    const ballReach = Math.max(1.5 * model.r, 24 / view.k);
    let best = null;
    for (const l of model.lines) {
      if (!state.alive[l.id]) continue;
      for (let end = 0; end < 2; end++) {
        const d = Math.hypot(l.ends[end][0] - q[0], l.ends[end][1] - q[1]);
        if (d < ballReach && (!best || d < best.d)) best = { line: l.id, end, d };
      }
    }
    return best;
  }

  tapAt(px, py) {
    if (this.locked || this.busy || !this.model) return;
    const hit = this.pick(px, py);
    if (!hit || this.anims.has(hit.line)) return;
    if (this.pickMode) {
      const mode = this.pickMode;
      this.pickMode = null;
      // Scissors removes the picked line; Ghost Line takes it and two more of its colour, drawn at random.
      const ids = mode === 'ghost' ? rules.ghostLines(this.model, this.state, hit.line) : [hit.line];
      // The game shows the booster on its way first and calls `run` when it gets there; until
      // then the board takes no taps.
      const token = this.token;
      const run = () => {
        if (token !== this.token || !this.busy) return;
        this.busy = false;
        this.forceClear(ids, hit.line, hit.end, mode);
      };
      this.busy = true;
      this.requestDraw();
      if (this.handlers.onPick) this.handlers.onPick(mode, hit.line, run);
      else run();
      return;
    }
    this.tap(hit.line, hit.end);
  }

  tap(i, end) {
    const { state, result } = rules.tap(this.model, this.state, i, end);
    if (result.type === 'none') return;
    const now = performance.now();
    if (result.type === 'locked' || result.type === 'frozen') {
      // Not yet: the line shakes its head and nothing is lost.
      this.anims.set(i, { type: 'nudge', t0: now, dur: NUDGE });
      this.handlers.onRefuse?.(result.type);
      this.requestDraw();
      return;
    }
    this.state = state;
    const line = this.model.lines[i];
    this.handlers.onLaunch?.(result.type);
    if (result.type === 'clear') {
      const dur = clamp(line.len / SPEED, MIN_MOVE, MAX_MOVE);
      this.anims.set(i, { type: 'clear', end, t0: now, dur });
      this.handlers.onClear?.(i);
      this.expire(result.expired);
    } else {
      const from = end === 0 ? 0 : line.len;
      const gap = 2 * this.model.r;
      const stop = end === 0 ? Math.max(0, result.blocker.s - gap) : Math.min(line.len, result.blocker.s + gap);
      const dur = clamp(Math.abs(stop - from) / (SPEED * 1.8), 0.2, 0.6);
      this.anims.set(i, { type: 'bump', end, t0: now, dur, from, stop, blocker: result.blocker, cost: result.cost, struck: false });
      if (rules.isOutOfLives(this.state)) this.locked = true;
    }
    this.handlers.onChange?.(this.state);
    this.requestDraw();
  }

  /** Scissors ('scissors') or Ghost Line ('ghost'): clears the lines whatever is in their way. */
  forceClear(ids, picked, end, mode) {
    const move = rules.forceClear(this.model, this.state, ids);
    this.state = move.state;
    const now = performance.now();
    for (const i of ids) {
      const line = this.model.lines[i];
      if (mode === 'ghost') {
        this.anims.set(i, { type: 'clear', ghost: true, end: i === picked ? end : 0, t0: now, dur: clamp(line.len / SPEED, MIN_MOVE, MAX_MOVE) });
      } else {
        this.anims.set(i, { type: 'cut', t0: now, dur: 0.32 });
      }
      this.handlers.onClear?.(i);
    }
    this.expire(move.expired);
    this.handlers.onChange?.(this.state);
    this.requestDraw();
  }

  /** Waits for the next tap on a line and clears it with the given booster. */
  startPick(mode) {
    this.pickMode = mode;
    this.requestDraw();
  }

  cancelPick() {
    this.pickMode = null;
    this.requestDraw();
  }

  addLives(n) {
    this.state = rules.addLives(this.state, n);
    this.locked = false;
    this.outShown = false;
    this.handlers.onChange?.(this.state);
  }

  // ---- drawing -----------------------------------------------------------------------------

  requestDraw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const busy = this.draw(performance.now());
      if (busy) this.requestDraw();
    });
  }

  /** What is visible of line i at time `now`: the part of the path and where its two balls are. */
  pose(i, now) {
    const line = this.model.lines[i];
    const anim = this.anims.get(i);
    let a = 0;
    let b = line.len;
    let alpha = 1;
    let nudge = 0;
    let done = false;
    if (anim) {
      const t = clamp((now - anim.t0) / 1000 / anim.dur, 0, 1);
      if (anim.type === 'clear') {
        const e = easeInOut(t) * line.len;
        if (anim.end === 0) a = e;
        else b = line.len - e;
        if (anim.ghost) alpha = 0.55;
        done = t >= 1;
      } else if (anim.type === 'bump') {
        const back = anim.dur * 0.7;
        const total = anim.dur + IMPACT + back;
        const sec = (now - anim.t0) / 1000;
        let pos;
        if (sec < anim.dur) pos = anim.from + (anim.stop - anim.from) * easeIn(sec / anim.dur);
        else if (sec < anim.dur + IMPACT) pos = anim.stop;
        else pos = anim.stop + (anim.from - anim.stop) * easeOut(clamp((sec - anim.dur - IMPACT) / back, 0, 1));
        if (anim.end === 0) a = pos;
        else b = pos;
        if (!anim.struck && sec >= anim.dur) {
          anim.struck = true;
          this.strike(i, anim);
        }
        done = sec >= total;
      } else if (anim.type === 'cut') {
        alpha = 1 - t;
        done = t >= 1;
      } else if (anim.type === 'nudge') {
        nudge = Math.sin(t * Math.PI * 5) * (1 - t) * this.model.r * 0.32;
        done = t >= 1;
      }
    }
    return { line, a, b, alpha, nudge, done, anim };
  }

  /** How far along its line the moving ball of an animation is at a moment; null when none moves forward. */
  travel(line, anim, now) {
    const sec = Math.max(0, (now - anim.t0) / 1000);
    if (anim.type === 'clear') {
      const e = easeInOut(clamp(sec / anim.dur, 0, 1)) * line.len;
      return anim.end === 0 ? e : line.len - e;
    }
    if (anim.type === 'bump' && sec < anim.dur + IMPACT) return anim.from + (anim.stop - anim.from) * easeIn(clamp(sec / anim.dur, 0, 1));
    return null;
  }

  /** The soft light on the stretch a moving ball has just covered, and the stars it leaves behind. */
  trail(ctx, line, anim, now) {
    const head = this.travel(line, anim, now);
    if (head === null) return;
    const r = this.model.r;
    const tail = this.travel(line, anim, now - TRAIL * 1000) ?? head;
    const steps = Math.ceil(Math.abs(head - tail) / (r * 0.4));
    for (let i = steps; i >= 1; i--) {
      const u = i / steps; // 0 at the ball, 1 at the far end of the trail
      const q = pointAt(line.p, line.cum, head + (tail - head) * u);
      drawSprite(ctx, `trail-${line.c}`, q[0], q[1], r * (3 - 1.7 * u), 0.17 * (1 - u) ** 1.5 + 0.015);
    }
    // Star dust: one star for every stretch of the way, a little to one side of the line.
    const from = anim.starAt ?? (anim.type === 'clear' ? (anim.end === 0 ? 0 : line.len) : anim.from);
    const dir = Math.sign(head - from);
    let at = from;
    while (dir && Math.abs(head - at) >= r * STAR_EVERY) {
      at += dir * r * STAR_EVERY;
      const q = pointAt(line.p, line.cum, at);
      const ahead = pointAt(line.p, line.cum, clamp(at + dir * 0.5, 0, line.len));
      const len = Math.hypot(ahead[0] - q[0], ahead[1] - q[1]) || 1;
      const side = (Math.random() * 2 - 1) * r * 0.9;
      this.effects.push({
        type: 'star',
        t0: now,
        dur: STAR_LIFE * (0.75 + 0.5 * Math.random()),
        x: q[0] - ((ahead[1] - q[1]) / len) * side,
        y: q[1] + ((ahead[0] - q[0]) / len) * side,
        c: line.c,
        size: r * (0.9 + 0.8 * Math.random()),
      });
    }
    anim.starAt = at;
  }

  /** The moment a moving ball hits a ball or a peg in its way. */
  strike(i, anim) {
    const line = this.model.lines[i];
    const b = anim.blocker;
    const at = b.peg === undefined ? this.model.lines[b.line].ends[b.end] : this.model.pegs[b.peg].at;
    const mover = pointAt(line.p, line.cum, anim.stop);
    this.effects.push({ type: 'impact', t0: performance.now(), dur: IMPACT_SHOWN, x: (at[0] + mover[0]) / 2, y: (at[1] + mover[1]) / 2, ball: b, big: anim.cost > 1 });
    // A collision that cost a life leaves both balls cracked; a peg does not crack.
    if (anim.cost > 0) {
      this.cracked.add(`${i}:${anim.end}`);
      if (b.peg === undefined) this.cracked.add(`${b.line}:${b.end}`);
    }
    this.handlers.onHit?.(this.state.lives, anim.cost);
  }

  draw(now) {
    const { ctx, model, state, view, look } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!model) return false;
    ctx.setTransform(view.k * this.dpr, 0, 0, view.k * this.dpr, view.ox * this.dpr, view.oy * this.dpr);
    const r = model.r;
    let busy = false;

    // Intro: lines grow from their first ball, one after the other.
    const introSec = (now - this.introStart) / 1000;
    const introOf = (i) => clamp((introSec - i * INTRO_STEP) / INTRO, 0, 1);
    if (introSec < INTRO + model.lines.length * INTRO_STEP) busy = true;

    const shown = [];
    for (const l of model.lines) {
      const i = l.id;
      if (!state.alive[i] && !this.anims.has(i)) continue;
      const pose = this.pose(i, now);
      if (pose.anim) busy = true;
      if (pose.done) {
        this.anims.delete(i);
        if (leaving(pose.anim)) {
          const ends = pose.anim.type === 'cut' ? l.ends : [l.ends[pose.anim.end === 0 ? 1 : 0]];
          for (const e of ends) this.effects.push({ type: 'pop', t0: now, dur: POP, x: e[0], y: e[1], c: l.c });
          this.handlers.onGone?.(i, pose.anim);
          this.afterClear();
          continue;
        }
        if (pose.anim.type === 'bump') {
          this.outOfLives();
          pose.a = 0;
          pose.b = l.len;
        }
      }
      const grow = easeOut(introOf(i));
      if (grow < 1) pose.b = Math.min(pose.b, l.len * grow);
      pose.pts = pose.a <= 0 && pose.b >= l.len ? l.p : slicePath(l.p, l.cum, pose.a, pose.b);
      pose.grow = grow;
      shown.push(pose);
    }

    // A ball or peg that was hit shakes for a moment.
    const shake = new Map();
    for (const fx of this.effects) {
      if (fx.type !== 'impact') continue;
      const t = (now - fx.t0) / 1000 / fx.dur;
      const key = fx.ball.peg === undefined ? `${fx.ball.line}:${fx.ball.end}` : `peg:${fx.ball.peg}`;
      if (t < 1) shake.set(key, Math.sin(t * Math.PI * 6) * (1 - t) * r * 0.28);
    }

    const ballsOf = (p) => {
      const l = p.line;
      const ends = [pointAt(l.p, l.cum, p.a), pointAt(l.p, l.cum, p.b)];
      const out = [];
      for (let end = 0; end < 2; end++) {
        let scale = 1;
        if (p.grow < 1) scale = easeOut(clamp(p.grow * 4, 0, 1));
        if (scale <= 0) continue;
        const dx = (shake.get(`${l.id}:${end}`) ?? 0) + p.nudge;
        out.push({
          x: ends[end][0] + dx,
          y: ends[end][1],
          rr: markedRadius(r, l) * scale,
          c: l.c,
          spike: l.spike[end],
          cracked: this.cracked.has(`${l.id}:${end}`),
          frozen: look.frozen[l.id],
          badge: look.locked[l.id] ? `lock-${l.lock}` : l.key ? `key-${l.key}` : null,
          count: l.count && state.alive[l.id] ? state.count[l.id] : 0,
        });
      }
      return out;
    };
    const paint = (to, list) => {
      for (const p of list) drawLine(to, p.pts, r, look.frozen[p.line.id] ? 'ice' : p.line.c);
      for (const p of list) {
        for (const b of ballsOf(p)) {
          if (b.spike) drawSprite(to, 'spike', b.x, b.y, b.rr * 3.1);
          if (b.frozen) drawIceBack(to, b.x, b.y, b.rr);
          drawBall(to, b.x, b.y, b.rr, b.c, 1, b.cracked);
          if (b.frozen) drawIceFront(to, b.x, b.y, b.rr);
          if (b.badge) drawSprite(to, b.badge, b.x, b.y, b.rr * 1.8);
          if (b.count) {
            // The fuse burns all the time; on its last move the bomb throbs.
            const throb = b.count <= 1 ? 1 + 0.07 * Math.sin(now / 110) : 1;
            drawBomb(to, b.x, b.y, b.rr, now + b.x * 37, throb);
            drawNumber(to, b.count, b.x, b.y, b.rr * 1.35 * throb, b.count <= 1);
            busy = true;
          }
        }
      }
    };

    // The light a moving ball leaves behind lies under everything else.
    for (const p of shown) if (p.anim) this.trail(ctx, p.line, p.anim, now);

    const solid = shown.filter((p) => p.alpha >= 1);
    if (this.pickMode) {
      const pulse = 0.8 + 0.2 * Math.sin(now / 220);
      for (const p of solid) for (const b of ballsOf(p)) drawSprite(ctx, 'glow', b.x, b.y, b.rr * (5.4 + 0.8 * Math.sin(now / 220)), pulse);
      busy = true;
    }
    paint(ctx, solid);
    model.pegs.forEach((peg, k) => {
      if (look.pegs[k]) drawSprite(ctx, `peg-${peg.c}`, peg.at[0] + (shake.get(`peg:${k}`) ?? 0), peg.at[1], r * 2.3);
    });

    // Lines on their way out (cut or ghost) are painted whole on a spare canvas and laid over
    // the board with their transparency, so that overlapping pieces do not show through.
    const fading = new Map();
    for (const p of shown) {
      if (p.alpha >= 1 || p.alpha <= 0) continue;
      const key = Math.round(p.alpha * 50);
      if (!fading.has(key)) fading.set(key, []);
      fading.get(key).push(p);
    }
    for (const [key, list] of fading) {
      const spare = this.spare();
      spare.setTransform(1, 0, 0, 1, 0, 0);
      spare.clearRect(0, 0, this.canvas.width, this.canvas.height);
      spare.setTransform(ctx.getTransform());
      paint(spare, list);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = key / 50;
      ctx.drawImage(spare.canvas, 0, 0);
      ctx.restore();
      if (list.some((p) => p.anim?.ghost)) {
        for (const p of list) for (const b of ballsOf(p)) drawSprite(ctx, 'sparkle', b.x, b.y, b.rr * (1.6 + 0.5 * Math.sin(now / 90 + b.x)), 0.9);
      }
    }

    // Effects on top.
    this.effects = this.effects.filter((fx) => now - fx.t0 < fx.dur * 1000);
    for (const fx of this.effects) {
      busy = true;
      const t = (now - fx.t0) / 1000 / fx.dur;
      const grow = easeOut(t);
      if (fx.type === 'pop') {
        drawBall(ctx, fx.x, fx.y, r * (1 + 0.5 * grow), fx.c, 1 - t);
        drawSprite(ctx, 'pop', fx.x, fx.y, r * (2.6 + 3.4 * grow), 1 - t * t);
      } else if (fx.type === 'impact') {
        drawSprite(ctx, 'impact', fx.x, fx.y, r * (fx.big ? 2.6 : 1.8) + r * 2.4 * grow, 1 - t * t);
      } else if (fx.type === 'unlock') {
        drawSprite(ctx, fx.art, fx.x, fx.y - r * 1.6 * grow, r * (1.55 + 1.2 * grow), 1 - t * t);
        drawSprite(ctx, 'sparkle', fx.x, fx.y, r * (1.2 + 2.2 * grow), 1 - t);
      } else if (fx.type === 'thaw') {
        drawSprite(ctx, 'ice-shatter', fx.x, fx.y, r * (2.4 + 3 * grow), 1 - t * t);
      } else if (fx.type === 'star') {
        // A star pops up quickly, then shrinks and fades as it drifts up a little.
        const size = fx.size * (t < 0.25 ? easeOut(t / 0.25) : 1 - 0.55 * ((t - 0.25) / 0.75));
        drawSprite(ctx, `star-${fx.c}`, fx.x, fx.y - r * 0.5 * t, size, 1 - t * t);
      } else if (fx.type === 'pegpop') {
        drawSprite(ctx, `peg-${fx.c}`, fx.x, fx.y, r * (2.3 + 1.4 * grow), 1 - t);
        drawSprite(ctx, 'pop', fx.x, fx.y, r * (2.6 + 3.4 * grow), 1 - t * t);
      }
    }
    return busy;
  }

  /** A second canvas of the same size, for painting lines that are fading out. */
  spare() {
    if (!this.spareCanvas) this.spareCanvas = document.createElement('canvas');
    const c = this.spareCanvas;
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) {
      c.width = this.canvas.width;
      c.height = this.canvas.height;
    }
    return c.getContext('2d');
  }

  /** Where a point of the board is on the page, in CSS pixels relative to the canvas. */
  /**
   * The middle of line i on the page (client pixels) and the direction the line runs there
   * (radians): where the scissors cut.
   */
  lineMiddle(i) {
    const line = this.model.lines[i];
    const at = (s) => this.toCanvas(pointAt(line.p, line.cum, s));
    const d = Math.min(line.len / 2, this.model.r);
    const [a, m, z] = [at(line.len / 2 - d), at(line.len / 2), at(line.len / 2 + d)];
    const box = this.canvas.getBoundingClientRect();
    return { x: box.left + m[0], y: box.top + m[1], angle: Math.atan2(z[1] - a[1], z[0] - a[0]) };
  }

  toCanvas(q) {
    return [this.view.ox + q[0] * this.view.k, this.view.oy + q[1] * this.view.k];
  }

  outOfLives() {
    if (!rules.isOutOfLives(this.state) || this.outShown) return;
    this.locked = true;
    this.outShown = true;
    this.handlers.onOutOfLives?.();
  }

  /** A line has left the board: update locks, ice and pegs, then see whether the level is over. */
  afterClear() {
    this.refresh();
    this.handlers.onChange?.(this.state);
    if ([...this.anims.values()].some((a) => a.type !== 'nudge')) return;
    if (!rules.isWon(this.state)) return this.outOfLives();
    const token = this.token;
    this.locked = true;
    setTimeout(() => {
      if (token === this.token) this.handlers.onWin?.();
    }, 420);
  }
}
