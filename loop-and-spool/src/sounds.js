// Sound events and their candidates. Every sound is a file from Kenney's CC0 packs
// (sources/audio/kenney/, D017); nothing is synthesised. `pick` is the candidate the user
// chose by ear on sounds.html (D115, docs/game1-sound-picks.json): the game plays it. The
// others stay listed so they can still be heard there; their order is the order of the
// listening page, so a choice saved on a phone by its number still means the same file.
// `pack/file` is the original name. The jingles were sorted by a rough pitch measurement only (rising ones for a win,
// falling ones for a fail); whether they fit is for the ear to decide.
// tools/sort/build-audio.js converts the listed files to games/sort/audio/*.mp3.
export const SOUNDS = {
  select: { what: 'Tapping a spool (it lifts)', pick: 'ui-audio/click2', files: ['interface-sounds/select_001', 'interface-sounds/select_005', 'ui-audio/click2', 'interface-sounds/tick_001'] },
  move: { what: 'Yarn leaves a spool', pick: 'interface-sounds/scratch_003', files: ['impact-sounds/impactSoft_medium_000', 'impact-sounds/footstep_carpet_001', 'interface-sounds/scratch_003', 'interface-sounds/pluck_001'] },
  land: { what: 'Yarn settles on a spool', pick: 'interface-sounds/drop_002', files: ['impact-sounds/impactSoft_heavy_001', 'impact-sounds/impactWood_light_002', 'interface-sounds/drop_002', 'impact-sounds/footstep_carpet_003'] },
  invalid: { what: 'A move that is not allowed', pick: 'interface-sounds/error_004', files: ['interface-sounds/error_004', 'interface-sounds/error_006', 'interface-sounds/error_008', 'interface-sounds/back_002'] },
  complete: { what: 'A spool is completed', pick: 'interface-sounds/confirmation_001', files: ['interface-sounds/confirmation_001', 'interface-sounds/confirmation_002', 'interface-sounds/confirmation_004', 'music-jingles/jingles_PIZZI01'] },
  knit: { what: 'The tableau is knit (repeats quickly)', pick: 'interface-sounds/tick_002', files: ['interface-sounds/tick_002', 'interface-sounds/tick_004', 'ui-audio/click4', 'impact-sounds/impactGeneric_light_002'] },
  reveal: { what: 'A Mystery Yarn layer opens', pick: 'interface-sounds/question_002', files: ['interface-sounds/question_002', 'interface-sounds/open_001', 'interface-sounds/maximize_006', 'interface-sounds/glass_002'] },
  untie: { what: 'A knot is cut', pick: 'interface-sounds/scratch_001', files: ['interface-sounds/scratch_001', 'impact-sounds/impactTin_medium_001', 'interface-sounds/switch_004', 'impact-sounds/impactGlass_light_000'] },
  undo: { what: 'Undo booster', pick: 'interface-sounds/minimize_004', files: ['interface-sounds/back_001', 'interface-sounds/back_003', 'interface-sounds/minimize_004', 'ui-audio/switch7'] },
  shuffle: { what: 'Shuffle booster', pick: 'interface-sounds/scroll_003', files: ['interface-sounds/scroll_003', 'ui-audio/switch10', 'interface-sounds/switch_003', 'interface-sounds/glitch_002'] },
  extra: { what: 'Extra Spool / Play On: a spool is added', pick: 'interface-sounds/drop_004', files: ['impact-sounds/impactWood_medium_001', 'interface-sounds/maximize_001', 'impact-sounds/impactPlank_medium_002', 'interface-sounds/drop_004'] },
  click: { what: 'Buttons', pick: 'interface-sounds/click_001', files: ['interface-sounds/click_001', 'interface-sounds/click_003', 'ui-audio/click1', 'ui-audio/mouseclick1'] },
  open: { what: 'A window opens', pick: 'ui-audio/switch2', files: ['interface-sounds/open_002', 'interface-sounds/maximize_003', 'ui-audio/switch2', 'interface-sounds/select_007'] },
  close: { what: 'A window closes', pick: 'ui-audio/switch3', files: ['interface-sounds/close_002', 'interface-sounds/minimize_003', 'ui-audio/switch3', 'interface-sounds/back_004'] },
  bubble: { what: '"Not available" bubble', pick: 'interface-sounds/bong_001', files: ['interface-sounds/error_002', 'interface-sounds/bong_001', 'interface-sounds/question_004', 'ui-audio/rollover2'] },
  coin: { what: 'A coin reaches the counter', pick: 'interface-sounds/confirmation_003', files: ['interface-sounds/glass_005', 'impact-sounds/impactMetal_light_001', 'interface-sounds/confirmation_003', 'impact-sounds/impactGlass_light_003'] },
  buy: { what: 'A purchase or a reward', pick: 'interface-sounds/confirmation_003', files: ['interface-sounds/confirmation_003', 'music-jingles/jingles_PIZZI09', 'music-jingles/jingles_STEEL01', 'interface-sounds/maximize_008'] },
  banner: { what: 'Hard level banner drops', pick: 'impact-sounds/impactBell_heavy_001', files: ['music-jingles/jingles_HIT13', 'music-jingles/jingles_NES13', 'music-jingles/jingles_HIT05', 'impact-sounds/impactBell_heavy_001'] },
  intro: { what: 'New feature card', pick: 'interface-sounds/maximize_009', files: ['music-jingles/jingles_PIZZI06', 'music-jingles/jingles_STEEL09', 'interface-sounds/confirmation_002', 'interface-sounds/maximize_009'] },
  win: { what: 'Level completed', pick: 'music-jingles/jingles_STEEL08', files: ['music-jingles/jingles_PIZZI12', 'music-jingles/jingles_STEEL12', 'music-jingles/jingles_SAX12', 'music-jingles/jingles_NES12', 'music-jingles/jingles_HIT12', 'music-jingles/jingles_PIZZI03', 'music-jingles/jingles_STEEL08'] },
  fail: { what: 'No more moves', pick: 'music-jingles/jingles_SAX07', files: ['music-jingles/jingles_PIZZI11', 'music-jingles/jingles_STEEL04', 'music-jingles/jingles_SAX07', 'music-jingles/jingles_NES04', 'music-jingles/jingles_HIT11', 'music-jingles/jingles_PIZZI00'] },
  life: { what: 'A life is lost', pick: 'interface-sounds/error_003', files: ['interface-sounds/error_003', 'interface-sounds/minimize_008', 'impact-sounds/impactSoft_heavy_003', 'interface-sounds/back_003'] },
};
/**
 * Music (D105). Four short loops by hernandack from OpenGameArt ("Short Loops Background
 * Music Pack", CC0; sources/audio/opengameart/). They are candidates, like the sounds; the
 * user chose by ear on sounds.html which one plays where (D115): `first` of each place. `samples` is the length of the original at 44.1 kHz: the loop
 * runs over exactly that stretch, so it closes without a gap.
 * tools/sort/build-audio.js converts the listed files to games/sort/audio/music__*.mp4 (AAC
 * audio in an MPEG-4 file; the same container as .m4a, under the name more servers serve).
 *   volume  how loud the music is against the sounds (they play at 0.8); one place to tune it
 *   fade    seconds a track takes to come and to go
 *   duck    how much of the volume stays while a jingle or the test ad plays
 */
