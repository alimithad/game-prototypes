// The settings (D102). What they hold follows Tangle Flow's settings: Language, Sound,
// Haptics and Music everywhere; Feedback, Privacy Policy and Terms of Service when they are
// opened from Home; Home and Restart inside a level, Home after an "Are you sure?". The
// windows are this game's own (popups.js).
// The icons of the rows are the dark set's pieces (icon_set_*); a row whose piece the set
// does not have yet keeps the icon's place empty (D055).
import { has, part, tune } from './assets.js';
import { play, syncMusic } from './audio.js';
import { HEART } from './config.js';
import { T, animate, el, fit, label, onTap, setSprite, sprite, textWidth } from './dom.js';
import { confirmHaptics, hapticsOn } from './haptics.js';
import { button, openPopup } from './popups.js';
import * as save from './store.js';
import { LANGUAGES, language, languageName, setLanguage } from './strings.js';

/** Where the Feedback row writes to: a placeholder address, the same as Tangle Flow's. */
export const FEEDBACK_MAIL = 'feedback@example.com';
export const feedbackUrl = () => `mailto:${FEEDBACK_MAIL}?subject=${encodeURIComponent('Loop & Spool Feedback')}`;
/** The two pages of small print: placeholders until the links exist. */
const DOCS = {
  privacy: { title: 'privacy', text: ['doc.placeholder', 'doc.privacy', 'doc.note'] },
  terms: { title: 'terms', text: ['doc.placeholder', 'doc.terms', 'doc.note'] },
};

const WIDTH = 316;
const ICON_W = 30, ICON_H = 24, ROW_H = 34, GAP = 8;
/** Width of a row inside the window; a set whose window has a narrower field gives its own. */
const rowWidth = () => tune('settings.row', 256);

/** A piece at a given height, or nothing when the set does not have it. */
function piece(name, height, parent, maxW = Infinity) {
  if (!has(name)) return null;
  const p = part(name);
  const k = Math.min(height / p.h, maxW / p.w);
  const node = sprite(name, p.w * k, 'rel', parent);
  return node;
}
/**
 * One row: the icon's place, the text, and whatever stands at the right end. `tail` gets the
 * row and returns the width it took. The whole row takes the tap.
 */
function row(icon, text, tail, onPress) {
  const node = el('div', 'row');
  Object.assign(node.style, { width: `${rowWidth()}px`, height: `${ROW_H}px`, justifyContent: 'flex-start', gap: `${GAP}px` });
  const box = el('div', 'row rel', node);
  Object.assign(box.style, { width: `${ICON_W}px`, height: `${ICON_H}px` });
  const setIcon = (name) => { box.textContent = ''; piece(name, ICON_H, box, ICON_W); };
  setIcon(icon);
  const name = label(text, 'rel t-dark', node);
  Object.assign(name.style, { fontSize: '19px', textAlign: 'left' });
  const spring = el('div', '', node);
  spring.style.flex = '1 1 0';
  const used = tail(node);
  fit(name, rowWidth() - ICON_W - GAP - used - GAP * 2);
  onTap(node, () => onPress({ node, setIcon }));
  return node;
}
/** The small arrow at the end of a row that leads somewhere. */
function chevron(parent) {
  const node = piece('icon_chevron', 14, parent);
  return node ? parseFloat(node.style.width) : 0;
}
/** A row with the on/off piece at its right (V19). `icons` are the pieces for on and off. */
function toggleRow(text, icons, on, onChange) {
  let state = on, knob = null;
  return row(icons[state ? 0 : 1], text, (node) => {
    knob = sprite(state ? 'btn_toggle_on' : 'btn_toggle_off', 40, 'rel', node);
    return 40;
  }, async ({ setIcon }) => {
    state = !state;
    play('click');
    await animate(knob, [{ transform: 'scale(1)' }, { transform: 'scale(.8)' }], 60);
    setSprite(knob, state ? 'btn_toggle_on' : 'btn_toggle_off', 40);
    setIcon(icons[state ? 0 : 1]);
    animate(knob, [{ transform: 'scale(.8)' }, { transform: 'scale(1)' }], 90);
    onChange(state);
  });
}
function linkRow(text, icon, onPress) {
  return row(icon, text, (node) => chevron(node), () => { play('click'); onPress(); });
}

/** A second tap while the window is on its way out does nothing. */
const once = (fn) => { let used = false; return (...args) => { if (used) return; used = true; fn(...args); }; };

/** The four rows every settings window has. `leave(next)` closes the window and then runs next. */
function commonRows(content, leave, reopen) {
  content.style.gap = '4px';
  // Language: the chosen language's own name and the arrow at the right.
  const lang = row('icon_set_language', T('language'), (node) => {
    const value = label(languageName(), 'rel t-plum', node);
    value.style.fontSize = '15px';
    fit(value, 92);
    return Math.min(92, textWidth(languageName(), 15)) + GAP + chevron(node);
  }, () => { play('click'); leave(() => openLanguage(reopen)); });
  lang.style.marginTop = '4px';
  content.appendChild(lang);
  content.appendChild(toggleRow(T('sound'), ['icon_set_sound_on', 'icon_set_sound_off'], save.store().sound, (on) => save.setSound(on)));
  // Turning haptics on answers with a tick, where the phone can.
  content.appendChild(toggleRow(T('haptics'), ['icon_set_haptics_on', 'icon_set_haptics_off'], hapticsOn(), (on) => { save.setHaptics(on); if (on) confirmHaptics(); }));
  content.appendChild(toggleRow(T('music'), ['icon_set_music_on', 'icon_set_music_off'], save.store().music, (on) => { save.setMusic(on); syncMusic(); }));
}

