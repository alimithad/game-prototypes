// Game flow: loading, home, the level screen, shop, settings and all the panels.

import { Board } from './board.js';
import { loadAssets, assetUrl } from './assets.js';
import { START_LIVES, EXTRA_LIVES, hint as hintLine, buildModel } from './rules.js';
import { drawStill } from './render.js';
import { LANGUAGES as LANGUAGE_LIST, STRINGS, TIP_IDS } from './strings.js';
import { initAudio, play, syncMusic, duck, audioState } from './audio.js';
import { initHaptics, syncHaptics, confirmHaptics } from './haptics.js';

/** Coins for winning a level: more on hard and super hard levels (the user, 13 December 2026; was 100 on every level). */
const REWARD_WIN = { plain: 20, hard: 60, 'super-hard': 100 };
const rewardFor = (n) => REWARD_WIN[tierOf(n) ?? 'plain'];
const REWARD_FAIL = 0; // the user, 13 December 2026 (was 20); with nothing to give, the Level Failed panel shows no reward
/**
 * What Play on costs in the fail panel: 900 coins, and 1000 more with every Play on in the same level (900, 1900,
 * 2900...); a new start of the level brings it back to 900 (the user, 13 December 2026).
 */
const PLAY_ON = { first: 900, step: 1000 };
let playOns = 0; // Play ons bought in this run of the level
const playOnCost = () => PLAY_ON.first + PLAY_ON.step * playOns;
const START_COINS = 1000; // the user, 13 December 2026 (was 400)
const PACK = 1; // boosters come one at a time: free when unlocked, later for coins (the user, 13 December 2026; was three)
const STORE_KEY = 'tangleflow.v2';

/**
 * The four boosters in the order of the tray, with the level that unlocks each. Freeze took the place of
 * Hint on 13 December 2026 (the user: "hint booster'ı yerine freeze ekleyelim. 10 sn donsun timer").
 */
const BOOSTERS = {
  freeze: { unlock: 3, price: 300 },
  scissors: { unlock: 5, price: 400 }, // prices: the user, 13 December 2026 (scissors and extra life were 900)
  life: { unlock: 7, price: 500 },
  ghost: { unlock: 9, price: 900 },
};
const KINDS = Object.keys(BOOSTERS);
/** Seconds the timer stands still for one Freeze; another Freeze while frozen adds as much again. */
const FREEZE = 10;

/**
 * The special features. Each is shown as a "New Item Unlocked!" screen on the first level that has it
 * (found in levels.json, so it follows the level order). `has` tells whether a level uses the feature,
 * `art` is the picture of the item, put together from the game's own pieces.
 */
const piece = (name, cls) => `<img class="${cls}" src="${heldUrl(name)}" alt="">`;
const NEW_ITEMS = [
  {
    id: 'lock',
    text: 'tip.lock',
    has: (level) => level.lines.some((l) => l.lock),
    art: () => `<div class="ni-pair">${piece('tube-2', 'ni-tube')}<div class="ni-ball">${piece('ball-0', 'ball')}${piece('lock-gold', 'badge')}</div><div class="ni-ball">${piece('ball-6', 'ball')}${piece('key-gold', 'badge')}</div></div>`,
  },
  {
    id: 'spike',
    text: 'tip.spike',
    has: (level) => level.lines.some((l) => l.spike),
    art: () => `<div class="ni-ball solo">${piece('spike', 'spike')}${piece('ball-4', 'ball')}</div>`,
  },
  {
    id: 'bolt',
    text: 'tip.bolt',
    has: (level) => (level.pegs ?? []).length > 0,
    art: () => `<div class="ni-ball solo">${piece('peg-3', 'bolt')}</div>`,
  },
  {
    id: 'ice',
    text: 'tip.ice',
    has: (level) => level.lines.some((l) => l.ice),
    art: () => `<div class="ni-ball solo">${piece('ice-back', 'ice-back')}${piece('ball-3', 'ball')}${piece('ice-front', 'ice-front')}</div>`,
  },
  {
    id: 'count',
    text: 'tip.count',
    has: (level) => level.lines.some((l) => l.count),
    art: () => `<div class="ni-ball solo">${piece('bomb', 'bomb')}${piece('fuse-flame', 'flame')}<b>4</b></div>`,
  },
];

/**
 * A level ends with its finished picture when there is one (an image made in ChatGPT,
 * assets/picture-<level>.webp; the list is read from assets/list.json). REVEAL is the way it comes in:
 * 1 pop, 2 drop, 3 flip, 4 the drawing turns into the picture, 5 rise and shine.
 * ?reveal=N tries another way without changing this number.
 */
const PICTURES = new Set();

/**
 * Pictures held in memory, by name. A new <img> normally asks the server again (a browser that may
 * not keep a file fetches it for every picture element), so on a phone with a slow or lost
 * connection a booster's sprite, a window's picture or a level's finished picture came late or not
 * at all. Every picture is fetched once while the game loads (a level's finished picture when the
 * level before it starts) and is shown from memory from then on.
 */
const HELD = new Map();
const WARM = []; // the pictures fetched while loading, kept alive
const LOST = new Set(); // asked for and not received
/** The double-click build (tools/build-standalone.js) may not fetch from the disk: its pictures are shown straight from their files. */
const STANDALONE = Boolean(window.TANGLE_STANDALONE);
const holdFile = (name) =>
  new Promise((resolve) => {
    const im = new Image();
    im.onload = () => {
      HELD.set(name, assetUrl(name));
      LOST.delete(name);
      WARM.push(im);
      resolve(true);
    };
    im.onerror = () => {
      LOST.add(name);
      resolve(false);
    };
    im.src = assetUrl(name);
  });
const hold = (name) =>
  HELD.has(name)
    ? Promise.resolve(true)
    : STANDALONE
    ? holdFile(name)
    : fetch(assetUrl(name))
        .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(`missing image: ${name}`))))
        .then((blob) => {
          if (!HELD.has(name)) HELD.set(name, URL.createObjectURL(blob));
          LOST.delete(name);
          return true;
        })
        .catch(() => {
          LOST.add(name);
          return false;
        });
const heldUrl = (name) => HELD.get(name) ?? assetUrl(name);
/** A level ends with its finished picture when it has one and the picture could be fetched; otherwise with the trophy. */
const endsWithPicture = (n) => PICTURES.has(n) && !LOST.has(`picture-${n}`);
const REVEAL = 4;

/** Levels ending in 4 are hard (from 14), levels ending in 9 are super hard (from 19). */
const tierOf = (n) => (n >= 19 && n % 10 === 9 ? 'super-hard' : n >= 14 && n % 10 === 4 ? 'hard' : null);

/** The level on which each tutorial shows. To move a tutorial to another level, change its number. */
const TUTORIALS = { zoom: 4 }; // the first level with no other tutorial (the user, 13 December 2026; was 24)

/** Seven days of gifts; the pictures are the coin packs, the boosters and the chest. */
const GIFTS = [
  { coins: 100, art: 'pack-1' },
  { booster: 'freeze' },
  { coins: 200, art: 'pack-2' },
  { booster: 'scissors' },
  { booster: 'life' },
  { booster: 'ghost' },
  { coins: 500, art: 'chest' },
];

/** The shop. Prices are for show: nothing is charged, a tap simply gives the content. */
const BUNDLES = [
  { id: 'noads', art: 'tv-coins', coins: 2000, each: 3, price: '$9.99', noAds: true },
  { id: 'small', art: 'coins-small', coins: 1000, each: 1, price: '$3.99' },
  { id: 'medium', art: 'chest', coins: 10000, each: 2, price: '$19.99' },
  { id: 'large', art: 'chests', coins: 16000, each: 4, price: '$29.99' },
];
const COIN_PACKS = [
  [1000, '$1.99'],
  [5000, '$8.99'],
  [10000, '$16.99'],
  [25000, '$39.99'],
  [50000, '$69.99'],
  [100000, '$99.99'],
];
const REMOVE_ADS_PRICE = '$4.99';
/** Where the Feedback row of the settings writes to, and the two pages of small print (placeholders for now). */
const FEEDBACK_MAIL = 'feedback@example.com';
const DOCS = {
  privacy: { title: 'privacy', text: ['doc.placeholder', 'doc.privacy', 'doc.note'] },
  terms: { title: 'terms', text: ['doc.placeholder', 'doc.terms', 'doc.note'] },
};
const LANGUAGES = LANGUAGE_LIST.map(([name]) => name);
const TOGGLES = [
  ['sound', 'icon-sound'],
  ['haptics', 'icon-haptics'],
  ['music', 'icon-music'],
];

