// Haptics. What the game can do depends on the browser:
//   Android: the browser's vibration command (navigator.vibrate), a pattern for each event.
//   iPhone: there is no vibration command. Safari gives its own tick when a switch
//     (<input type="checkbox" switch>, Safari 17.4 and later) is toggled. Buttons get an invisible
//     label with a hidden switch over them, so that the tap itself toggles it; events that do not
//     begin on a button (the board, a level's end) toggle a hidden switch from code, which older
//     iOS versions are reported to answer and newer ones may ignore. The way is that of the
//     ios-haptics library (github.com/tijnjh/ios-haptics, MIT); none of its code is used.
// A browser with neither does nothing, without an error. Nobody who wrote this can feel a phone:
// the lengths are a first guess, to be tuned on the device. The player turns haptics off in the settings.

/**
 * Sound event (sounds.js) -> what the phone does when it happens. The stronger the event, the longer.
 *   ms      the pattern for navigator.vibrate: one length, or on/off/on... lengths
 *   ticks   iPhone: when the ticks come, in ms from the event. The iPhone has one kind of tick,
 *           so there the events differ by how many come. Buttons have none: the tap itself ticks.
 *   weight  a weaker event does not cut short a stronger one that is still running
 */
export const HAPTICS = {
  // Buttons and windows: barely there.
  click: { ms: 8, weight: 1 },
  toggle: { ms: 8, weight: 1 },
  close: { ms: 8, weight: 1 },
  denied: { ms: [10, 50, 10], weight: 2 },
  buy: { ms: 20, ticks: [0, 80], weight: 3 },
  // A move: light when the ball sets off, a little more when its line is gone.
  tap: { ms: 10, ticks: [0], weight: 1 },
  clear: { ms: 18, ticks: [0], weight: 2 },
  // "Not yet": two short ones.
  locked: { ms: [12, 50, 12], ticks: [0, 90], weight: 2 },
  frozen: { ms: [12, 50, 12], ticks: [0, 90], weight: 2 },
  // Things that open on the board.
  unlock: { ms: 25, ticks: [0], weight: 3 },
  thaw: { ms: 25, ticks: [0], weight: 3 },
  bolt: { ms: 25, ticks: [0], weight: 3 },
  // Boosters.
  freeze: { ms: 15, ticks: [0], weight: 2 },
  cut: { ms: 30, ticks: [0], weight: 3 },
  ghost: { ms: [20, 40, 20, 40, 30], ticks: [0, 70, 140], weight: 3 },
  heal: { ms: [20, 60, 40], ticks: [0, 100], weight: 3 },
  // Collisions: from a nudge to a blow.
  bump: { ms: 20, ticks: [0], weight: 2 },
  hit: { ms: 70, ticks: [0, 50], weight: 5 },
  spike: { ms: [90, 50, 130], ticks: [0, 50, 100, 150], weight: 6 },
  boom: { ms: 180, ticks: [0, 45, 90, 135], weight: 6 },
  // The big moments.
  banner: { ms: 45, ticks: [0, 60], weight: 4 },
  newitem: { ms: [25, 60, 45], ticks: [0, 110], weight: 4 },
  reveal: { ms: 35, ticks: [0], weight: 3 },
  win: { ms: [30, 60, 30, 60, 30, 100, 80], ticks: [0, 90, 180, 300, 420], weight: 7 },
  out: { ms: 350, ticks: [0, 45, 90, 135, 180], weight: 7 },
};

let enabled = () => true;
/** `on` tells whether the player has haptics switched on. */
export function initHaptics(on) {
  enabled = on;
  syncHaptics();
  if (typeof document === 'undefined' || !hapticsEnv().ios) return;
  // Every button, now and later, gets its tap target.
  const cover = (root) => {
    if (root.matches?.(TAPPABLE)) tapTarget(root);
    for (const node of root.querySelectorAll?.(TAPPABLE) ?? []) tapTarget(node);
  };
  cover(document.body);
  new MutationObserver((changes) => {
    for (const change of changes) for (const node of change.addedNodes) if (node.nodeType === 1) cover(node);
  }).observe(document.body, { childList: true, subtree: true });
}
const TAPPABLE = 'button, [data-do]';

/** What this browser offers. Read when asked, so a test can put another browser in place. */
export function hapticsEnv() {
  const nav = globalThis.navigator;
  const forced = typeof location !== 'undefined' && new URLSearchParams(location.search).get('haptics');
  const ios = Boolean(nav) && typeof document !== 'undefined'
    && (forced === 'ios' || /iPad|iPhone|iPod/.test(nav.userAgent ?? '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
  return { vibrate: forced !== 'ios' && typeof nav?.vibrate === 'function', ios };
}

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
  if (!enabled()) return;
  if (!ticker) {
    ticker = document.createElement('label');
    ticker.className = 'haptic-tick';
    ticker.setAttribute('aria-hidden', 'true');
    const input = hiddenSwitch();
    input.addEventListener('click', (event) => event.stopPropagation());
    ticker.addEventListener('click', (event) => event.stopPropagation());
    ticker.append(input);
    document.body.append(ticker);
  }
  ticker.click();
}

let until = 0;
let held = 0;
/** Called for every sound event (audio.js): gives the event's haptic where the browser can. */
export function buzz(event) {
  const h = HAPTICS[event];
  if (!h || !enabled()) return;
  const now = Date.now();
  if (now < until && h.weight < held) return;
  held = h.weight;
  until = now + (Array.isArray(h.ms) ? h.ms.reduce((a, b) => a + b, 0) : h.ms);
  const env = hapticsEnv();
  try {
    if (env.vibrate) globalThis.navigator.vibrate(h.ms);
    else if (env.ios && h.ticks) {
      for (const at of h.ticks) {
        if (at) setTimeout(tick, at);
        else tick();
      }
    }
  } catch {
    // a browser that refuses: the game goes on without
  }
}

/** The answer to turning haptics on: one short one, asked for from code on an iPhone too. */
export function confirmHaptics() {
  if (!enabled()) return;
  const env = hapticsEnv();
  try {
    if (env.vibrate) globalThis.navigator.vibrate(HAPTICS.clear.ms);
    else if (env.ios) tick();
  } catch {
    // as in buzz
  }
}

/**
 * iPhone: puts the invisible label and its switch over an element that takes taps. The tap lands
 * on the label, the element hears it as before, and the label hands it on to the switch, whose
 * toggling is what the phone answers.
 */
function tapTarget(node) {
  if (node.querySelector(':scope > .haptic')) return;
  const label = document.createElement('label');
  label.className = 'haptic';
  label.setAttribute('aria-hidden', 'true');
  const input = hiddenSwitch();
  // The click the label hands on must not reach the element a second time.
  input.addEventListener('click', (event) => event.stopPropagation());
  label.append(input);
  // The label fills its element, so the element has to be what it is measured against.
  if (getComputedStyle(node).position === 'static') node.style.position = 'relative';
  node.append(label);
}

/** Brings the page in line with the setting: the labels are out of the way while it is off. */
export function syncHaptics() {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('haptics-off', !enabled());
}