export const MUSIC = {
  volume: 0.22,
  fade: 0.8,
  duck: 0.3,
  files: [
    { id: 'a-brand-new-wisdom', title: 'A Brand New Wisdom', source: 'short-loops/A Brand New Wisdom.ogg', samples: 733163 },
    { id: 'just-saying-tho', title: 'Just Saying Tho', source: 'short-loops/Just Saying Tho.ogg', samples: 1060697 },
    { id: 'winter-dust', title: 'Winter Dust', source: 'short-loops/Winter Dust_0.ogg', samples: 1012354 },
    { id: 'swinging-sweet', title: 'Swinging Sweet', source: 'short-loops/Swinging Sweet_0.ogg', samples: 1099320 },
  ],
  // Where music plays, and the candidate each place plays: the user's choice (D115).
  places: {
    menu: { what: 'Home, Album, Shop, Profile', first: 2 }, // Winter Dust
    game: { what: 'Inside a level', first: 3 }, // Swinging Sweet
  },
  // Sound events during which the music steps back, and for how long (ms).
  duckFor: { win: 2600, fail: 2200, banner: 1200, intro: 1400 },
};
export const MUSIC_RATE = 44100;
/** File name of a music candidate inside games/sort/audio/. */
export const musicFile = (track) => `music__${track.id}.mp4`;
/** The index of the candidate an event plays when nothing else was chosen on this device: the user's pick. */
export const pickIndex = (event) => Math.max(0, SOUNDS[event].files.indexOf(SOUNDS[event].pick));
/** File name of a candidate inside games/sort/audio/. */
export const audioFile = (source) => `${source.replace('/', '__')}.mp3`;
