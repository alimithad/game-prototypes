// The opening screen (D107): the picture of the set and the logo. The scarf in the picture
// ends in a straight band along the bottom; that band is the loading bar. A felt strip
// covers the part that is not knitted yet and draws back to the right as the game loads.
import { art, part, preload, tune } from './assets.js';
import { SPLASH, STAGE_W } from './config.js';
import { animate, el, fit, heightOf, label, place, sprite, T } from './dom.js';
import { FAST } from './flags.js';

/** The pieces the screen itself is made of; they are asked for first. */
export const SPLASH_PIECES = ['bg_splash', 'logo', 'splash_bar_track'];

/**
 * Where everything stands on a stage `H` units high. The picture covers the stage from its
 * bottom edge, so the band is never cut from below. On a tall screen the picture is larger
 * and its sides are cut: it is moved left as far as it takes to keep the round end of the
 * band `margin` inside the screen (at least `bgX` of the cut is at the left).
 * band: the straight part of the scarf on the stage, from where the bar starts (0%) to its
 * round end. cover: the box the felt strip fills at 0%, `over` units larger than the band
 * above, below and at the right, so that no yarn shows around it.
 * bg: size of the picture; lay: the numbers of the set (sets/<set>.js, splash).
 */
export function splashLayout(H, bg, lay) {
  const scale = Math.max(STAGE_W / bg.w, H / bg.h);
  const w = bg.w * scale, h = bg.h * scale;
  const cut = w - STAGE_W;
  const need = lay.band.x1 * w + SPLASH.margin - STAGE_W;
  const x = -Math.min(cut, Math.max(need, cut * lay.bgX, 0)), y = H - h;
  const band = { x: x + lay.band.x0 * w, y: y + lay.band.y * h, w: (lay.band.x1 - lay.band.x0) * w, h: lay.band.h * h };
  const o = lay.band.over;
  return {
    bg: { x, y, w, h },
    band,
    cover: { x: band.x, y: band.y - o, w: band.w + o, h: band.h + 2 * o },
    logo: { w: STAGE_W * lay.logo.w, y: H * lay.logo.top },
  };
}

/**
 * The felt strip when `shown` (0..1) of the band is knitted, inside a cover box `w` wide:
 * where it begins, how wide its left end piece is and how wide the rest. Nothing is left
 * of it at 1.
 */
export function coverParts(shown, bandW, w, capW) {
  const from = Math.min(1, Math.max(0, shown)) * bandW;
  const left = shown >= 0.999 ? 0 : Math.max(0, w - from);
  const cap = Math.min(capW, left);
  return { from, cap, rest: left - cap };
}

/** One step of the bar: towards `target`, quickly at first, never past it. */
export function easeTowards(shown, target, dt) {
  return target - (target - shown) * Math.exp(-dt / SPLASH.ease);
}

// A frame of the screen; a page in the background gets no frames, so a timer stands in.
const frame = () => new Promise((resolve) => {
  const timer = setTimeout(resolve, 60);
  requestAnimationFrame(() => { clearTimeout(timer); resolve(); });
});

/** ?splash=0.6 keeps the opening screen up with its bar that full, to look at it. */
const asked = new URLSearchParams(globalThis.location?.search ?? '').get('splash');
const HOLD = asked === null ? null : Math.max(0, Math.min(1, Number(asked) || 0));

export function createSplash(stage) {
  const lay = tune('splash', null);
  const root = el('div', 'screen splash', stage);
  root.style.zIndex = 60;
  // Until the picture is there: its mean colour, measured by the asset step.
  root.style.background = art().metrics?.splash?.ground ?? '';
  const inner = el('div', 'splash-inner', root);
  inner.style.opacity = 0;

  const bg = sprite('bg_splash', null, '', inner);
  const logo = sprite('logo', null, '', inner);
  // The felt strip over the band, in two parts that meet: its own left end, which moves
  // with the loading, and the rest up to its round right end, which stays where it is.
  const cover = el('div', 'splash-clip', inner);
  const restClip = el('div', 'splash-clip', cover);
  const restImg = sprite('splash_bar_track', null, '', restClip);
  const capClip = el('div', 'splash-clip', cover);
  const capImg = sprite('splash_bar_track', null, '', capClip);
  const text = label(T('splash.loading'), 't-light', inner);
  text.style.fontSize = `${lay.text.size}px`;

  let geo = null, real = 0, shown = 0, alive = true;
  const box = (node, x, y, w, h) => { place(node, x, y); node.style.width = `${w}px`; node.style.height = `${h}px`; };
  function draw() {
    if (!geo) return;
    const c = geo.cover, track = part('splash_bar_track');
    const long = (c.h * track.w) / track.h; // the strip's own length at this thickness
    const parts = coverParts(shown, geo.band.w, c.w, c.h * lay.band.cap);
    box(capClip, parts.from, 0, parts.cap, c.h);
    box(capImg, 0, 0, long, c.h);
    box(restClip, parts.from + parts.cap, 0, parts.rest, c.h);
    box(restImg, c.w - long - (parts.from + parts.cap), 0, long, c.h);
  }
  function layout(H) {
    geo = splashLayout(H, part('bg_splash'), lay);
    const c = geo.cover;
    box(bg, geo.bg.x, geo.bg.y, geo.bg.w, geo.bg.h);
    box(logo, (STAGE_W - geo.logo.w) / 2, geo.logo.y, geo.logo.w, heightOf('logo', geo.logo.w));
    box(cover, c.x, c.y, c.w, c.h);
    // The text stands over the part of the band that is on the screen.
    const left = Math.max(c.x, SPLASH.margin), room = Math.min(c.x + c.w, STAGE_W - SPLASH.margin) - left;
    box(text, left, c.y - lay.text.gap - lay.text.size, room, lay.text.size);
    fit(text, room);
    draw();
  }

  // The screen shows once its own pieces are in, so it is never seen half drawn.
  let shownAt = 0;
  const ready = preload(SPLASH_PIECES).then(() => {
    shownAt = performance.now();
    if (FAST) inner.style.opacity = 1; else animate(inner, [{ opacity: 0 }, { opacity: 1 }], SPLASH.fadeMs);
  });
  ready.catch(() => {});

  return {
    el: root,
    ready,
    layout,
    /** How much has loaded, 0..1. */
    progress(value) { real = Math.max(real, Math.min(1, value)); },
    /** What a check from outside may read. */
    state: () => ({ real, shown, geo }),
    /**
     * Uncovers the band and resolves when all of it shows. The bar follows the loading, but
     * no faster than `minMs` for its whole length: a game that loads at once does not flash by.
     */
    async run() {
      await ready;
      if (HOLD !== null) { shown = HOLD; draw(); return new Promise(() => {}); }
      if (FAST) return;
      let last = performance.now();
      while (alive) {
        const now = performance.now();
        const elapsed = now - shownAt;
        shown = easeTowards(shown, Math.min(real, elapsed / SPLASH.minMs), now - last);
        last = now;
        if (real >= 1 && elapsed >= SPLASH.minMs && shown > 0.985) break;
        draw();
        await frame();
      }
      shown = 1; draw();
    },
    /** Loading failed: the bar stops. */
    stop() { alive = false; },
    /** Gives way to the first screen, which is already drawn underneath. */
    async leave() {
      alive = false;
      if (!FAST) await animate(root, [{ opacity: 1 }, { opacity: 0 }], SPLASH.fadeMs);
      root.remove();
    },
  };
}
