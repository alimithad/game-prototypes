// Runs the solver off the main thread, so that a hard position never stalls an animation.
import { answer } from './solver-jobs.js';

self.onmessage = ({ data }) => {
  self.postMessage({ id: data.id, result: answer(data) });
};
