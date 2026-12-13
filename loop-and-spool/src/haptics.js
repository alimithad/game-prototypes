// Haptics (D100). What the game can do depends on the browser:
//   Android: the browser's vibration command (navigator.vibrate), a pattern for each event.
//   iPhone: there is no vibration command. Safari gives its own haptic when a switch
//     (<input type="checkbox" switch>, Safari 17.4 and later) is toggled by a real tap. So
//     every element that takes taps gets an invisible label over it with a hidden switch
//     inside: the tap toggles the switch and the phone ticks once. This is the way the
//     ios-haptics library does it (github.com/tijnjh/ios-haptics, MIT); none of its code is
//     used. Events that do not begin with a tap (a spool is completed, the level ends) are
//     tried by toggling a hidden switch from code, which older iOS versions are reported to
//     answer and newer ones ignore.
// A browser with neither does nothing, without an error.
// Nobody who wrote this can feel a phone: which of it works on which phone is for the user
// to try. The player turns haptics off in the settings window.
import { store } from './store.js';

/**
 * Sound event (sounds.js) -> what the phone does when it happens.
 *   ms      the pattern for navigator.vibrate: one length, or on/off/on... lengths
 *   ticks   iPhone, toggled from code: when the ticks come, in ms from the event. Events that
 *           begin with a tap have none: the tap itself ticks. The iPhone has one kind of tick,
 *           so there the events differ by how many come.
 *   weight  a weaker event does not cut short a stronger one that is still running
 */
export const HAPTICS = {
  // Buttons: very light.
  click: { ms: 10, weight: 1 },
  close: { ms: 10, weight: 1 },
  buy: { ms: 10, weight: 1 },
  undo: { ms: 10, weight: 1 },
  shuffle: { ms: 10, weight: 1 },
  extra: { ms: 10, weight: 1 },
  // A move: tapping a spool, yarn going over; two short ones for a move that is not allowed.
  select: { ms: 12, weight: 1 },
  move: { ms: 15, weight: 2 },
  invalid: { ms: [15, 60, 15], ticks: [90], weight: 3 },
  // A spool is completed: a little stronger.
  complete: { ms: 30, ticks: [0, 70], weight: 4 },
  // The end of a level: a rhythm for a win, one long one for "No more moves" and a lost life.
  win: { ms: [30, 60, 30, 60, 30, 100, 70], ticks: [0, 90, 180, 300, 420], weight: 5 },
  fail: { ms: 350, ticks: [0, 45, 90, 135], weight: 5 },
  life: { ms: 350, ticks: [0, 45, 90, 135], weight: 5 },
};

/** What this browser offers. Read when asked, so a test can put another browser in place. */
export function hapticsEnv() {
  const nav = globalThis.navigator;
  const ios = Boolean(nav) && typeof document !== 'undefined'
    && (/iPad|iPhone|iPod/.test(nav.userAgent ?? '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
  return { vibrate: typeof nav?.vibrate === 'function', ios };
}
export const hapticsOn = () => store()?.haptics !== false;

let ticker = null;
function hiddenSwitch() {
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.tabIndex = -1;
  return input;
}
/** iPhone: one tick asked for from code. */
function tick() {
  if (!hapticsOn()) return;
  if (!ticker) {
    ticker = document.createElement('label');
    ticker.className = 'haptic-tick';
    ticker.setAttribute('aria-hidden', 'true');
    ticker.append(hiddenSwitch());
    document.body.append(ticker);
  }
  ticker.click();
}

let until = 0, held = 0;
/** Called for every sound event (audio.js): gives the event's haptic where the browser can. */
export function buzz(event) {
  const h = HAPTICS[event];
  if (!h || !hapticsOn()) return;
  const now = Date.now();
  if (now < until && h.weight < held) return;
  held = h.weight;
  until = now + (Array.isArray(h.ms) ? h.ms.reduce((a, b) => a + b, 0) : h.ms);
  const env = hapticsEnv();
  try {
    if (env.vibrate) globalThis.navigator.vibrate(h.ms);
    else if (env.ios && h.ticks) for (const at of h.ticks) { if (at) setTimeout(tick, at); else tick(); }
  } catch { /* a browser that refuses: the game goes on without */ }
}

/** The answer to turning haptics on: one short one, asked for from code on an iPhone too. */
export function confirmHaptics() {
  const env = hapticsEnv();
  try {
    if (env.vibrate) globalThis.navigator.vibrate(HAPTICS.select.ms);
    else if (env.ios) tick();
  } catch { /* as in buzz */ }
}

/**
 * iPhone: puts the invisible label and its switch over an element that takes taps. The tap
 * lands on the label, the element hears it as before, and the label hands it on to the
 * switch, whose toggling is what the phone answers. Does nothing in other browsers.
 */
export function tapTarget(node) {
  if (!hapticsEnv().ios || node.querySelector(':scope > .haptic')) return node;
  const label = document.createElement('label');
  label.className = 'haptic';
  label.setAttribute('aria-hidden', 'true');
  const input = hiddenSwitch();
  // The click the label hands on must not reach the element a second time.
  input.addEventListener('click', (event) => event.stopPropagation());
  label.append(input);
  node.append(label);
  return node;
}

/** Brings the page in line with the setting: the labels are out of the way while it is off. */
export function syncHaptics() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('haptics-off', !hapticsOn());
}
