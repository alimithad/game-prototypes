// Shop (img21-img23; content after Sort Out's shop, D074): Special Offer, Remove Ads, five
// bundles, seven coin packs. Nothing is charged: a tap says it is a demo and gives the
// content (concept 8.6-19, D078). The "Free" pack plays the test ad of the lives page and
// gives its coins when the ad runs to its end, once a day (D125).
import { cssUrl, tune } from './assets.js';
import { play } from './audio.js';
import { DAILY_ADS, FREE_COINS, SHOP, STAGE_W } from './config.js';
import { T, clock, el, fit, fmt, heightOf, label, onTap, place, sprite, write } from './dom.js';
import { createNav, createTopBar } from './hud.js';
import { testAd } from './lives.js';
import { bubble, button, openPopup } from './popups.js';
import * as save from './store.js';

const CARD_W = 344;

export function createShop(app) {
  const root = el('div', 'screen hidden', app.stage);
  const bg = el('div', 'bg', root);
  bg.style.backgroundImage = cssUrl('bg_shop');
  const top = createTopBar(app, root, { coinOnly: true }); // the coin plate alone (D103)
  const title = sprite('title_shop', 236, '', root);
  const list = el('div', 'scroll', root);
  const closeBtn = sprite('btn_close', 44, '', root);
  closeBtn.style.zIndex = 4;
  let nav = null;
  let overlay = null;
  let freeBtn = null;
  let watching = false;
  // The free coins of the day: pale after they were taken, counting down to midnight.
  function refreshFree() {
    if (!freeBtn) return;
    const spent = save.adsToday('coins') >= DAILY_ADS.coins;
    freeBtn.classList.toggle('off', spent);
    if (spent) freeBtn.text.textContent = clock(save.untilTomorrow());
    else write(freeBtn.text, T('free'));
    if (freeBtn.adIcon) freeBtn.adIcon.style.display = spent ? 'none' : '';
  }
  setInterval(() => { if (!root.classList.contains('hidden')) refreshFree(); }, 1000);
  async function freeCoins(node) {
    if (watching || save.adsToday('coins') >= DAILY_ADS.coins) return;
    watching = true;
    play('click');
    const seen = await testAd({ amount: FREE_COINS, icon: 'icon_coin' });
    watching = false;
    if (!seen) return;
    save.countAd('coins');
    give({ coins: FREE_COINS, free: true }, node);
    refreshFree();
  }

  const price = (text, w = 104) => button('btn_price', w, text, { size: text.length > 9 ? 12.5 : 14, height: 38 });
  const section = (text) => {
    const p = sprite('plate_section', 236, 'rel', list);
    p.style.margin = '6px 0 2px';
    const t = label(text, 't-plum', p);
    Object.assign(t.style, { left: 0, right: 0, top: `${heightOf('plate_section', 236) / 2 - 10}px`, fontSize: '19px' });
    fit(t, 236 * tune('shop.section', 0.6));
  };
  // What a pack gives; shown as a demo purchase unless it is the free pack.
  function give(pack, node) {
    const grant = () => {
      if (pack.coins) save.addCoins(pack.coins);
      if (pack.boosters) save.addBoosters(pack.boosters);
      if (pack.hours) save.addUnlimited(pack.hours);
      if (pack.noAds) { save.store().noAds = true; save.save(); }
      play('buy');
    };
    if (pack.free) { grant(); const r = node.getBoundingClientRect(); const s = app.toStage(r.left + r.width / 2, r.top); bubble(`+${fmt(pack.coins)}`, s.x, s.y, 1100); return; }
    play('click');
    openPopup({
      title: T('demo.title'), width: 290,
      build(content, close) {
        const t = label(T('demo.text'), 'rel t-dark', content); t.style.fontSize = '17px'; t.style.marginTop = '8px';
        fit(t, 290 * tune('shop.demo', 0.72));
        const u = label(T('demo.note'), 'rel t-dark', content); u.style.fontSize = '14px';
        fit(u, 290 * tune('shop.demo', 0.72));
        const ok = button('btn_primary', 180, T('demo.ok'), { size: 20 });
        content.appendChild(ok);
        onTap(ok, () => { grant(); close(true); });
      },
    });
  }
  const amount = (parent, text, x, y, size = 15, cls = 't-dark') => { const t = label(text, `${cls} t-num`, parent); Object.assign(t.style, { left: `${x - 60}px`, width: '120px', top: `${y}px`, fontSize: `${size}px` }); return t; };

  function contents(card, pack, h, upper) {
    // Three compartments: coins, the three boosters, the hours of unlimited lives.
    const y0 = upper.top, ch = upper.height;
    const coin = sprite(pack.icon, 58, '', card);
    place(coin, CARD_W * 0.19 - 29, y0 + ch * 0.36 - heightOf(pack.icon, 58) / 2);
    amount(card, fmt(pack.coins), CARD_W * 0.19, y0 + ch * 0.74);
    ['icon_undo', 'icon_extra_spool', 'icon_shuffle'].forEach((icon, i) => { const s = sprite(icon, 30, '', card); place(s, CARD_W * 0.5 + (i - 1) * 34 - 15, y0 + ch * 0.36 - heightOf(icon, 30) / 2); });
    const count = sprite('plate_count', 62, '', card);
    place(count, CARD_W * 0.5 - 31, y0 + ch * 0.7);
    const ct = label(`x${pack.boosters}`, 't-dark t-num', count);
    Object.assign(ct.style, { left: 0, right: 0, top: `${heightOf('plate_count', 62) / 2 - 7}px`, fontSize: '13px' });
    const heart = sprite('icon_heart_infinite', 44, '', card);
    place(heart, CARD_W * 0.82 - 22, y0 + ch * 0.36 - heightOf('icon_heart_infinite', 44) / 2);
    amount(card, T('hours', { n: pack.hours }), CARD_W * 0.82, y0 + ch * 0.74);
    void h;
  }

  function build() {
    list.textContent = '';
    section(T('shop.offers'));
    {
      // The card (D101): a bow hangs over the middle of its upper edge, so what the pack
      // holds stands below the bow, the three groups on one line; the name and the price sit
      // inside the purple band, which is lower than a price button of the other rows.
      const h = heightOf('shop_card_special', CARD_W);
      const card = sprite('shop_card_special', CARD_W, 'rel', list);
      const pack = { ...SHOP.special, icon: 'icon_coins_3' };
      const S = (key, fallback) => tune(`shop.special.${key}`, fallback);
      const mid = h * S('icons', 0.455), amounts = h * S('amounts', 0.615);
      const band = { top: h * S('band.top', 0.775), bottom: h * S('band.bottom', 0.955) };
      const centred = (piece, w, cx) => place(sprite(piece, w, '', card), cx - w / 2, mid - heightOf(piece, w) / 2);
      centred(pack.icon, 56, CARD_W * 0.19);
      amount(card, fmt(pack.coins), CARD_W * 0.19, amounts, 16, 't-light');
      ['icon_undo', 'icon_extra_spool', 'icon_shuffle'].forEach((icon, i) => centred(icon, 27, CARD_W * 0.5 + (i - 1) * 31));
      amount(card, `x${pack.boosters}`, CARD_W * 0.5, amounts, 16, 't-light');
      centred('icon_heart_infinite', 44, CARD_W * 0.82);
      amount(card, T('hours', { n: pack.hours }), CARD_W * 0.82, amounts, 16, 't-light');
      const bandH = band.bottom - band.top;
      const name = label(T('shop.offer'), 't-light', card);
      Object.assign(name.style, { left: '18px', top: `${band.top + bandH / 2 - 8}px`, fontSize: '16px', textAlign: 'left' });
      fit(name, CARD_W - 18 - 94 - 12 - 12);
      const bh = Math.min(38, bandH - 3);
      const b = button('btn_price', 94, pack.price, { size: 13, height: bh });
      Object.assign(b.style, { position: 'absolute', right: '12px', top: `${band.top + (bandH - bh) / 2}px` });
      card.appendChild(b);
      onTap(b, () => give({ ...pack, noAds: true }, b));
    }
    {
      const h = heightOf('shop_row_ads', CARD_W);
      const row = sprite('shop_row_ads', CARD_W, 'rel', list);
      const icon = sprite('icon_no_ads', 40, '', row);
      place(icon, 18, h / 2 - heightOf('icon_no_ads', 40) / 2);
      const t = label(T('shop.removeads'), 't-dark', row);
      Object.assign(t.style, { left: '70px', top: `${h / 2 - 9}px`, fontSize: '18px', textAlign: 'left' });
      fit(t, CARD_W - 70 - 112 - 12 - 10);
      const b = price(SHOP.removeAds.price, 112);
      Object.assign(b.style, { position: 'absolute', right: '12px', top: `${h / 2 - 19}px` });
      row.appendChild(b);
      onTap(b, () => give({ noAds: true }, b));
    }
    section(T('shop.bundles'));
    const note = label(T('shop.note'), 'rel t-dark', list);
    note.style.fontSize = '11.5px';
    fit(note, CARD_W - 8);
    SHOP.bundles.forEach((bundle, i) => {
      const h = heightOf('shop_card_bundle', CARD_W);
      const card = sprite('shop_card_bundle', CARD_W, 'rel', list);
      if (bundle.tag) card.style.marginTop = '14px';
      const pack = { ...bundle, icon: `icon_coins_${Math.min(7, i + 3)}`, noAds: true };
      contents(card, pack, h, { top: h * 0.04, height: h * 0.62 });
      const name = label(T(`bundle.${bundle.id}`), 't-light', card);
      Object.assign(name.style, { left: '16px', top: `${h * 0.76}px`, fontSize: '15px', textAlign: 'left' });
      fit(name, CARD_W - 16 - 116 - 8 - 10);
      const b = price(bundle.price, 116);
      Object.assign(b.style, { position: 'absolute', right: '8px', top: `${h * 0.69}px` });
      card.appendChild(b);
      onTap(b, () => give(pack, b));
      if (bundle.tag) {
        const tag = sprite('ribbon_tag', 124, '', card);
        place(tag, CARD_W / 2 - 62, -heightOf('ribbon_tag', 124) * 0.55);
        const t = label(T(`tag.${bundle.tag}`), 't-light', tag);
        Object.assign(t.style, { left: 0, right: 0, top: `${heightOf('ribbon_tag', 124) * 0.26}px`, fontSize: '13px' });
        fit(t, 124 * 0.74);
      }
    });
    section(T('shop.coins'));
    SHOP.coins.forEach((pack, i) => {
      const h = heightOf('shop_row', CARD_W);
      const row = sprite('shop_row', CARD_W, 'rel', list);
      const icon = `icon_coins_${i + 1}`;
      const pic = sprite(icon, 62, '', row);
      place(pic, 50 - 31, h * 0.44 - heightOf(icon, 62) / 2);
      amount(row, fmt(pack.coins), CARD_W * 0.48, h * 0.44 - 11, 20);
      const b = pack.free ? button('btn_price', 112, T('free'), { size: 15, height: 38, icon: 'icon_ad_free', iconW: 22 }) : price(pack.price, 112);
      Object.assign(b.style, { position: 'absolute', right: '12px', top: `${h * 0.44 - 19}px` });
      row.appendChild(b);
      if (pack.free) { freeBtn = b; b.adIcon = b.firstElementChild; onTap(b, () => freeCoins(b)); }
      else onTap(b, () => give(pack, b));
    });
    const pad = el('div', 'rel', list);
    pad.style.height = '18px';
  }

  function layout() {
    place(title, STAGE_W / 2 - 118, 62);
    const navH = overlay ? 0 : heightOf('nav_bar', STAGE_W);
    const y = 62 + heightOf('title_shop', 236) + 2;
    Object.assign(list.style, { left: 0, right: 0, top: `${y}px`, height: `${app.H - y - navH + (overlay ? 0 : 8)}px`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '7px', paddingBottom: '20px' });
    nav?.remove();
    nav = overlay ? null : createNav(app, root, 'shop');
    place(closeBtn, STAGE_W - 52, 66);
    closeBtn.style.display = overlay ? '' : 'none';
  }
  onTap(closeBtn, () => { play('close'); overlay?.(); });
  build();
  return {
    el: root, layout,
    /** onClose: the shop was opened over a running level and goes back to it. */
    enter(params = {}) { overlay = params.onClose ?? null; top.refresh(); layout(); list.scrollTop = 0; refreshFree(); },
  };
}
