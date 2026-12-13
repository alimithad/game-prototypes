// The player's saved game: coins, lives, progress, profile, statistics. Kept in localStorage
// (concept 8.6-7). Everything that changes the save goes through this file.
import { START_COINS, MAX_LIVES, LIFE_MS, INTRO_LEVELS } from './config.js';

/** The name of a player who has not written one; shown in the chosen language (strings.js, `profile.player`). */
export const DEFAULT_NAME = 'Player';

let key = 'loopspool.v1';
let data = null;
const listeners = new Set();

function fresh() {
  return {
    coins: START_COINS,
    lives: MAX_LIVES,
    lifeAt: 0, // when the life that is filling up started to fill
    unlimitedUntil: 0,
    done: {}, // level id -> times won
    introDone: false, // the first five levels were played through (D072)
    seen: {}, // feature intros and hints already shown
    inventory: { undo: 0, shuffle: 0, extra: 0 }, // boosters from shop bundles
    noAds: false,
    sound: true,
    haptics: true, // D100
    music: true, // D102; the tracks are in sounds.js (D105)
    language: 'en', // D102: a code from the list in strings.js
    soundPick: {}, // sound event -> index of the chosen candidate
    musicPick: {}, // place (menu, game) -> index of the chosen music candidate (D105)
    profile: { name: DEFAULT_NAME, avatar: 1, frame: 1, joined: Date.now() },
    stats: { streak: 0, bestStreak: 0, firstTry: 0, weeks: {}, days: {} },
    tried: {}, // level id -> attempts that ended without a win, before its first win
    ads: { day: '', coins: 0, lives: 0 }, // test ads watched on that day (D125)
  };
}

/** Loads the save. `scope` separates the saves of two versions served from one origin. */
export function openStore(scope) {
  key = scope ? `loopspool.${scope}.v1` : 'loopspool.v1';
  data = fresh();
  try {
    const text = localStorage.getItem(key);
    if (text) {
      const saved = JSON.parse(text);
      data = { ...data, ...saved, musicPick: { ...data.musicPick, ...saved.musicPick }, inventory: { ...data.inventory, ...saved.inventory }, profile: { ...data.profile, ...saved.profile }, stats: { ...data.stats, ...saved.stats } };
    }
  } catch { /* a broken or blocked save starts fresh */ }
  return data;
}
export function save() {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* private mode: play without saving */ }
  for (const fn of listeners) fn(data);
}
export const store = () => data;
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function resetStore() { data = fresh(); save(); }

// ---- coins
export function addCoins(n) { data.coins += n; save(); }
export function spendCoins(n) {
  if (data.coins < n) return false;
  data.coins -= n; save();
  return true;
}

// ---- lives
export function unlimitedLeft(now = Date.now()) { return Math.max(0, data.unlimitedUntil - now); }
/** Brings the life count up to date and returns { lives, next } where next is ms to the next life. */
export function lives(now = Date.now()) {
  if (data.lives >= MAX_LIVES) { data.lifeAt = 0; return { lives: MAX_LIVES, next: 0 }; }
  if (!data.lifeAt) data.lifeAt = now;
  const gained = Math.floor((now - data.lifeAt) / LIFE_MS);
  if (gained > 0) {
    data.lives = Math.min(MAX_LIVES, data.lives + gained);
    data.lifeAt = data.lives >= MAX_LIVES ? 0 : data.lifeAt + gained * LIFE_MS;
    save();
  }
  return { lives: data.lives, next: data.lives >= MAX_LIVES ? 0 : LIFE_MS - (now - data.lifeAt) };
}
export function canPlay(now = Date.now()) { return unlimitedLeft(now) > 0 || lives(now).lives > 0; }
export function loseLife(now = Date.now()) {
  if (unlimitedLeft(now) > 0) return;
  const current = lives(now).lives;
  if (current <= 0) return;
  if (current >= MAX_LIVES) data.lifeAt = now;
  data.lives = current - 1;
  save();
}
export function refillLives() { data.lives = MAX_LIVES; data.lifeAt = 0; save(); }
/**
 * Lives that do not come from the clock (watching an ad, D098). The life that is filling up
 * keeps its time. Returns how many were added: none when the lives are full or unlimited.
 */
