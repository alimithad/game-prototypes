// Home (the Play screen, img16): the knitted model of the level the player is on, on its
// pedestal, with the level before it and the one after it at the sides, Play, and the bottom
// bar. The player does not choose a level here (D101): Play starts the level they are on.
// A model is without its colours until its level is won; coming back from a win, the model
// just won takes its colours and the row moves on to the next one.
import { cssUrl, levelInfo, levelUrl } from './assets.js';
import { play } from './audio.js';
import { STAGE_W } from './config.js';
import { T, animate, el, fit, heightOf, label, onTap, place, sprite, wait } from './dom.js';
import { createNav, createTopBar } from './hud.js';
import { bubble } from './popups.js';
import * as save from './store.js';

const STEP = 168; // from the middle of the screen to a level at the side

/** Where the triangle drawn on btn_play ends, against the plate's width (the same in both sets). */
export const TRIANGLE = 0.275;

export function createHome(app) {
  const root = el('div', 'screen hidden', app.stage);
  const bg = el('div', 'bg', root);
  bg.style.backgroundImage = cssUrl('bg_home');
  const top = createTopBar(app, root);
  const logo = sprite('logo', 292, '', root);
  const stageBox = el('div', '', root);
  Object.assign(stageBox.style, { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 });
  const total = app.levels.length;
  let shown = 1;
  let run = 0; // a newer drawing ends what an older one still had to do

  // A model stands on its pedestal by its foot, not by the middle of its image: the image is
  // cut to the model's outline, and the disc or stand it rests on is often not under the
  // middle of that (the foot is measured by the asset step, manifest levels[id].model.foot).
  // Returns how far the box of the model moves so that the foot is over the pedestal's middle.
  function footShift(id, w, h) {
    const m = levelInfo(id)?.model;
    if (!m || m.foot == null) return 0;
    const drawn = m.w * Math.min(w / m.w, h / m.h); // the image is fitted into the box
    return (0.5 - m.foot) * drawn;
  }
  // Where the pedestal, the model and the number plate of level `id` stand: place 0 is the
  // middle, -1 and 1 the sides (small, half off the screen), -2 and 2 out of sight.
  function boxes(at, pedY, id) {
    if (at === 0) {
      const pedH = heightOf('pedestal', 250);
      return { ped: [STAGE_W / 2 - 125, pedY, 250, pedH], model: [STAGE_W / 2 - 120 + footShift(id, 240, 226), pedY - 226 + 26, 240, 226], plate: [STAGE_W / 2 - 48, pedY + pedH * 0.42, 96, heightOf('plate_number', 96)] };
    }
    const cx = STAGE_W / 2 + at * STEP, pedH = heightOf('pedestal', 112);
    return { ped: [cx - 56, pedY - 44, 112, pedH], model: [cx - 52 + footShift(id, 104, 104), pedY - 44 - 104 + 16, 104, 104], plate: [cx - 27, pedY - 44 + pedH * 0.42, 54, heightOf('plate_number', 54)] };
  }
  const put = (node, [x, y, w, h]) => Object.assign(node.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });

  /** The three pieces of one level at a place of the row. */
  function level(id, at, pedY) {
    const b = boxes(at, pedY, id);
    const ped = sprite('pedestal', b.ped[2], '', stageBox);
    put(ped, b.ped);
    const model = el('div', 'spr model', stageBox);
    Object.assign(model.style, { backgroundImage: `url("${levelUrl(id, 'm')}")`, backgroundSize: 'contain', backgroundPosition: '50% 100%' });
    put(model, b.model);
    if (!save.isDone(id)) model.classList.add('uncoloured');
    const w = b.plate[2];
    const plate = sprite('plate_number', w, '', stageBox);
    put(plate, b.plate);
    const t = label(String(id), 't-light t-num', plate);
    Object.assign(t.style, { left: 0, right: 0, top: `${b.plate[3] / 2 - w * 0.115}px`, fontSize: `${w * 0.24}px` });
    if (save.isDone(id)) { const c = sprite('badge_check', w * 0.3, '', plate); place(c, w * 0.76, -w * 0.08); }
    if (at !== 0) for (const node of [ped, model, plate]) node.style.opacity = 0.96;
    return { id, at, nodes: { ped, model, plate } };
  }

  /**
   * Draws the row around the level `shown`. `slide`: the row has just moved one level on, and
   * every piece comes from the place it had before. `fresh`: this level was just won, its
   * model takes its colours while the player looks.
   */
  function draw({ slide = false, fresh = 0 } = {}) {
    const mine = ++run;
    stageBox.textContent = '';
    const H = app.H;
    const pedW = 250, pedH = heightOf('pedestal', pedW);
    const playW = 252, playH = heightOf('btn_play', playW);
    const navH = heightOf('nav_bar', STAGE_W);
    // The pedestal stands a little below the middle; it moves up when the pedestal and Play
    // would not fit above the bottom bar.
    const GAP = 14; // least room above and below Play
    const pedY = Math.round(Math.min(H * 0.56, H - navH - GAP - playH - GAP - pedH));
    const row = [];
    // While the row slides, the level that leaves at the left is still there to be seen.
    for (const at of slide ? [-2, -1, 1, 0] : [-1, 1, 0]) {
      const id = shown + at;
      if (id >= 1 && id <= total) row.push(level(id, at, pedY));
    }
    const big = row.find((r) => r.at === 0).nodes.model;
    const float = () => { if (mine === run) big.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-5px)' }, { transform: 'translateY(0)' }], { duration: 2600, iterations: Infinity, easing: 'ease-in-out' }); };
    if (slide) {
      const moves = [];
      for (const r of row) {
        const from = boxes(r.at + 1, pedY, r.id);
        for (const [key, node] of Object.entries(r.nodes)) {
          const a = from[key], b = boxes(r.at, pedY, r.id)[key];
          node.style.transformOrigin = '0 0';
          moves.push(animate(node, [{ transform: `translate(${a[0] - b[0]}px, ${a[1] - b[1]}px) scale(${a[2] / b[2]}, ${a[3] / b[3]})` }, { transform: 'translate(0, 0) scale(1, 1)' }], { duration: 520, easing: 'cubic-bezier(.45, 0, .25, 1)' }));
        }
      }
      Promise.all(moves).then(() => {
        if (mine !== run) return;
        for (const r of row) if (r.at === -2) for (const node of Object.values(r.nodes)) node.remove();
        big.style.transform = '';
        float();
      });
    } else float();
    if (fresh) {
      const won = row.find((r) => r.id === fresh)?.nodes.model;
      if (won) { won.classList.add('uncoloured'); void won.offsetWidth; won.classList.remove('uncoloured'); }
    }

    // Play stands in the middle of the room between the pedestal and the bottom bar. (The three
    // dots that stood here did nothing and are gone.)
    const below = pedY + pedH;
    const playY = below + Math.max(GAP, (H - navH - below - playH) / 2);
    const btn = sprite('btn_play', playW, '', stageBox);
    place(btn, STAGE_W / 2 - playW / 2, playY);
    const t = label(T('play'), 't-btn', btn);
    Object.assign(t.style, { left: '34px', right: 0, top: `${playH / 2 - 21}px`, fontSize: '38px' });
    // The plate carries a triangle at its left: the text stays clear of it (TRIANGLE of the width).
    fit(t, 34 + playW - 2 * (playW * TRIANGLE + 5));
    // Every level won: the player stays here. Play is pale and opens nothing; a small line
    // between the pedestal and Play says so, and a tap on Play says it again in a bubble.
    if (save.allDone(total)) {
      btn.classList.add('spent');
      const note = label(T('alldone'), 't-light lines', stageBox);
      Object.assign(note.style, { left: 0, right: 0, top: `${(below + playY) / 2 - 15}px`, fontSize: '14px', zIndex: 1 });
      fit(note, STAGE_W - 60);
      // The bubble stands on Play itself, under the line it repeats.
      onTap(btn, () => { play('click'); bubble(T('alldone'), STAGE_W / 2, playY + playH * 0.92, 2200); });
      return mine;
    }
    // Always the level the player is on, also while the row still shows the one just won.
    onTap(btn, async () => { play('click'); if (await app.needLife()) app.show('game', { level: save.currentLevel(total) }); });
    return mine;
  }

  /** Back from a win: the model just won in colour, then on to the next level at its right. */
  async function arrive(won, current) {
    shown = won;
    const mine = draw({ fresh: won });
    await wait(1100);
    if (mine !== run || root.classList.contains('hidden')) return;
    shown = current;
    draw({ slide: true });
  }

  let nav = null;
  function layout() {
    place(logo, STAGE_W / 2 - 146, 68);
    nav?.remove();
    nav = createNav(app, root, 'home');
    shown = save.currentLevel(total);
    draw();
  }
  return {
    el: root, layout,
    /** `won`: the level that was just won, when the player comes from its win screen. */
    enter(params = {}) {
      top.refresh();
      const current = save.currentLevel(total);
      if (params.won && params.won === current - 1) arrive(params.won, current);
      // The last level just won: its model takes its colours, and there is no next one to slide to.
      else if (params.won && params.won === total && save.allDone(total)) { shown = total; draw({ fresh: total }); }
      else { shown = current; draw(); }
    },
  };
}
