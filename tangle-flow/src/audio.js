// Sound and music playback. The files are Kenney's CC0 sounds (sounds.js); nothing is made by code.
// iPhone Safari starts audio only after a touch, so the context is created and resumed on the first
// pointer event and the sounds are loaded right after it.
import { buzz } from './haptics.js';
import { SOUNDS, MUSIC, audioFile } from './sounds.js';

const base = new URL('../audio/', import.meta.url).href;
const PICKS_KEY = 'tangleflow.sounds'; // candidates chosen on tools/sounds.html, for trying them in the game
let settings = () => ({ sound: true, music: true });
let ctx = null;
let master = null;
const buffers = new Map(); // file -> AudioBuffer | Promise
const lastPlayed = new Map();
const heard = []; // the last sounds that really started, for checks

function picks() {
  try {
    return JSON.parse(localStorage.getItem(PICKS_KEY)) ?? {};
  } catch {
    return {};
  }
}
function fileOf(event) {
  const entry = SOUNDS[event];
  if (!entry) return null;
  const pick = picks()[event]; // a candidate's name; anything else (an old numbered pick) is ignored
  return audioFile(entry.files.includes(pick) ? pick : entry.files[0]);
}
function load(file) {
  if (!ctx || !file) return null;
  if (!buffers.has(file)) {
    const job = fetch(base + file)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(file))))
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((buffer) => {
        buffers.set(file, buffer);
        return buffer;
      })
      .catch(() => {
        buffers.delete(file);
        return null;
      });
    buffers.set(file, job);
  }
  return buffers.get(file);
}
function unlock() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.85;
    master.connect(ctx.destination);
    for (const event of Object.keys(SOUNDS)) load(fileOf(event));
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  syncMusic();
}

/** `get` returns the player's settings ({ sound, music }). */
export function initAudio(get) {
  settings = get;
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true });
  // Nothing plays while the game is in the background; Safari also suspends the context itself.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else ctx.resume().catch(() => {});
  });
}

/**
 * Plays the chosen candidate of a sound event. `gap` (ms) drops calls that come sooner after the
 * last one, `rate` shifts the pitch, `delay` (ms) plays it later.
 * This is where the game says that something happened, so the event's haptic goes out from here
 * too (haptics.js), whether the sound is on or not.
 */
export function play(event, { volume = 1, rate = 1, gap = 0, delay = 0 } = {}) {
  const now = performance.now();
  if (gap && now - (lastPlayed.get(event) ?? -1e9) < gap) return;
  lastPlayed.set(event, now);
  if (delay) setTimeout(buzz, delay, event);
  else buzz(event);
  if (!ctx || !settings().sound) return;
  const file = fileOf(event);
  if (!file) return;
  const at = ctx.currentTime + delay / 1000;
  const start = (buffer) => {
    // A context that is still waking up (the very first touch) plays the sound as soon as it runs.
    if (!buffer || document.hidden) return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = volume * (SOUNDS[event].volume ?? 1);
    node.connect(gain).connect(master);
    node.start(Math.max(at, ctx.currentTime));
    heard.push(`${event}:${file}`);
    if (heard.length > 60) heard.shift();
  };
  const buffer = load(file);
  if (buffer instanceof Promise) buffer.then(start);
  else start(buffer);
}

/** Plays one candidate by index, whatever is chosen (the listening page). */
export function audition(event, index) {
  unlock();
  if (!ctx) return;
  const buffer = load(audioFile(SOUNDS[event].files[index]));
  const start = (b) => {
    if (!b) return;
    const node = ctx.createBufferSource();
    node.buffer = b;
    const gain = ctx.createGain();
    gain.gain.value = SOUNDS[event].volume ?? 1;
    node.connect(gain).connect(master);
    node.start();
  };
  if (buffer instanceof Promise) buffer.then(start);
  else start(buffer);
}

// ---- music -------------------------------------------------------------------------------------

let music = null; // { bus, timer, nodes }

/** One pass of the track from `at`; the next pass is scheduled so that it fades in over this one's end. */
function pass(buffer, at, first) {
  if (!music) return;
  const fade = Math.min(MUSIC.fade, buffer.duration / 4);
  const end = at + buffer.duration;
  const node = ctx.createBufferSource();
  node.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(first ? 1 : 0, at);
  if (!first) gain.gain.linearRampToValueAtTime(1, at + fade);
  gain.gain.setValueAtTime(1, end - fade);
  gain.gain.linearRampToValueAtTime(0, end);
  node.connect(gain).connect(music.bus);
  node.start(at);
  node.stop(end + 0.05);
  music.nodes.add(node);
  node.onended = () => music?.nodes.delete(node);
  // Asked for a little early; a late timer (a throttled tab) only delays the next pass.
  const wait = () => {
    if (!music) return;
    const left = end - fade - ctx.currentTime;
    if (left > 1) music.timer = setTimeout(wait, Math.min(left - 0.5, 5) * 1000);
    else pass(buffer, Math.max(end - fade, ctx.currentTime), false);
  };
  wait();
}

/** Starts or stops the music so that it matches the setting. Called when the setting changes. */
export function syncMusic() {
  if (!ctx) return;
  const want = Boolean(settings().music) && MUSIC.files.length > 0;
  if (want && !music) {
    const state = { bus: ctx.createGain(), timer: 0, nodes: new Set() };
    music = state;
    state.bus.gain.setValueAtTime(0, ctx.currentTime);
    state.bus.gain.linearRampToValueAtTime(MUSIC.volume, ctx.currentTime + 1.5);
    state.bus.connect(ctx.destination);
    Promise.resolve(load(MUSIC.files[0])).then((buffer) => {
      if (buffer && music === state) pass(buffer, ctx.currentTime + 0.05, true);
    });
  } else if (!want && music) {
    const old = music;
    music = null;
    clearTimeout(old.timer);
    old.bus.gain.cancelScheduledValues(ctx.currentTime);
    old.bus.gain.setValueAtTime(old.bus.gain.value, ctx.currentTime);
    old.bus.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
    setTimeout(() => {
      for (const node of old.nodes) node.stop();
      old.bus.disconnect();
    }, 400);
  }
}

/** Turns the music down for a jingle of `ms` and brings it back. */
export function duck(ms) {
  if (!music) return;
  const g = music.bus.gain;
  const now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(MUSIC.volume * 0.3, now + 0.15);
  g.setValueAtTime(MUSIC.volume * 0.3, now + ms / 1000);
  g.linearRampToValueAtTime(MUSIC.volume, now + ms / 1000 + 0.8);
}

/** For checks: is the context running, how many sounds are decoded, is music playing. */
export function audioState() {
  return {
    state: ctx ? ctx.state : 'none',
    loaded: [...buffers.values()].filter((b) => b && !(b instanceof Promise)).length,
    wanted: Object.keys(SOUNDS).length,
    heard: [...heard],
    music: music ? { passes: music.nodes.size, gain: music.bus.gain.value } : null,
  };
}