const $ = (id) => document.getElementById(id);
const img = (name, cls = '') => `<img class="${cls}" src="${heldUrl(name)}" alt="">`;
const fmt = (n) => n.toLocaleString('en-US');

// ---- saved progress --------------------------------------------------------------------------

const defaults = {
  level: 1,
  coins: START_COINS,
  boosters: { freeze: 0, scissors: 0, life: 0, ghost: 0 },
  unlocked: [],
  settings: { sound: true, haptics: true, music: true, language: 'English' },
  gift: { day: 0, last: '' },
  noAds: false,
  seen: [], // tutorials the player has been through
};
function load() {
  const d = structuredClone(defaults);
  // ?reset forgets the saved progress (level, coins, boosters, tutorials seen, settings) and takes
  // itself out of the address, so that reloading the page does not reset again.
  const url = new URL(location.href);
  if (url.searchParams.has('reset')) {
    try {
      localStorage.removeItem(STORE_KEY);
    } catch {
      // Nothing was kept anyway.
    }
    url.searchParams.delete('reset');
    history.replaceState(null, '', url);
    return d;
  }
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved) return d;
    // Saved before Freeze replaced Hint: the hints become freezes, an unlocked Hint an unlocked Freeze.
    if (saved.boosters && 'hint' in saved.boosters) {
      saved.boosters.freeze = (saved.boosters.freeze ?? 0) + saved.boosters.hint;
      delete saved.boosters.hint;
    }
    if (Array.isArray(saved.unlocked)) saved.unlocked = [...new Set(saved.unlocked.map((k) => (k === 'hint' ? 'freeze' : k)))];
    return { ...d, ...saved, boosters: { ...d.boosters, ...saved.boosters }, settings: { ...d.settings, ...saved.settings }, gift: { ...d.gift, ...saved.gift } };
  } catch {
    return d;
  }
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(progress));
  } catch {
    // Private browsing: the game still works, progress just is not kept.
  }
}
const progress = load();

// ---- language --------------------------------------------------------------------------------

const langCode = () => LANGUAGE_LIST.find(([name]) => name === progress.settings.language)?.[1] ?? 'en';

/** The text with this id in the chosen language (English where a language lacks it); {n} is filled in. */
function t(id, vars = {}) {
  let text = STRINGS[langCode()]?.[id] ?? STRINGS.en[id] ?? id;
  for (const [key, value] of Object.entries(vars)) text = text.replaceAll(`{${key}}`, value);
  return text;
}

/**
 * Writes the tutorial text under the board. The board ends above the text (--tip is the room the
 * text takes at the bottom of the stage), so a level that fills the stage does not run into it.
 */
function setTip(text) {
  $('tip').textContent = text;
  layoutTip();
}
function layoutTip() {
  const tip = $('tip');
  const stage = tip.parentElement;
  // A third of a text line is left free between the board and the text.
  const room = tip.textContent && tip.offsetHeight ? stage.clientHeight - tip.offsetTop + parseFloat(getComputedStyle(tip).fontSize) * 0.35 : 0;
  const value = `${Math.ceil(room)}px`;
  if (stage.style.getPropertyValue('--tip') === value) return;
  stage.style.setProperty('--tip', value);
  // Told at once: when the room goes away and comes back within one frame (a level with a text
  // after another one), the canvas ends at its old size and its own observer stays silent.
  board.resize();
}

/** A tip of the level file (written in English there) in the chosen language. */
const tipText = (text) => (text && TIP_IDS[text] ? t(TIP_IDS[text]) : (text ?? ''));

/**
 * One line of words that has to stay inside its box (a title tab, a button): the font shrinks until
 * it does. `room` is the box and `share` the part of its width the words may take; with `beside`
 * the words share the box with other things in a row (an icon, a number), which are counted too.
 */
function fit(el, room, share, beside = false) {
  el.style.fontSize = '';
  const base = parseFloat(getComputedStyle(el).fontSize);
  const box = getComputedStyle(room);
  const width = (room.clientWidth - parseFloat(box.paddingLeft) - parseFloat(box.paddingRight)) * share;
  if (width <= 0) return;
  const used = () => {
    // Layout widths, not what is on screen: a panel that is still popping open is drawn smaller.
    if (!beside) return el.offsetWidth;
    const parts = [...room.children].filter((c) => getComputedStyle(c).position !== 'absolute');
    return parts.reduce((sum, c) => sum + c.offsetWidth, 0) + (parseFloat(box.columnGap) || 0) * (parts.length - 1);
  };
  const over = () => (beside === 'overflow' ? room.scrollWidth > room.clientWidth + 1 : used() > width);
  for (let k = 0.96; k >= 0.5 && over(); k -= 0.04) el.style.fontSize = `${base * k}px`;
}

/** Fits every one-line text that is on screen now. */
function fitTexts() {
  const all = (selector, room, share, beside) => {
    for (const el of document.querySelectorAll(selector)) if (el.offsetParent) fit(el, el.closest(room), share, beside);
  };
  all('.panel-title span', '.panel-title', 0.84);
  all('.panel-actions .btn > span', '.btn', 0.84);
  all('.banner span', '.banner', 0.86, true);
  all('.play span', '.play', 0.72);
  all('.menu-btn span', '.menu-btn', 0.86, true);
  all('.level-tab [data-t]', '.level-tab', 0.82, true);
  all('.page-title', '.top', 0.32);
  all('.price span', '.price', 0.8);
  all('.headline', '.panel-body', 1);
  all('.row > span', '.row', 1, 'overflow');
  all('.hard-banner span', '.band', 0.9);
  all('.noads h3, .bundle h3', 'div', 1, 'overflow');
}
window.addEventListener('resize', () => requestAnimationFrame(fitTexts));

/** Puts the chosen language into the texts that are part of the page itself. */
function applyLanguage() {
  document.documentElement.lang = langCode();
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  // Texts with a line break in them.
  for (const el of document.querySelectorAll('[data-th]')) el.innerHTML = t(el.dataset.th);
  requestAnimationFrame(fitTexts);
}
applyLanguage();

// ---- loading ---------------------------------------------------------------------------------

/** Fetches every picture once so that no screen shows up half empty; the bar follows along. */
async function preload() {
  const all = await fetch('assets/list.json').then((r) => r.json());
  // The finished pictures of the levels are many and large: each is fetched when its level starts.
  for (const file of all) {
    const level = /^picture-(\d+)\./.exec(file);
    if (level) PICTURES.add(Number(level[1]));
  }
  const files = all.filter((file) => !file.startsWith('picture-'));
  let done = 0;
  const tick = () => {
    done++;
    $('barFill').style.width = `${(done / files.length) * 14.56}em`;
  };
  // Each file is fetched as a picture, which also readies it for the style sheet (the pictures are
  // kept, so that the browser does not drop them), and held in memory for the game's own <img>s.
  const one = (file) =>
    Promise.all([
      new Promise((resolve) => {
        const im = new Image();
        im.onload = im.onerror = resolve;
        im.src = `assets/${file}`;
        WARM.push(im);
      }),
      file.endsWith('.webp') ? hold(file.slice(0, -5)) : null,
    ]).then(tick);
  await Promise.all([...files.map(one), loadAssets(), document.fonts.load('700 1em Fredoka'), new Promise((r) => setTimeout(r, 900))]);
}

const [{ levels }] = await Promise.all([fetch('levels.json').then((r) => r.json()), preload()]);

// ---- screens ---------------------------------------------------------------------------------

let current = 'loading';
let shopBack = 'home';
let afterShop = null; // what to reopen when the shop closes (the out-of-lives panel)

function show(id) {
  for (const v of document.querySelectorAll('.view')) v.hidden = v.id !== id;
  current = id;
  fitTexts();
}

function renderCoins(bump = false) {
  for (const pill of document.querySelectorAll('.coins')) {
    pill.querySelector('b').textContent = progress.coins >= 100000 ? `${Math.floor(progress.coins / 1000)}K` : fmt(progress.coins);
    pill.classList.toggle('long', progress.coins >= 1000);
    if (!bump) continue;
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
  }
}