export function addLives(n = 1, now = Date.now()) {
  if (unlimitedLeft(now) > 0) return 0;
  const current = lives(now).lives;
  const next = Math.min(MAX_LIVES, current + n);
  if (next === current) return 0;
  data.lives = next;
  if (next >= MAX_LIVES) data.lifeAt = 0;
  save();
  return next - current;
}
export function addUnlimited(hours, now = Date.now()) {
  data.unlimitedUntil = Math.max(data.unlimitedUntil, now) + hours * 3600 * 1000;
  save();
}

// ---- progress
export const isDone = (id) => Boolean(data.done[id]);
export const doneCount = () => Object.keys(data.done).length;
/** Every level is won (the user: the player stays on Home after the last one). */
export function allDone(total) {
  for (let id = 1; id <= total; id++) if (!data.done[id]) return false;
  return true;
}
/** The level the player is on: the first one not won yet. */
export function currentLevel(total) {
  for (let id = 1; id <= total; id++) if (!data.done[id]) return id;
  return total;
}
const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
const weekKey = (t) => { const d = new Date(t); const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(monday.getTime()); };
/** Records a win. Returns true when it was the first win of this level. */
export function recordWin(id, now = Date.now()) {
  const first = !data.done[id];
  data.done[id] = (data.done[id] ?? 0) + 1;
  const s = data.stats;
  s.streak += 1;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  if (first && !data.tried[id]) s.firstTry += 1;
  s.weeks[weekKey(now)] = (s.weeks[weekKey(now)] ?? 0) + 1;
  s.days[dayKey(now)] = (s.days[dayKey(now)] ?? 0) + 1;
  let all = true;
  for (let n = 1; n <= INTRO_LEVELS; n++) if (!data.done[n]) all = false;
  if (all) data.introDone = true;
  save();
  return first;
}
/** Records an attempt that ended without a win. */
export function recordLoss(id) {
  data.stats.streak = 0;
  if (!data.done[id]) data.tried[id] = (data.tried[id] ?? 0) + 1;
  save();
}
export function statValues() {
  const s = data.stats;
  const max = (o) => Object.values(o).reduce((a, b) => Math.max(a, b), 0);
  return { streak: s.streak, bestStreak: s.bestStreak, firstTry: s.firstTry, levels: doneCount(), week: max(s.weeks), day: max(s.days) };
}

// ---- boosters from the shop
export function addBoosters(n) { for (const k of Object.keys(data.inventory)) data.inventory[k] += n; save(); }
/** Uses of one booster, bought in a level (D112). */
export function addBooster(kind, n) { data.inventory[kind] += n; save(); }
export function takeBooster(kind) {
  if (data.inventory[kind] <= 0) return false;
  data.inventory[kind] -= 1; save();
  return true;
}

export function markSeen(what) { data.seen[what] = true; save(); }

// ---- test ads of the day (D125)
/** How many test ads of this kind ('coins' in the shop, 'lives' on the lives page) were watched today. */
export function adsToday(kind, now = Date.now()) { const a = data.ads; return a && a.day === dayKey(now) ? a[kind] ?? 0 : 0; }
export function countAd(kind, now = Date.now()) {
  const day = dayKey(now);
  if (!data.ads || data.ads.day !== day) data.ads = { day, coins: 0, lives: 0 };
  data.ads[kind] = (data.ads[kind] ?? 0) + 1;
  save();
}
/** Time to the next midnight of the device: when the ads of the day come back. */
export function untilTomorrow(now = Date.now()) {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime() - now;
}
export function setProfile(patch) { Object.assign(data.profile, patch); save(); }
export function setSound(on) { data.sound = on; save(); }
export function setHaptics(on) { data.haptics = on; save(); }
export function setMusic(on) { data.music = on; save(); }
export function setLanguage(code) { data.language = code; save(); }
export function finishIntro() { data.introDone = true; save(); }
