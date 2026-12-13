// The lives page ("More Lives", D097, D098): how many lives are left, when the next one comes
// and the two ways to more of them: all of them for coins ("Refill") or one for watching an
// ad ("Watch"). What is on the page follows the user's screenshots of another game
// (sources/style-references/images/img24-28); how it looks follows the chosen mock-up
// (art/chatgpt/refs/lives_page.jpg). The pieces are the art set's and carry no text.
// The game has no ad network: "Watch" opens a test ad that is built here from the window
// pieces, with a countdown.
import { preload, tune } from './assets.js';
import { duck, play } from './audio.js';
import { AD_LIVES, AD_MS, COST, DAILY_ADS, HEART, MAX_LIVES } from './config.js';
import { T, clock, el, fit, fmt, heightOf, label, onTap, place, setSprite, sprite, textWidth, write } from './dom.js';
import { FAST } from './flags.js';
import { button, openLayer, openPopup } from './popups.js';
import * as save from './store.js';

const PIECES = ['panel_lives', 'plate_title_lives', 'shelf_lives', 'plate_timer', HEART, 'heart_empty', 'btn_primary', 'btn_watch', 'icon_clapper', 'icon_clock', 'icon_coin', 'badge_plus', 'btn_close'];
// Sizes are in stage units. A set whose pieces have another shape gives its own numbers in
// layout.lives (tools/sort/sets/<set>.js).
const L = (key, fallback) => tune(`lives.${key}`, fallback);
/** Width of a piece that is `height` high. */
const widthOf = (name, height) => height / heightOf(name, 1);

/** The cream plate with the clock at its left end. Returns the row and the label of the time. */
function timerPlate(parent) {
  const pw = 124, ph = heightOf('plate_timer', pw), cw = 46, ch = heightOf('icon_clock', cw);
  const h = Math.max(ph, ch);
  const row = el('div', 'rel', parent);
  Object.assign(row.style, { width: `${pw + cw / 2}px`, height: `${h}px` });
  place(sprite('plate_timer', pw, '', row), cw / 2, (h - ph) / 2);
  place(sprite('icon_clock', cw, '', row), 0, (h - ch) / 2);
  const time = label('', 't-dark t-num', row);
  Object.assign(time.style, { left: `${cw}px`, right: '8px', top: `${h / 2 - 11}px`, fontSize: '22px' });
  // Hours of unlimited lives, or "Full" in a language with a long word for it, make the text
  // longer: it gets smaller and stays on its line.
  const room = pw - cw / 2 - 16;
  const show = (text) => {
    write(time, text);
    const words = time.textContent;
    let size = words.length <= 5 ? 22 : words.length <= 7 ? 20 : words.length <= 8 ? 18 : 16;
    const wide = textWidth(words, size);
    if (wide > room) size = (size * room) / wide;
    Object.assign(time.style, { fontSize: `${+size.toFixed(2)}px`, top: `${h / 2 - size / 2}px` });
  };
  return { row, time, show };
}

/** A red heart with a short text on it, at a corner of a button. */
function heartBadge(parent, text, { width, size, turn }) {
  const badge = sprite(HEART, width, '', parent);
  Object.assign(badge.style, { position: 'absolute', right: '2px', top: `${-heightOf(HEART, width) * 0.5}px`, transform: `rotate(${turn}deg)`, zIndex: 1 });
  const t = label(text, 't-btn-red', badge);
  Object.assign(t.style, { position: 'absolute', left: 0, right: 0, top: `${heightOf(HEART, width) * 0.44 - size * 0.5}px`, fontSize: `${size}px` });
  fit(t, width * 0.76);
  return badge;
}

/**
 * The test ad (D098): a window that counts down and then closes. Resolves true when it ran
 * to its end; closing it before that gives nothing. `amount` and `icon` say what it gives
 * (a life here; coins in the shop, D125).
 */
