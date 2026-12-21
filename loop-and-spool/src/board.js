// Where the spools stand in the play area (D022, D109, D110). Numbers only; game.js draws.
//
// The play area has three rows. A level that starts with up to nine spools has three places
// in a row (places 0..8, row by row); one that starts with more has four (places 0..11).
// The spools of a level take the first places, and a row that is not full stands in the
// middle. A short spool (Extra Spool, Play On) takes the first free place in reading order:
// one that a completed spool left, or the next one after the last spool. When every place
// holds a spool it becomes one more in the first row, and after that one more in the second
// and in the third row (the three places after the grid).

export const ROWS = 3;
/** How many places a row has for a level that starts with `count` spools. */
export const columnsFor = (count) => (count > 9 ? 4 : 3);

/** The place the next short spool takes, or -1. `places[i]` is the place of spool i of the state. */
export function freePlace(state, places, cols = 3) {
  const taken = new Set();
  state.forEach((spool, i) => { if (spool) taken.add(places[i]); });
  for (let place = 0; place < cols * ROWS + ROWS; place++) if (!taken.has(place)) return place;
  return -1;
}

/** How many places of the grid are in use: up to the last one a spool has ever stood on. */
export function usedPlaces(places, cols = 3) {
  let used = 0;
  for (const place of places) if (place < cols * ROWS) used = Math.max(used, place + 1);
  return used;
}

/**
 * The box of the spool on `place`: centre, the line it stands on and its width.
 * area: { width, top, bottom } of the play area; aspect: width / height of a spool.
 * A row that got one spool more than the grid has is laid out with one column more, and
 * its spools are no wider than fit there; the other rows keep their columns.
 */
export function placeBox(place, places, area, aspect, cols = 3) {
  const grid = cols * ROWS;
  const used = usedPlaces(places, cols);
  const rows = Math.max(Math.ceil(used / cols), 1);
  const availH = area.bottom - area.top;
  const cellH = Math.min(availH / rows, 170);
  // Three in a row leave room at the sides; four or five fill the width.
  const layout = (n) => {
    const side = n === 3 ? 14 : 6, cell = (area.width - side * 2) / n;
    return { side, cell, w: Math.min(cell * (n === 3 ? 0.78 : 0.88), cellH * 0.86 * aspect, 96) };
  };
  const own = layout(cols);
  const h = own.w / aspect;
  const top = area.top + (availH - cellH * rows) / 2;
  const row = place < grid ? Math.floor(place / cols) : place - grid;
  const baseY = top + row * cellH + (cellH + h) / 2 + h * 0.03;
  if (places.includes(grid + row)) {
    const more = layout(cols + 1);
    const col = place < grid ? place % cols : cols;
    return { cx: more.side + (col + 0.5) * more.cell, baseY, w: more.w };
  }
  const inRow = Math.min(cols, used - row * cols);
  return { cx: own.side + ((place % cols) + (cols - inRow) / 2 + 0.5) * own.cell, baseY, w: own.w };
}
