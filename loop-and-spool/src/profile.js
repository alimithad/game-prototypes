// Profile (D077; the usual structure of a puzzle game's profile page): the player's card, six
// statistics, and the "Edit Profile" window with name, nine avatars and nine frames.
// There is no tournament or leaderboard in this game (concept 8.6-21).
import { cssUrl, has, part, tune } from './assets.js';
import { play } from './audio.js';
import { STAGE_W } from './config.js';
import { T, el, fit, heightOf, label, monthYear, onTap, place, sprite } from './dom.js';
import { avatarTile } from './hud.js';
import { button, openPopup, panel } from './popups.js';
import * as save from './store.js';
import { t } from './strings.js';

// The six statistics: the icon and the key of the value; the name is `stat.<key>` in strings.js,
// written there on two lines.
const STATS = [['icon_stat_1', 'streak'], ['icon_stat_2', 'bestStreak'], ['icon_stat_3', 'firstTry'], ['icon_stat_4', 'levels'], ['icon_stat_5', 'week'], ['icon_stat_6', 'day']];
// Where things sit on the player's card, as fractions of its width and height (the avatar's
// size against the height). This is the card with a level box at its right; a set that drew
// the card otherwise gives its own numbers in layout.profile (tools/sort/sets).
const CARD = {
  avatar: { x: 0.055, y: 0.19, size: 0.62 },
  name: { x: 0.31, y: 0.26, right: 0.67 }, // right: where a long name has to end (the level box begins)
  date: { x: 0.31, y: 0.56 },
  // inline: "Level 8" as one dark line, ending at x + w, instead of a label over a number.
  level: { x: 0.765, w: 0.19, labelY: 0.24, numberY: 0.47, inline: false },
};
/** A player who has not written a name is "Player" in the chosen language. */
const named = (p) => p.name !== save.DEFAULT_NAME;

