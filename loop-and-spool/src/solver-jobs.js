// The questions the game asks the solver (D020, D033, concept 8.6-2). Shared by the worker
// and by the fallback that runs on the main thread.
import { shuffleResults } from './rules.js';
import { solve } from './solver.js';

const BUDGET = 150000;

export function answer(job) {
  if (job.kind === 'check') return solve(job.state, { maxNodes: BUDGET }).status;
  if (job.kind === 'shuffle') {
    // A random order that leaves the level finishable; null when there is none (D033).
    const results = shuffleResults(job.state, job.index);
    for (let i = results.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [results[i], results[j]] = [results[j], results[i]];
    }
    for (const state of results) if (solve(state, { maxNodes: BUDGET }).status === 'solved') return state;
    return null;
  }
  return null;
}