function goHome() {
  hidePanel();
  $('newItem').hidden = true;
  bannerRun++;
  $('hardBanner').hidden = true;
  board.cancelPick();
  stopZoomDemo();
  $('homeLevel').textContent = progress.level;
  // After the last level the game stays on the home screen with a short note instead of the level number.
  const done = allDone();
  $('allDone').hidden = !done;
  for (const el of document.querySelectorAll('#home .level-tab, #home .level-cord')) el.hidden = done;
  renderCoins();
  show('home');
}

/** Every level has been won (the user, 13 December 2026: "50 level bitince ana sayfada kalsın en son"). */
const allDone = () => progress.level > levels.length;

/** PLAY after the last level: the note on the home screen gives a little bump instead of opening a level. */
function nudgeAllDone() {
  const note = $('allDone');
  note.classList.remove('bump');
  void note.offsetWidth;
  note.classList.add('bump');
}

let shownLives = START_LIVES;
/** Lines cleared in a row, and the semitones the clear sound climbs with them. */
let streak = 0;
const CLEAR_STEPS = [0, 2, 4, 7, 9, 12, 14, 16];

const board = new Board($('board'), {
  onChange: (state) => {
    renderLives(state.lives);
    placeHand();
  },
  onHit: (lives, cost, why) => {
    // A repeated collision costs nothing: the ball bumps, but the screen does not shake.
    if (!cost) {
      play('bump');
      return;
    }
    streak = 0;
    play(why === 'bomb' ? 'boom' : cost > 1 ? 'spike' : 'hit');
    const stage = document.querySelector('.stage');
    stage.classList.remove('shake');
    void stage.offsetWidth;
    stage.classList.add('shake');
  },
  onLaunch: () => play('tap', { rate: 0.96 + Math.random() * 0.08 }),
  // Every line cleared without a costly collision in between rings a step higher.
  onGone: (i, anim) => {
    if (anim.type === 'cut') return;
    play('clear', { rate: 2 ** (CLEAR_STEPS[Math.min(streak, CLEAR_STEPS.length - 1)] / 12), gap: 50 });
    streak++;
  },
  onRefuse: (type) => play(type),
  onOpen: (kind) => play(kind, { delay: 60 }),
  onWin: () => win(),
  onOutOfLives: () => outOfLives(),
  onView: () => placeHand(),
  onTouch: () => touchDuringZoomDemo(),
  onZoom: () => {
    if (zoomLesson && !zoomDemo && board.zoom > 1.1) finishZoomLesson();
  },
  onPick: (mode, line, run) => {
    progress.boosters[mode]--;
    save();
    renderBoosters();
    if (mode === 'ghost') flyGhost(run);
    else flyScissors(line, run);
  },
});

// ---- top bar and tray of the level screen ----------------------------------------------------

let heartsInFlight = 0;
const HEART_SIZE = 1.75; // em, the width of a heart in the top bar (style.css)
const HEART_STEP = 0.7; // em from one overlapping heart to the next, when there is room for it
const HEART_GAP = 0.4; // em kept free on either side of the row

function renderLives(lives) {
  // Hearts of an Extra Life that are still flying up are not in the row yet.
  lives = Math.max(0, lives - heartsInFlight);
  const hearts = $('hearts');
  const slots = Math.max(START_LIVES, lives);
  while (hearts.children.length < slots) hearts.append(new Image());
  while (hearts.children.length > slots) hearts.lastChild.remove();
  hearts.classList.toggle('stack', slots > START_LIVES);
  [...hearts.children].forEach((el, i) => {
    const lost = i >= lives;
    const src = heldUrl(lost ? 'heart-empty' : 'heart');
    if (el.src !== src) el.src = src;
    el.classList.toggle('break', lost && lives < shownLives && i === lives);
  });
  shownLives = lives;
  layoutHearts();
}

/**
 * The hearts stand in the middle of the room between the coins and the gear. Up to three lives are
 * shown the usual way; more than three overlap like a fanned deck (the user, 12 December 2026),
 * and the more there are, the closer they sit, so the row never reaches the coins or the gear.
 */
function layoutHearts() {
  const hearts = $('hearts');
  const bar = hearts.parentElement.getBoundingClientRect();
  if (!bar.width) return;
  const from = hearts.parentElement.querySelector('.coins').getBoundingClientRect().right - bar.left;
  const to = hearts.parentElement.querySelector('.gear').getBoundingClientRect().left - bar.left;
  hearts.style.left = `${(from + to) / 2}px`;
  if (!hearts.classList.contains('stack')) {
    hearts.style.removeProperty('--step');
    return;
  }
  const em = parseFloat(getComputedStyle(hearts).fontSize);
  const room = to - from - HEART_GAP * 2 * em;
  const step = Math.min(HEART_STEP * em, (room - HEART_SIZE * em) / (hearts.children.length - 1));
  hearts.style.setProperty('--step', `${step}px`);
}

// ---- boosters on their way -------------------------------------------------------------------
// The user, 12 December 2026: the scissors go to the line and cut it, the three hearts of an Extra
// Life fly up to the lives, the ghost flies to the middle of the screen and then leaves. The
// sprites are ChatGPT images (art/raw/s13-booster-fx.png; the heart is the one of the top bar)
// moved over the screen on the #fx layer. Times in milliseconds.
const FLY = {
  freeze: { go: 560, size: 3 },
  scissors: { go: 420, snip: 220, leave: 260, size: 5 },
  ghost: { go: 520, stay: 560, leave: 480, size: 9 },
  heart: { go: 560, gap: 140 },
};
let fxRun = 0; // goes up with every level, so that a sprite of the level before does nothing more

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Runs an animation to its end. The timer is there for a page that is not being painted, where animations stand still. */
const tween = (el, frames, ms, easing = 'ease-out') =>
  Promise.race([el.animate(frames, { duration: ms, easing, fill: 'forwards' }).finished.catch(() => {}), wait(ms + 250)]);