export function createProfile(app) {
  const root = el('div', 'screen hidden', app.stage);
  const bg = el('div', 'bg', root);
  bg.style.backgroundImage = cssUrl(has('bg_profile') ? 'bg_profile' : 'bg_home'); // its own ground once the set has one (D088)
  const body = el('div', '', root);
  Object.assign(body.style, { position: 'absolute', inset: 0 });
  let back = 'home';

  function draw() {
    body.textContent = '';
    const p = save.store().profile;
    const titleW = 230, titleH = heightOf('title_profile', titleW);
    const title = sprite('title_profile', titleW, '', body);
    place(title, STAGE_W / 2 - titleW / 2, 22);
    const tt = label(T('profile'), 't-plum', title);
    Object.assign(tt.style, { left: 0, right: 0, top: `${titleH / 2 - 14}px`, fontSize: '26px' });
    fit(tt, titleW * tune('profile.titleRoom', 0.6));
    const x = sprite('btn_close', 44, '', body);
    place(x, STAGE_W - 56, 22 + titleH / 2 - 22);
    onTap(x, () => { play('close'); app.show(back); });

    // Card: avatar at the left, name and joining month, the level box at the right.
    const cardW = 366, cardH = heightOf('profile_card', cardW);
    const card = sprite('profile_card', cardW, '', body);
    place(card, (STAGE_W - cardW) / 2, 22 + titleH + 14);
    const c = tune('profile', CARD);
    const avS = cardH * c.avatar.size;
    const av = avatarTile(avS, card);
    place(av, cardW * c.avatar.x, cardH * c.avatar.y);
    const edit = sprite('icon_edit', 24, '', card);
    place(edit, cardW * c.avatar.x + avS - 17, cardH * c.avatar.y + avS - 18);
    const name = label(named(p) ? p.name : T('profile.player'), 't-dark', card);
    Object.assign(name.style, { left: `${cardW * c.name.x}px`, top: `${cardH * c.name.y}px`, fontSize: '21px', textAlign: 'left' });
    // Twelve wide letters are longer than the room beside the avatar: such a name is drawn
    // smaller, on the same line.
    const room = cardW * ((c.name.right ?? CARD.name.right) - c.name.x);
    const wide = name.offsetWidth;
    if (wide > room) {
      const size = 21 * room / wide;
      Object.assign(name.style, { fontSize: `${size.toFixed(2)}px`, top: `${cardH * c.name.y + (21 - size) * 0.6}px` });
    }
    const cal = sprite('icon_calendar', 17, '', card);
    place(cal, cardW * c.date.x, cardH * c.date.y);
    const when = label(monthYear(p.joined), 't-dark', card);
    Object.assign(when.style, { left: `${cardW * c.date.x + 23}px`, top: `${cardH * c.date.y + 3.2}px`, fontSize: '14px', textAlign: 'left' });
    const level = save.currentLevel(app.levels.length);
    if (c.level.inline) {
      // The month and the level share one field: each keeps to its half of it.
      const half = (cardW * (c.level.x + c.level.w - c.date.x) - 23) / 2 - 4;
      fit(when, half);
      const lt = label(T('level', { n: level }), 't-dark t-num', card);
      Object.assign(lt.style, { left: `${cardW * c.level.x}px`, width: `${cardW * c.level.w}px`, top: `${cardH * c.level.numberY}px`, fontSize: '15px', textAlign: 'right' });
      fit(lt, half);
    } else {
      fit(when, cardW * (c.level.x - c.date.x) - 23 - 8);
      const lt = label(T('level.word'), 't-light', card);
      Object.assign(lt.style, { left: `${cardW * c.level.x}px`, width: `${cardW * c.level.w}px`, top: `${cardH * c.level.labelY}px`, fontSize: '12px' });
      fit(lt, cardW * c.level.w - 8);
      const ln = label(String(level), 't-dark t-num', card);
      Object.assign(ln.style, { left: `${cardW * c.level.x}px`, width: `${cardW * c.level.w}px`, top: `${cardH * c.level.numberY}px`, fontSize: '25px' });
    }
    for (const node of [av, edit]) onTap(node, () => { play('click'); editProfile(); });

    // Statistics: three across, two down. The card is stretched as a nine-slice to hold them.
    // The first row begins below the card's header tab; how far down that is depends on the set.
    const statsW = 366;
    const { node: stats, topH: st } = panel('stats_card', statsW, 0.36, 0.16);
    const rowY = st * tune('stats.first', 0.66);
    const statsH = Math.max(300, rowY + 112 + 71 + heightOf('plate_stat', 46) + 26);
    body.appendChild(stats);
    Object.assign(stats.style, { position: 'absolute', height: `${statsH}px` });
    place(stats, (STAGE_W - statsW) / 2, 22 + titleH + 14 + cardH + 14);
    const inner = el('div', '', stats);
    Object.assign(inner.style, { position: 'absolute', left: 0, top: 0, width: `${statsW}px`, height: `${statsH}px` });
    const gt = label(T('profile.general'), 't-light', inner);
    Object.assign(gt.style, { left: 0, right: 0, top: `${st * tune('stats.title', 0.19)}px`, fontSize: '16px' });
    fit(gt, statsW * tune('stats.titleRoom', 0.3));
    const values = save.statValues();
    STATS.forEach(([icon, key], i) => {
      const cx = statsW * (0.2 + (i % 3) * 0.3), y = rowY + Math.floor(i / 3) * 112;
      // An icon is 38 wide, or narrower when it is a tall one.
      const iw = Math.min(38, (47 * part(icon).w) / part(icon).h);
      const pic = sprite(icon, iw, '', inner);
      place(pic, cx - iw / 2, y + 19 - heightOf(icon, iw) / 2);
      const name = label(T(`stat.${key}`), 't-dark lines', inner);
      Object.assign(name.style, { left: `${cx - 55}px`, width: '110px', top: `${y + 43.5}px`, fontSize: '10.5px', lineHeight: '12px' });
      fit(name, 106);
      const pill = sprite('plate_stat', 46, '', inner);
      place(pill, cx - 23, y + 71);
      const n = label(String(values[key]), 't-dark t-num', pill);
      Object.assign(n.style, { left: 0, right: 0, top: `${heightOf('plate_stat', 46) / 2 - 7}px`, fontSize: '13px' });
    });
  }

  function editProfile() {
    const p = save.store().profile;
    const shown = named(p) ? p.name : t('profile.player');
    const draft = { name: shown, avatar: p.avatar, frame: p.frame };
    let tab = 'avatar';
    openPopup({
      title: T('profile.edit'), width: 330,
      build(content, close) {
        const head = el('div', 'row', content);
        head.style.gap = '12px'; head.style.marginTop = '2px';
        const tile = el('div', 'rel', head);
        Object.assign(tile.style, { width: '58px', height: '58px' });
        const face = sprite(`avatar_${draft.avatar}`, 50, '', tile); place(face, 4, 4); face.style.height = '50px';
        const ring = sprite(`avatar_frame_${draft.frame}`, 58, '', tile); place(ring, 0, 0); ring.style.height = '58px';
        const field = sprite('field_name', 176, 'rel', head);
        const input = el('input', '', field);
        input.value = draft.name; input.maxLength = 12; input.placeholder = t('profile.type');
        input.setAttribute('autocomplete', 'off'); input.setAttribute('autocapitalize', 'words'); input.spellcheck = false;
        Object.assign(input.style, { position: 'absolute', left: '12%', top: '18%', width: '76%', height: '64%', border: 0, outline: 0, background: 'transparent', font: 'inherit', fontSize: '18px', color: '#5b3413', textAlign: 'center', userSelect: 'text', WebkitUserSelect: 'text' });
        const tabs = el('div', 'row', content);
        tabs.style.gap = '8px';
        const grid = el('div', '', content);
        Object.assign(grid.style, { display: 'grid', gridTemplateColumns: 'repeat(3, 64px)', gap: '7px', justifyContent: 'center' });
        const done = button('btn_primary', 190, T('continue'), { size: 20 });
        const changed = () => draft.name.trim() !== shown || draft.avatar !== p.avatar || draft.frame !== p.frame;
        const refresh = () => {
          face.style.backgroundImage = cssUrl(`avatar_${draft.avatar}`);
          ring.style.backgroundImage = cssUrl(`avatar_frame_${draft.frame}`);
          done.style.filter = changed() ? '' : 'saturate(.25) brightness(1.05)';
          tabs.textContent = '';
          for (const [key, text] of [['avatar', T('profile.avatar')], ['frame', T('profile.frame')]]) {
            const on = key === tab;
            const t = button(on ? 'tab_profile_selected' : 'tab_profile', 104, text, { size: 16, cls: on ? 't-light' : 't-dark' });
            tabs.appendChild(t);
            onTap(t, () => { if (tab !== key) { play('click'); tab = key; refresh(); } });
          }
          grid.textContent = '';
          for (let i = 1; i <= 9; i++) {
            const cell = el('div', '', grid);
            Object.assign(cell.style, { position: 'relative', width: '64px', height: '64px' });
            const pic = sprite(tab === 'avatar' ? `avatar_${i}` : `avatar_frame_${i}`, 52, '', cell);
            place(pic, 6, 6); pic.style.height = '52px';
            if (draft[tab] === i) {
              const sel = sprite('select_ring', 64, '', cell); place(sel, 0, 0); sel.style.height = '64px';
              const c = sprite('badge_check', 20, '', cell); place(c, 44, 44);
            }
            onTap(cell, () => { play('select'); draft[tab] = i; refresh(); });
          }
        };
        input.addEventListener('input', () => { draft.name = input.value; done.style.filter = changed() ? '' : 'saturate(.25) brightness(1.05)'; });
        input.addEventListener('pointerdown', (e) => e.stopPropagation());
        content.appendChild(done);
        onTap(done, () => {
          play('click');
          // The name is saved only when the player wrote one.
          const typed = draft.name.trim();
          if (changed()) save.setProfile({ name: typed && typed !== shown ? typed : p.name, avatar: draft.avatar, frame: draft.frame });
          close(true);
          draw();
        });
        refresh();
      },
    });
  }

  return {
    el: root,
    layout: draw,
    enter(params = {}) { back = params.back && params.back !== 'profile' ? params.back : 'home'; draw(); },
  };
}
