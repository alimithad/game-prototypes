// Loop & Spool rules. Single source of truth for the game, the solver and the level tools.
//
// A state is an array of spools. A spool that was completed and left the play area is `null`;
// its slot stays in the array so that positions on screen do not shift.
//
// A spool is a plain object that is never changed in place:
//   layers  colour ids, index 0 is the bottom layer
//   hidden  true for a wrapped layer (Mystery Yarn); the top layer is never hidden
//   cap     how many layers it holds: 4, or 1 for the short spool added by Extra Spool / Play On
//   lock    Colored Spool: the only colour it takes, or null
//   knot    Knot: the ribbon colour that keeps it tied, or null
//   stripe  Stripe Spool: the four colours it wants, bottom to top, or null

export const CAP = 4;

/** Builds a spool from a level definition; missing fields get their defaults. */
export function makeSpool(def = {}) {
  const layers = (def.layers ?? []).slice();
  const hidden = layers.map((_, i) => Boolean(def.hidden?.[i]));
  if (hidden.length > 0) hidden[hidden.length - 1] = false;
  return {
    layers,
    hidden,
    cap: def.cap ?? CAP,
    lock: def.lock ?? null,
    knot: def.knot ?? null,
    stripe: def.stripe ? def.stripe.slice() : null,
  };
}

/** Builds a state from the `spools` list of a level. */
export function makeState(defs) {
  return defs.map((def) => (def === null ? null : makeSpool(def)));
}

function isFullOfOneColour(spool) {
  return (
    !spool.stripe && spool.cap === CAP && spool.layers.length === CAP && spool.layers.every((c) => c === spool.layers[0])
  );
}

/** How many layers a move from this spool would pick up: the visible same-colour layers on top. */
export function movable(spool) {
  if (!spool || spool.knot !== null || spool.stripe) return 0;
  const n = spool.layers.length;
  if (n === 0) return 0;
  const colour = spool.layers[n - 1];
  let run = 1;
  while (run < n && spool.layers[n - 1 - run] === colour && !spool.hidden[n - 1 - run]) run++;
  return run;
}

/** True while a Colored Spool of this colour is in the play area. */
export function hasColoredSpool(state, colour) {
  for (const spool of state) {
    if (spool && spool.lock === colour) return true;
  }
  return false;
}

/**
 * Why a move is not allowed, or null when it is allowed. The game uses the reason to pick the
 * feedback: 'none' nothing to move, 'tied' a knotted spool, 'full', 'colour' the colours do not
 * match, 'locked' a Colored Spool of another colour, 'order' a Stripe Spool that wants another
 * colour next, 'reserved' the colour belongs on its Colored Spool and the target is another
 * empty spool.
 */
export function moveBlock(state, from, to) {
  if (from === to) return 'none';
  const source = state[from];
  const target = state[to];
  if (!source || !target) return 'none';
  if (source.knot !== null || target.knot !== null) return 'tied';
  if (movable(source) === 0) return 'none';
  const colour = source.layers[source.layers.length - 1];
  const n = target.layers.length;
  if (target.stripe) {
    if (n >= CAP) return 'full';
    return target.stripe[n] === colour ? null : 'order';
  }
  if (n >= target.cap) return 'full';
  if (target.lock !== null && target.lock !== colour) return 'locked';
  if (n > 0) return target.layers[n - 1] === colour ? null : 'colour';
  if (target.lock !== colour && hasColoredSpool(state, colour)) return 'reserved';
  return null;
}

/** How many layers the move from -> to would carry. 0 means the move is not allowed. */
export function moveCount(state, from, to) {
  if (moveBlock(state, from, to) !== null) return 0;
  const target = state[to];
  if (target.stripe) return 1;
  return Math.min(movable(state[from]), target.cap - target.layers.length);
}

/** Every allowed move as { from, to, count }. */
export function legalMoves(state) {
  const moves = [];
  for (let from = 0; from < state.length; from++) {
    if (movable(state[from]) === 0) continue;
    for (let to = 0; to < state.length; to++) {
      const count = moveCount(state, from, to);
      if (count > 0) moves.push({ from, to, count });
    }
  }
  return moves;
}

/**
 * Applies a move without touching the input state. Returns null when the move is not allowed,
 * otherwise { state, from, to, count, colour, revealed, completed, chain, untied }:
 *   revealed   true when a wrapped layer on the source spool became the top layer and opened
 *   completed  null, or { index, kind: 'colour', colour } / { index, kind: 'stripe', colours }
 *              for the target spool that was completed and left the play area
 *   untied     indices of knotted spools that a completion untied
 *   chain      spools that were tied while already holding four layers of one colour and
 *              were completed the moment they were untied, in order
 */
export function applyMove(state, from, to) {
  const count = moveCount(state, from, to);
  if (count === 0) return null;
  const source = state[from];
  const target = state[to];
  const colour = source.layers[source.layers.length - 1];

  const sourceLayers = source.layers.slice(0, source.layers.length - count);
  const sourceHidden = source.hidden.slice(0, sourceLayers.length);
  const revealed = sourceHidden.length > 0 && sourceHidden[sourceHidden.length - 1];
  if (revealed) sourceHidden[sourceHidden.length - 1] = false;

  const targetLayers = target.layers.slice();
  const targetHidden = target.hidden.slice();
  for (let i = 0; i < count; i++) {
    targetLayers.push(colour);
    targetHidden.push(false);
  }

  const next = state.slice();
  next[from] = { ...source, layers: sourceLayers, hidden: sourceHidden };

  let completed = null;
  if (target.stripe) {
    if (targetLayers.length === CAP) completed = { index: to, kind: 'stripe', colours: target.stripe.slice() };
  } else if (target.cap === CAP && targetLayers.length === CAP && targetLayers.every((c) => c === colour)) {
    completed = { index: to, kind: 'colour', colour };
  }

  const untied = [];
  const chain = [];
  if (completed) {
    next[to] = null;
    // Only a single-colour spool unties knots; a Stripe Spool does not.
    const knit = completed.kind === 'colour' ? [colour] : [];
    while (knit.length > 0) {
      const done = knit.shift();
      for (let i = 0; i < next.length; i++) {
        const spool = next[i];
        if (!spool || spool.knot !== done) continue;
        untied.push(i);
        if (isFullOfOneColour(spool)) {
          chain.push({ index: i, kind: 'colour', colour: spool.layers[0] });
          knit.push(spool.layers[0]);
          next[i] = null;
        } else {
          next[i] = { ...spool, knot: null };
        }
      }
    }
  } else {
    next[to] = { ...target, layers: targetLayers, hidden: targetHidden };
  }
  return { state: next, from, to, count, colour, revealed, completed, chain, untied };
}

