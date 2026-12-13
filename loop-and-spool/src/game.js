// The game screen: tableau, spools, boosters, and everything a move sets off. The rules
// are in rules.js; this file asks them what is allowed and shows what happened.
import { art, cssUrl, levelImage, levelMap, levelUrl, part, unknitMode, tune } from './assets.js';
import { play } from './audio.js';
import { columnsFor, freePlace, placeBox } from './board.js';
import { BOOSTERS, BOOSTER_GIFT, BOOSTER_PACK, BOOSTER_UNLOCK, COLOURS, COMBO, HINT, INTRO, REWARD, STAGE_W, packCost, playOnCost } from './config.js';
import { OVERSHOOT, T, animate, coinSize, el, fit, fmt, heightOf, label, onTap, place, setSprite, sprite, turnOn, wait, write } from './dom.js';
import { tapTarget } from './haptics.js';
import * as fx from './fx.js';
import { FAST } from './flags.js';
import { banner, bubble, button, openPopup, overlayHost, panel } from './popups.js';
import { addShortSpool, applyMove, canShuffle, isStuck, isWon, makeSpool, makeState, movable, moveBlock, undoMove } from './rules.js';
import { openLevelSettings } from './settings.js';
import { nothingNew, onlyToAndFro, stateKey } from './solver.js';
import { check, findShuffle, watch } from './solverclient.js';
import { SpoolView } from './spoolview.js';
import * as save from './store.js';
import { Tableau } from './tableau.js';

/** The top bar: the margin at its sides and the line its pieces are centred on, as on Home and in the Shop (hud.js). */
const BAR = { side: 12, mid: 35 };
const BAR_LOGO = false;
/** Where the settings button of the level's bar stands between its two places (see layout): one number to move it. */
const GEAR_AT = 0.5;
/** Where the wooden frame of the tableau begins, under the bar. */
const FRAME_TOP = 58;
const BOOSTER_ICON = { undo: 'icon_undo', shuffle: 'icon_shuffle', extra: 'icon_extra_spool' };
/**
 * D123, the yarn going from spool to spool: the strand's thickness (it was 6.5), how much it
 * swings at first (1 before), and how many short ticks sound while each layer winds on.
 */
const TRANSFER = { strand: 8, swing: 1.35, ticks: 3 };
/**
 * D123, the end of a level: after the frame has come to the middle and shone, the picture
 * shrinks and fades while the level's coloured model from Home grows out of sparkles in its
 * place. `wait` ms after the shine; the model is `height` of the frame high.
 */
const MODEL = { wait: 450, fade: 520, grow: 720, height: 1.1 };
/** Room under the board for the sentence of a level's new piece (two lines). */
const TIP_ROOM = 44;

