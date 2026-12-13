// Paints lines and balls with the generated images. Nothing is drawn as a shape here: a line
// is the tube texture laid along its path piece by piece, a ball is the ball picture.

import { IMG } from './assets.js';

/** Thickness of a line in ball radii. */
export const LINE_WIDTH = 0.44;

// The tube texture has its highlight on one side. It is laid so that the highlight faces the
// light (upper left); where a line runs along the light direction both sides are blended.
const LIGHT = [-0.5, -0.866];
const BLEND = 0.3;

function lay(ctx, tex, ax, ay, ux, uy, flip, len, w, over) {
  ctx.save();
  ctx.transform(ux, uy, -uy * flip, ux * flip, ax, ay);
  ctx.drawImage(tex, 1, 0, tex.width - 2, tex.height, -over, -w / 2, len + 2 * over, w);
  ctx.restore();
}

export function drawLine(ctx, pts, r, c) {
  const tex = IMG[`tube-${c}`];
  if (!tex || pts.length < 2) return;
  const w = r * LINE_WIDTH;
  const over = w * 0.3; // pieces overlap a little so that bends stay closed
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i][0];
    const ay = pts[i][1];
    const dx = pts[i + 1][0] - ax;
    const dy = pts[i + 1][1] - ay;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) continue;
    const ux = dx / len;
    const uy = dy / len;
    const facing = uy * LIGHT[0] - ux * LIGHT[1]; // > 0: the texture's highlight side faces the light
    const flip = facing >= 0 ? 1 : -1;
    lay(ctx, tex, ax, ay, ux, uy, flip, len, w, over);
    if (Math.abs(facing) < BLEND) {
      ctx.globalAlpha = 0.5 - Math.abs(facing) / (2 * BLEND);
      lay(ctx, tex, ax, ay, ux, uy, -flip, len, w, over);
      ctx.globalAlpha = 1;
    }
  }
}

/** A ball; `cracked` shows the picture of the ball after a collision that cost a life. */
export function drawBall(ctx, x, y, rr, c, alpha = 1, cracked = false) {
  const img = IMG[`${cracked ? 'cracked' : 'ball'}-${c}`];
  if (!img || alpha <= 0 || rr <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.drawImage(img, x - rr, y - rr, rr * 2, rr * 2);
  ctx.globalAlpha = 1;
}

/**
 * The ice around a frozen ball, in two layers: the crown of crystals goes behind the ball, the low
 * row of crystals in front of its lower part. Sizes and places are in ball radii, measured on the art.
 */
export function drawIceBack(ctx, x, y, rr) {
  drawSprite(ctx, 'ice-back', x, y - rr * 0.42, rr * 3.12);
}
export function drawIceFront(ctx, x, y, rr) {
  drawSprite(ctx, 'ice-front', x, y + rr * 0.76, rr * 2.53);
}

/** One of the effect pictures, centred on a point; `size` is its width in board units. */
export function drawSprite(ctx, name, x, y, size, alpha = 1) {
  const img = IMG[name];
  if (!img || alpha <= 0 || size <= 0) return;
  const h = (size * img.height) / img.width;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(img, x - size / 2, y - h / 2, size, h);
  ctx.globalAlpha = 1;
}

/**
 * The countdown bomb that covers a ball, with the flame on its fuse. `flicker` (any running number,
 * such as the time in ms) makes the flame dance; `scale` lets the bomb throb. Places are in ball
 * radii, measured on the art: the body is a little larger than the ball, the fuse ends upper right.
 */
export function drawBomb(ctx, x, y, rr, flicker = 0, scale = 1) {
  const r = rr * scale;
  drawSprite(ctx, 'bomb', x, y - r * 0.267, r * 2.16);
  const dance = 1 + 0.16 * Math.sin(flicker / 70) + 0.08 * Math.sin(flicker / 23);
  drawSprite(ctx, 'fuse-flame', x + r * 0.46, y - r * 1.6, r * 1.05 * dance);
}

/** The number on a countdown bomb, in the game's font; yellow-hot when it is about to run out. */
export function drawNumber(ctx, n, x, y, size, last = false) {
  ctx.font = `700 ${size}px Fredoka, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = last ? '#ffd23a' : '#ffffff';
  ctx.fillText(String(n), x, y + size * 0.07);
}

/** A level as it looks before the first move, features included (used by the level gallery). */
/**
 * On levels with small balls, a ball that carries a lock, a key or a bomb is drawn at least this
 * big (in board units), so that the badge and the number can still be read on a phone.
 */
export const MARK_MIN = 2.3;
export const markedRadius = (r, line) => (line.lock || line.key || line.count ? Math.max(r, MARK_MIN) : r);

export function drawStill(ctx, model) {
  const r = model.r;
  for (const l of model.lines) drawLine(ctx, l.p, r, l.ice ? 'ice' : l.c);
  for (const peg of model.pegs) drawSprite(ctx, `peg-${peg.c}`, peg.at[0], peg.at[1], r * 2.3);
  for (const l of model.lines) {
    const rr = markedRadius(r, l);
    l.ends.forEach(([x, y], end) => {
      if (l.spike[end]) drawSprite(ctx, 'spike', x, y, rr * 3.1);
      if (l.ice) drawIceBack(ctx, x, y, rr);
      drawBall(ctx, x, y, rr, l.c);
      if (l.ice) drawIceFront(ctx, x, y, rr);
      const badge = l.lock ? `lock-${l.lock}` : l.key ? `key-${l.key}` : null;
      if (badge) drawSprite(ctx, badge, x, y, rr * 1.8);
      if (l.count) {
        drawBomb(ctx, x, y, rr);
        drawNumber(ctx, l.count, x, y, rr * 1.35);
      }
    });
  }
}