/**
 * Takes a move back. Only for a move that completed nothing (D051); layers that were opened
 * stay open. `move` is the object applyMove returned.
 */
export function undoMove(state, move) {
  if (move.completed) return null;
  const source = state[move.from];
  const target = state[move.to];
  if (!source || !target || target.layers.length < move.count) return null;
  const next = state.slice();
  const keep = target.layers.length - move.count;
  next[move.to] = { ...target, layers: target.layers.slice(0, keep), hidden: target.hidden.slice(0, keep) };
  const layers = source.layers.slice();
  const hidden = source.hidden.slice();
  for (let i = 0; i < move.count; i++) {
    layers.push(move.colour);
    hidden.push(false);
  }
  next[move.from] = { ...source, layers, hidden };
  return next;
}

/** The level is finished when no yarn is left and every Stripe Spool has been completed. */
export function isWon(state) {
  for (const spool of state) {
    if (spool && (spool.layers.length > 0 || spool.stripe)) return false;
  }
  return true;
}

/** True when yarn is left and no move is allowed. */
export function isStuck(state) {
  return !isWon(state) && legalMoves(state).length === 0;
}

/** The state with one more short spool (Extra Spool and Play On, D039, D042). */
export function addShortSpool(state) {
  return [...state, makeSpool({ cap: 1 })];
}

/** Shuffle works on an ordinary spool with at least two layers that are not all one colour. */
export function canShuffle(spool) {
  if (!spool || spool.knot !== null || spool.stripe || spool.lock !== null) return false;
  if (spool.layers.length < 2) return false;
  return spool.layers.some((colour) => colour !== spool.layers[0]);
}

/**
 * Every different order the layers of a spool can be put in, as states. Wrapped layers stay
 * wrapped unless they end up on top (D040). The current order is not included.
 */
export function shuffleResults(state, index) {
  const spool = state[index];
  if (!canShuffle(spool)) return [];
  const items = spool.layers.map((colour, i) => ({ colour, hidden: spool.hidden[i] }));
  const current = items.map((item) => `${item.colour}${item.hidden ? 'h' : ''}`).join(',');
  const seen = new Set([current]);
  const results = [];
  const order = [];
  const used = items.map(() => false);
  const walk = () => {
    if (order.length === items.length) {
      const key = order.map((item) => `${item.colour}${item.hidden ? 'h' : ''}`).join(',');
      if (seen.has(key)) return;
      seen.add(key);
      const next = state.slice();
      next[index] = makeSpool({
        ...spool,
        layers: order.map((item) => item.colour),
        hidden: order.map((item) => item.hidden),
      });
      results.push(next);
      return;
    }
    for (let i = 0; i < items.length; i++) {
      if (used[i]) continue;
      used[i] = true;
      order.push(items[i]);
      walk();
      order.pop();
      used[i] = false;
    }
  };
  walk();
  return results;
}

/** Problems that make a level's start position invalid. An empty list means it is well formed. */
export function validateLevel(defs) {
  const problems = [];
  const state = makeState(defs);
  const counts = new Map();
  const add = (colour, amount) => counts.set(colour, (counts.get(colour) ?? 0) + amount);
  state.forEach((spool, index) => {
    if (!spool) {
      problems.push(`spool ${index} is missing`);
      return;
    }
    if (spool.layers.length > spool.cap) problems.push(`spool ${index} holds more than ${spool.cap} layers`);
    for (const colour of spool.layers) {
      if (!Number.isInteger(colour) || colour < 0) problems.push(`spool ${index} has an invalid colour id`);
      else add(colour, 1);
    }
    if (spool.stripe) {
      if (spool.stripe.length !== CAP) problems.push(`stripe spool ${index} needs ${CAP} colours`);
      if (spool.layers.length > 0) problems.push(`stripe spool ${index} must start empty`);
      // Yarn for a Stripe Spool comes on top of the full sets of four.
      for (const colour of spool.stripe) add(colour, -1);
    } else if (spool.knot === null && isFullOfOneColour(spool)) {
      // A tied spool may hold a finished set: it is knit the moment it is untied.
      problems.push(`spool ${index} is already complete`);
    }
    if (spool.lock !== null) {
      if (spool.layers.some((colour) => colour !== spool.lock)) problems.push(`Colored Spool ${index} holds another colour`);
      if (spool.knot !== null) problems.push(`Colored Spool ${index} is knotted`);
      if (spool.hidden.some(Boolean)) problems.push(`Colored Spool ${index} has wrapped layers`);
    }
  });
  for (const [colour, count] of counts) {
    if (count < 0 || count % CAP !== 0) problems.push(`colour ${colour} does not come in full sets of ${CAP}`);
  }
  return problems;
}
