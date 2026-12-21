// Shortest-solution solver for Loop & Spool (A* with an admissible lower bound).
// The game uses it to know when a level cannot be finished any more (D106: the "No more
// moves" screen then comes when the player has nothing new left to play), to offer Play On
// only when it helps and to keep Shuffle safe. The level tools use it to prove a
// level can be finished and to measure it. The solver always knows the real colours of
// wrapped layers.

import { CAP, applyMove, isWon, legalMoves, movable, moveCount } from './rules.js';

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

function kindOf(spool) {
  let text = '';
  if (spool.cap !== CAP) text += spool.cap;
  if (spool.lock !== null) text += `@${LETTERS[spool.lock]}`;
  if (spool.knot !== null) text += `!${LETTERS[spool.knot]}`;
  if (spool.stripe) text += `#${spool.stripe.map((c) => LETTERS[c]).join('')}`;
  return text;
}

/** Spool order does not matter for solving, so positions that differ only in order share a key. */
export function stateKey(state) {
  const parts = [];
  for (const spool of state) {
    if (!spool) continue;
    let text = `${kindOf(spool)}:`;
    for (let i = 0; i < spool.layers.length; i++) {
      const letter = LETTERS[spool.layers[i]];
      text += spool.hidden[i] ? letter.toUpperCase() : letter;
    }
    parts.push(text);
  }
  parts.sort();
  return parts.join('|');
}

/**
 * Lower bound on the moves still needed. One move carries one colour block (or part of one).
 * Yarn on a Stripe Spool is in its final place. Every block on a short spool has to leave.
 * On a full-size spool the bottom block may stay, but only on as many spools as the colour
 * will be completed on; everything above it has to move.
 */
export function lowerBound(state) {
  let bound = 0;
  const total = new Map();
  const bottoms = new Map();
  for (const spool of state) {
    if (!spool) continue;
    if (spool.stripe) {
      // The colours it still wants come out of the yarn that is counted below.
      for (let i = spool.layers.length; i < CAP; i++) total.set(spool.stripe[i], (total.get(spool.stripe[i]) ?? 0) - 1);
      continue;
    }
    const layers = spool.layers;
    if (layers.length === 0) continue;
    for (const colour of layers) total.set(colour, (total.get(colour) ?? 0) + 1);
    let first = 0;
    if (spool.cap === CAP) {
      while (first < layers.length && layers[first] === layers[0]) first++;
      bottoms.set(layers[0], (bottoms.get(layers[0]) ?? 0) + 1);
    }
    for (let i = first; i < layers.length; i++) {
      if (i === first || layers[i] !== layers[i - 1]) bound++;
    }
  }
  for (const [colour, count] of bottoms) {
    const keep = Math.max(0, Math.round((total.get(colour) ?? 0) / CAP));
    if (count > keep) bound += count - keep;
  }
  return bound;
}

// Moves worth searching. Empty spools of the same kind are the same target, and moving a whole
// single-colour spool onto an empty spool of the same kind changes nothing.
function searchMoves(state) {
  const firstEmpty = new Map();
  const kinds = state.map((spool) => (spool ? kindOf(spool) : ''));
  for (let i = 0; i < state.length; i++) {
    const spool = state[i];
    if (spool && spool.layers.length === 0 && !firstEmpty.has(kinds[i])) firstEmpty.set(kinds[i], i);
  }
  const moves = [];
  for (let from = 0; from < state.length; from++) {
    const source = state[from];
    const run = movable(source);
    if (run === 0) continue;
    const whole = run === source.layers.length;
    for (let to = 0; to < state.length; to++) {
      const target = state[to];
      if (!target || to === from) continue;
      if (target.layers.length === 0) {
        if (firstEmpty.get(kinds[to]) !== to) continue;
        if (whole && kinds[from] === kinds[to]) continue;
      }
      if (moveCount(state, from, to) > 0) moves.push(from, to);
    }
  }
  return moves;
}

/**
 * Finds a shortest solution.
 * Returns { status, moves, nodes }:
 *  - 'solved': `moves` is a shortest list of { from, to } on the spool indices of the input.
 *  - 'unsolvable': every reachable position was searched, the level cannot be finished.
 *  - 'unknown': the node budget ran out first.
 */
