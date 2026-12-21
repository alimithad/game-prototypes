// Tangle Flow rules. Single source of truth for the game, the solver and the level tools.
//
// A level is a set of lines. Every line is a path with a ball at each end, in the line's colour.
// Tapping a line sends one of its balls along the path to the other ball and the line is cleared.
// A ball of another line that sits on the path is in the way: the moving ball hits it, the line
// stays and a life is lost. Lines that only cross each other do not block; only balls do.
//
// Special features (all optional fields of a level):
//   line.lock / line.key  'gold' | 'silver'. A locked line cannot move while a line with the same
//                         key is on the board. Tapping it costs nothing.
//   line.spike            [start, end] booleans. Hitting a spiked ball costs two lives.
//   line.ice              a frozen line cannot move until one of the lines that cross it is cleared.
//   line.count            the line must be cleared within this many moves: every move that clears
//                         something takes one off; at zero a life is lost and the count starts again.
//   level.pegs            [{ c, at }] pegs without a line. A peg blocks like a ball and falls when
//                         the last line of its colour is cleared, or when the lines it stands on
//                         are gone (a booster took them).
//
// A model is built once per level and never changes. A state is a plain object that is never
// changed in place:
//   alive  one boolean per line; false once the line is cleared
//   lives  chances left in this level
//   paid   the moves ("line:end") that have already cost their life; the same move never costs again
//   count  moves left for every line with a countdown (0 for the others)

import { cumLengths, passesNear, countCrossings } from './geometry.js';

export const START_LIVES = 3;
export const EXTRA_LIVES = 3;
export const SPIKE_COST = 2;

/** A ball is on a path when its centre is closer to the path than this many ball radii. */
export const ON_PATH = 0.95;

/**
 * Builds the model of a level: path lengths and, for every line, the balls of other lines and the
 * pegs that sit on its path (`blockers`, ordered by position along the path).
 */
export function buildModel(level) {
  const r = level.r;
  const lines = level.lines.map((def, id) => {
    const cum = cumLengths(def.p);
    return {
      id,
      c: def.c,
      p: def.p,
      cum,
      len: cum[cum.length - 1],
      ends: [def.p[0], def.p[def.p.length - 1]],
      lock: def.lock ?? null,
      key: def.key ?? null,
      spike: def.spike ?? [false, false],
      ice: Boolean(def.ice),
      count: def.count ?? 0,
    };
  });
  const pegs = (level.pegs ?? []).map((peg, id) => ({ id, c: peg.c, at: peg.at }));
  const blockers = lines.map((line) => {
    const list = [];
    for (const other of lines) {
      if (other.id === line.id) continue;
      for (let end = 0; end < 2; end++) {
        for (const pass of passesNear(line.p, line.cum, other.ends[end], ON_PATH * r)) {
          list.push({ line: other.id, end, s: pass.s, cost: other.spike[end] ? SPIKE_COST : 1 });
        }
      }
    }
    for (const peg of pegs) {
      for (const pass of passesNear(line.p, line.cum, peg.at, ON_PATH * r)) list.push({ peg: peg.id, s: pass.s, cost: 1 });
    }
    return list.sort((a, b) => a.s - b.s);
  });
  // The lines every peg stands on (blocks).
  for (const peg of pegs) peg.on = lines.filter((l) => blockers[l.id].some((b) => b.peg === peg.id)).map((l) => l.id);
  // Lines that cross a frozen line: clearing any of them breaks its ice.
  const crossing = lines.map((line) => (line.ice ? lines.filter((o) => o.id !== line.id && countCrossings(line.p, o.p) > 0).map((o) => o.id) : []));
  return { w: level.w, h: level.h, r, lines, pegs, blockers, crossing };
}

export function makeState(model, lives = START_LIVES) {
  return { alive: model.lines.map(() => true), lives, count: model.lines.map((l) => l.count), paid: [] };
}

/**
 * A peg stands as long as a line of its colour is on the board. It also falls when every line it
 * stands on is gone: only a booster can take such a line, and the peg would block nothing any more
 * (the user, 12 December 2026).
 */
export function pegStands(model, state, k) {
  const { c, on } = model.pegs[k];
  if (on.length && !on.some((i) => state.alive[i])) return false;
  return model.lines.some((l) => l.c === c && state.alive[l.id]);
}

export function isLocked(model, state, i) {
  const lock = model.lines[i].lock;
  return lock !== null && model.lines.some((l) => l.key === lock && state.alive[l.id]);
}

