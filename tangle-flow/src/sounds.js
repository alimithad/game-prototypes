// Sound events and their candidates. Every sound is a file from Kenney's CC0 packs
// (FUGO/sources/audio/kenney/); nothing is made by code. The first candidate of every event is the
// one in use. The user listened on tools/sounds.html and chose 13 of them on 12 December 2026 (tap,
// spike, boom, unlock, thaw, ghost, toggle, open, close, buy, banner, win, out); the other 13 are
// Claude's picks by name and by measured pitch and loudness, which the user kept. `pack/file` is
// the original name.
// `volume` is how loud the event is next to the others (the files are levelled by the build step).
// node tools/build-audio.js converts the listed files to game/audio/*.mp3.
export const SOUNDS = {
  // ---- on the board ----
  tap: { what: 'A ball is sent off', volume: 0.55, files: ['interface-sounds/drop_001', 'interface-sounds/pluck_001', 'interface-sounds/pluck_002', 'ui-audio/click2'] },
  clear: { what: 'A line leaves the board (rises with every clear in a row)', volume: 0.6, files: ['interface-sounds/glass_005', 'impact-sounds/impactGlass_light_004', 'interface-sounds/drop_003', 'interface-sounds/confirmation_001'] },
  bump: { what: 'A collision that costs nothing (repeated)', volume: 0.5, files: ['impact-sounds/impactSoft_medium_001', 'impact-sounds/footstep_carpet_001', 'impact-sounds/impactGeneric_light_002', 'impact-sounds/impactWood_light_000'] },
  hit: { what: 'A collision that costs a life (the balls crack)', volume: 0.9, files: ['impact-sounds/impactGlass_medium_000', 'impact-sounds/impactPlate_medium_000', 'impact-sounds/impactPunch_medium_000', 'impact-sounds/impactWood_heavy_000'] },
  spike: { what: 'Hitting a spike ball (two lives)', volume: 1, files: ['impact-sounds/impactGlass_heavy_001', 'impact-sounds/impactMetal_heavy_001', 'impact-sounds/impactPlate_heavy_000', 'impact-sounds/impactPunch_heavy_001'] },
  boom: { what: 'A bomb runs out', volume: 1, files: ['impact-sounds/impactPlate_heavy_004', 'impact-sounds/impactPunch_heavy_000', 'impact-sounds/impactMining_000', 'impact-sounds/impactBell_heavy_004'] },
  locked: { what: 'Tapping a locked line', volume: 0.6, files: ['impact-sounds/impactTin_medium_000', 'impact-sounds/impactMetal_light_004', 'interface-sounds/error_004', 'interface-sounds/back_002'] },
  frozen: { what: 'Tapping a frozen line', volume: 0.6, files: ['impact-sounds/impactGlass_light_001', 'impact-sounds/impactGlass_light_000', 'interface-sounds/glass_002', 'interface-sounds/error_004'] },
  unlock: { what: 'A lock opens', volume: 0.8, files: ['interface-sounds/confirmation_003', 'impact-sounds/impactMetal_light_000', 'interface-sounds/open_003', 'ui-audio/switch2'] },
  thaw: { what: 'Ice breaks', volume: 0.8, files: ['interface-sounds/glass_004', 'impact-sounds/impactGlass_heavy_004', 'impact-sounds/impactGlass_heavy_000', 'impact-sounds/impactGlass_medium_002'] },
  bolt: { what: 'A bolt falls', volume: 0.8, files: ['interface-sounds/drop_004', 'interface-sounds/drop_002', 'impact-sounds/impactMetal_medium_000', 'impact-sounds/impactTin_medium_003'] },
  // ---- boosters ----
  freeze: { what: 'Freeze stops the timer (the snowflake leaves its button)', volume: 0.7, files: ['interface-sounds/glass_001', 'impact-sounds/impactGlass_light_004', 'interface-sounds/glass_002', 'interface-sounds/select_003'] },
  cut: { what: 'Scissors cut a line', volume: 0.8, files: ['interface-sounds/scratch_001', 'interface-sounds/scratch_005', 'interface-sounds/scratch_002', 'ui-audio/switch7'] },
  ghost: { what: 'Ghost Line clears three lines of a colour', volume: 0.8, files: ['interface-sounds/maximize_005', 'interface-sounds/maximize_006', 'interface-sounds/select_006', 'interface-sounds/glass_004'] },
  heal: { what: 'Extra lives (booster, Play on)', volume: 0.8, files: ['music-jingles/jingles_STEEL08', 'interface-sounds/confirmation_002', 'music-jingles/jingles_PIZZI08', 'interface-sounds/maximize_001'] },
  // ---- buttons and windows ----
  click: { what: 'Buttons', volume: 0.5, files: ['interface-sounds/click_001', 'ui-audio/click1', 'interface-sounds/select_002', 'ui-audio/mouseclick1'] },
  toggle: { what: 'A switch in the settings', volume: 0.5, files: ['ui-audio/switch12', 'interface-sounds/toggle_002', 'interface-sounds/toggle_001', 'interface-sounds/toggle_004'] },
  open: { what: 'A window opens', volume: 0.5, files: ['ui-audio/switch2', 'interface-sounds/open_002', 'interface-sounds/maximize_003', 'interface-sounds/select_007'] },
  close: { what: 'A window closes', volume: 0.5, files: ['ui-audio/switch3', 'interface-sounds/close_002', 'interface-sounds/minimize_003', 'interface-sounds/back_004'] },
  denied: { what: 'A booster that is still locked', volume: 0.6, files: ['interface-sounds/error_002', 'interface-sounds/bong_001', 'interface-sounds/error_008', 'ui-audio/rollover2'] },
  buy: { what: 'A purchase, a gift', volume: 0.8, files: ['interface-sounds/maximize_008', 'interface-sounds/confirmation_003', 'music-jingles/jingles_STEEL09', 'music-jingles/jingles_PIZZI09'] },
  // ---- the big moments ----
  banner: { what: 'Hard level band drops', volume: 0.8, files: ['music-jingles/jingles_NES13', 'music-jingles/jingles_HIT13', 'music-jingles/jingles_HIT05', 'impact-sounds/impactBell_heavy_001'] },
  newitem: { what: 'New Item Unlocked, booster unlocked', volume: 0.85, files: ['music-jingles/jingles_STEEL10', 'music-jingles/jingles_PIZZI10', 'music-jingles/jingles_STEEL13', 'interface-sounds/confirmation_002'] },
  win: { what: 'Level complete', volume: 0.9, files: ['music-jingles/jingles_SAX02', 'music-jingles/jingles_STEEL02', 'music-jingles/jingles_PIZZI02', 'music-jingles/jingles_STEEL12', 'music-jingles/jingles_STEEL15', 'music-jingles/jingles_NES02'] },
  reveal: { what: 'The drawing turns into the picture', volume: 0.7, files: ['interface-sounds/glass_004', 'interface-sounds/confirmation_004', 'impact-sounds/impactBell_heavy_002', 'interface-sounds/maximize_004'] },
  out: { what: 'Out of lives', volume: 0.85, files: ['music-jingles/jingles_SAX07', 'music-jingles/jingles_STEEL04', 'music-jingles/jingles_STEEL01', 'music-jingles/jingles_PIZZI11'] },
};

