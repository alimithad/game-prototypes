// Sound playback. Files are Kenney's CC0 sounds (sounds.js); nothing is synthesised (D015).
// iPhone Safari starts audio only after a touch, so the context is created and resumed on
// the first pointer event and the sounds are loaded right after it.
import { buzz } from './haptics.js';
import { audioFile, MUSIC, MUSIC_RATE, musicFile, pickIndex, SOUNDS } from './sounds.js';
import { store } from './store.js';

const base = new URL('../audio/', import.meta.url).href;
let ctx = null;
let master = null;
const buffers = new Map(); // file -> AudioBuffer | Promise
const lastPlayed = new Map();

/** The candidate an event plays: the one chosen on this device's listening page, or the user's pick (D115). */
export function soundIndex(event) {
  const chosen = store()?.soundPick?.[event];
  return Number.isInteger(chosen) ? chosen : pickIndex(event);
}
function fileOf(event) {
  const entry = SOUNDS[event];
  if (!entry) return null;
  const pick = soundIndex(event);
  return audioFile(entry.files[Math.min(pick, entry.files.length - 1)]);
}
function load(file) {
  if (!ctx) return null;
  if (!buffers.has(file)) {
    const job = fetch(base + file)
      .then((r) => r.arrayBuffer())
      .then((bytes) => new Promise((resolve, reject) => ctx.decodeAudioData(bytes, resolve, reject)))
      .then((buffer) => { buffers.set(file, buffer); return buffer; })
      .catch(() => { buffers.delete(file); return null; });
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
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    for (const event of Object.keys(SOUNDS)) load(fileOf(event));
    syncMusic();
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
}
export function initAudio() {
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(type, unlock, { capture: true, passive: true });
  // Safari suspends the context when the page goes to the background.
  // and it is suspended here when the page goes to the background, so that the music stops
  // in a browser that would play on; it comes back with the page.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); else ctx.resume().catch(() => {});
  });
}
/**
 * Plays the chosen candidate of a sound event. `gap` (ms) drops calls that come sooner after
 * the last one, for sounds that repeat quickly. `rate` shifts the pitch a little.
 * This is where the game says that something happened, so the event's haptic goes out from
 * here too (haptics.js, D100), whether the sound is on or not.
 */
export function play(event, { volume = 1, rate = 1, gap = 0, delay = 0 } = {}) {
  buzz(event);
  if (MUSIC.duckFor[event] && store()?.sound) duck(MUSIC.duckFor[event]);
  if (!ctx || !store().sound) return;
  const now = performance.now();
  if (gap && now - (lastPlayed.get(event) ?? -1e9) < gap) return;
  lastPlayed.set(event, now);
  const file = fileOf(event);
  if (!file) return;
  const start = (buffer) => {
    if (!buffer || ctx.state !== 'running') return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    node.connect(gain).connect(master);
    node.start(ctx.currentTime + delay / 1000);
  };
  const buffer = load(file);
  if (buffer instanceof Promise) buffer.then(start); else start(buffer);
}
/** Plays one candidate by index, whatever is chosen (the listening page). */
export function audition(event, index) {
  unlock();
  if (!ctx) return;
  const file = audioFile(SOUNDS[event].files[index]);
  const buffer = load(file);
  const start = (b) => { if (!b) return; const node = ctx.createBufferSource(); node.buffer = b; node.connect(master); node.start(); };
  if (buffer instanceof Promise) buffer.then(start); else start(buffer);
}

// ---- music (D105)
// One track plays at a time, in a loop: the one chosen for the place the player is in.
// Music has its own volume and its own switch (Settings, Music); it does not depend on Sound.
let musicBus = null; // everything the music plays goes through here: stepping back for a jingle
let music = null; // { index, gain, node } while a track plays or is on its way
let place = 'menu';
let preview = null; // the listening page: the candidate it plays whatever is chosen, or -1 for silence

/** The candidate that plays in a place: the user's choice, or the place's first one. */
export function musicPick(where = place) {
  const chosen = store()?.musicPick?.[where];
  const index = Number.isInteger(chosen) ? chosen : MUSIC.places[where]?.first ?? 0;
  return Math.max(0, Math.min(MUSIC.files.length - 1, index));
}
/** Where the player is: 'menu' (Home, Album, Shop, Profile) or 'game'. */
export function setMusicPlace(where) { place = MUSIC.places[where] ? where : 'menu'; syncMusic(); }
/** The listening page: plays this candidate in a loop; -1 stops it (null: what the game would play). */
export function previewMusic(index) { preview = index; unlock(); syncMusic(); }