export function isFrozen(model, state, i) {
  return model.lines[i].ice && model.crossing[i].every((j) => state.alive[j]);
}

/** Balls and pegs still in the way of line i, ordered by position along its path. */
export function activeBlockers(model, state, i) {
  return model.blockers[i].filter((b) => (b.peg === undefined ? state.alive[b.line] : pegStands(model, state, b.peg)));
}

export function isFree(model, state, i) {
  return state.alive[i] && !isLocked(model, state, i) && !isFrozen(model, state, i) && activeBlockers(model, state, i).length === 0;
}

/** Lines that can be cleared right now. */
export function freeLines(model, state) {
  return model.lines.map((l) => l.id).filter((i) => isFree(model, state, i));
}

export function remaining(state) {
  return state.alive.filter(Boolean).length;
}

export function isWon(state) {
  return state.alive.every((a) => !a);
}

export function isOutOfLives(state) {
  return state.lives <= 0;
}

/** The lines are gone, nothing else happens (no countdown): what the solver's rounds work with. */
function without(state, i) {
  const alive = state.alive.slice();
  alive[i] = false;
  return { ...state, alive };
}

/**
 * One move that clears the given lines. Countdowns of the lines that stay go down by one; a
 * countdown that reaches zero costs a life and starts again. Returns the state and those lines.
 */
function clearMove(model, state, ids) {
  const alive = state.alive.slice();
  for (const i of ids) alive[i] = false;
  const count = state.count.slice();
  const expired = [];
  let lives = state.lives;
  for (const l of model.lines) {
    if (!l.count || !alive[l.id]) continue;
    count[l.id] -= 1;
    if (count[l.id] <= 0) {
      count[l.id] = l.count;
      lives -= 1;
      expired.push(l.id);
    }
  }
  return { state: { ...state, alive, lives, count }, expired };
}

/**
 * Taps line i; `end` is the ball that travels (0: the ball at the start of the path, 1: at its end).
 * Returns the new state and what happened:
 *   { type: 'clear', expired }         the line is gone; `expired` lists countdowns that ran out
 *   { type: 'hit', blocker, cost }     the moving ball hit that ball or peg; `cost` lives lost
 *                                      (nothing when this same move has cost a life before)
 *   { type: 'locked' | 'frozen' }      the line cannot move yet; nothing is lost
 *   { type: 'none' }                   nothing to tap (line already cleared, or no lives left)
 */
export function tap(model, state, i, end = 0) {
  if (!state.alive[i] || state.lives <= 0) return { state, result: { type: 'none' } };
  if (isLocked(model, state, i)) return { state, result: { type: 'locked' } };
  if (isFrozen(model, state, i)) return { state, result: { type: 'frozen' } };
  const blocking = activeBlockers(model, state, i);
  if (blocking.length === 0) {
    const move = clearMove(model, state, [i]);
    return { state: move.state, result: { type: 'clear', expired: move.expired } };
  }
  const blocker = end === 0 ? blocking[0] : blocking[blocking.length - 1];
  // A collision is paid for once: sending the same ball the same way again hits again, for free.
  const move = `${i}:${end}`;
  const paid = state.paid ?? [];
  if (paid.includes(move)) return { state, result: { type: 'hit', blocker, cost: 0 } };
  return { state: { ...state, lives: state.lives - blocker.cost, paid: [...paid, move] }, result: { type: 'hit', blocker, cost: blocker.cost } };
}

/**
 * Scissors and Ghost Line: the chosen lines are cleared in one move whatever is in their way,
 * locked or frozen. No life is lost for it. Returns { state, expired } like a clearing tap.
 */
export function forceClear(model, state, ids) {
  const list = ids.filter((i) => state.alive[i]);
  return list.length ? clearMove(model, state, list) : { state, expired: [] };
}

/** Extra Life and Play On. */
export function addLives(state, n = EXTRA_LIVES) {
  return { ...state, lives: state.lives + n };
}

/**
 * The lines that have to go before line j can be cleared (not counting j), or null when it can
 * never be cleared. For ice the crossing line that needs the least is taken.
 */
