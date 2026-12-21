// Start-up and the frame around the screens: which art set, the stage that scales to the
// phone, moving between screens, and the windows every screen can open.
import { art, image, levelImage, levelMap, openSet, preload } from './assets.js';
import { audioState, initAudio, setMusicPlace, syncMusic } from './audio.js';
import { MAX_LIVES, SETS, STAGE_MAX_H, STAGE_MIN_H, STAGE_W } from './config.js';
import { animate, el } from './dom.js';
import { initFx, resizeFx } from './fx.js';
import { createAlbum } from './album.js';
import { createGame } from './game.js';
import { syncHaptics } from './haptics.js';
import { createHome } from './home.js';
import { openLives } from './lives.js';
import { initPopups } from './popups.js';
import { createProfile } from './profile.js';
import { openHomeSettings } from './settings.js';
import { createShop } from './shop.js';
import { createSplash, SPLASH_PIECES } from './splash.js';
import * as save from './store.js';
import { findLanguage, setLanguage, t } from './strings.js';

const stage = document.getElementById('stage');
const body = document.body;
const query = new URLSearchParams(location.search);

// Each art set is its own version of the game at its own address (D081, D085): the page
// names its set in data-set, and every set keeps its own save.
let setName = query.get('set') || body.dataset.set;
if (!SETS.includes(setName)) setName = SETS[0];

const app = {
  stage, levels: [], H: 800, scale: 1, screens: {}, currentName: null, overlay: false,
  show, openShop, needLife, openSettings, preloadLevel, toStage,
};

/** The opening screen, while it is up. */
let splash = null;
function fit() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const scale = Math.min(vw / STAGE_W, vh / STAGE_MIN_H);
  const H = Math.min(STAGE_MAX_H, vh / scale);
  app.H = H; app.scale = scale;
  stage.style.height = `${H}px`;
  stage.style.transform = `translate(${(vw - STAGE_W * scale) / 2}px, ${(vh - H * scale) / 2}px) scale(${scale})`;
  resizeFx(H, scale * (window.devicePixelRatio || 1));
  splash?.layout(H);
  app.screens[app.currentName]?.layout?.();
}
/** Page coordinates to stage units. */
function toStage(pageX, pageY) {
  const r = stage.getBoundingClientRect();
  return { x: (pageX - r.left) / app.scale, y: (pageY - r.top) / app.scale };
}

function show(name, params) {
  const next = app.screens[name];
  const prev = app.screens[app.currentName];
  if (prev && prev !== next) { prev.leave?.(); prev.el.classList.add('hidden'); }
  for (const node of stage.querySelectorAll('.bubble')) node.remove(); // a speech bubble belongs to the screen it was said on
  app.currentName = name;
  app.overlay = false;
  setMusicPlace(name === 'game' ? 'game' : 'menu'); // the shop over a level keeps the level's music
  next.el.classList.remove('hidden');
  next.el.style.zIndex = '';
  next.layout?.();
  next.enter?.(params);
  if (prev !== next) animate(next.el, [{ opacity: 0 }, { opacity: 1 }], 160);
}
// The shop over a running level: the level stays as it is underneath.
function openShop(after = null) {
  const shop = app.screens.shop;
  const under = app.currentName;
  if (under === 'shop') { after?.(); return; }
  shop.el.classList.remove('hidden');
  shop.el.style.zIndex = 30;
  app.overlay = true;
  // `after`: what the caller does once the shop has closed (a window that comes back, D112).
  shop.enter({ onClose: () => { app.overlay = false; shop.el.classList.add('hidden'); shop.el.style.zIndex = ''; after?.(); } });
  animate(shop.el, [{ opacity: 0 }, { opacity: 1 }], 160);
}
function preloadLevel(id) {
  if (id < 1 || id > app.levels.length) return;
  levelImage(id, 'p').catch(() => {}); levelImage(id, 'o').catch(() => {}); levelMap(id).catch(() => {});
}

/**
 * True when a level may start. Without lives the lives page opens (D097): lives for coins,
 * one life for watching an ad, or the way to the shop. `info` opens the page while lives
 * are left (a tap on the lives plate) and never starts a level. A page that Play opened
 * lets the level start once it closes and a life is there.
 */
let livesOpen = false;
async function needLife(info = false) {
  if (!info && save.canPlay()) return true;
  if (livesOpen) return false; // a second tap while the page is on its way
  livesOpen = true;
  const result = await openLives().finally(() => { livesOpen = false; });
  if (result === 'shop') { if (app.currentName === 'game') openShop(); else show('shop'); return false; }
  return save.canPlay() && !info;
}