export function testAd({ amount = AD_LIVES, icon = HEART } = {}) {
  const ms = FAST ? 300 : AD_MS;
  duck(ms); // the music steps back while the ad runs
  const { done } = openPopup({
    title: T('ad.title'), width: 290,
    build(content, close) {
      const pic = sprite('icon_clapper', 60, 'rel', content);
      pic.style.margin = '8px 0 0';
      const { show: showTime } = timerPlate(content);
      const gain = el('div', 'row rel', content);
      Object.assign(gain.style, { gap: '5px', margin: '0 0 4px' });
      label(`+${amount}`, 'rel t-dark', gain).style.fontSize = '22px';
      sprite(icon, 28, 'rel', gain);
      const end = Date.now() + ms;
      const tick = () => {
        if (!content.isConnected) { clearInterval(timer); return; }
        const left = end - Date.now();
        showTime(clock(left));
        if (left <= 0) { clearInterval(timer); close(true); }
      };
      const timer = setInterval(tick, 100);
      tick();
    },
  });
  return done.then((result) => result === true);
}

/**
 * Opens the lives page. Resolves when it closes: 'refill' after the lives were bought,
 * 'shop' when the coins were not enough for that, null when the player closed it.
 */
export async function openLives() {
  await preload(PIECES).catch(() => {});
  const W = L('width', 356), H = heightOf('panel_lives', W);
  const { done, close, add, show } = openLayer();
  const box = sprite('panel_lives', W, '');
  add(box);
  // The title plate stands on the upper edge of the panel; the two together sit in the middle.
  box.style.top = `calc(50% + ${L('drop', 18)}px)`;

  const tw = W * L('title.width', 0.78), th = heightOf('plate_title_lives', tw);
  const plate = sprite('plate_title_lives', tw, '', box);
  place(plate, (W - tw) / 2, -th * L('title.rise', 0.52));
  const title = label('', 't-title', plate);
  Object.assign(title.style, { left: 0, right: 0, top: `${th / 2 - 16 + L('title.dy', 0)}px`, fontSize: '30px' });
  fit(title, tw * L('title.room', 0.72));
  const x = sprite('btn_close', 44, '', box);
  place(x, W - 44 + L('close.x', 6), -th * L('title.rise', 0.52) - L('close.y', 4));
  onTap(x, () => close(null));

  // Between the stitches of the panel: the heart at the top, the two buttons at the bottom,
  // the shelf and the clock spread between them.
  const body = el('div', 'col', box);
  Object.assign(body.style, { position: 'absolute', left: 0, right: 0, top: `${H * L('top', 0.125)}px`, bottom: `${H * L('bottom', 0.087)}px`, justifyContent: 'space-between' });

  const hw = L('heart', 126), hh = heightOf(HEART, hw);
  const heart = sprite(HEART, hw, 'rel', body);
  const count = label('', 't-heart t-num', heart);
  Object.assign(count.style, { left: 0, right: 0, top: `${hh * 0.45 - 30}px`, fontSize: '60px' });
  const plus = sprite('badge_plus', 38, '', heart);
  place(plus, hw * 0.63, hh * 0.56);

  // The shelf: five small hearts stand on its board, the ones that are missing as felt hearts.
  const sw = W * L('shelf.width', 0.77), sh = heightOf('shelf_lives', sw);
  const small = L('shelf.heart', 43), pitch = (sw * L('shelf.span', 0.9) - small) / (MAX_LIVES - 1);
  const row = Math.max(heightOf(HEART, small), heightOf('heart_empty', small));
  const rack = el('div', 'rel', body);
  Object.assign(rack.style, { width: `${sw}px`, height: `${row - L('shelf.sink', 5) + sh}px` });
  place(sprite('shelf_lives', sw, '', rack), 0, row - L('shelf.sink', 5));
  const smalls = Array.from({ length: MAX_LIVES }, (_, i) => {
    const node = sprite('heart_empty', small, '', rack);
    node.style.left = `${(sw - (pitch * (MAX_LIVES - 1) + small)) / 2 + i * pitch}px`;
    return node;
  });

  const info = el('div', 'col rel', body);
  info.style.gap = '6px';
  const text = label('', 'rel t-dark', info);
  text.style.fontSize = '19px';
  fit(text, W * 0.8);
  const { show: showTime } = timerPlate(info);

  // Both buttons at one height; each keeps the shape of its piece.
  const bh = L('button', 51);
  const buttons = el('div', 'row rel', body);
  buttons.style.gap = `${L('gap', 16)}px`;
  // The heart badges and the clapper stand out above the buttons: that much more room is kept
  // between the clock and the buttons, so that they do not reach the clock's plate.
  buttons.style.marginTop = `${L('lift', 24)}px`;
  const refill = button('btn_primary', widthOf('btn_primary', bh), T('refill'), { size: 17, height: bh, room: widthOf('btn_primary', bh) * 0.84 - 62 });
  refill.style.gap = '4px';
  sprite('icon_coin', 20, 'rel', refill).style.marginTop = '-2px';
  const price = label(fmt(COST.refill), 'rel t-btn', refill);
  Object.assign(price.style, { fontSize: '17px', marginTop: '-3px' });
  heartBadge(refill, T('max'), { width: 38, size: 10, turn: 14 });
  buttons.appendChild(refill);
  const watch = button('btn_watch', widthOf('btn_watch', bh), T('watch'), { size: 19, cls: 't-btn-gold', height: bh });
  const clap = sprite('icon_clapper', 36, '', watch);
  Object.assign(clap.style, { position: 'absolute', left: '-2px', top: '-21px', transform: 'rotate(-9deg)', zIndex: 1 });
  heartBadge(watch, String(AD_LIVES), { width: 34, size: 16, turn: 12 });
  buttons.appendChild(watch);

  let shown = null;
  const refresh = () => {
    const endless = save.unlimitedLeft();
    const { lives, next } = save.lives();
    const full = endless > 0 || lives >= MAX_LIVES;
    const none = !endless && lives === 0;
    write(title, T(none ? 'lives.none' : 'lives.title'));
    count.textContent = endless ? '∞' : String(lives);
    plus.style.display = none ? '' : 'none';
    smalls.forEach((node, i) => {
      const piece = endless || i < lives ? HEART : 'heart_empty';
      setSprite(node, piece, small);
      node.style.top = `${row - heightOf(piece, small)}px`;
    });
    write(text, T(endless ? 'lives.unlimited' : 'lives.next'));
    showTime(endless ? clock(endless) : full ? T('full') : clock(next));
    // Nothing to get while the lives are full.
    refill.classList.toggle('off', full);
    // D125: five ads a day; after the fifth the button is pale and counts down to midnight.
    const spent = save.adsToday('lives') >= DAILY_ADS.lives;
    watch.classList.toggle('off', full || spent);
    write(watch.text, spent ? clock(save.untilTomorrow()) : T('watch'));
    // A life that arrives while the page is open shows on the heart.
    if (shown != null && lives > shown) { heart.classList.remove('pulse'); void heart.offsetWidth; heart.classList.add('pulse'); }
    shown = lives;
  };
  const unsubscribe = save.onChange(refresh);
  const timer = setInterval(refresh, 1000);
  done.then(() => { unsubscribe(); clearInterval(timer); });
  refresh();

  onTap(refill, () => {
    if (save.store().coins < COST.refill) { play('click'); close('shop'); return; }
    if (!save.spendCoins(COST.refill)) return;
    save.refillLives();
    play('buy');
    close('refill');
  });
  let watching = false;
  onTap(watch, async () => {
    if (watching) return;
    watching = true;
    play('click');
    if (save.adsToday('lives') >= DAILY_ADS.lives) { watching = false; return; }
    const seen = await testAd();
    watching = false;
    if (!seen) return;
    save.countAd('lives');
    if (save.addLives(AD_LIVES) > 0) play('buy');
    refresh();
  });

  show();
  return done;
}