/** A point of the page in the coordinates of the #fx layer. */
function fxPoint(x, y) {
  const box = $('fx').getBoundingClientRect();
  return [x - box.left, y - box.top];
}
function fxCentre(el) {
  const box = el.getBoundingClientRect();
  return fxPoint(box.left + box.width / 2, box.top + box.height / 2);
}
/** A sprite on the #fx layer; (ax, ay) is the point of the picture that `pose` puts on a point of the layer. */
function sprite(name, css, ax = 50, ay = 50) {
  const el = new Image();
  el.src = heldUrl(name);
  Object.assign(el.style, css);
  $('fx').append(el);
  const pose = ([x, y], scale = 1, turn = 0, opacity = 1) => ({ transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${scale}) translate(-${ax}%, -${ay}%)`, opacity });
  return { el, pose };
}
function clearFx() {
  fxRun++;
  heartsInFlight = 0;
  $('fx').replaceChildren();
}
const boosterButton = (kind) => document.querySelector(`.booster[data-booster="${kind}"]`);

/** Scissors: open, they fly from their button to the middle of the line, turn across it and snip. */
async function flyScissors(line, run) {
  const from = fxCentre(boosterButton('scissors'));
  const middle = board.lineMiddle(line);
  const to = fxPoint(middle.x, middle.y);
  // The blades point up in the picture; turned by the line's direction they stand across the line.
  // Of the two ways to stand across it, the one that leaves the scissors more upright.
  let turn = (middle.angle * 180) / Math.PI;
  if (turn > 90) turn -= 180;
  if (turn < -90) turn += 180;
  const height = `${FLY.scissors.size}em`;
  // The line goes between the blades, a little above the screw.
  const s = sprite('scissors-open', { height }, 50, 30);
  await tween(s.el, [s.pose(from, 0.4, 0, 0.6), s.pose(to, 1, turn)], FLY.scissors.go, 'cubic-bezier(0.3, 0.8, 0.3, 1)');
  s.el.src = heldUrl('scissors-closed');
  play('cut');
  run();
  await tween(s.el, [s.pose(to, 1, turn), s.pose(to, 0.88, turn), s.pose(to, 1, turn)], FLY.scissors.snip);
  await tween(s.el, [s.pose(to, 1, turn), s.pose(to, 0.8, turn, 0)], FLY.scissors.leave, 'ease-in');
  s.el.remove();
}

/** Ghost Line: the ghost flies from its button to the middle of the board, three lines of the colour go, and it floats off. */
async function flyGhost(run) {
  const from = fxCentre(boosterButton('ghost'));
  const to = fxCentre($('board'));
  const em = parseFloat(getComputedStyle($('fx')).fontSize);
  const s = sprite('ghost', { width: `${FLY.ghost.size}em` });
  await tween(s.el, [s.pose(from, 0.2, -14, 0.4), s.pose(to, 1, 0)], FLY.ghost.go, 'cubic-bezier(0.2, 0.9, 0.3, 1.15)');
  play('ghost');
  run();
  const up = [to[0], to[1] - 0.6 * em];
  await tween(s.el, [s.pose(to), s.pose(up, 1.05, 4), s.pose(to)], FLY.ghost.stay, 'ease-in-out');
  await tween(s.el, [s.pose(to), s.pose([to[0] + 5 * em, to[1] - 9 * em], 0.6, 12, 0)], FLY.ghost.leave, 'ease-in');
  s.el.remove();
}

/** Freeze: a snowflake flies from its button to the timer, spinning, and the timer freezes as it lands. */
async function flySnowflake(run) {
  const go = fxRun;
  const from = fxCentre(boosterButton('freeze'));
  const to = fxCentre($('timer'));
  const s = sprite('snowflake', { width: `${FLY.freeze.size}em` });
  await tween(s.el, [s.pose(from, 0.6, 0, 0.7), s.pose(to, 0.7, 300)], FLY.freeze.go, 'cubic-bezier(0.3, 0.7, 0.4, 1)');
  s.el.remove();
  if (go !== fxRun) return;
  run();
  $('timer').animate([{ transform: 'translateX(-50%) scale(1.18)' }, { transform: 'translateX(-50%) scale(1)' }], { duration: 260, easing: 'ease-out' });
}

/** Extra Life: the hearts fly from the button to the lives, one after the other; each joins the row as it lands. */
function flyHearts(n) {
  const run = fxRun;
  const from = fxCentre(boosterButton('life'));
  for (let i = 0; i < n; i++) {
    setTimeout(async () => {
      if (run !== fxRun) return;
      const row = $('hearts').getBoundingClientRect();
      const to = fxPoint(row.right, row.top + row.height / 2);
      const side = [(from[0] + to[0]) / 2 + (i - (n - 1) / 2) * 40, (from[1] + to[1]) / 2];
      const s = sprite('heart', { width: `${HEART_SIZE}em` });
      await tween(s.el, [s.pose(from, 0.6, 0, 0.7), { ...s.pose(side, 1.5), offset: 0.5 }, s.pose(to, 1)], FLY.heart.go, 'ease-in-out');
      s.el.remove();
      if (run !== fxRun) return;
      heartsInFlight = Math.max(0, heartsInFlight - 1);
      renderLives(board.state.lives);
      $('hearts').lastElementChild?.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
    }, i * FLY.heart.gap);
  }
}

const isUnlocked = (kind) => progress.unlocked.includes(kind);

function renderBoosters() {
  for (const btn of document.querySelectorAll('.booster')) {
    const kind = btn.dataset.booster;
    const count = progress.boosters[kind];
    btn.querySelector('i').textContent = count > 0 ? count : '+';
    btn.classList.toggle('locked', !isUnlocked(kind));
    btn.classList.toggle('armed', board.pickMode === kind);
  }
}

/** The pointing hand of the first level: it sits on a ball of a line that can be cleared. */
function placeHand() {
  const hand = $('hand');
  const ring = $('ring');
  const i = progress.level === 1 && board.model && !board.locked ? hintLine(board.model, board.state) : -1;
  hand.hidden = ring.hidden = i < 0;
  if (i < 0) return;
  const ends = board.model.lines[i].ends;
  const [x, y] = board.toCanvas(ends[0][1] > ends[1][1] ? ends[0] : ends[1]);
  // Zoomed in, the ball may have slid out of view: the hand does not follow it over the bars.
  if (x < 0 || y < 0 || x > board.view.w || y > board.view.h) return void (hand.hidden = ring.hidden = true);
  hand.style.left = `calc(${x}px - 0.7em)`;
  hand.style.top = `calc(${y}px - 0.2em)`;
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
}
// ---- zoom tutorial ---------------------------------------------------------------------------
// On its level (TUTORIALS.zoom) a hand shows the pinch on the board itself and the board zooms
// with it, until the player touches the board. The tip stays until the player has zoomed.

const ZOOM_DEMO = { wait: 0, cycle: 3.5, into: 1.7 }; // seconds before the hand (none: it starts as the level opens), seconds per round, how far it zooms
/** Fingertips of the two hand images in em, measured from the point the pinch is made on. */
const PINCH = { closed: { index: [0.43, -0.64], thumb: [0.3, 0.48] }, open: { index: [-0.07, -2.12], thumb: [-0.56, 2.12] } };

let zoomLesson = false; // this level teaches zooming and the player has not zoomed yet
let zoomDemo = null; // { start } while the hand is playing
let zoomRun = 0;

const between = (a, b, v) => Math.max(0, Math.min(1, (v - a) / (b - a)));
const smoothStep = (t) => t * t * (3 - 2 * t);
const zoomFocus = () => [board.view.w * 0.5, board.view.h * 0.46];

/** The hand, its two touch marks and the board at `sec` seconds into one round of the demo. */
function poseZoomDemo(sec) {
  const spread = smoothStep(between(0.5, 1.4, sec)) - smoothStep(between(2.0, 2.9, sec));
  const shown = between(0, 0.35, sec) - between(2.9, 3.2, sec);
  const open = between(0.42, 0.58, spread);
  const [x, y] = zoomFocus();
  const pinch = $('pinch');
  pinch.style.left = `${x}px`;
  pinch.style.top = `${y}px`;
  pinch.style.opacity = shown;
  pinch.querySelector('.closed').style.opacity = 1 - open;
  pinch.querySelector('.open').style.opacity = open;
  const marks = pinch.querySelectorAll('.touch');
  ['index', 'thumb'].forEach((finger, i) => {
    const a = PINCH.closed[finger];
    const b = PINCH.open[finger];
    const land = 1.5 - 0.5 * smoothStep(between(0, 0.35, sec)); // the mark closes in as the finger lands
    marks[i].style.transform = `translate(${a[0] + (b[0] - a[0]) * spread}em, ${a[1] + (b[1] - a[1]) * spread}em) scale(${land})`;
  });
  board.showZoom(1 + (ZOOM_DEMO.into - 1) * spread, [x, y]);
  board.poke(); // while the hand plays, the camera does not glide back to the middle
}

function startZoomLesson() {
  stopZoomDemo();
  zoomLesson = TUTORIALS.zoom === progress.level && !progress.seen.includes('zoom');
  if (!zoomLesson) return;
  setTip(t('tip.zoom'));
  const run = ++zoomRun;
  // On a hard level the band crosses the screen first.
  const band = tierOf(progress.level) ? BANNER.drop + BANNER.stay + BANNER.leave : 0;
  zoomDemo = { start: performance.now() + ZOOM_DEMO.wait * 1000 + band };
  const step = (now) => {
    if (run !== zoomRun || !zoomDemo) return;
    const sec = (now - zoomDemo.start) / 1000;
    if (sec >= 0) {
      $('pinch').hidden = false;
      poseZoomDemo(sec % ZOOM_DEMO.cycle);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function stopZoomDemo() {
  zoomRun++;
  zoomDemo = null;
  $('pinch').hidden = true;
}

/** A finger on the board ends the demo. If the hand was showing, that touch only sends it away. */
function touchDuringZoomDemo() {
  if (!zoomDemo) return false;
  const showing = performance.now() >= zoomDemo.start;
  stopZoomDemo();
  if (!showing) return false;
  // The board glides back to the whole view, unless the player is already pinching.
  const run = zoomRun;
  const from = board.zoom;
  const focus = zoomFocus();
  const t0 = performance.now();
  const back = (now) => {
    if (run !== zoomRun || board.fingers.size > 1) return;
    const u = Math.min(1, (now - t0) / 220);
    board.showZoom(from + (1 - from) * smoothStep(u), focus);
    if (u < 1) requestAnimationFrame(back);
  };
  if (from > 1) requestAnimationFrame(back);
  return true;
}

/** The player has zoomed, or finished the level: the tutorial does not come back. */
function finishZoomLesson() {
  zoomLesson = false;
  stopZoomDemo();
  if (!progress.seen.includes('zoom')) progress.seen.push('zoom');
  save();
  if (current === 'game') setTip(tipText(currentLevel().tip));
}

window.addEventListener('resize', () => requestAnimationFrame(placeHand));
// The room for the hearts changes with the screen and with the width of the coins (1,400 is wider than 400).
new ResizeObserver(layoutHearts).observe($('hearts').parentElement.querySelector('.coins'));
new ResizeObserver(layoutHearts).observe($('hearts').parentElement);
new ResizeObserver(() => requestAnimationFrame(placeHand)).observe($('board'));
// The text wraps differently when the screen or the language changes.
const tipWatch = new ResizeObserver(layoutTip);
tipWatch.observe($('tip'));
tipWatch.observe($('tip').parentElement);

// ---- levels ----------------------------------------------------------------------------------

function currentLevel() {
  return levels[(progress.level - 1) % levels.length];
}

/** Gives the boosters whose level has been reached. Returns the one unlocked by this very level. */
function grantUnlocks() {
  let fresh = null;
  for (const kind of KINDS) {
    if (progress.level < BOOSTERS[kind].unlock || isUnlocked(kind)) continue;
    progress.unlocked.push(kind);
    progress.boosters[kind] += PACK;
    if (progress.level === BOOSTERS[kind].unlock) fresh = kind;
  }
  save();
  return fresh;
}

// ---- level timer -----------------------------------------------------------------------------
// The user, 13 December 2026: a timer on every level, in the capsule on the divider line under the hearts
// (art/raw/s14-timer.png). It stands still while a panel, a band, a new item, the shop or the zoom demo is up.
// When it runs out, "Time's Up!" offers more seconds for coins, or the level is lost. The last seconds
// are shown in red with a pulse, without sound.
// The time goes by tens of levels (the user, 13 December 2026: "ilk 10 level 15 sn, 11-20 20 sn, 21-30 25 sn,
// 31-40 30 sn, 41-50 35 sn"); before, it followed the number of lines (30 s + 5 s a line, at least a minute).
const TIME = { byTen: [15, 20, 25, 30, 35], moreStep: 5, warn: 5 }; // warn: the last 5 s are red (the user, 13 December 2026; was 10)

/** Seconds for level n: 15 for 1-10, 20 for 11-20 and so on; past 50 the last step stays. */
function timeFor(level, n) {
  return TIME.byTen[Math.min(TIME.byTen.length - 1, Math.floor((n - 1) / 10))];
}

/**
 * Seconds that Play on gives when the time is up: half the level's time, rounded up to a multiple of 5
 * (the user, 13 December 2026; it was 30 s on every level): 10, 10, 15, 15, 20.
 */
const moreTime = () => Math.ceil(timeFor(currentLevel(), progress.level) / 2 / TIME.moreStep) * TIME.moreStep;

let timeLeft = 0;
let timerOn = false;
let frozenLeft = 0; // seconds Freeze still holds the timer
let shownSecond = -1;
let lastTick = 0;

function renderTimer() {
  const s = Math.max(0, Math.ceil(timeLeft));
  shownSecond = s;
  $('timerText').textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const frozen = frozenLeft > 0;
  const timer = $('timer');
  if (timer.classList.contains('frozen') !== frozen) {
    timer.classList.toggle('frozen', frozen);
    timer.querySelector('img').src = heldUrl(frozen ? 'stopwatch-frozen' : 'alarm-clock');
  }
  timer.classList.toggle('warn', s <= TIME.warn && !frozen);
}

const timerRunning = () =>
  timerOn && current === 'game' && $('overlay').hidden && $('newItem').hidden && $('hardBanner').hidden && !zoomDemo && !document.hidden && board.state?.alive.some(Boolean);

function tickTimer(now) {
  // A frame that comes late (a page that was not painted) does not count more than a moment.
  const dt = lastTick ? Math.min(0.25, (now - lastTick) / 1000) : 0;
  lastTick = now;
  if (timerRunning() && frozenLeft > 0) {
    // Freeze: the time stands still; the timer thaws when the frozen seconds are used up.
    frozenLeft = Math.max(0, frozenLeft - dt);
    if (!frozenLeft) renderTimer();
  } else if (timerRunning()) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      timerOn = false;
      renderTimer();
      timeUp();
    } else if (Math.ceil(timeLeft) !== shownSecond) renderTimer();
  }
  requestAnimationFrame(tickTimer);
}
requestAnimationFrame(tickTimer);

function startTimer() {
  timeLeft = timeFor(currentLevel(), progress.level);
  frozenLeft = 0;
  timerOn = true;
  renderTimer();
}

/** Time's up: the same panel as when the lives run out (see playOnPanel). */
function timeUp() {
  playOnPanel('time');
}

function startLevel() {
  if (allDone()) return goHome();
  clearFx();
  hidePanel();
  show('game');
  const fresh = grantUnlocks();
  shownLives = START_LIVES;
  playOns = 0;
  streak = 0;
  $('levelTag').textContent = t('level', { n: progress.level });
  setTip(tipText(currentLevel().tip));
  showHardBanner();
  board.setLevel(currentLevel());
  startTimer();
  // Ready for the win panel; the picture of the level after it too, in case the connection goes.
  for (const n of [progress.level, progress.level + 1]) if (PICTURES.has(n)) hold(`picture-${n}`);
  startZoomLesson();
  renderBoosters();
  renderCoins();
  if (fresh) showUnlock(fresh);
  else showNewItem(newItemOf(progress.level));
}

/** How long the band of a hard level stays, in ms, and how long its way in and out takes. */
const BANNER = { drop: 460, stay: 900, leave: 380 };
let bannerRun = 0;

/**
 * Hard and super hard levels open with a band that drops across the screen while the level darkens,
 * stays a moment and leaves downwards. A tap sends it away at once. Resolves when it is gone.
 */
function showHardBanner() {
  const tier = tierOf(progress.level);
  const layer = $('hardBanner');
  const run = ++bannerRun;
  layer.hidden = true;
  if (!tier) return Promise.resolve();
  layer.className = `hard-banner ${tier}`;
  layer.querySelector('span').textContent = t(tier === 'hard' ? 'hard' : 'superhard');
  layer.style.setProperty('--drop', `${BANNER.drop}ms`);
  layer.style.setProperty('--leave', `${BANNER.leave}ms`);
  void layer.offsetWidth; // restart the entrance
  layer.hidden = false;
  fitTexts();
  play('banner', { delay: BANNER.drop * 0.6 });
  return new Promise((done) => {
    const leave = () => {
      if (run !== bannerRun || layer.classList.contains('leaving')) return;
      layer.classList.add('leaving');
      setTimeout(() => {
        if (run === bannerRun) layer.hidden = true;
        done();
      }, BANNER.leave);
    };
    layer.onpointerdown = leave;
    // With ?freeze= (screenshots) the band stays until it is tapped.
    if (!new URLSearchParams(location.search).has('freeze')) setTimeout(leave, BANNER.drop + BANNER.stay);
  });
}

// ---- new item --------------------------------------------------------------------------------

/** The feature that is new on level n: the first level of the game that has it. Null for none. */
function newItemOf(n) {
  if (n > levels.length) return null;
  return NEW_ITEMS.find((item) => levels.findIndex((level) => item.has(level)) === n - 1) ?? null;
}

/** The dark "New Item Unlocked!" screen over the level that has just opened; a tap anywhere sends it away. */
function showNewItem(item, { again = false } = {}) {
  if (!item || (!again && progress.seen.includes(`item-${item.id}`))) return;
  $('newItemArt').innerHTML = `${img('rays', 'rays')}${img('sparkle', 'spark').repeat(4)}<div class="ni-glow">${img('glow')}</div>${item.art()}`;
  $('newItemText').textContent = t(item.text);
  const screen = $('newItem');
  screen.dataset.item = again ? '' : item.id; // a screen opened only to look at it is not counted as seen
  screen.hidden = true; // restart the opening animation
  void screen.offsetWidth;
  screen.hidden = false;
  fitTexts();
  play('newitem', { delay: 150 });
  duck(1200);
}

$('newItem').addEventListener('click', () => {
  const screen = $('newItem');
  screen.hidden = true;
  play('click');
  if (!screen.dataset.item) return;
  const key = `item-${screen.dataset.item}`;
  if (!progress.seen.includes(key)) progress.seen.push(key);
  save();
});

// ---- panels ----------------------------------------------------------------------------------

let onClose = null;

/**
 * actions: [{ label, sub, plain, red, disabled, run }]; close: what the X does (default: close);
 * ribbon: the title sits on the pink ribbon under a gift box (daily gift); sound: what is heard as it opens.
 */
function showPanel({ title, body, actions, close, ribbon = false, sound = 'open', layout = '' }) {
  if (sound) play(sound);
  // 'side': the picture on the left, the words and the buttons stacked on the right (Level Failed).
  $('overlay').querySelector('.panel').classList.toggle('side', layout === 'side');
  const tab = $('panelTitle');
  tab.innerHTML = `<span>${title}</span>`;
  tab.classList.toggle('ribbon', ribbon);
  $('panelTop').hidden = !ribbon;
  $('panelBody').innerHTML = body;
  const box = $('panelActions');
  box.innerHTML = '';
  box.classList.toggle('two', actions.length > 1);
  for (const a of actions) {
    const btn = document.createElement('button');
    btn.className = `btn ${a.plain ? 'plain' : ''} ${a.red ? 'red' : ''}`;
    btn.innerHTML = `<span>${a.label}</span>${a.sub ? `<small>${a.sub}</small>` : ''}`;
    btn.disabled = Boolean(a.disabled);
    btn.addEventListener('click', () => {
      play('click');
      a.run();
    });
    box.append(btn);
  }
  onClose = close ?? hidePanel;
  const overlay = $('overlay');
  overlay.hidden = true; // restart the opening animation
  void overlay.offsetWidth;
  overlay.hidden = false;
  fitTexts();
}

function hidePanel() {
  $('overlay').hidden = true;
}

$('panelClose').addEventListener('click', () => {
  play('close');
  onClose?.();
});

const coinsHtml = (n) => `${img('coin')}${fmt(n)}`;
const rewardHtml = (n, small = false) => `<div class="label ${small ? 'small' : ''}">${t('rewards')}</div><div class="reward ${small ? 'small' : ''}">${img('coin-pile')}<b>${n}</b></div>`;
const spotHtml = (art) => `<div class="spot">${img('rays', 'rays')}${img(art, 'big')}${img('sparkle', 'spark').repeat(4)}</div>`;

/** What stands at the top of the win panel: the trophy, or the level's finished picture coming in. */
const revealWay = () => Number(new URLSearchParams(location.search).get('reveal')) || REVEAL;
const revealHtml = (n, way) =>
  `<div class="reveal v${way}" data-do="replay" data-level="${n}">${img('rays', 'rays')}${img('glow', 'flash')}<canvas class="sketch"></canvas><img class="pic" src="${heldUrl(`picture-${n}`)}" alt="">${img('sparkle', 'sweep')}${img('sparkle', 'spark').repeat(5)}</div>`;
const winBody = (n, way = revealWay()) =>
  `${endsWithPicture(n) ? revealHtml(n, way) : img('trophy', 'art wide')}<div class="headline">${t('complete')}</div>${rewardHtml(rewardFor(n), endsWithPicture(n))}`;

let sketchRun = 0;

/**
 * The level's own drawing on the canvas of the reveal, at the size and place of the finished picture,
 * so that one can turn into the other. In the drawing-to-picture way the lines come back one by one.
 */
function drawSketch() {
  const box = $('panelBody').querySelector('.reveal');
  if (!box) return;
  const level = levels[Number(box.dataset.level) - 1];
  const model = buildModel(level);
  // The part of the board the drawing really takes, balls included.
  const pad = level.r * 1.15;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const [x, y] of [...level.lines.flatMap((l) => l.p), ...(level.pegs ?? []).map((peg) => peg.at)]) {
    x0 = Math.min(x0, x - pad);
    y0 = Math.min(y0, y - pad);
    x1 = Math.max(x1, x + pad);
    y1 = Math.max(y1, y + pad);
  }
  const canvas = box.querySelector('.sketch');
  const pic = box.querySelector('.pic');
  // The picture is fitted into its box; the drawing takes the size the picture really has there.
  if (!pic.naturalWidth) pic.addEventListener('load', drawSketch, { once: true });
  const room = [pic.offsetWidth || box.clientWidth, pic.offsetHeight || box.clientHeight * 0.97];
  const shape = pic.naturalWidth ? pic.naturalWidth / pic.naturalHeight : (x1 - x0) / (y1 - y0);
  const shown = shape > room[0] / room[1] ? room[0] / shape : room[1];
  const k = Math.min(shown / (y1 - y0), (room[0] * 1.04) / (x1 - x0));
  const w = (x1 - x0) * k;
  const h = (y1 - y0) * k;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext('2d');
  const draw = (count) => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(k * dpr, 0, 0, k * dpr, -x0 * k * dpr, -y0 * k * dpr);
    const all = count >= model.lines.length;
    drawStill(ctx, { ...model, lines: model.lines.slice(0, count), pegs: all ? model.pegs : [] });
  };
  const run = ++sketchRun;
  if (!box.classList.contains('v4')) return draw(model.lines.length);
  draw(0);
  model.lines.forEach((_, i) => {
    setTimeout(() => {
      if (run === sketchRun && canvas.isConnected) draw(i + 1);
    }, 120 + (620 * (i + 1)) / model.lines.length);
  });
}

/** When the drawing in the win panel flashes into the picture, in ms (the fourth way; see .reveal.v4 in style.css). */
const REVEAL_AT = 1000;

function win() {
  timerOn = false;
  if (zoomLesson) finishZoomLesson();
  const done = progress.level;
  progress.coins += rewardFor(done);
  progress.level += 1;
  save();
  renderCoins(true);
  showPanel({
    title: t('level', { n: done }),
    body: winBody(done),
    // After the last level there is no next one: the button leads home.
    actions: [allDone() ? { label: t('home'), run: goHome } : { label: t('next'), run: startLevel }],
    close: goHome,
    sound: 'win',
  });
  duck(1800);
  if (endsWithPicture(done)) play('reveal', { delay: REVEAL_AT });
  drawSketch();
}

/** The win panel of a level with a finished picture, for looking at one of the five ways; nothing is saved. */
function showReveal(way, n = progress.level) {
  showPanel({ title: t('level', { n }), body: winBody(n, Number(way) || REVEAL), actions: [{ label: t('next'), run: hidePanel }] });
  drawSketch();
}

function outOfLives() {
  playOnPanel('lives');
}

/**
 * One fail panel for both ways a level is lost (the user, 13 December 2026: "time ve life mekanikleri iki ayrı
 * fail mekaniği, bunlar için tek bir fail ekranı hazırlayalım. life refill olsun"): the lives ran out or the
 * time did. The title and picture say which; Play on does the same either way: the lives fill up again
 * (to START_LIVES) and the timer gets the extra seconds of the level (moreTime).
 */
function playOnPanel(cause) {
  board.cancelPick();
  const more = moreTime();
  const again = () => playOnPanel(cause);
  const cost = playOnCost();
  showPanel({
    title: t(cause === 'time' ? 'time.title' : 'out.title'),
    body: `${img(cause === 'time' ? 'alarm-clock' : 'heart-broken', 'art')}<p>${t('playon.text', { n: more })}</p><div class="banner big refill">${img('hearts')}<span>${t('refill.full')}</span>${img('alarm-clock')}<span>${t('time.more', { n: more })}</span></div>`,
    actions: [
      { label: t('giveup'), plain: true, run: fail },
      {
        label: t('playon'),
        sub: coinsHtml(cost),
        run: () => {
          // Not enough coins: off to the shop, and back to this panel when the shop closes.
          if (progress.coins < cost) {
            hidePanel();
            openShop();
            afterShop = again;
            return;
          }
          progress.coins -= cost;
          playOns++;
          save();
          renderCoins(true);
          hidePanel();
          board.addLives(Math.max(0, START_LIVES - board.state.lives));
          timeLeft = Math.max(0, timeLeft) + more;
          timerOn = true;
          renderTimer();
          play('heal');
        },
      },
    ],
    close: fail,
    sound: 'out',
  });
  duck(1400);
}

function fail() {
  timerOn = false;
  if (REWARD_FAIL) {
    progress.coins += REWARD_FAIL;
    save();
    renderCoins(true);
  }
  showPanel({
    title: t('level', { n: progress.level }),
    // The user, 13 December 2026: ChatGPT's third alternative (art/raw/fail-alt/fail-alt-3.png): the knotted sad
    // lines on the left; "Level Failed!", Try Again and Home on the right. The close button also goes home.
    body: `${img('fail-knot', 'side-art')}<div class="side-title">${t('failed')}</div>${REWARD_FAIL ? rewardHtml(REWARD_FAIL) : ''}`,
    actions: [
      { label: t('retry'), run: startLevel },
      { label: t('home'), plain: true, run: goHome },
    ],
    close: goHome,
    layout: 'side',
  });
}

function showUnlock(kind) {
  const b = BOOSTERS[kind];
  showPanel({
    title: t(`${kind}.unlocked`),
    body: `${spotHtml(`booster-${kind}`)}<p>${t(`${kind}.text`, { n: kind === 'freeze' ? FREEZE : EXTRA_LIVES })}</p><div class="banner">${img(`booster-${kind}`)}<span>${t('free', { n: PACK })}</span></div>`,
    actions: [{ label: t('gotit'), run: hidePanel }],
    sound: 'newitem',
  });
  duck(1200);
}

function showGetMore(kind) {
  const b = BOOSTERS[kind];
  showPanel({
    title: t(`${kind}.more`),
    body: `${spotHtml(`booster-${kind}`)}<p>${t(`${kind}.text`, { n: kind === 'freeze' ? FREEZE : EXTRA_LIVES })}</p><div class="banner">${img(`booster-${kind}`)}<span>x${PACK}</span></div>`,
    actions: [
      {
        label: coinsHtml(b.price),
        run: () => {
          // Not enough coins: the button stays bright and leads to the shop (the user, 12 December
          // 2026); this panel comes back when the shop closes, like Play on.
          if (progress.coins < b.price) {
            hidePanel();
            openShop();
            afterShop = () => showGetMore(kind);
            return;
          }
          progress.coins -= b.price;
          progress.boosters[kind] += PACK;
          save();
          renderCoins(true);
          renderBoosters();
          hidePanel();
          play('buy');
        },
      },
    ],
  });
}

// ---- settings and language -------------------------------------------------------------------

function settingsRows() {
  const toggles = TOGGLES.map(
    ([key, icon]) => `<button class="row" data-do="toggle:${key}">${img(icon, 'ico')}<span>${t(key)}</span><i class="toggle ${progress.settings[key] ? 'on' : ''}"></i></button>`,
  ).join('');
  return `<div class="card rows"><button class="row" data-do="language">${img('icon-globe', 'ico')}<span>${t('language')}</span><em>${progress.settings.language}</em>${img('chevron', 'chev')}</button>${toggles}</div>`;
}

/** Settings inside a level: the same switches, plus Home and Restart. */
function showSettings() {
  showPanel({
    title: t('settings'),
    body: settingsRows(),
    actions: [
      { label: t('home'), red: true, run: confirmQuit },
      { label: t('restart'), run: startLevel },
    ],
  });
}

/** Settings from the home screen: a page of its own. */
function openSettingsPage() {
  const link = (icon, label, action) => `<button class="row" data-do="${action}">${img(icon, 'ico')}<span>${label}</span>${img('chevron', 'chev')}</button>`;
  $('settingsList').innerHTML = `${settingsRows()}<div class="card rows">${link('icon-pencil', t('feedback'), 'feedback')}</div><div class="card rows">${link('icon-doc', t('privacy'), 'doc:privacy')}${link('icon-info', t('terms'), 'doc:terms')}</div>`;
  show('settingsPage');
}

/** Privacy Policy or Terms of Service: a page of its own, reached from the settings page. */
function openDoc(id) {
  const doc = DOCS[id];
  if (!doc) return;
  $('docTitle').textContent = t(doc.title);
  $('docText').innerHTML = `<div class="card doc">${doc.text.map((line) => `<p>${t(line)}</p>`).join('')}</div>`;
  show('docPage');
}

function confirmQuit() {
  showPanel({
    title: t('sure'),
    body: `${img('warning', 'art small')}<p>${t('lose')}</p>`,
    actions: [{ label: t('quit'), red: true, run: goHome }],
  });
}

const languageRows = () =>
  LANGUAGES.map((name) => `<button class="lang" data-do="lang:${name}"><span>${name}</span>${name === progress.settings.language ? img('check') : ''}</button>`).join('');
const languageList = () => `<div class="lang-box"><div class="langs">${languageRows()}</div><div class="lang-bar">${img('scroll-track', 'scroll-track')}${img('scroll-knob', 'scroll-knob')}</div></div>`;

/** The scrollbar of the language list: the knob follows the list, and dragging the bar moves the list. */
function wireScroll(box) {
  const list = box.querySelector('.langs');
  const bar = box.querySelector('.lang-bar');
  const knob = bar.querySelector('.scroll-knob');
  const room = () => list.scrollHeight - list.clientHeight;
  const place = () => {
    bar.hidden = room() <= 0;
    // A phone lets the list be pulled past its ends and springs it back: the knob stays on its track.
    const at = room() > 0 ? Math.max(0, Math.min(1, list.scrollTop / room())) : 0;
    knob.style.setProperty('--at', at);
  };
  const drag = (e) => {
    const rect = bar.getBoundingClientRect();
    const travel = rect.height - knob.offsetHeight;
    list.scrollTop = (Math.max(0, Math.min(1, (e.clientY - rect.top - knob.offsetHeight / 2) / travel)) || 0) * room();
  };
  list.addEventListener('scroll', place);
  bar.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    bar.setPointerCapture(e.pointerId);
    drag(e);
  });
  bar.addEventListener('pointermove', (e) => {
    if (bar.hasPointerCapture(e.pointerId)) drag(e);
  });
  place();
}

function showLanguage() {
  const back = current === 'game' ? showSettings : () => (hidePanel(), openSettingsPage());
  showPanel({ title: t('language'), body: languageList(), actions: [{ label: t('close'), run: back }], close: back });
  wireScroll($('panelBody'));
}

// ---- shop ------------------------------------------------------------------------------------

const minis = (n) => KINDS.map((k) => `<div class="mini">${img(`booster-${k}`)}<b>x${n}</b></div>`).join('');
const priceButton = (id, price, owned) => `<button class="btn price" data-do="buy:${id}" ${owned ? 'disabled' : ''}><span>${owned ? t('owned') : price}</span></button>`;

function renderShop() {
  const bundle = (b) => {
    const owned = Boolean(b.noAds && progress.noAds);
    if (b.noAds) {
      return `<div class="card purple bundle">${img('ribbon-best', 'best-ribbon')}<div class="bundle-art">${img(b.art)}</div><div class="bundle-side"><h3>${t(`bundle.${b.id}`)}</h3><div class="minis"><div class="mini wide">${img('coins-small')}<b>${fmt(b.coins)}</b></div>${minis(b.each)}</div>${priceButton(b.id, b.price, owned)}</div></div>`;
    }
    return `<div class="card bundle"><div><div class="bundle-art">${img(b.art)}<b>${fmt(b.coins)}</b></div><h3>${t(`bundle.${b.id}`)}</h3></div><div class="bundle-side"><div class="minis">${minis(b.each)}</div>${priceButton(b.id, b.price, false)}</div></div>`;
  };
  const packs = COIN_PACKS.map(([coins, price], i) => `<div class="card pack">${img(`pack-${i + 1}`)}<b>${fmt(coins)}</b>${priceButton(`pack${i}`, price, false)}</div>`).join('');
  $('shopList').innerHTML =
    BUNDLES.map(bundle).join('') +
    `<div class="card noads">${img('tv')}<div><h3>${t('removeads')}</h3><p>${t('removeads.text')}</p></div>${priceButton('removeads', REMOVE_ADS_PRICE, progress.noAds)}</div>` +
    `<div class="section"><span>${t('coinpacks')}</span></div><div class="packs">${packs}</div>`;
  fitTexts();
}

function openShop() {
  if (current !== 'shop') shopBack = current;
  afterShop = null;
  renderShop();
  renderCoins();
  show('shop');
}

function buy(id) {
  const b = BUNDLES.find((x) => x.id === id);
  if (b) {
    progress.coins += b.coins;
    for (const k of KINDS) progress.boosters[k] += b.each;
    if (b.noAds) progress.noAds = true;
  } else if (id === 'removeads') {
    progress.noAds = true;
  } else {
    progress.coins += COIN_PACKS[Number(id.slice(4))][0];
  }
  save();
  renderCoins(true);
  renderBoosters();
  renderShop();
}

// ---- daily gift ------------------------------------------------------------------------------

const today = () => new Date().toLocaleDateString('en-CA');
const giftArt = (g) => g.art ?? `booster-${g.booster}`;
const giftAmount = (g) => (g.coins ? fmt(g.coins) : 'x1');

function showGift() {
  const { day, last } = progress.gift;
  const open = last !== today();
  // The cell that stands out: today's gift, or the one claimed today.
  const now = open ? day : (day + GIFTS.length - 1) % GIFTS.length;
  const cells = GIFTS.map((g, i) => {
    const claimed = i < day || (!open && day === 0);
    const wide = i === GIFTS.length - 1;
    return `<div class="day ${wide ? 'wide' : ''} ${i === now && !wide ? 'now' : ''}"><span class="day-tab">${t('day', { n: i + 1 })}</span>${img(giftArt(g), 'pic')}<b>${giftAmount(g)}</b>${claimed ? img('check', 'tick') : ''}</div>`;
  }).join('');
  showPanel({
    title: t('gift.title'),
    ribbon: true,
    body: `<p>${t('gift.text')}</p><div class="days">${cells}</div>`,
    actions: [{ label: open ? t('claim') : t('tomorrow'), disabled: !open, run: claimGift }],
  });
  $('panelActions').classList.toggle('small', !open);
}

function claimGift() {
  const g = GIFTS[progress.gift.day];
  if (g.coins) progress.coins += g.coins;
  else progress.boosters[g.booster] += 1;
  progress.gift = { day: (progress.gift.day + 1) % GIFTS.length, last: today() };
  save();
  renderCoins(true);
  renderBoosters();
  showPanel({
    title: t('gift.claimed'),
    body: `${spotHtml('gift-open')}<div class="banner">${img(g.coins ? 'coin' : giftArt(g))}<span>${giftAmount(g)}</span></div>`,
    actions: [{ label: t('continue'), run: hidePanel }],
    sound: 'buy',
  });
}

// ---- taps ------------------------------------------------------------------------------------

const ACTIONS = {
  play: () => (allDone() ? nudgeAllDone() : startLevel()),
  shop: () => openShop(),
  closeShop: () => {
    show(shopBack);
    const then = afterShop;
    afterShop = null;
    then?.();
  },
  gift: () => showGift(),
  settings: () => {
    if (current !== 'game') openSettingsPage();
    else if (!board.locked) showSettings();
  },
  closeSettings: () => show('home'),
  feedback: () => {
    location.href = `mailto:${FEEDBACK_MAIL}?subject=${encodeURIComponent('Tangle Flow Feedback')}`;
  },
  doc: (id) => openDoc(id),
  closeDoc: () => openSettingsPage(),
  toggle: (key, el) => {
    progress.settings[key] = !progress.settings[key];
    save();
    el.querySelector('.toggle').classList.toggle('on', progress.settings[key]);
    syncMusic();
    syncHaptics();
    if (key === 'haptics') confirmHaptics();
  },
  language: () => showLanguage(),
  lang: (name) => {
    progress.settings.language = name;
    save();
    applyLanguage();
    $('panelTitle').querySelector('span').textContent = t('language');
    $('panelActions').querySelector('.btn > span').textContent = t('close');
    if (current === 'game') {
      $('levelTag').textContent = t('level', { n: progress.level });
      setTip(zoomLesson ? t('tip.zoom') : tipText(currentLevel().tip));
    }
    // Only the check mark moves: the rows are not rebuilt, so the list stays where it was scrolled to.
    for (const row of $('panelBody').querySelectorAll('.lang')) {
      row.querySelector('img')?.remove();
      if (row.dataset.do === `lang:${name}`) row.insertAdjacentHTML('beforeend', img('check'));
    }
  },
  buy: (id) => buy(id),
  // A tap on the finished picture plays its entrance again.
  replay: (_, el) => {
    el.replaceWith(el.cloneNode(true));
    drawSketch();
    play('reveal', { delay: REVEAL_AT });
  },
};

/** What a tap on a [data-do] element sounds like when it is not a plain button. */
const TAP_SOUNDS = { toggle: 'toggle', buy: 'buy', closeShop: 'close', closeSettings: 'close', closeDoc: 'close' };

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]');
  if (!el || el.disabled) return;
  const [what, arg] = el.dataset.do.split(':');
  if (!ACTIONS[what]) return;
  ACTIONS[what](arg, el);
  // After the action, so that a switch that has just been turned on already answers.
  if (what !== 'replay') play(TAP_SOUNDS[what] ?? 'click');
});

$('boosters').addEventListener('click', (e) => {
  const btn = e.target.closest('.booster');
  if (!btn || board.locked || board.busy) return;
  const kind = btn.dataset.booster;
  if (!isUnlocked(kind)) {
    btn.classList.remove('nudge');
    void btn.offsetWidth;
    btn.classList.add('nudge');
    play('denied');
    return;
  }
  if (board.pickMode) {
    const same = board.pickMode === kind;
    board.cancelPick();
    renderBoosters();
    if (same) return play('click');
  }
  if (progress.boosters[kind] <= 0) return showGetMore(kind);
  if (kind === 'freeze') {
    if (!timerOn) return play('denied');
    progress.boosters.freeze--;
    play('freeze');
    flySnowflake(() => {
      frozenLeft += FREEZE;
      renderTimer();
    });
  } else if (kind === 'life') {
    // The lives count at once; the row in the top bar grows as the hearts arrive.
    heartsInFlight += EXTRA_LIVES;
    board.addLives(EXTRA_LIVES);
    progress.boosters.life--;
    play('heal');
    flyHearts(EXTRA_LIVES);
  } else {
    board.startPick(kind);
    play('click');
  }
  save();
  renderBoosters();
});

initAudio(() => progress.settings);
initHaptics(() => progress.settings.haptics !== false);

// For tests and debugging in the browser console.
window.tangleFlow = { audioState, board, progress, levels, startLevel, goHome, TUTORIALS, timer: { get left() { return timeLeft; }, set left(v) { timeLeft = v; }, get frozen() { return frozenLeft; }, timeFor, moreTime }, poseZoomDemo, stopZoomDemo, panels: { win, outOfLives, fail, showUnlock, showGetMore, showSettings, confirmQuit, showLanguage, showGift, claimGift, openDoc, openSettingsPage, openShop, showReveal, showNewItem: (id) => showNewItem(NEW_ITEMS.find((item) => item.id === id), { again: true }) } };

// ?level=N opens that level directly; otherwise the game starts on the home screen.
// ?home=N waits on the home screen with level N next, and forgets that this level's new item
// was seen, so that pressing Play shows it again (for trying the level's opening by hand).
const params = new URLSearchParams(location.search);
// ?lang=Deutsch starts in that language (a name from the language list).
if (LANGUAGES.includes(params.get('lang'))) {
  progress.settings.language = params.get('lang');
  applyLanguage();
}
if (params.has('level')) {
  progress.level = Math.min(levels.length, Math.max(1, Number(params.get('level')) || 1));
  startLevel();
} else {
  if (params.has('home')) {
    progress.level = Math.max(1, Number(params.get('home')) || 1);
    const item = newItemOf(progress.level);
    if (item) progress.seen = progress.seen.filter((key) => key !== `item-${item.id}`);
    save();
  }
  goHome();
}
// ?panel=showLanguage opens one of the panels or pages straight away (for screenshots); &arg= is passed on.
if (params.has('panel')) window.tangleFlow.panels[params.get('panel')]?.(params.get('arg') ?? undefined);
// ?freeze=0.6 stops every animation at that many seconds (for screenshots of a moment).
if (params.has('freeze')) {
  requestAnimationFrame(() => {
    for (const a of document.getAnimations()) {
      a.pause();
      a.currentTime = Number(params.get('freeze')) * 1000;
    }
  });
}