/** The settings of Home, Album and the Shop (D102); a level has its own (game.js). */
function openSettings() { openHomeSettings(); }

async function boot() {
  save.openStore(setName);
  if (query.has('reset')) save.resetStore();
  if (query.has('coins')) { save.store().coins = Number(query.get('coins')) || 0; save.save(); }
  if (query.has('lives')) { save.store().lives = Math.max(0, Math.min(MAX_LIVES, Number(query.get('lives')) || 0)); save.store().lifeAt = Date.now(); save.save(); }
  // The language of the save (D102); ?lang=Deutsch or ?lang=de starts in that language.
  const asked = findLanguage(query.get('lang'));
  if (asked) save.setLanguage(asked);
  if (!setLanguage(save.store().language)) setLanguage('en');
  // Fredoka is asked for now and waited for before any text is drawn (D095), so no text
  // changes or moves after it shows. The sample has a letter of each of the two files; a
  // profile name may need the second one. A font that cannot be read leaves the next family
  // of the list in place, for good.
  const font = document.fonts.load('700 16px Fredoka', 'Loop \u0161').catch(() => []);
  const levelsFile = fetch(new URL('../levels.json', import.meta.url)).then((r) => r.json());
  await openSet(setName);
  initAudio();
  // The haptics setting (D100) reaches the page whenever the save changes.
  save.onChange(syncHaptics);
  syncHaptics();
  save.onChange(syncMusic);

  // The opening screen (D107). Its own four pieces are loaded before anything else is asked
  // for, so on a slow line the screen is not kept waiting behind the rest; until they are in,
  // the stage shows the mean colour of the picture. Its bar then shows how much of what the
  // first screen needs has arrived: the pieces (each one a step), the levels, the effects.
  preload(SPLASH_PIECES).catch(() => {});
  await font; // its "Loading..." is a text like any other
  const fx = initFx(stage);
  splash = createSplash(stage);
  window.addEventListener('resize', fit);
  // iPhone Safari zooms on a pinch whatever the viewport says; the game has nothing to zoom.
  for (const type of ['gesturestart', 'gesturechange']) document.addEventListener(type, (event) => event.preventDefault());
  window.visualViewport?.addEventListener('resize', fit);
  fit();
  await splash.ready;
  const first = Object.keys(art().parts).filter((name) => !SPLASH_PIECES.includes(name) && !/^(bg_|avatar_|icon_stat|icon_coins|shop_|title_|profile_|stats_|album_|fx_|nav_|pedestal|plate_number|btn_play|btn_arrow|page_dot|ribbon_|field_|tab_|select_|panel_lives|plate_title_lives|shelf_lives|plate_timer|heart_empty|btn_watch|icon_(shop|home|album|edit|calendar|heart|no_ads|ad_free|clapper|clock))/.test(name));
  const steps = [...first.map((name) => image(name)), levelsFile, fx];
  let arrived = 0;
  for (const step of steps) step.then(() => splash.progress(++arrived / steps.length), () => {});
  const filled = splash.run();
  let levels;
  try { [levels] = await Promise.all([levelsFile, fx, ...steps]); } catch (error) { splash.stop(); throw error; }
  app.levels = levels;
  if (query.has('done')) { for (let id = 1; id <= Math.min(levels.length, Number(query.get('done')) || 0); id++) save.store().done[id] = 1; save.store().introDone = true; save.save(); }
  initPopups(stage, () => app.H);
  await filled;
  app.screens = { game: createGame(app), home: createHome(app), album: createAlbum(app), shop: createShop(app), profile: createProfile(app) };
  fit();
  const start = Number(query.get('level'));
  if (start >= 1 && start <= levels.length) show('game', { level: start });
  else if (query.get('screen') && app.screens[query.get('screen')]) show(query.get('screen'));
  else if (!save.store().introDone) show('game', { level: save.currentLevel(levels.length) }); // D072
  else show('home');
  // The first screen is drawn; the opening screen fades away over it.
  const leaving = splash; splash = null;
  leaving.leave();
  // The rest of the set, while the player is busy.
  preload(Object.keys(art().parts)).catch(() => {});
  window.loopspool = { app, save, audioState }; // for checks from the console
  if (query.has('autoplay')) import('./autoplay.js').then((m) => m.autoplay(app, query.get('autoplay')));
}

boot().catch((error) => {
  console.error(error);
  const note = el('div', '', document.body);
  Object.assign(note.style, { position: 'fixed', left: '16px', right: '16px', top: '40%', color: '#fff', textAlign: 'center', font: '16px system-ui' });
  note.textContent = t('error.start', { error: error.message });
});