/** Settings from Home, Album and the Shop: the four rows, then Feedback and the two pages. */
export function openHomeSettings() {
  const reopen = () => openHomeSettings();
  return openPopup({
    title: T('settings'), width: WIDTH,
    build(content, close) {
      const leave = once((next) => close(null).then(next));
      commonRows(content, leave, reopen);
      content.appendChild(linkRow(T('feedback'), 'icon_set_feedback', () => { window.location.href = feedbackUrl(); }));
      content.appendChild(linkRow(T('privacy'), 'icon_set_privacy', () => leave(() => openDoc('privacy', reopen))));
      const last = linkRow(T('terms'), 'icon_set_terms', () => leave(() => openDoc('terms', reopen)));
      last.style.marginBottom = '6px';
      content.appendChild(last);
    },
  });
}

/**
 * Settings inside a level: the four rows, then Home and Restart. `loses()` says whether
 * leaving the level costs a life right now; `won()` whether the level is already won.
 * Home asks first, unless there is nothing to lose.
 */
export function openLevelSettings(level) {
  const { hard, loses, won, onHome, onRestart } = level;
  const reopen = () => openLevelSettings(level);
  return openPopup({
    title: T('settings'), hard, width: WIDTH,
    build(content, close) {
      const leave = once((next) => close(null).then(next));
      commonRows(content, leave, reopen);
      const home = button('btn_negative', 200, T('home'), { icon: 'icon_exit', iconW: 24, size: 19 });
      home.style.marginTop = '6px';
      content.appendChild(home);
      onTap(home, () => { play('click'); leave(async () => { if (won() || (await confirmQuit({ hard, loses: loses() }))) onHome(); }); });
      const restart = button('btn_primary', 200, T('restart'), { icon: 'icon_restart', iconW: 22, size: 19 });
      content.appendChild(restart);
      onTap(restart, () => { play('click'); leave(onRestart); });
      if (loses()) {
        // What the two buttons cost: "-1" and the heart (D086, D088; red, D098).
        const note = el('div', 'row rel', content);
        note.style.gap = '4px';
        const text = label(T('settings.cost'), 'rel t-dark', note);
        text.style.fontSize = '13px';
        fit(text, 200);
        sprite(HEART, 20, 'rel', note);
      }
    },
  });
}

/**
 * "Are you sure?" before a level is left for Home. Resolves true when the player says Quit.
 * `loses`: the level also costs a life, which the window shows as "-1" and the heart.
 */
export function confirmQuit({ hard = false, loses = false } = {}) {
  const { done } = openPopup({
    title: T('sure'), hard, width: 290,
    build(content, close) {
      const art = piece('icon_warning', 66, content);
      if (art) art.style.marginTop = '6px';
      const text = label(T('lose'), 'rel t-dark lines', content);
      Object.assign(text.style, { fontSize: '19px', marginTop: art ? '0' : '10px' });
      fit(text, 210);
      if (loses) {
        const cost = el('div', 'row rel', content);
        cost.style.gap = '4px';
        label('-1', 'rel t-dark t-num', cost).style.fontSize = '20px';
        sprite(HEART, 26, 'rel', cost);
      }
      const quit = button('btn_negative', 190, T('quit'), { size: 20 });
      content.appendChild(quit);
      onTap(quit, () => { play('click'); close(true); });
    },
  });
  return done.then((result) => result === true);
}

/** Privacy Policy or Terms of Service: a window of placeholder text. Closing it runs `back`. */
export function openDoc(id, back) {
  const doc = DOCS[id];
  const { done } = openPopup({
    title: T(doc.title), width: WIDTH,
    build(content) {
      content.style.gap = '9px';
      doc.text.forEach((line, i) => {
        const p = label(T(line), 'rel t-dark para', content);
        Object.assign(p.style, { width: `${rowWidth() - 6}px`, fontSize: i === 0 ? '16px' : '14px' });
        if (i === 0) p.style.marginTop = '8px';
        if (i === doc.text.length - 1) p.style.marginBottom = '8px';
      });
    },
  });
  done.then(() => back?.());
  return done;
}

/**
 * The Language window: the eleven languages one under the other, each in its own name, the
 * chosen one with the check mark. A tap changes every text at once and is saved. Closing it
 * runs `back`.
 */
export function openLanguage(back) {
  const { done } = openPopup({
    title: T('language'), width: WIDTH,
    build(content, close) {
      content.style.gap = '0';
      const rows = new Map();
      const mark = () => { for (const [code, tick] of rows) tick.style.visibility = code === language() ? 'visible' : 'hidden'; };
      LANGUAGES.forEach(([name, code], i) => {
        const node = el('div', 'row', content);
        Object.assign(node.style, { width: `${rowWidth()}px`, height: '29px', justifyContent: 'space-between' });
        if (i === 0) node.style.marginTop = '4px';
        const text = label(name, 'rel t-dark', node);
        text.style.fontSize = '17px';
        text.lang = code;
        rows.set(code, sprite('badge_check', 21, 'rel', node));
        onTap(node, () => {
          if (code === language()) return;
          play('select');
          save.setLanguage(code);
          setLanguage(code);
          mark();
        });
      });
      mark();
      const ok = button('btn_primary', 180, T('close'), { size: 19 });
      ok.style.marginTop = '8px';
      content.appendChild(ok);
      onTap(ok, () => { play('click'); close(null); });
    },
  });
  done.then(() => back?.());
  return done;
}