export function needs(model, state, j, memo = new Map(), path = new Set()) {
  if (memo.has(j)) return memo.get(j);
  if (path.has(j)) return null;
  path.add(j);
  const out = new Set();
  const take = (i) => {
    if (!state.alive[i]) return true;
    const sub = needs(model, state, i, memo, path);
    if (!sub) return false;
    out.add(i);
    for (const x of sub) out.add(x);
    return true;
  };
  let ok = true;
  for (const b of activeBlockers(model, state, j)) {
    if (b.peg === undefined) ok = take(b.line) && ok;
    else for (const l of model.lines) if (l.c === model.pegs[b.peg].c && state.alive[l.id]) ok = l.id !== j && take(l.id) && ok;
  }
  if (isLocked(model, state, j)) {
    for (const l of model.lines) if (l.key === model.lines[j].lock && state.alive[l.id]) ok = take(l.id) && ok;
  }
  if (ok && isFrozen(model, state, j)) {
    let best = null;
    for (const x of model.crossing[j]) {
      const sub = needs(model, state, x, memo, path);
      if (sub && (!best || sub.size + 1 < best.size)) best = new Set([x, ...sub]);
    }
    if (!best) ok = false;
    else for (const x of best) out.add(x);
  }
  path.delete(j);
  const result = ok ? out : null;
  if (path.size === 0) memo.set(j, result);
  return result;
}

/**
 * The best line to clear now, or -1. A countdown that is about to run out comes first: the line
 * itself, or a line that stands in its way. Otherwise the line that frees the most other lines.
 */
export function hint(model, state) {
  const free = freeLines(model, state);
  if (free.length === 0) return -1;
  let urgent = null;
  for (const l of model.lines) {
    if (!l.count || !state.alive[l.id]) continue;
    const before = needs(model, state, l.id);
    if (!before) continue;
    const slack = state.count[l.id] - before.size - 1;
    if (!urgent || slack < urgent.slack) urgent = { id: l.id, before, slack };
  }
  const pool = urgent ? free.filter((i) => i === urgent.id || urgent.before.has(i)) : [];
  let best = -1;
  let bestGain = -1;
  for (const i of pool.length ? pool : free) {
    const gain = freeLines(model, without(state, i)).length;
    if (gain > bestGain) {
      best = i;
      bestGain = gain;
    }
  }
  return best;
}

/**
 * Solves a level by clearing free lines until none is left. Clearing a line never blocks another
 * one, so this finds a solution whenever there is one. Returns the order, or null when lines are
 * left that can never be cleared.
 */
export function solve(model) {
  let state = makeState(model);
  const order = [];
  for (;;) {
    const free = freeLines(model, state);
    if (free.length === 0) break;
    for (const i of free) {
      state = without(state, i);
      order.push(i);
    }
  }
  return isWon(state) ? order : null;
}

/**
 * Plays the level the way the hint would, with countdowns running. Returns the order when the
 * level can be finished without losing a life, or null.
 */
export function solvePerfect(model) {
  let state = makeState(model, 1);
  const order = [];
  for (;;) {
    const i = hint(model, state);
    if (i < 0) break;
    const step = tap(model, state, i);
    if (step.result.type !== 'clear' || step.result.expired.length) return null;
    state = step.state;
    order.push(i);
  }
  return isWon(state) ? order : null;
}

/**
 * Rounds of the solution: round 0 holds the lines that are free at the start, round 1 the lines
 * that become free once round 0 is cleared, and so on. `stuck` lists lines that can never be cleared.
 */
export function rounds(model) {
  let state = makeState(model);
  const out = [];
  for (;;) {
    const free = freeLines(model, state);
    if (free.length === 0) break;
    out.push(free);
    for (const i of free) state = without(state, i);
  }
  const stuck = model.lines.map((l) => l.id).filter((i) => state.alive[i]);
  return { rounds: out, stuck };
}

/** Alive lines that share the colour of line i. */
export function sameColour(model, state, i) {
  const c = model.lines[i].c;
  return model.lines.filter((l) => l.c === c && state.alive[l.id]).map((l) => l.id);
}

/** How many lines a Ghost Line lets pass through. */
export const GHOST_LINES = 3;

/**
 * The lines a Ghost Line takes when line i is picked: three lines of that colour, the picked one
 * and two more drawn at random (the user, 12 December 2026; before, it took the whole colour).
 * Fewer when the colour has fewer lines left. `random` is Math.random in the game.
 */
export function ghostLines(model, state, i, random = Math.random) {
  const others = sameColour(model, state, i).filter((j) => j !== i);
  for (let k = others.length - 1; k > 0; k--) {
    const j = Math.floor(random() * (k + 1));
    [others[k], others[j]] = [others[j], others[k]];
  }
  return [i, ...others.slice(0, GHOST_LINES - 1)];
}
