// Switches read from the page address. They are for testing, not for players.
//   ?fast     every animation ends at once (automatic playthroughs: tools/sort/playtest.js)
const query = new URLSearchParams(globalThis.location?.search ?? '');
export const FAST = query.has('fast');
