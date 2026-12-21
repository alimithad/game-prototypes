// Asks the solver without blocking the screen: a module worker where the browser has one,
// the main thread otherwise.
//
// The worker gets one question at a time; the others wait here. A question about a position
// the player has already left (`watch`) is dropped when a newer question arrives before the
// worker has started on it, so a hard position (twelve spools, D110) cannot leave the solver
// far behind the player, and the question of the "No more moves" screen is not kept waiting
// behind questions nobody needs any more.
import { answer } from './solver-jobs.js';

let worker = null;
let nextId = 1;
let running = null; // the question the worker is busy with
const queue = [];   // the questions that wait: { job, resolve, passing }

function fallback() {
  worker = null;
  const all = running ? [running, ...queue] : queue.slice();
  running = null; queue.length = 0;
  for (const entry of all) entry.resolve(answer(entry.job));
}
function pump() {
  if (!worker || running || queue.length === 0) return;
  running = queue.shift();
  worker.postMessage(running.job);
}
try {
  worker = new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (!running || running.job.id !== data.id) return;
    const entry = running;
    running = null;
    entry.resolve(data.result);
    pump();
  };
  worker.onerror = fallback;
  worker.onmessageerror = fallback;
} catch { worker = null; }

function ask(job, passing = false) {
  return new Promise((resolve) => {
    if (!worker) { resolve(answer(job)); return; }
    // Questions about positions that are no longer the current one give way.
    for (let i = queue.length - 1; i >= 0; i--) if (queue[i].passing) queue.splice(i, 1)[0].resolve('unknown');
    job.id = nextId++;
    queue.push({ job, resolve, passing });
    pump();
  });
}
/** 'solved' when the position can still be finished, 'unsolvable' when not, 'unknown' if the search ran out. */
export const check = (state) => ask({ kind: 'check', state });
/**
 * The same question after a move of the player's. It answers 'unknown' when a newer question
 * came before the solver had begun with it: the position is not the current one any more.
 */
export const watch = (state) => ask({ kind: 'check', state }, true);
/** A shuffled state of spool `index` that can still be finished, or null. */
export const findShuffle = (state, index) => ask({ kind: 'shuffle', state, index });
/** For checks from outside: how many questions wait and whether the solver is busy. */
export const solverLoad = () => ({ busy: Boolean(running), waiting: queue.length });
