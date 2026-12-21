// What Home, Album and Shop share: the top bar (profile, coins, lives, settings; the genre's usual
// order, D076) and the bottom bar (Shop, Home, Album; D067).
import { cssUrl, tune } from './assets.js';
import { play } from './audio.js';
import { LIFE_PLATE, MAX_LIVES, STAGE_W } from './config.js';
import { T, clock, coinSize, el, fit, fmt, heightOf, label, onTap, place, sprite, write } from './dom.js';
import * as save from './store.js';

/** The avatar with its frame, `size` wide. */
export function avatarTile(size, parent) {
  const node = el('div', '', parent);
  Object.assign(node.style, { position: 'absolute', width: `${size}px`, height: `${size}px` });
  const face = sprite('avatar_1', size * 0.86, '', node);
  const ring = sprite('avatar_frame_1', size, '', node);
  node.refresh = () => {
    const { avatar, frame } = save.store().profile;
    face.style.backgroundImage = cssUrl(`avatar_${avatar}`);
    ring.style.backgroundImage = cssUrl(`avatar_frame_${frame}`);
    Object.assign(face.style, { left: `${size * 0.07}px`, top: `${size * 0.07}px`, height: `${size * 0.86}px` });
    Object.assign(ring.style, { left: 0, top: 0, height: `${size}px` });
  };
  node.refresh();
  return node;
}

/**
 * The bar at the top (D103). Home has all four pieces: profile, coins, lives, settings. The
 * Shop has the coin plate alone, at the upper left (`coinOnly`): it shows the balance and
 * leads nowhere. The Album has no bar.
 */
export function createTopBar(app, parent, { coinOnly = false } = {}) {
  const bar = el('div', 'topbar', parent);
  bar.style.zIndex = 3;
  if (coinOnly) return coinBar(bar);
  // The avatar and the settings button keep their margins; the two plates stand between
  // them so that the three gaps of the bar are equal.
  const SIDE = 12, AVATAR_W = 50, PLATE_W = 104, GEAR_W = 44;
  const gap = (STAGE_W - 2 * SIDE - AVATAR_W - GEAR_W - 2 * PLATE_W) / 3;
  const coinX = Math.round(SIDE + AVATAR_W + gap);
  const lifeX = Math.round(STAGE_W - SIDE - GEAR_W - gap - PLATE_W);
  const avatar = avatarTile(AVATAR_W, bar);
  place(avatar, SIDE, 10);
  onTap(avatar, () => { play('click'); app.show('profile', { back: app.currentName }); });

  const coin = sprite('plate_coin', PLATE_W, '', bar);
  place(coin, coinX, 35 - heightOf('plate_coin', PLATE_W) / 2);
  const coinText = label('', 't-light t-num', coin);
  Object.assign(coinText.style, { left: '34px', right: '30px', top: `${heightOf('plate_coin', PLATE_W) / 2 - 8}px`, fontSize: '15px' });
  onTap(coin, () => { play('click'); app.show('shop'); });

  // The heart at the left end of the plate carries the count; `heart` is how much of the
  // plate's width it takes in this set.
  const life = sprite(LIFE_PLATE, PLATE_W, '', bar);
  const lifeH = heightOf(LIFE_PLATE, PLATE_W);
  const heartW = PLATE_W * tune('lifePlate.heart', 0.35);
  place(life, lifeX, 35 - lifeH / 2);
  const lifeCount = label('', 't-light t-num', life);
  Object.assign(lifeCount.style, { left: '0', width: `${heartW}px`, top: `${lifeH / 2 - 9 + tune('lifePlate.dy', 0)}px`, fontSize: '17px' });
  const lifeText = label('', 't-dark t-num', life);
  Object.assign(lifeText.style, { left: `${heartW}px`, right: '6px', top: `${lifeH / 2 - 7 + tune('lifePlate.dy', 0)}px`, fontSize: '13px' });
  fit(lifeText, PLATE_W - heartW - 12);
  // Opens the lives page (D097), also while lives are left.
  onTap(life, () => { play('click'); app.needLife(true); });

  const gear = sprite('btn_settings', GEAR_W, '', bar);
  place(gear, STAGE_W - SIDE - GEAR_W, 13);
  onTap(gear, () => { play('click'); app.openSettings(); });

  function refresh() {
    avatar.refresh();
    coinText.textContent = fmt(save.store().coins);
    coinText.style.fontSize = `${coinSize(coinText.textContent)}px`;
    const left = save.unlimitedLeft();
    if (left > 0) { lifeCount.textContent = '∞'; write(lifeText, clock(left)); return; }
    const { lives, next } = save.lives();
    lifeCount.textContent = String(lives);
    write(lifeText, lives >= MAX_LIVES ? T('full') : clock(next));
  }
  save.onChange(refresh);
  setInterval(() => { if (bar.isConnected && bar.offsetParent) refresh(); }, 1000);
  refresh();
  return { el: bar, refresh };
}

/** The coin plate alone, where the profile stands on Home. */
function coinBar(bar) {
  const W = 104, H = heightOf('plate_coin', W);
  const coin = sprite('plate_coin', W, '', bar);
  place(coin, 12, 35 - H / 2);
  const text = label('', 't-light t-num', coin);
  Object.assign(text.style, { left: '34px', right: '30px', top: `${H / 2 - 8}px` });
  const refresh = () => { text.textContent = fmt(save.store().coins); text.style.fontSize = `${coinSize(text.textContent)}px`; };
  save.onChange(refresh);
  refresh();
  return { el: bar, refresh };
}

const TABS = [['shop', T('nav.shop'), 'icon_shop'], ['home', T('nav.home'), 'icon_home'], ['album', T('nav.album'), 'icon_album']];
export function createNav(app, parent, current) {
  const nav = el('div', 'nav', parent);
  nav.style.zIndex = 3;
  const barH = heightOf('nav_bar', STAGE_W);
  nav.style.height = `${barH}px`;
  const strip = sprite('nav_bar', STAGE_W, '', nav);
  place(strip, 0, 0);
  TABS.forEach(([name, text, icon], i) => {
    const on = name === current;
    const w = on ? 122 : 112;
    const piece = on ? 'nav_tab_selected' : 'nav_tab';
    const tab = sprite(piece, w, '', nav);
    const h = heightOf(piece, w);
    place(tab, STAGE_W / 2 + (i - 1) * 126 - w / 2, barH / 2 - h / 2 + 2);
    // The icon stands just above the label and rises over the tab's upper edge.
    const iw = tune('nav.icon', 54);
    const pic = sprite(icon, iw, '', tab);
    place(pic, w / 2 - iw / 2, Math.min(-heightOf(icon, iw) * 0.42, h - 25 + 1 - heightOf(icon, iw)) - tune('nav.lift', 0));
    const t = label(text, on ? 't-btn' : 't-dark', tab);
    Object.assign(t.style, { left: 0, right: 0, top: `${h - 25}px`, fontSize: '15px' });
    fit(t, w - 22);
    onTap(tab, () => { if (!on) { play('click'); app.show(name); } });
  });
  return nav;
}