export function createGame(app) {
  const root = el('div', 'screen game hidden', app.stage);
  const bg = el('div', 'bg', root);

  // ---- tableau
  const frame = el('div', 'frame', root); // filled by layout(): the wooden frame, picture and shine
  frame.style.position = 'absolute';
  const canvas = el('canvas', '', frame);
  canvas.style.position = 'absolute';
  const shineBox = el('div', '', frame);
  Object.assign(shineBox.style, { position: 'absolute', overflow: 'hidden', pointerEvents: 'none' });
  let wood = null;
  const plate = sprite('progress_plate', 148, '', root);
  const fillBox = el('div', '', plate);
  Object.assign(fillBox.style, { position: 'absolute', overflow: 'hidden', width: '0px', transition: 'width .35s ease-out' });
  const fill = sprite('progress_fill', 10, '', fillBox);
  const pct = label('0%', 't-dark t-num', plate);

  // ---- top bar (D103): coins at the left, the level in the middle, settings at the right.
  // The coin plate stands where the Shop's stands, so it does not move when the Shop opens
  // over the level.
  const bar = el('div', 'topbar', root);
  const settingsBtn = sprite('btn_settings', 44, '', bar);
  // The logo stood between the settings and the level plate until D103; the bar has three
  // pieces now. BAR_LOGO brings it back, small, in the room at the right end of the bar.
  const logo = BAR_LOGO ? sprite('logo', 54, '', bar) : null;
  const levelPlate = sprite('plate_level', 112, '', bar);
  const levelText = label('', 't-dark', levelPlate);
  const coinPlate = sprite('plate_coin', 104, '', bar);
  const coinText = label('', 't-light t-num', coinPlate);
  onTap(settingsBtn, () => openSettings());
  // The coin plate opens the shop over the level (D101), from the first level on; not while
  // the win screen pays the reward out.
  onTap(coinPlate, () => { if (S && !S.won) { play('click'); app.openShop(); } });

  // ---- board and boosters
  const shade = el('div', 'dim', root); // behind the board while a spool is picked for Shuffle
  shade.style.pointerEvents = 'none';
  const board = el('div', 'board', root);
  board.style.top = '0'; board.style.bottom = '0';
  const boosters = el('div', 'boosters', root);
  const boosterEls = {};
  ['undo', 'shuffle', 'extra'].forEach((kind) => {
    const b = el('div', 'booster', boosters);
    sprite('booster_plate', 72, 'plate', b);
    sprite('booster_plate_off', 72, 'plate-off', b);
    const icon = sprite(BOOSTER_ICON[kind], 46, 'icon', b);
    place(icon, 13, 36 - heightOf(BOOSTER_ICON[kind], 46) / 2);
    const badge = sprite('badge_count', 28, '', b);
    place(badge, 50, 48);
    const n = label('', 'badge-n t-num', badge);
    Object.assign(n.style, { left: 0, right: 0, top: '6px' });
    b.badge = badge; b.count = n;
    onTap(b, () => useBooster(kind));
    boosterEls[kind] = b;
  });
  const targetHead = el('div', '', root); // "Shuffle! Select a spool" (V10)
  Object.assign(targetHead.style, { position: 'absolute', left: 0, right: 0, top: 0, display: 'none', pointerEvents: 'none' });
  // The sentence of the level's new piece (intro.<kind>.text), under the board and above the
  // boosters, while a level that brings a piece is played (after Tangle Flow's tip line).
  const tipLine = label('', 't-dark wrap game-tip', root);
  Object.assign(tipLine.style, { left: '24px', right: '24px', fontSize: '15px', display: 'none' });
  const endLayer = el('div', 'overlay hidden', root); // win and fail
  endLayer.style.zIndex = 20;

  let S = null; // the level being played
  let L = {}; // layout numbers of the current stage size
  let tableau = null;
  let views = [];
  let hintNode = null;
  let shownCoins = 0;
  let transfers = 0; // counts the yarn transfers; see transfer()
  let coinsHeld = false;

  save.onChange(() => { if (!coinsHeld) setCoins(save.store().coins); });
  function setCoins(n) { shownCoins = n; coinText.textContent = fmt(n); coinText.style.fontSize = `${coinSize(fmt(n))}px`; }

  // ------------------------------------------------------------ layout
  function layout() {
    const H = app.H;
    // The coin plate at the left margin, the level plate in the middle, the settings button
    // to the right of it.
    const COIN_W = 104, LEVEL_W = 112, GEAR_W = 44;
    const levelX = STAGE_W / 2 - LEVEL_W / 2;
    const gap = levelX - (BAR.side + COIN_W);
    // Between two places: as far from the level plate as the coin plate is (GEAR_AT 0), and
    // at the right margin, where Home's settings button stands (GEAR_AT 1).
    const near = levelX + LEVEL_W + gap, far = STAGE_W - BAR.side - GEAR_W;
    const gearX = Math.round(near + (far - near) * GEAR_AT);
    place(settingsBtn, gearX, BAR.mid - GEAR_W / 2);
    if (logo) place(logo, STAGE_W - BAR.side - 54, BAR.mid - heightOf('logo', 54) / 2);
    // A tall level plate (one with ornaments above and below) moves up so that it ends above the frame.
    const levelH = heightOf('plate_level', 112);
    place(levelPlate, STAGE_W / 2 - 56, Math.min(BAR.mid - levelH / 2, FRAME_TOP - 1 - levelH));
    // A set whose plate carries ornaments at its ends gives the text less room (layout.plateLevel).
    const levelSize = tune('plateLevel.size', 13);
    Object.assign(levelText.style, { left: 0, right: 0, top: `${heightOf('plate_level', 112) / 2 - levelSize * 0.54 + tune('plateLevel.dy', 0)}px`, fontSize: `${levelSize}px`, letterSpacing: tune('plateLevel.spacing', '.3px') });
    fit(levelText, tune('plateLevel.room', 74));
    place(coinPlate, BAR.side, BAR.mid - heightOf('plate_coin', 104) / 2);
    Object.assign(coinText.style, { left: '34px', right: '30px', top: `${heightOf('plate_coin', 104) / 2 - 8}px`, fontSize: '15px' });

    // The frame holds a 2:1 picture. Its image is wider than that, so only its middle band
    // is stretched: the wood and the corners keep their shape.
    const fw = Math.max(332, Math.min(380, 332 + (H - 715) * 0.45));
    const f = art().metrics.frame, fp = part('frame_tableau');
    const k = fw / fp.w;
    const natural = fp.h * k;
    const pw = (f.right - f.left) * fw, ph = pw / 2;
    const fh = ph + (f.top + 1 - f.bottom) * natural;
    const fx0 = (STAGE_W - fw) / 2, fy0 = FRAME_TOP;
    wood?.node.remove();
    wood = panel('frame_tableau', fw, f.top + 0.07, 1 - f.bottom + 0.07);
    Object.assign(wood.node.style, { position: 'absolute', left: 0, top: 0, height: `${fh}px` });
    frame.insertBefore(wood.node, frame.firstChild);
    Object.assign(frame.style, { left: `${fx0}px`, top: `${fy0}px`, width: `${fw}px`, height: `${fh}px` });
    // The picture reaches half a unit under the wood; its corners follow the frame's inner corners.
    for (const node of [canvas, shineBox]) Object.assign(node.style, { left: `${f.left * fw - 0.5}px`, top: `${f.top * natural - 0.5}px`, width: `${pw + 1}px`, height: `${ph + 1}px`, borderRadius: `${0.02 * fw}px` });
    L.pic = { x: fx0 + f.left * fw, y: fy0 + f.top * natural, w: pw, h: ph };
    L.frame = { x: fx0, y: fy0, w: fw, h: fh };

    const plateW = 148, plateH = heightOf('progress_plate', plateW);
    const px = (STAGE_W - plateW) / 2, py = fy0 + fh - plateH * 0.52;
    place(plate, px, py);
    const m = art().metrics.progress;
    const gw = (m.right - m.left) * plateW, gh = (m.bottom - m.top) * plateH;
    Object.assign(fillBox.style, { left: `${m.left * plateW}px`, top: `${m.top * plateH}px`, height: `${gh}px`, borderRadius: `${gh / 2}px` });
    Object.assign(fill.style, { left: 0, top: 0, width: `${gw}px`, height: `${gh}px` });
    L.groove = gw;
    Object.assign(pct.style, { left: 0, right: 0, top: `${m.top * plateH - 19}px`, fontSize: '15px' });

    L.boardTop = py + plateH + 2;
    L.boardBottom = H - 98;
    // A level that brings a new piece keeps its sentence under the board: the board ends above it.
    if (S && INTRO.includes(S.level.intro)) {
      L.boardBottom -= TIP_ROOM;
      // Not while the card of the piece is open (the user: "Gizlet"); it comes in when the card goes.
      Object.assign(tipLine.style, { top: `${H - 98 - TIP_ROOM + 2}px`, height: `${TIP_ROOM - 4}px`, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: S.cardOpen ? 0 : 1 });
    } else tipLine.style.display = 'none';
    boosters.style.top = `${H - 88}px`;
    ['undo', 'shuffle', 'extra'].forEach((kind, i) => place(boosterEls[kind], STAGE_W / 2 - 36 + (i - 1) * 112, 0));
    if (S) { placeAll(); updateProgress(); }
  }

  // Where spool i stands: on its place of the play area (board.js; D022, D109).
  function slotBox(i) {
    return placeBox(S.place[i], S.place, { width: STAGE_W, top: L.boardTop, bottom: L.boardBottom }, art().metrics.spool.aspect, S.cols);
  }
  function placeAll() {
    views.forEach((v, i) => { if (v) { const b = slotBox(i); v.setBox(b.cx, b.baseY, b.w); } });
  }
  function makeView(i) {
    const v = new SpoolView(board);
    v.hit.addEventListener('pointerdown', (event) => { event.preventDefault(); onSpool(i); });
    tapTarget(v.hit);
    return v;
  }
  const picPoint = ([fx_, fy_]) => [L.pic.x + fx_ * L.pic.w, L.pic.y + fy_ * L.pic.h];

  // ------------------------------------------------------------ level start
  async function enter({ level: id }) {
    const level = app.levels[id - 1];
    const token = S = {
      id, level, theme: level.theme,
      state: makeState(level.spools), place: level.spools.map((_, i) => i), cols: columnsFor(level.spools.length), extras: 0,
      history: [],
      moved: false, over: false, won: false, failing: false, lossCounted: false, seen: new Set(), dead: false, run: 0,
      selected: -1, mode: 'play', seq: 0, pending: new Set(), busy: true,
      final: id === app.levels.length, combo: { n: 0, at: -Infinity },
      playOns: 0, // Play Ons bought in this attempt (D126)
    };
    S.seen.add(stateKey(S.state)); // the position the level starts with has been played
    endLayer.classList.add('hidden'); endLayer.textContent = '';
    hintNode?.remove(); hintNode = null;
    cancelTargeting();
    bg.style.backgroundImage = cssUrl(level.theme === 'hard' ? 'bg_game_hard' : level.theme === 'superhard' ? 'bg_game_superhard' : 'bg_game');
    setSprite(levelPlate, level.theme === 'hard' ? 'plate_level_hard' : level.theme === 'superhard' ? 'plate_level_superhard' : 'plate_level', 112);
    write(levelText, T('level.plate', { n: id }));
    // The tip line: dark on the light ground, light on the dark grounds of Hard and Super Hard.
    if (INTRO.includes(level.intro)) write(tipLine, T(`intro.${level.intro}.text`));
    tipLine.classList.toggle('t-dark', level.theme === 'normal');
    tipLine.classList.toggle('t-light', level.theme !== 'normal');
    coinsHeld = false; setCoins(save.store().coins);
    for (const node of [bar, boosters, plate, frame, board]) { node.style.opacity = 1; node.style.transform = ''; node.style.zIndex = ''; }
    board.textContent = ''; views = [];
    tableau = null;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    layout();
    views = S.state.map((spool, i) => { const v = makeView(i); v.spool = spool; return v; });
    placeAll();
    updateBoosters();
    updateProgress();
    // V08: the play area slides in from the right.
    animate(board, [{ transform: `translateX(${STAGE_W}px)` }, { transform: 'translateX(0)' }], { duration: 360, easing: 'cubic-bezier(.2,1.1,.4,1)' });

    const [picture, outline, map] = await Promise.all([levelImage(id, 'p'), levelImage(id, 'o').catch(() => null), levelMap(id)]);
    if (token !== S) return;
    tableau = new Tableau(canvas, { picture, outline, map, mode: unknitMode(id) });
    updateProgress();
    app.preloadLevel(id + 1);

    // The last level opens with its own strip (D123): "Final Level!" on the Super Hard strip.
    if (S.final && !FAST) { await banner(T('final'), 'superhard'); if (token !== S) return; }
    else if (level.theme !== 'normal' && !FAST) { await banner(T(level.theme === 'hard' ? 'hard' : 'superhard'), level.theme); if (token !== S) return; }
    if (INTRO.includes(level.intro) && !save.store().seen[level.intro]) {
      S.cardOpen = true; tipLine.style.opacity = 0;
      await featureCard(level.intro, level);
      if (token !== S) return;
      S.cardOpen = false;
      animate(tipLine, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' });
      save.markSeen(level.intro);
    }
    // D125: a booster that is open for the first time comes with its window and one of it.
    for (const kind of BOOSTERS) {
      if (locked(kind) || save.store().seen[`booster.${kind}`]) continue;
      await boosterGift(kind);
      if (token !== S) return;
    }
    S.busy = false;
    if (HINT.includes(level.intro) && !save.store().seen[level.intro]) {
      hintNode = bubble(T(`hint.${level.intro}`), STAGE_W / 2, L.boardTop + 78, 7000);
      save.markSeen(level.intro);
    }
  }
  function leave() { S = null; hintNode?.remove(); }

  /**
   * V16, after Tangle Flow's "New Item Unlocked!" screen (the user asked for its structure):
   * the screen darkens;
   * a large two-line title; the piece itself as it looks in this level, in a glow with rays
   * and sparkles; one sentence on how it works in a cream plate; a pale "Tap to continue".
   * A tap anywhere closes it, and it is not shown again. The same sentence stays under the
   * board while the level is played (tipLine).
   */
  function featureCard(kind, level) {
    if (FAST) return Promise.resolve();
    return new Promise((resolve) => {
      const layer = el('div', 'overlay', root);
      layer.style.zIndex = 25;
      const dim = el('div', 'dim on', layer);
      dim.style.background = 'rgba(24, 12, 30, .86)';
      const H = app.H;
      const title = label(T('newitem.title'), 't-new lines', layer);
      Object.assign(title.style, { left: 0, right: 0, top: `${H * 0.1}px`, fontSize: '46px' });
      fit(title, STAGE_W - 30);
      animate(title, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 300, easing: OVERSHOOT });
      const cy = H * 0.45;
      // Behind the piece: rays that turn, a soft glow, a few sparkles.
      const burst = sprite('fx_burst', 300, '', layer);
      place(burst, STAGE_W / 2 - 150, cy - heightOf('fx_burst', 300) / 2);
      burst.animate([{ transform: 'rotate(0deg) scale(.95)' }, { transform: 'rotate(180deg) scale(1.05)' }, { transform: 'rotate(360deg) scale(.95)' }], { duration: 9000, iterations: Infinity });
      const glow = sprite('spool_glow', 190, '', layer);
      place(glow, STAGE_W / 2 - 95, cy - heightOf('spool_glow', 190) / 2);
      glow.animate([{ opacity: 0.75 }, { opacity: 1 }, { opacity: 0.75 }], { duration: 1600, iterations: Infinity });
      for (const [x, y, size, piece] of [[-92, -78, 30, 'fx_sparkle_big'], [86, -54, 18, 'fx_sparkle_small'], [-78, 70, 20, 'fx_sparkle_small'], [94, 62, 26, 'fx_sparkle_big']]) {
        const spark = sprite(piece, size, '', layer);
        place(spark, STAGE_W / 2 + x - size / 2, cy + y - heightOf(piece, size) / 2);
        spark.animate([{ transform: 'scale(.6)', opacity: 0.5 }, { transform: 'scale(1.1)', opacity: 1 }, { transform: 'scale(.6)', opacity: 0.5 }], { duration: 1400 + Math.abs(x) * 4, iterations: Infinity });
      }
      // The piece itself, as it looks in this level.
      const found = level.spools.find((s) => (kind === 'colored' ? s.lock != null : kind === 'knot' ? s.knot != null : kind === 'stripe' ? s.stripe : s.hidden?.some(Boolean)));
      const show = new SpoolView(layer);
      show.setBox(STAGE_W / 2, cy + 74, 116);
      show.render(makeSpool(found));
      // How it works, in a cream plate.
      const boxW = 344, boxH = heightOf('plate_timer', boxW);
      const box = sprite('plate_timer', boxW, '', layer);
      place(box, STAGE_W / 2 - boxW / 2, cy + 112);
      const text = label(T(`intro.${kind}.text`), 't-dark wrap', box);
      Object.assign(text.style, { left: '30px', right: '30px', top: '50%', transform: 'translateY(-50%)', fontSize: '18px' });
      const tap = label(T('tap'), 't-light', layer);
      Object.assign(tap.style, { left: 0, right: 0, top: `${Math.min(H - 56, cy + 112 + boxH + 40)}px`, fontSize: '19px', opacity: 0.6 });
      tap.animate([{ opacity: 0.35 }, { opacity: 0.7 }, { opacity: 0.35 }], { duration: 1800, iterations: Infinity });
      play('intro');
      animate(show.root, [{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: OVERSHOOT });
      animate(box, [{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 260, delay: 120, easing: 'ease-out' });
      const twinkle = setInterval(() => fx.sparkles(STAGE_W / 2, cy, 2, 95), 260);
      const close = () => { clearInterval(twinkle); play('click'); animate(layer, [{ opacity: 1 }, { opacity: 0 }], 150).then(() => { layer.remove(); resolve(); }); };
      setTimeout(() => layer.addEventListener('pointerdown', close, { once: true }), 350);
    });
  }

  // ------------------------------------------------------------ HUD
  function updateProgress() {
    const total = tableau ? tableau.total : S.level.picture.shares;
    const done = tableau ? tableau.knit.size : 0;
    const share = total ? done / total : 0;
    pct.textContent = `${Math.round(share * 100)}%`;
    fillBox.style.width = `${share * L.groove}px`;
  }
  // The player's boosters (D125: no free uses in a level; one of each comes with its window, boosterGift).
  const boosterCount = (kind) => save.store().inventory[kind];
  /**
   * A booster is shut until the player has reached its level (D114): the level being played
   * or the one the player is on, whichever is later. From then on it is open everywhere.
   */
  const locked = (kind) => Math.max(S.id, save.currentLevel(app.levels.length)) < BOOSTER_UNLOCK[kind];
  /** A short spool can be added while the play area has a free place for it (board.js, D109). */
  const hasRoom = () => freePlace(S.state, S.place, S.cols) >= 0;
  function boosterOff(kind) {
    if (kind === 'undo') return S.history.length === 0;
    if (kind === 'extra') return !hasRoom(); // no place left in the play area (D109)
    return !S.state.some((spool) => canShuffle(spool));
  }
  function updateBoosters() {
    for (const kind of Object.keys(boosterEls)) {
      const b = boosterEls[kind];
      const n = boosterCount(kind);
      const shut = locked(kind);
      // Shut: the dark plate, a pale icon, no badge, no text (the user, D114).
      b.classList.toggle('locked', shut);
      b.classList.toggle('off', shut || boosterOff(kind));
      b.badge.style.display = shut ? 'none' : '';
      // A count while there are uses left; the green plus when the next use costs coins (D082).
      b.badge.style.backgroundImage = cssUrl(n > 0 ? 'badge_count' : 'badge_plus');
      b.count.textContent = n > 0 ? String(n) : '';
    }
  }
  function boosterPoint(kind) {
    const b = boosterEls[kind];
    return [parseFloat(b.style.left) + 36, parseFloat(boosters.style.top) + 4];
  }
  // Who pays for a booster: one the player owns, then coins
  // (concept 8.6-19). When it comes to coins, a window says what the booster does and what a
  // pack of them costs (D112; D126: three Undos, three Shuffles, one Extra Spool), which go
  // to the player's boosters; the one the player asked for is then used at once. Without the coins the price button leads to the
  // shop, and the window comes back when the shop closes.
  async function agreeToPay(kind) {
    if (boosterCount(kind) > 0) return true;
    const token = S;
    for (;;) {
      const answer = await getMore(kind);
      if (token !== S || S.over) return false;
      if (answer === true) {
        if (!save.spendCoins(packCost(kind))) continue;
        save.addBooster(kind, BOOSTER_PACK[kind].n);
        play('buy');
        return true;
      }
      if (answer !== 'shop') return false;
      await new Promise((resolve) => app.openShop(resolve));
      if (token !== S || S.over) return false;
      // The shop brought boosters of this kind: nothing is left to buy here; the player taps the booster.
      if (boosterCount(kind) > 0) { updateBoosters(); return false; }
    }
  }
  /**
   * The window of a booster that has run out: title, the booster in a soft light with a few
   * sparkles, what it does, what one purchase brings (a pack), and the price. Every piece is one of
   * the set. Resolves with true (pay), 'shop' (the coins do not cover it) or null (closed).
   */
  function getMore(kind) {
    const cost = packCost(kind);
    const { done } = openPopup({
      title: T(`booster.${kind}.more`), hard: S.theme === 'hard', width: 286,
      build(content, close) {
        const spot = el('div', 'rel', content);
        Object.assign(spot.style, { width: '200px', height: '124px', marginTop: '2px' });
        const mid = 62;
        const light = sprite('fx_burst', 196, '', spot);
        place(light, 2, mid - heightOf('fx_burst', 196) / 2);
        const tile = sprite('booster_plate', 96, '', spot);
        place(tile, 52, mid - heightOf('booster_plate', 96) / 2);
        const icon = sprite(BOOSTER_ICON[kind], 62, '', spot);
        place(icon, 69, mid - heightOf(BOOSTER_ICON[kind], 62) / 2);
        for (const [x, y, size] of [[20, 16, 24], [174, 30, 16], [24, 94, 17], [170, 100, 22]]) place(sprite('fx_sparkle_small', size, '', spot), x - size / 2, y - heightOf('fx_sparkle_small', size) / 2);
        const text = label(T(`booster.${kind}.text`), 'rel wrap t-dark', content);
        Object.assign(text.style, { width: '214px', fontSize: '15px' });
        // What one purchase brings: a pack of uses.
        const band = sprite('plate_timer', 150, 'rel', content);
        const row = el('div', 'row', band);
        Object.assign(row.style, { position: 'absolute', inset: 0, gap: '6px' });
        sprite(BOOSTER_ICON[kind], 26, 'rel', row);
        // A pack of three shows x3; a single use (Extra Spool, D126) +1.
        const n = BOOSTER_PACK[kind].n;
        label(n > 1 ? `x${n}` : `+${n}`, 'rel t-dark t-num', row).style.fontSize = '19px';
        const b = button('btn_primary', 170, fmt(cost), { icon: 'icon_coin', iconW: 26 });
        content.appendChild(b);
        // The button is as bright without the coins: it then leads to the shop.
        onTap(b, () => { play('click'); close(save.store().coins >= cost ? true : 'shop'); });
      },
    });
    return done;
  }
  function charge(kind) {
    save.takeBooster(kind); // a bought pack is among the player's boosters by now (agreeToPay)
  }
  /**
   * D125: the first level a booster is open in. The screen darkens and the booster's button
   * glows and pulses above it while a window (after Tangle Flow's "Unlocked!" window, in this
   * game's pieces) says what it does; closing it gives one of it, and its button counts 1.
   * Shown once; without a screen (?fast) the booster is given all the same.
   */
  async function boosterGift(kind) {
    const give = () => { save.addBooster(kind, BOOSTER_GIFT); save.markSeen(`booster.${kind}`); updateBoosters(); };
    if (FAST) { give(); return; }
    const { done } = openPopup({
      title: T('booster.new'), hard: S.theme === 'hard', width: 286,
      build(content, close) {
        const spot = el('div', 'rel', content);
        Object.assign(spot.style, { width: '200px', height: '124px', marginTop: '2px' });
        const mid = 62;
        const light = sprite('fx_burst', 196, '', spot);
        place(light, 2, mid - heightOf('fx_burst', 196) / 2);
        light.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(360deg)' }], { duration: 9000, iterations: Infinity });
        const tile = sprite('booster_plate', 96, '', spot);
        place(tile, 52, mid - heightOf('booster_plate', 96) / 2);
        const icon = sprite(BOOSTER_ICON[kind], 62, '', spot);
        place(icon, 69, mid - heightOf(BOOSTER_ICON[kind], 62) / 2);
        for (const [x, y, size] of [[20, 16, 24], [174, 30, 16], [24, 94, 17], [170, 100, 22]]) place(sprite('fx_sparkle_small', size, '', spot), x - size / 2, y - heightOf('fx_sparkle_small', size) / 2);
        const text = label(T(`booster.${kind}.text`), 'rel wrap t-dark', content);
        Object.assign(text.style, { width: '214px', fontSize: '15px' });
        // What it gives: one of it.
        const band = sprite('plate_timer', 150, 'rel', content);
        const row = el('div', 'row', band);
        Object.assign(row.style, { position: 'absolute', inset: 0, gap: '6px' });
        sprite(BOOSTER_ICON[kind], 26, 'rel', row);
        label(`+${BOOSTER_GIFT}`, 'rel t-dark t-num', row).style.fontSize = '19px';
        const ok = button('btn_primary', 170, T('gotit'), { size: 22 });
        content.appendChild(ok);
        onTap(ok, () => { play('click'); close(true); });
      },
    });
    // Above the dark layer, where the button is: the button itself, glowing and pulsing.
    const b = boosterEls[kind];
    const shine = el('div', 'overlay', overlayHost());
    shine.style.pointerEvents = 'none';
    const x = parseFloat(b.style.left), y = parseFloat(boosters.style.top);
    const glow = sprite('fx_burst', 150, '', shine);
    place(glow, x + 36 - 75, y + 36 - heightOf('fx_burst', 150) / 2);
    glow.animate([{ transform: 'rotate(0deg) scale(.9)', opacity: 0.75 }, { transform: 'rotate(180deg) scale(1.08)', opacity: 1 }, { transform: 'rotate(360deg) scale(.9)', opacity: 0.75 }], { duration: 2400, iterations: Infinity });
    const copy = b.cloneNode(true);
    copy.classList.remove('off', 'locked');
    copy.querySelector('.badge-n')?.parentElement?.remove();
    place(copy, x, y);
    shine.appendChild(copy);
    copy.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { duration: 900, iterations: Infinity, easing: 'ease-in-out' });
    await done;
    shine.remove();
    give();
    play('buy');
    // The count shows on the button: it pops, and a "+1" rises from it.
    animate(b, [{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.4 }, { transform: 'scale(1)' }], { duration: 360, easing: OVERSHOOT });
    fx.sparkles(x + 36, y + 30, 5, 26);
  }

  // ------------------------------------------------------------ input
  function select(i) {
    if (S.selected >= 0) views[S.selected]?.setSelected(false);
    S.selected = i;
    if (i >= 0) views[i]?.setSelected(true);
  }
  function onSpool(i) {
    if (!S || S.over || S.busy) return;
    if (S.mode === 'shuffle') { pickForShuffle(i); return; }
    const spool = S.state[i];
    if (!spool || !views[i]) return;
    if (hintNode) { hintNode.remove(); hintNode = null; }
    if (S.selected === -1) {
      if (movable(spool) === 0) {
        if (spool.knot !== null) { views[i].twitchKnot(); play('invalid'); } // D123: the knot is what holds it
        else if (spool.stripe || spool.layers.length > 0) { views[i].shake(); play('invalid'); }
        return;
      }
      select(i); play('select');
      return;
    }
    if (S.selected === i) { select(-1); play('select', { rate: 0.85 }); return; }
    const from = S.selected;
    const block = moveBlock(S.state, from, i);
    if (block === null) { select(-1); doMove(from, i); return; }
    // A spool of another colour, or a full one, simply becomes the selection.
    if ((block === 'colour' || block === 'full') && movable(spool) > 0) { select(i); play('select'); return; }
    play('invalid');
    // D123: what stops the move shows itself. A knot (on either spool) twitches, a Colored
    // Spool flashes in its colour, a Stripe Spool flashes the patch that comes next; a full
    // spool or one of another colour shakes, as before.
    if (block === 'tied') { for (const k of [from, i]) if (S.state[k]?.knot !== null) views[k]?.twitchKnot(); }
    else if (block === 'locked') views[i].flashLock();
    else if (block === 'order') views[i].flashPatch();
    else views[i].shake(); // V25
    if (block === 'reserved') { // V24: this colour belongs on its Colored Spool
      const colour = S.state[from].layers.at(-1);
      views[S.state.findIndex((s) => s && s.lock === colour)]?.pulse();
    }
  }

  // ------------------------------------------------------------ moves
  function doMove(from, to) {
    const prev = S.state;
    const res = applyMove(prev, from, to);
    if (!res) return;
    S.state = res.state; S.moved = true; S.seq++;
    if (res.completed) S.history = []; else S.history.push(res); // a completed spool cannot be taken back (D051)
    play('move');
    const leaving = res.completed ? views[to] : null;
    const target = res.completed
      ? { ...prev[to], layers: [...prev[to].layers, ...Array(res.count).fill(res.colour)], hidden: [...prev[to].hidden, ...Array(res.count).fill(false)] }
      : res.state[to];
    const done = transfer({
      vf: views[from], vt: views[to], count: res.count, colour: res.colour,
      srcAfter: res.state[from], dstShown: target,
      srcTop: prev[from].layers.length - 1, dstCount: prev[to].layers.length, revealed: res.revealed,
    });
    // Knots this move unties keep their ribbon on screen until it is cut.
    const untied = res.untied.map((index) => ({ index, view: views[index], colour: prev[index].knot, chained: res.chain.find((c) => c.index === index) ?? null }));
    for (const u of untied) {
      if (u.chained) views[u.index] = null;
      else u.view.render(res.state[u.index], { holdKnot: u.colour });
    }
    if (res.completed) views[to] = null;
    updateBoosters();
    const token = S;
    track((async () => {
      await done;
      if (token !== S) return;
      if (!res.completed) return;
      await complete(leaving, res.completed, to, token);
      for (const u of untied) {
        if (token !== S) return;
        await cutKnot(u.view, u.colour);
        if (u.chained) await complete(u.view, u.chained, u.index, token);
        else if (views[u.index] === u.view && S.state[u.index]) u.view.render(S.state[u.index]);
      }
    })());
    afterChange({ move: true });
  }
  // Animations in flight; the win and fail screens wait for them.
  function track(promise) {
    const token = S;
    token.pending.add(promise);
    promise.catch((error) => console.error(error)).then(() => { token.pending.delete(promise); if (token === S && token.pending.size === 0) settle(); });
  }
  function settle() {
    if (S.won && !S.winShown) win();
    else if (S.failing && !S.failShown) fail();
  }
  /**
   * After every change of the position (D106): won; or no move is left, and "No more moves"
   * comes at once; or the level can no longer be finished. Knowing that does not end the
   * level: the player plays on as long as there is something new to play. The screen comes
   * when every position that can still be reached has been played already in this run, so
   * that the only moves left lead round in a circle.
   * `move`: the change was a move of the player's. A booster or Play On starts a new run:
   * what was seen is forgotten and the position is judged anew.
   */
  function afterChange({ move = false } = {}) {
    const token = S;
    if (!move) { S.seen = new Set(); S.dead = false; S.run += 1; }
    const run = S.run;
    S.seen.add(stateKey(S.state));
    const end = () => { S.over = true; S.failing = true; if (S.pending.size === 0) settle(); };
    if (isWon(S.state)) { S.over = true; S.won = true; if (S.pending.size === 0) settle(); return; }
    if (isStuck(S.state)) { end(); return; }
    // A level that cannot be finished stays so whatever is moved: the solver is asked until
    // it says so once in a run, and no more after that. Then the level ends at once if the moves
    // left only carry yarn to and fro (D119, D122), otherwise when nothing new is left (D106).
    const over = () => onlyToAndFro(S.state) || nothingNew(S.state, S.seen);
    if (S.dead) { if (over()) end(); return; }
    watch(S.state).then((status) => {
      if (token !== S || run !== S.run || S.over || S.dead) return;
      // A search that ran out judges nothing.
      if (status !== 'unsolvable') return;
      S.dead = true;
      if (over()) end();
    });
  }

  /**
   * V20: yarn runs from one spool to another. The layers that leave thin out, the layers
   * that arrive thicken, and a strand joins the two while they do.
   */
  function transfer({ vf, vt, count, colour, srcAfter, dstShown, srcTop, dstCount, revealed }) {
    // Each of the two spools remembers the latest transfer that touched it.
    const turn = (transfers += 1);
    vf.turn = turn; vt.turn = turn;
    vf.render(srcAfter);
    // V14: a wrapped layer that has just become the top stays wrapped until the yarn above it has gone.
    const cover = revealed ? vf.makeLayer(srcAfter.layers.at(-1), true, srcAfter.layers.length - 1, vf.layers) : null;
    const ghosts = [];
    for (let idx = srcTop - count + 1; idx <= srcTop; idx++) ghosts.unshift(vf.makeLayer(colour, false, idx, vf.layers));
    vt.render(dstShown);
    // The layers that arrive rest as they are drawn: in sight. Only their animation hides them
    // while the yarn is on its way, so a layer cannot stay unseen if its animation is lost.
    const incoming = vt.layerEls.slice(dstCount, dstCount + count);
    let moved = 0;
    // D123: a thicker strand that gives more, and the yarn unwinds and winds on.
    const strand = fx.strand(colour, () => vf.layerPoint(srcTop - Math.min(moved, count - 1)), () => vt.layerPoint(dstCount + Math.min(moved, count - 1)), { lift: 44, thickness: TRANSFER.strand, swing: TRANSFER.swing });
    const lead = 150;
    strand.extend(lead);
    for (let j = 0; j < count; j++) {
      const delay = lead + j * 100;
      const turnWay = j % 2 ? -1 : 1;
      // Leaving: it turns a little as it thins out, like yarn coming off.
      animate(ghosts[j], [
        { transform: 'rotate(0deg) scale(1, 1)', opacity: 1 },
        { transform: `rotate(${-5 * turnWay}deg) scale(.97, .62)`, opacity: 1, offset: 0.4 },
        { transform: `rotate(${8 * turnWay}deg) scale(.9, .12)`, opacity: 0 },
      ], { duration: 300, delay, easing: 'ease-in' });
      // Arriving: it winds on, presses down a moment and springs back.
      animate(incoming[j], [
        { transform: 'scale(.92, .12)', opacity: 0 },
        { transform: 'scale(1.07, .8)', opacity: 1, offset: 0.62 },
        { transform: 'scale(.98, 1.07)', opacity: 1, offset: 0.82 },
        { transform: 'scale(1, 1)', opacity: 1 },
      ], { duration: 340, delay, easing: 'ease-out' }).then(() => { moved = j + 1; });
      // Short ticks while it winds on (the 'knit' sound, a little higher for each layer).
      for (let k = 0; k < TRANSFER.ticks; k++) play('knit', { delay: delay + 120 + k * 55, volume: 0.45, rate: 1.05 + j * 0.08 + k * 0.04 });
    }
    return wait(lead + (count - 1) * 100 + 340).then(() => {
      strand.retract(100);
      play('land');
      for (const node of ghosts) node.remove();
      // Whatever became of the animations, the yarn that arrived is there to be seen: the
      // spool is drawn afresh as it stands, unless a later transfer is at work on it. (On an
      // iPhone, layers that arrived two or three together stayed unseen until the spool was
      // drawn again.)
      if (vt.turn === turn && vt.root.isConnected && vt.spool === dstShown) vt.render(dstShown, { holdKnot: vt.knotShown });
      else for (const node of incoming) if (node.isConnected) { for (const a of node.getAnimations?.() ?? []) a.cancel(); node.style.opacity = ''; node.style.transform = ''; }
      if (cover) uncover(vf, cover);
    });
  }
  function uncover(view, cover) {
    if (!cover.isConnected) return;
    play('reveal');
    const [x, y] = view.layerPoint(view.spool.layers.length - 1);
    fx.sparkles(x, y, 4, 18);
    animate(cover, [{ opacity: 1 }, { opacity: 0 }], 260).then(() => cover.remove());
  }

  /**
   * V03, V21, V22: a completed spool hops, its yarn runs up to the tableau and knits its
   * share of the picture while the spool empties, then the spool leaves.
   */
  async function complete(view, completed, index, token) {
    const share = tableau ? tableau.shareFor(completed) : -1;
    if (share >= 0) tableau.reserve(share);
    // D123, combo: a completion soon after the last one sounds a semitone higher each time
    // and throws more confetti. No text.
    const now = performance.now();
    const combo = S.combo;
    combo.n = now - combo.at < COMBO.ms ? Math.min(combo.n + 1, COMBO.max) : 0;
    combo.at = now;
    play('complete', { rate: COMBO.step ** combo.n });
    animate(view.lift, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-11%) scale(1.07)', offset: 0.45 }, { transform: 'translateY(0) scale(1)' }], { duration: 380, easing: 'ease-out' });
    fx.confettiSmall(view.cx, view.y + 6, 1 + COMBO.confetti * combo.n);
    await wait(260);
    if (token !== S) return;
    const colour = completed.kind === 'colour' ? completed.colour : completed.colours[0];
    if (share >= 0) {
      const spot = tableau.place(share);
      let front = spot.start;
      const blocks = tableau.blocksOf(share).length;
      const ms = Math.max(380, Math.min(800, blocks * 20));
      const strand = fx.strand(colour, () => view.topPoint(), () => picPoint(front), { lift: 26, thickness: 5.5 });
      // D123: the share lights up a moment before it is knit, and the strand that feeds it thickens.
      glowShare(spot.box);
      strand.thicken(8.5, 360);
      await strand.extend(200);
      // The yarn leaves the spool while the picture grows.
      const layers = view.layerEls.slice().reverse();
      layers.forEach((node, i) => animate(node, [{ transform: 'scale(1, 1)', opacity: 1 }, { transform: 'scale(.9, .1)', opacity: 0 }], { duration: ms / layers.length, delay: (i * ms) / layers.length, easing: 'ease-in' }));
      let lastSpark = 0;
      await tableau.knitShare(share, ms, (at) => {
        front = at;
        const now = performance.now();
        if (now - lastSpark > 110) { lastSpark = now; fx.sparkles(...picPoint(at), 1, 5); }
        play('knit', { gap: 60, volume: 0.6, rate: 0.9 + Math.random() * 0.3 });
      });
      strand.retract(120);
      if (token !== S) return;
      updateProgress();
      popProgress();
      shine(spot.box);
    }
    // The spool leaves and nothing stays in its place: no shadow of an empty slot (D101).
    await animate(view.root, [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.62)' }], { duration: 200, easing: 'ease-in' });
    view.remove();
  }
  // D123: the share about to be knit lights up: a soft burst and twinkles over its place.
  function glowShare(box) {
    const w = L.pic.w, h = L.pic.h;
    const cx = ((box[0] + box[2]) / 2) * w, cy = ((box[1] + box[3]) / 2) * h;
    const size = Math.max(70, Math.max((box[2] - box[0]) * w, (box[3] - box[1]) * h) * 1.25);
    const glow = sprite('fx_burst', size, '', shineBox);
    place(glow, cx - size / 2, cy - heightOf('fx_burst', size) / 2);
    animate(glow, [{ opacity: 0, transform: 'scale(.6) rotate(0deg)' }, { opacity: 0.85, transform: 'scale(1) rotate(25deg)', offset: 0.45 }, { opacity: 0, transform: 'scale(1.1) rotate(45deg)' }], { duration: 420, easing: 'ease-out' }).then(() => glow.remove());
    for (let k = 0; k < 4; k++) fx.sparkles(L.pic.x + (box[0] + Math.random() * (box[2] - box[0])) * w, L.pic.y + (box[1] + Math.random() * (box[3] - box[1])) * h, 1, 4);
  }
  // D123: the progress plate pops and its number grows a moment when a share is knit.
  function popProgress() {
    animate(plate, [{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' });
    animate(pct, [{ transform: 'scale(1)' }, { transform: 'scale(1.4)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 340, easing: 'ease-out' });
  }
  // V21: a bright streak passes over what was just knit.
  function shine(box) {
    const w = L.pic.w, h = L.pic.h;
    const x0 = box[0] * w, x1 = box[2] * w, y0 = box[1] * h, y1 = box[3] * h;
    const size = Math.max(60, (y1 - y0) * 1.5);
    const streak = sprite('fx_shine', size, '', shineBox);
    streak.style.top = `${(y0 + y1) / 2 - heightOf('fx_shine', size) / 2}px`;
    streak.style.left = '0';
    animate(streak, [{ transform: `translateX(${x0 - size}px)`, opacity: 0.2 }, { opacity: 1, offset: 0.3 }, { transform: `translateX(${x1}px)`, opacity: 0 }], { duration: 300, easing: 'linear' }).then(() => streak.remove());
  }
  // V15: the ribbon is cut; its pieces fall away.
  async function cutKnot(view, colour) {
    if (view.knotShown == null || !view.root.isConnected) return;
    const name = `knot_${COLOURS[colour]}`;
    const mark = sprite('fx_check', 40, '', board);
    place(mark, view.cx - 20, view.y + view.geo.h * 0.42 - 18);
    mark.style.zIndex = 5;
    play('untie');
    await animate(mark, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.3)', opacity: 1, offset: 0.35 }, { transform: 'scale(1)', opacity: 1, offset: 0.7 }, { transform: 'scale(.2)', opacity: 0 }], 430);
    mark.remove();
    const k = view.knot;
    const rect = { x: view.x + parseFloat(k.style.left), y: view.y + parseFloat(k.style.top), w: parseFloat(k.style.width), h: parseFloat(k.style.height) };
    k.style.display = 'none';
    view.knotShown = null;
    const cuts = [[0, 0.34, -50, -150, -4], [0.34, 0.32, 25, -210, 3], [0.66, 0.34, 60, -110, 5]];
    for (const [top, part_, vx, vy, spin] of cuts) fx.dropPiece(name, { x: rect.x, y: rect.y + rect.h * top, w: rect.w, h: rect.h * part_ }, { x: 0, y: top, w: 1, h: part_ }, { vx, vy, spin });
    fx.sparks(view.cx, view.baseY - 8);
    await wait(180);
  }

  // ------------------------------------------------------------ boosters
  async function useBooster(kind) {
    if (!S || S.busy || S.over) return;
    if (S.mode === 'shuffle') { cancelTargeting(); if (kind === 'shuffle') return; }
    play('click');
    // A booster that is not open yet only says when it opens: no window, no shop (D114).
    if (locked(kind)) { bubble(T('booster.unlocks', { n: BOOSTER_UNLOCK[kind] }), ...boosterPoint(kind)); return; }
    if (boosterOff(kind)) { bubble(T(kind === 'extra' ? 'nospace' : 'unavailable'), ...boosterPoint(kind)); return; }
    const token = S;
    if (!(await agreeToPay(kind)) || token !== S || S.over) return;
    if (kind === 'undo') undo();
    else if (kind === 'extra') { charge('extra'); addShort(); }
    else startTargeting();
  }
  // V12: the last move runs backwards. A completed spool stays completed (D051).
  function undo() {
    const res = S.history.pop();
    const prev = S.state;
    const next = res && undoMove(prev, res);
    if (!next) { updateBoosters(); return; }
    charge('undo');
    select(-1);
    S.state = next; S.seq++;
    play('undo');
    track(transfer({ vf: views[res.to], vt: views[res.from], count: res.count, colour: res.colour, srcAfter: next[res.to], dstShown: next[res.from], srcTop: prev[res.to].layers.length - 1, dstCount: prev[res.from].layers.length, revealed: false }));
    updateBoosters();
    afterChange();
  }
  // V07: a short spool slides in from the right to the first free place; when all nine
  // places are taken it becomes the fourth of the first row (D022, D039, D109). Only the
  // spools whose row or whose number of rows changes make room.
  function addShort() {
    const before = views.map((v) => v && { x: v.cx, y: v.baseY, w: v.width });
    const at = freePlace(S.state, S.place, S.cols);
    S.state = addShortSpool(S.state);
    S.extras += 1; S.seq++;
    const i = S.state.length - 1;
    S.place[i] = at;
    const view = makeView(i);
    view.spool = S.state[i];
    views[i] = view;
    select(-1);
    placeAll();
    views.forEach((v, n) => {
      if (!v || !before[n]) return;
      const b = before[n];
      if (Math.abs(b.x - v.cx) < 0.01 && Math.abs(b.y - v.baseY) < 0.01 && Math.abs(b.w - v.width) < 0.01) return; // it stays where it is
      animate(v.root, [{ transform: `translate(${b.x - v.cx}px, ${b.y - v.baseY}px) scale(${b.w / v.width})`, transformOrigin: '50% 100%' }, { transform: 'none', transformOrigin: '50% 100%' }], { duration: 220, easing: 'ease-out' });
    });
    // It passes in front of the spools on its way.
    view.root.style.zIndex = 5;
    animate(view.root, [{ transform: `translateX(${STAGE_W - view.cx + 80}px)` }, { transform: 'translateX(0)' }], { duration: 280, delay: 120, easing: OVERSHOOT }).then(() => { view.root.style.zIndex = ''; });
    play('extra');
    updateBoosters();
    afterChange();
  }
  // V10: pick the spool to shuffle. Spools that cannot be shuffled go dark.
  function startTargeting() {
    S.mode = 'shuffle';
    select(-1);
    shade.classList.add('on'); shade.style.pointerEvents = 'auto';
    views.forEach((v, i) => v && v.setDimmed(!canShuffle(S.state[i])));
    for (const kind of ['undo', 'extra']) boosterEls[kind].style.filter = 'brightness(.45)';
    boosterEls.shuffle.classList.add('picked');
    for (const node of [frame, plate, bar]) node.style.filter = 'brightness(.3)';
    targetHead.textContent = '';
    targetHead.style.display = '';
    const icon = sprite('icon_shuffle', 64, '', targetHead);
    place(icon, 26, 74);
    const title = label(T('shuffle.title'), 't-light', targetHead);
    Object.assign(title.style, { left: '104px', top: '84px', fontSize: '30px' });
    fit(title, STAGE_W - 104 - 14);
    const text = label(T('shuffle.text'), 't-light', targetHead);
    Object.assign(text.style, { left: '105px', top: '122px', fontSize: '17px' });
    fit(text, STAGE_W - 105 - 14);
    targetHead.style.zIndex = 6;
    fx.sparkles(...boosterPoint('shuffle').map((v, i) => v + (i ? 32 : 0)), 5, 30);
  }
  function cancelTargeting() {
    if (S) S.mode = 'play';
    shade.classList.remove('on'); shade.style.pointerEvents = 'none';
    views.forEach((v) => v && v.setDimmed(false));
    for (const kind of ['undo', 'extra']) boosterEls[kind].style.filter = '';
    boosterEls.shuffle.classList.remove('picked');
    for (const node of [frame, plate, bar]) node.style.filter = '';
    targetHead.style.display = 'none';
  }
  shade.addEventListener('pointerdown', () => cancelTargeting());
  // V11: the layers of the chosen spool change places. Only an order that leaves the level
  // finishable is used; if there is none, nothing is charged (D033).
  async function pickForShuffle(i) {
    const spool = S.state[i];
    if (!spool || !canShuffle(spool)) { views[i]?.shake(); play('invalid'); return; }
    const token = S;
    S.busy = true;
    const next = await findShuffle(S.state, i);
    if (token !== S) return;
    S.busy = false;
    cancelTargeting();
    if (!next) { bubble(T('unavailable'), views[i].cx, views[i].y); return; }
    charge('shuffle');
    const before = spool;
    S.state = next; S.history = []; S.seq++; S.moved = true;
    play('shuffle');
    updateBoosters();
    const view = views[i];
    const after = next[i];
    // Each layer travels to the place of a layer of its own colour in the new order.
    const used = new Set();
    const moves = after.layers.map((colour, to) => {
      const from = before.layers.findIndex((c, k) => c === colour && !used.has(k) && before.hidden[k] === after.hidden[to]);
      const pickFrom = from >= 0 ? from : before.layers.findIndex((c, k) => c === colour && !used.has(k));
      used.add(pickFrom);
      return { from: pickFrom, to };
    });
    const geo = view.geo;
    track((async () => {
      await Promise.all(moves.map(({ from, to }) => {
        const node = view.layerEls[from];
        const dy = geo.layerY(to) - geo.layerY(from);
        const side = (from % 2 ? 1 : -1) * geo.w * 0.3;
        node.style.zIndex = to + 1;
        return animate(node, [{ transform: 'translate(0, 0)' }, { transform: `translate(${dy ? side : 0}px, ${dy / 2 - 4}px)`, offset: 0.5 }, { transform: `translate(0, ${dy}px)` }], { duration: 640, easing: 'ease-in-out' });
      }));
      if (token !== S || views[i] !== view) return;
      const wasHidden = before.hidden[moves.find((m) => m.to === after.layers.length - 1).from];
      view.render(S.state[i] ?? after);
      if (wasHidden && S.state[i]) uncover(view, view.makeLayer(after.layers.at(-1), true, after.layers.length - 1, view.layers)); // D040
    })());
    afterChange();
  }

  // ------------------------------------------------------------ end of a level
  // V06: "No more moves". The play area stays visible under the dark layer (D020, D028).
  async function fail() {
    const token = S;
    S.failShown = true;
    select(-1);
    cancelTargeting();
    await wait(250);
    if (token !== S) return;
    // Play On is offered only when it can still save the level (concept 8.6-2): a place for
    // one more spool, and a level that can be finished with it. Whether the coins cover it
    // is not asked here (D109): the button shows as it is, and without coins it opens the shop.
    // "A place" is a free place of the play area, as for Extra Spool.
    let offer = hasRoom();
    if (offer) offer = (await check(addShortSpool(S.state))) === 'solved';
    if (token !== S) return;
    play('fail');
    endLayer.textContent = ''; endLayer.classList.remove('hidden');
    const dim = el('div', 'dim', endLayer);
    dim.style.background = 'rgba(24, 12, 30, .8)';
    turnOn(dim);
    const title = label(T('nomoves'), 't-light', endLayer);
    Object.assign(title.style, { left: 0, right: 0, top: '120px', fontSize: '34px' });
    fit(title, STAGE_W - 36);
    animate(title, [{ transform: 'translateY(-220px)' }, { transform: 'translateY(0)' }], { duration: 420, easing: OVERSHOOT });
    // The two buttons take the place of the boosters.
    animate(boosters, [{ opacity: 1 }, { opacity: 0 }], 150);
    const row = el('div', 'row', endLayer);
    Object.assign(row.style, { position: 'absolute', left: 0, right: 0, top: `${app.H - 92}px`, gap: '10px' });
    const again = button('btn_negative', offer ? 178 : 216, T('retry'), { size: offer ? 19 : 22 });
    row.appendChild(again);
    onTap(again, () => tryAgain());
    if (offer) {
      const on = button('btn_primary', 196, T('playon'), { size: 19, height: heightOf('btn_negative', 178), room: 196 * 0.84 - 58 });
      const price = el('div', 'row rel', on);
      price.style.gap = '2px';
      sprite('icon_coin', 20, 'rel', price);
      label(fmt(playOnCost(S.playOns)), 'rel t-btn', price).style.fontSize = '16px'; // D126: dearer each time
      row.appendChild(on);
      onTap(on, () => playOn());
    }
    animate(row, [{ transform: 'translateY(160px)' }, { transform: 'translateY(0)' }], { duration: 420, easing: OVERSHOOT });
  }
  // Play On adds the short spool; the last move stays (D028, D042). It costs no life.
  // Without the coins for it the shop opens over the "No more moves" screen, which stays as
  // it is underneath; the player taps Play On again after buying (D109).
  function playOn() {
    const cost = playOnCost(S.playOns);
    if (save.store().coins < cost) { play('click'); app.openShop(); return; }
    if (!save.spendCoins(cost)) return;
    S.playOns += 1;
    play('click');
    endLayer.classList.add('hidden'); endLayer.textContent = '';
    boosters.style.opacity = 1;
    S.over = false; S.failing = false; S.failShown = false; S.history = [];
    addShort();
  }
  // Ends this attempt without a win: one life (concept 8.6-18).
  function countLoss() {
    if (S.lossCounted) return;
    S.lossCounted = true;
    save.recordLoss(S.id);
    save.loseLife();
    play('life');
  }
  async function tryAgain() {
    play('click');
    countLoss();
    const id = S.id;
    if (await app.needLife()) app.show('game', { level: id });
  }

  // V04, V05: the picture is finished.
  async function win() {
    const token = S;
    S.winShown = true;
    select(-1);
    save.recordWin(S.id);
    const reward = REWARD[S.theme] ?? REWARD.normal;
    coinsHeld = true;
    const modelReady = levelImage(S.id, 'm').catch(() => null); // D123: the model of Home, for the end
    await wait(350);
    if (token !== S) return;
    play('win');
    endLayer.textContent = ''; endLayer.classList.remove('hidden');
    const dim = el('div', 'dim', endLayer);
    dim.style.background = 'rgba(24, 12, 30, .84)';
    turnOn(dim);
    // The interface steps back; the frame comes to the middle, above the dark layer.
    for (const node of [boosters, plate, tipLine]) animate(node, [{ opacity: 1 }, { opacity: 0 }], 200);
    animate(board, [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-STAGE_W}px)`, opacity: 0 }], { duration: 260, easing: 'ease-in' });
    frame.style.zIndex = 21; bar.style.zIndex = 22;
    const rise = app.H * 0.36 - (L.frame.y + L.frame.h / 2);
    animate(frame, [{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${rise}px) scale(1.04)` }], { duration: 320, easing: OVERSHOOT });
    const title = label(T('complete'), 't-light', endLayer);
    Object.assign(title.style, { left: 0, right: 0, top: `${L.frame.y + rise - 52}px`, fontSize: '34px' });
    fit(title, STAGE_W - 36);
    animate(title, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 240, easing: OVERSHOOT });
    await wait(320);
    if (token !== S) return;
    shine([0, 0.1, 1, 0.9]);
    // The last level gets a bigger party: more and longer confetti, thrown twice (D123).
    fx.celebrate(S.final ? 1.7 : 1);
    if (S.final) wait(900).then(() => { if (token === S) fx.celebrate(1.4); });
    await toModel(token, rise, modelReady);
    if (token !== S) return;
    const cy = L.frame.y + L.frame.h + rise + 54;
    const gain = el('div', 'row', endLayer);
    Object.assign(gain.style, { position: 'absolute', left: 0, right: 0, top: `${cy - 18}px`, gap: '6px' });
    sprite('icon_coin', 34, 'rel', gain);
    label(`+${reward}`, 'rel t-light', gain).style.fontSize = '30px';
    animate(gain, [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 220, easing: OVERSHOOT });
    await wait(420);
    if (token !== S) return;
    const target = { x: BAR.side + 15, y: BAR.mid }; // the coin of the coin plate
    const coins = Math.min(8, Math.max(4, Math.round(reward / 5)));
    const start = save.store().coins;
    let landed = 0;
    fx.coinsFly({ x: STAGE_W / 2 - 30, y: cy }, target, coins, () => {
      landed += 1;
      setCoins(Math.round(start + (reward * landed) / coins));
      play('coin', { gap: 40, rate: 1 + landed * 0.03 });
    }).then(() => { coinsHeld = false; save.addCoins(reward); });
    const next = button('btn_primary', 216, T('next'), { size: 24 });
    Object.assign(next.style, { position: 'absolute', left: `${STAGE_W / 2 - 108}px`, bottom: '46px' });
    endLayer.appendChild(next);
    animate(next, [{ transform: 'translateY(200px)' }, { transform: 'translateY(0)' }], { duration: 380, delay: 500, easing: OVERSHOOT });
    let gone = false;
    onTap(next, async () => {
      if (gone) return;
      gone = true;
      play('click');
      if (coinsHeld) { coinsHeld = false; save.addCoins(reward); }
      frame.style.zIndex = ''; bar.style.zIndex = ''; frame.style.transform = '';
      // The first five levels follow each other; after that every level starts from Home (D072).
      if (save.store().introDone) app.show('home', { won: token.id });
      else if (await app.needLife()) app.show('game', { level: save.currentLevel(app.levels.length) });
    });
  }

  /**
   * D123: the picture becomes the level's model. The frame shrinks a little and fades while
   * the coloured model of Home grows out of sparkles in its place. Without the model's image
   * (not loaded in time) the picture stays.
   */
  async function toModel(token, rise, ready) {
    await wait(MODEL.wait);
    if (token !== S || FAST) return;
    const img = await Promise.race([ready, wait(600).then(() => null)]);
    if (!img || token !== S) return;
    const cx = STAGE_W / 2, cy = L.frame.y + rise + L.frame.h / 2;
    let h = L.frame.h * MODEL.height, w = (h * img.naturalWidth) / img.naturalHeight;
    if (w > STAGE_W * 0.92) { w = STAGE_W * 0.92; h = (w * img.naturalHeight) / img.naturalWidth; }
    // It stays under "Complete!": its top no higher than the frame's.
    const top = Math.max(cy - h / 2, L.frame.y + rise - 4);
    const model = el('div', '', endLayer);
    Object.assign(model.style, { position: 'absolute', left: `${cx - w / 2}px`, top: `${top}px`, width: `${w}px`, height: `${h}px`, backgroundImage: `url("${levelUrl(S.id, 'm')}")`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: '50% 50%', opacity: 0, zIndex: 23, pointerEvents: 'none' });
    play('intro', { volume: 0.8 });
    animate(frame, [{ transform: `translateY(${rise}px) scale(1.04)`, opacity: 1 }, { transform: `translateY(${rise}px) scale(.86)`, opacity: 0 }], { duration: MODEL.fade, easing: 'ease-in' });
    for (let k = 0; k < 5; k++) wait(k * 150).then(() => { if (token === S) fx.sparkles(cx, top + h / 2, 4, w * 0.42); });
    await animate(model, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'scale(1)', opacity: 1 }], { duration: MODEL.grow, delay: 160, easing: 'ease-out' });
  }

  // ------------------------------------------------------------ settings
  // The window is settings.js (D102): the four rows, then Home and Restart.
  function openSettings() {
    if (!S) return;
    play('click');
    const token = S;
    // Leaving a level that is not won ends the attempt: one life, also before the first move
    // and from the "No more moves" screen (D086); not twice, and none while lives are unlimited.
    const ends = () => !token.won;
    openLevelSettings({
      hard: S.theme === 'hard',
      won: () => token.won,
      loses: () => ends() && !token.lossCounted && save.unlimitedLeft() <= 0,
      async onRestart() {
        if (token !== S) return;
        if (ends()) countLoss();
        if (await app.needLife()) app.show('game', { level: token.id });
      },
      // Home is there from the first level on; leaving for it ends the opening run of levels (D072).
      onHome() {
        if (token !== S) return;
        if (ends()) countLoss();
        save.finishIntro();
        app.show('home');
      },
    });
  }

  // For tools/sort/playtest.js and checks from the console.
  const debug = { get session() { return S; }, get tableau() { return tableau; }, get views() { return views; }, tap: onSpool, booster: useBooster, get end() { return endLayer; } };
  return { el: root, enter, leave, layout, debug };
}