export function solve(start, { maxNodes = 200000 } = {}) {
  const states = [start];
  const parents = [-1];
  const moveFrom = [-1];
  const moveTo = [-1];
  const depth = [0];
  const keys = [stateKey(start)];
  const best = new Map([[keys[0], 0]]);
  const buckets = [];
  const push = (id, f) => {
    if (!buckets[f]) buckets[f] = [];
    buckets[f].push(id);
  };
  let fMin = lowerBound(start);
  push(0, fMin);
  let nodes = 0;
  for (;;) {
    while (fMin < buckets.length && (!buckets[fMin] || buckets[fMin].length === 0)) fMin++;
    if (fMin >= buckets.length) return { status: 'unsolvable', moves: null, nodes };
    const id = buckets[fMin].pop();
    const g = depth[id];
    if (best.get(keys[id]) < g) continue; // a shorter way to this position was found later
    const state = states[id];
    if (isWon(state)) {
      const moves = [];
      for (let at = id; parents[at] !== -1; at = parents[at]) moves.push({ from: moveFrom[at], to: moveTo[at] });
      moves.reverse();
      return { status: 'solved', moves, nodes };
    }
    if (++nodes > maxNodes) return { status: 'unknown', moves: null, nodes };
    const candidates = searchMoves(state);
    for (let i = 0; i < candidates.length; i += 2) {
      const next = applyMove(state, candidates[i], candidates[i + 1]).state;
      const key = stateKey(next);
      const known = best.get(key);
      if (known !== undefined && known <= g + 1) continue;
      best.set(key, g + 1);
      states.push(next);
      parents.push(id);
      moveFrom.push(candidates[i]);
      moveTo.push(candidates[i + 1]);
      depth.push(g + 1);
      keys.push(key);
      const f = g + 1 + lowerBound(next);
      push(states.length - 1, f);
      if (f < fMin) fMin = f;
    }
  }
}

/**
 * Is there nothing new left to play from this position? `seen` holds the keys (stateKey) of
 * the positions the player has been in. True when every position that can be reached from
 * here has been seen already: the only moves left lead round in a circle. The search walks
 * through seen positions only and stops at the first one that is new.
 */
export function nothingNew(start, seen) {
  const walked = new Set([stateKey(start)]);
  const stack = [start];
  while (stack.length > 0) {
    const state = stack.pop();
    for (const move of legalMoves(state)) {
      const next = applyMove(state, move.from, move.to).state;
      const key = stateKey(next);
      if (!seen.has(key)) return false;
      if (!walked.has(key)) { walked.add(key); stack.push(next); }
    }
  }
  return true;
}

/**
 * D119, D122: are the moves left only to-and-fro moves? From `start` and from every position
 * they lead to (at most `limit` of them, boosters aside), every legal move must be undone by
 * the move straight back (the same layers and wrappings, spool by spool), and none may
 * complete a spool, open a wrapped layer or untie a knot. One move that goes one way only, or
 * a walk past the limit, answers no: the player plays on and the D106 rule decides.
 */
export const PROGRESS_LIMIT = 2000;
const exact = (state) => JSON.stringify(state.map((spool) => spool && [spool.layers, spool.hidden]));
export function onlyToAndFro(start, limit = PROGRESS_LIMIT) {
  const walked = new Set([stateKey(start)]);
  const stack = [start];
  while (stack.length > 0) {
    const state = stack.pop();
    for (const move of legalMoves(state)) {
      const result = applyMove(state, move.from, move.to);
      if (result.completed || result.revealed || result.untied.length > 0) return false;
      const back = applyMove(result.state, move.to, move.from);
      if (!back || exact(back.state) !== exact(state)) return false;
      const key = stateKey(result.state);
      if (walked.has(key)) continue;
      if (walked.size >= limit) return false;
      walked.add(key);
      stack.push(result.state);
    }
  }
  return true;
}

/** Replays a move list. Returns the final state, or null if a move is not allowed. */
export function replay(start, moves) {
  let state = start;
  for (const move of moves) {
    const result = applyMove(state, move.from, move.to);
    if (!result) return null;
    state = result.state;
  }
  return state;
}