/**
 * The stretch of a decoded track that is the loop. A decoder that keeps the padding an
 * encoder adds returns a longer buffer than the original: then the loop runs over the
 * original's length, after any quiet lead-in.
 */
function loopOf(buffer, track) {
  const length = track.samples / MUSIC_RATE;
  const extra = buffer.duration - length;
  if (extra < 0.002) return [0, buffer.duration];
  const data = buffer.getChannelData(0);
  let quiet = 0;
  while (quiet < data.length && Math.abs(data[quiet]) < 5e-4) quiet++;
  const lead = Math.min(extra, quiet / buffer.sampleRate);
  return [lead, lead + length];
}
function stopMusic(old, seconds) {
  old.gain.gain.cancelScheduledValues(ctx.currentTime);
  old.gain.gain.setValueAtTime(old.gain.gain.value, ctx.currentTime);
  old.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + seconds);
  setTimeout(() => { try { old.node?.stop(); } catch { /* never started */ } old.gain.disconnect(); }, seconds * 1000 + 100);
}
/**
 * Starts, changes or stops the music so that it matches the Music switch, the place and the
 * choice. A track is fetched and decoded when it is first wanted, never while the game loads.
 */
export function syncMusic() {
  if (!ctx || !MUSIC.files.length) return;
  const index = preview != null && preview >= 0 ? preview : musicPick();
  const want = preview != null ? preview >= 0 : Boolean(store()?.music);
  if (music && (!want || music.index !== index)) { stopMusic(music, want ? MUSIC.fade : 0.3); music = null; }
  if (!want || music) return;
  if (!musicBus) { musicBus = ctx.createGain(); musicBus.gain.value = 1; musicBus.connect(ctx.destination); }
  const track = MUSIC.files[index];
  const state = { index, gain: ctx.createGain(), node: null };
  music = state;
  state.gain.gain.setValueAtTime(0, ctx.currentTime);
  state.gain.connect(musicBus);
  Promise.resolve(load(musicFile(track))).then((buffer) => {
    if (!buffer || music !== state) return;
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    [node.loopStart, node.loopEnd] = loopOf(buffer, track);
    node.connect(state.gain);
    node.start(0, node.loopStart);
    state.node = node;
    state.gain.gain.setValueAtTime(0, ctx.currentTime);
    state.gain.gain.linearRampToValueAtTime(MUSIC.volume, ctx.currentTime + MUSIC.fade);
  });
}
/** Turns the music down for `ms` (a jingle, the test ad) and brings it back. */
export function duck(ms) {
  if (!ctx || !musicBus) return;
  const g = musicBus.gain, now = ctx.currentTime;
  g.cancelScheduledValues(now);
  g.setValueAtTime(g.value, now);
  g.linearRampToValueAtTime(MUSIC.duck, now + 0.15);
  g.setValueAtTime(MUSIC.duck, now + ms / 1000);
  g.linearRampToValueAtTime(1, now + ms / 1000 + 0.8);
}

/** For checks: is the context running, how many sounds are decoded, is music playing. */
export function audioState() {
  const sounds = new Set(Object.keys(SOUNDS).map((event) => fileOf(event)));
  return {
    state: ctx ? ctx.state : 'none',
    loaded: [...buffers.entries()].filter(([file, b]) => sounds.has(file) && b && !(b instanceof Promise)).length,
    wanted: Object.keys(SOUNDS).length,
    tracks: MUSIC.files.length,
    // What the music does now: the place, the track that plays (or is being fetched), how loud.
    music: { place, track: music ? MUSIC.files[music.index].id : null, sounding: Boolean(music?.node), volume: music ? +music.gain.gain.value.toFixed(3) : 0, bus: musicBus ? +musicBus.gain.value.toFixed(2) : 1, loop: music?.node ? [+music.node.loopStart.toFixed(4), +music.node.loopEnd.toFixed(4), +music.node.buffer.duration.toFixed(4)] : null },
  };
}
