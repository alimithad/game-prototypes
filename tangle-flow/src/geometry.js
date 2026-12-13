// Path geometry shared by the game, the rules and the level tools.
// A path is an array of [x, y] points joined by straight segments; curves are stored densely enough
// that the segments are not visible. Positions along a path are arc lengths measured from its first point.

/** Cumulative arc length at every point of the path; the last entry is the total length. */
export function cumLengths(p) {
  const cum = new Array(p.length);
  cum[0] = 0;
  for (let i = 1; i < p.length; i++) {
    cum[i] = cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  }
  return cum;
}

/** Index of the segment that contains arc length s (segment i runs from point i to point i + 1). */
function segmentAt(cum, s) {
  let lo = 0;
  let hi = cum.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cum[mid + 1] < s) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** Point at arc length s; s is clamped to the path. */
export function pointAt(p, cum, s) {
  const total = cum[cum.length - 1];
  if (s <= 0) return p[0].slice();
  if (s >= total) return p[p.length - 1].slice();
  const i = segmentAt(cum, s);
  const span = cum[i + 1] - cum[i];
  const t = span === 0 ? 0 : (s - cum[i]) / span;
  return [p[i][0] + (p[i + 1][0] - p[i][0]) * t, p[i][1] + (p[i + 1][1] - p[i][1]) * t];
}

/** The part of the path between arc lengths s0 and s1 (s0 < s1), as a new point list. */
export function slicePath(p, cum, s0, s1) {
  const total = cum[cum.length - 1];
  s0 = Math.max(0, s0);
  s1 = Math.min(total, s1);
  if (s1 <= s0) return [];
  const out = [pointAt(p, cum, s0)];
  for (let i = segmentAt(cum, s0) + 1; i < p.length && cum[i] < s1; i++) {
    if (cum[i] > s0) out.push(p[i]);
  }
  out.push(pointAt(p, cum, s1));
  return out;
}

/** Distance from q to segment a-b and the fraction along the segment of the closest point. */
function segmentDistance(a, b, q) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(q[0] - (a[0] + dx * t), q[1] - (a[1] + dy * t)), t };
}

/** Closest approach of the path to q: distance d and arc length s of the closest point. */
export function nearestOnPath(p, cum, q) {
  let best = { d: Infinity, s: 0 };
  for (let i = 0; i < p.length - 1; i++) {
    const { d, t } = segmentDistance(p[i], p[i + 1], q);
    if (d < best.d) best = { d, s: cum[i] + (cum[i + 1] - cum[i]) * t };
  }
  return best;
}

/**
 * Every separate time the path comes within `limit` of q. A path that loops can pass the same spot
 * more than once; each pass is reported once, with its closest distance d and arc length s.
 */
export function passesNear(p, cum, q, limit) {
  const passes = [];
  let run = null;
  for (let i = 0; i < p.length - 1; i++) {
    const { d, t } = segmentDistance(p[i], p[i + 1], q);
    if (d < limit) {
      const s = cum[i] + (cum[i + 1] - cum[i]) * t;
      if (!run) run = { d, s };
      else if (d < run.d) run = { d, s };
    } else if (run) {
      passes.push(run);
      run = null;
    }
  }
  if (run) passes.push(run);
  return passes;
}

/** True when segments a-b and c-d cross at a point inside both. */
export function segmentsCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = o(a, b, c);
  const o2 = o(a, b, d);
  const o3 = o(c, d, a);
  const o4 = o(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

/** How many times two paths cross each other. */
export function countCrossings(p, q) {
  let n = 0;
  for (let i = 0; i < p.length - 1; i++) {
    for (let j = 0; j < q.length - 1; j++) {
      if (segmentsCross(p[i], p[i + 1], q[j], q[j + 1])) n++;
    }
  }
  return n;
}