/**
 * Background music: files in game/audio/, the first is played in a loop. The track is "Cozy Puzzle
 * In-Game 1" by MintoDog (CC0, opengameart.org/content/cozy-puzzle-in-game-1), which the user approved
 * on 12 December 2026; it is the only sound that is not from Kenney's packs (those hold no music).
 * The track is cut to loop (exactly 64 bars, no silence at either end), so `fade` (seconds; how far
 * the end of the track overlaps its beginning when it loops) is only long enough to avoid a click.
 */
export const MUSIC = {
  files: ['music__cozy_puzzle_in-game_1.mp3'],
  volume: 0.32,
  fade: 0.03,
  // Where every track comes from; written into game/audio/SOURCES.md by the build step.
  credits: {
    'music__cozy_puzzle_in-game_1.mp3': {
      title: 'Cozy Puzzle In-Game 1',
      author: 'MintoDog',
      licence: 'CC0',
      page: 'https://opengameart.org/content/cozy-puzzle-in-game-1',
      original: 'cozy_puzzle_in-game_1_bpm118.mp3 (320 kbps, 5.2 MB), re-encoded to 112 kbps stereo, 1 dB quieter',
    },
  },
};

/** File name of a candidate inside game/audio/. */
export const audioFile = (source) => `${source.replace('/', '__')}.mp3`;
