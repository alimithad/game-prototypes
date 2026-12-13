# Sounds of Tangle Flow

Every effect here is a converted copy (Ogg Vorbis to MP3, mono, brought to one loudness, by
`tools/build-audio.js`) of a sound from Kenney's packs (kenney.nl), licence CC0: Interface Sounds,
UI Audio, Impact Sounds and Music Jingles. Nothing is made by code.

## Music

Kenney's packs hold no music, so the background track comes from elsewhere (the build step leaves it alone):

- `music__cozy_puzzle_in-game_1.mp3`: "Cozy Puzzle In-Game 1" by MintoDog, licence CC0, https://opengameart.org/content/cozy-puzzle-in-game-1. Original file: cozy_puzzle_in-game_1_bpm118.mp3 (320 kbps, 5.2 MB), re-encoded to 112 kbps stereo, 1 dB quieter.

## Effects

Several candidates are kept for every event, so that the choice can be made by ear on
`tools/sounds.html`; candidate 1 is the one in use. The table is written by the build step from
`game/src/sounds.js`.

| Event | Candidate | Used for | Pack | Original file | File here |
| --- | --- | --- | --- | --- | --- |
| tap | 1 | A ball is sent off | interface-sounds | `drop_001.ogg` | `interface-sounds__drop_001.mp3` |
| tap | 2 | A ball is sent off | interface-sounds | `pluck_001.ogg` | `interface-sounds__pluck_001.mp3` |
| tap | 3 | A ball is sent off | interface-sounds | `pluck_002.ogg` | `interface-sounds__pluck_002.mp3` |
| tap | 4 | A ball is sent off | ui-audio | `click2.ogg` | `ui-audio__click2.mp3` |
| clear | 1 | A line leaves the board (rises with every clear in a row) | interface-sounds | `glass_005.ogg` | `interface-sounds__glass_005.mp3` |
| clear | 2 | A line leaves the board (rises with every clear in a row) | impact-sounds | `impactGlass_light_004.ogg` | `impact-sounds__impactGlass_light_004.mp3` |
| clear | 3 | A line leaves the board (rises with every clear in a row) | interface-sounds | `drop_003.ogg` | `interface-sounds__drop_003.mp3` |
| clear | 4 | A line leaves the board (rises with every clear in a row) | interface-sounds | `confirmation_001.ogg` | `interface-sounds__confirmation_001.mp3` |
| bump | 1 | A collision that costs nothing (repeated) | impact-sounds | `impactSoft_medium_001.ogg` | `impact-sounds__impactSoft_medium_001.mp3` |
| bump | 2 | A collision that costs nothing (repeated) | impact-sounds | `footstep_carpet_001.ogg` | `impact-sounds__footstep_carpet_001.mp3` |
| bump | 3 | A collision that costs nothing (repeated) | impact-sounds | `impactGeneric_light_002.ogg` | `impact-sounds__impactGeneric_light_002.mp3` |
| bump | 4 | A collision that costs nothing (repeated) | impact-sounds | `impactWood_light_000.ogg` | `impact-sounds__impactWood_light_000.mp3` |
| hit | 1 | A collision that costs a life (the balls crack) | impact-sounds | `impactGlass_medium_000.ogg` | `impact-sounds__impactGlass_medium_000.mp3` |
| hit | 2 | A collision that costs a life (the balls crack) | impact-sounds | `impactPlate_medium_000.ogg` | `impact-sounds__impactPlate_medium_000.mp3` |
| hit | 3 | A collision that costs a life (the balls crack) | impact-sounds | `impactPunch_medium_000.ogg` | `impact-sounds__impactPunch_medium_000.mp3` |
| hit | 4 | A collision that costs a life (the balls crack) | impact-sounds | `impactWood_heavy_000.ogg` | `impact-sounds__impactWood_heavy_000.mp3` |
| spike | 1 | Hitting a spike ball (two lives) | impact-sounds | `impactGlass_heavy_001.ogg` | `impact-sounds__impactGlass_heavy_001.mp3` |
| spike | 2 | Hitting a spike ball (two lives) | impact-sounds | `impactMetal_heavy_001.ogg` | `impact-sounds__impactMetal_heavy_001.mp3` |
| spike | 3 | Hitting a spike ball (two lives) | impact-sounds | `impactPlate_heavy_000.ogg` | `impact-sounds__impactPlate_heavy_000.mp3` |
| spike | 4 | Hitting a spike ball (two lives) | impact-sounds | `impactPunch_heavy_001.ogg` | `impact-sounds__impactPunch_heavy_001.mp3` |
| boom | 1 | A bomb runs out | impact-sounds | `impactPlate_heavy_004.ogg` | `impact-sounds__impactPlate_heavy_004.mp3` |
| boom | 2 | A bomb runs out | impact-sounds | `impactPunch_heavy_000.ogg` | `impact-sounds__impactPunch_heavy_000.mp3` |
| boom | 3 | A bomb runs out | impact-sounds | `impactMining_000.ogg` | `impact-sounds__impactMining_000.mp3` |
| boom | 4 | A bomb runs out | impact-sounds | `impactBell_heavy_004.ogg` | `impact-sounds__impactBell_heavy_004.mp3` |
| locked | 1 | Tapping a locked line | impact-sounds | `impactTin_medium_000.ogg` | `impact-sounds__impactTin_medium_000.mp3` |
| locked | 2 | Tapping a locked line | impact-sounds | `impactMetal_light_004.ogg` | `impact-sounds__impactMetal_light_004.mp3` |
| locked | 3 | Tapping a locked line | interface-sounds | `error_004.ogg` | `interface-sounds__error_004.mp3` |
| locked | 4 | Tapping a locked line | interface-sounds | `back_002.ogg` | `interface-sounds__back_002.mp3` |
| frozen | 1 | Tapping a frozen line | impact-sounds | `impactGlass_light_001.ogg` | `impact-sounds__impactGlass_light_001.mp3` |
| frozen | 2 | Tapping a frozen line | impact-sounds | `impactGlass_light_000.ogg` | `impact-sounds__impactGlass_light_000.mp3` |
| frozen | 3 | Tapping a frozen line | interface-sounds | `glass_002.ogg` | `interface-sounds__glass_002.mp3` |
| frozen | 4 | Tapping a frozen line | interface-sounds | `error_004.ogg` | `interface-sounds__error_004.mp3` |
| unlock | 1 | A lock opens | interface-sounds | `confirmation_003.ogg` | `interface-sounds__confirmation_003.mp3` |
| unlock | 2 | A lock opens | impact-sounds | `impactMetal_light_000.ogg` | `impact-sounds__impactMetal_light_000.mp3` |
| unlock | 3 | A lock opens | interface-sounds | `open_003.ogg` | `interface-sounds__open_003.mp3` |
| unlock | 4 | A lock opens | ui-audio | `switch2.ogg` | `ui-audio__switch2.mp3` |
| thaw | 1 | Ice breaks | interface-sounds | `glass_004.ogg` | `interface-sounds__glass_004.mp3` |
| thaw | 2 | Ice breaks | impact-sounds | `impactGlass_heavy_004.ogg` | `impact-sounds__impactGlass_heavy_004.mp3` |
| thaw | 3 | Ice breaks | impact-sounds | `impactGlass_heavy_000.ogg` | `impact-sounds__impactGlass_heavy_000.mp3` |
| thaw | 4 | Ice breaks | impact-sounds | `impactGlass_medium_002.ogg` | `impact-sounds__impactGlass_medium_002.mp3` |
| bolt | 1 | A bolt falls | interface-sounds | `drop_004.ogg` | `interface-sounds__drop_004.mp3` |
| bolt | 2 | A bolt falls | interface-sounds | `drop_002.ogg` | `interface-sounds__drop_002.mp3` |
| bolt | 3 | A bolt falls | impact-sounds | `impactMetal_medium_000.ogg` | `impact-sounds__impactMetal_medium_000.mp3` |
| bolt | 4 | A bolt falls | impact-sounds | `impactTin_medium_003.ogg` | `impact-sounds__impactTin_medium_003.mp3` |
| hint | 1 | Hint booster | interface-sounds | `select_003.ogg` | `interface-sounds__select_003.mp3` |
| hint | 2 | Hint booster | interface-sounds | `question_003.ogg` | `interface-sounds__question_003.mp3` |
| hint | 3 | Hint booster | interface-sounds | `glass_001.ogg` | `interface-sounds__glass_001.mp3` |
| hint | 4 | Hint booster | interface-sounds | `toggle_001.ogg` | `interface-sounds__toggle_001.mp3` |
| cut | 1 | Scissors cut a line | interface-sounds | `scratch_001.ogg` | `interface-sounds__scratch_001.mp3` |
| cut | 2 | Scissors cut a line | interface-sounds | `scratch_005.ogg` | `interface-sounds__scratch_005.mp3` |
| cut | 3 | Scissors cut a line | interface-sounds | `scratch_002.ogg` | `interface-sounds__scratch_002.mp3` |
| cut | 4 | Scissors cut a line | ui-audio | `switch7.ogg` | `ui-audio__switch7.mp3` |
| ghost | 1 | Ghost Line clears a colour | interface-sounds | `maximize_005.ogg` | `interface-sounds__maximize_005.mp3` |
| ghost | 2 | Ghost Line clears a colour | interface-sounds | `maximize_006.ogg` | `interface-sounds__maximize_006.mp3` |
| ghost | 3 | Ghost Line clears a colour | interface-sounds | `select_006.ogg` | `interface-sounds__select_006.mp3` |
| ghost | 4 | Ghost Line clears a colour | interface-sounds | `glass_004.ogg` | `interface-sounds__glass_004.mp3` |
| heal | 1 | Extra lives (booster, Play on) | music-jingles | `jingles_STEEL08.ogg` | `music-jingles__jingles_STEEL08.mp3` |
| heal | 2 | Extra lives (booster, Play on) | interface-sounds | `confirmation_002.ogg` | `interface-sounds__confirmation_002.mp3` |
| heal | 3 | Extra lives (booster, Play on) | music-jingles | `jingles_PIZZI08.ogg` | `music-jingles__jingles_PIZZI08.mp3` |
| heal | 4 | Extra lives (booster, Play on) | interface-sounds | `maximize_001.ogg` | `interface-sounds__maximize_001.mp3` |
| click | 1 | Buttons | interface-sounds | `click_001.ogg` | `interface-sounds__click_001.mp3` |
| click | 2 | Buttons | ui-audio | `click1.ogg` | `ui-audio__click1.mp3` |
| click | 3 | Buttons | interface-sounds | `select_002.ogg` | `interface-sounds__select_002.mp3` |
| click | 4 | Buttons | ui-audio | `mouseclick1.ogg` | `ui-audio__mouseclick1.mp3` |
| toggle | 1 | A switch in the settings | ui-audio | `switch12.ogg` | `ui-audio__switch12.mp3` |
| toggle | 2 | A switch in the settings | interface-sounds | `toggle_002.ogg` | `interface-sounds__toggle_002.mp3` |
| toggle | 3 | A switch in the settings | interface-sounds | `toggle_001.ogg` | `interface-sounds__toggle_001.mp3` |
| toggle | 4 | A switch in the settings | interface-sounds | `toggle_004.ogg` | `interface-sounds__toggle_004.mp3` |
| open | 1 | A window opens | ui-audio | `switch2.ogg` | `ui-audio__switch2.mp3` |
| open | 2 | A window opens | interface-sounds | `open_002.ogg` | `interface-sounds__open_002.mp3` |
| open | 3 | A window opens | interface-sounds | `maximize_003.ogg` | `interface-sounds__maximize_003.mp3` |
| open | 4 | A window opens | interface-sounds | `select_007.ogg` | `interface-sounds__select_007.mp3` |
| close | 1 | A window closes | ui-audio | `switch3.ogg` | `ui-audio__switch3.mp3` |
| close | 2 | A window closes | interface-sounds | `close_002.ogg` | `interface-sounds__close_002.mp3` |
| close | 3 | A window closes | interface-sounds | `minimize_003.ogg` | `interface-sounds__minimize_003.mp3` |
| close | 4 | A window closes | interface-sounds | `back_004.ogg` | `interface-sounds__back_004.mp3` |
| denied | 1 | A booster that is still locked | interface-sounds | `error_002.ogg` | `interface-sounds__error_002.mp3` |
| denied | 2 | A booster that is still locked | interface-sounds | `bong_001.ogg` | `interface-sounds__bong_001.mp3` |
| denied | 3 | A booster that is still locked | interface-sounds | `error_008.ogg` | `interface-sounds__error_008.mp3` |
| denied | 4 | A booster that is still locked | ui-audio | `rollover2.ogg` | `ui-audio__rollover2.mp3` |
| buy | 1 | A purchase, a gift | interface-sounds | `maximize_008.ogg` | `interface-sounds__maximize_008.mp3` |
| buy | 2 | A purchase, a gift | interface-sounds | `confirmation_003.ogg` | `interface-sounds__confirmation_003.mp3` |
| buy | 3 | A purchase, a gift | music-jingles | `jingles_STEEL09.ogg` | `music-jingles__jingles_STEEL09.mp3` |
| buy | 4 | A purchase, a gift | music-jingles | `jingles_PIZZI09.ogg` | `music-jingles__jingles_PIZZI09.mp3` |
| banner | 1 | Hard level band drops | music-jingles | `jingles_NES13.ogg` | `music-jingles__jingles_NES13.mp3` |
| banner | 2 | Hard level band drops | music-jingles | `jingles_HIT13.ogg` | `music-jingles__jingles_HIT13.mp3` |
| banner | 3 | Hard level band drops | music-jingles | `jingles_HIT05.ogg` | `music-jingles__jingles_HIT05.mp3` |
| banner | 4 | Hard level band drops | impact-sounds | `impactBell_heavy_001.ogg` | `impact-sounds__impactBell_heavy_001.mp3` |
| newitem | 1 | New Item Unlocked, booster unlocked | music-jingles | `jingles_STEEL10.ogg` | `music-jingles__jingles_STEEL10.mp3` |
| newitem | 2 | New Item Unlocked, booster unlocked | music-jingles | `jingles_PIZZI10.ogg` | `music-jingles__jingles_PIZZI10.mp3` |
| newitem | 3 | New Item Unlocked, booster unlocked | music-jingles | `jingles_STEEL13.ogg` | `music-jingles__jingles_STEEL13.mp3` |
| newitem | 4 | New Item Unlocked, booster unlocked | interface-sounds | `confirmation_002.ogg` | `interface-sounds__confirmation_002.mp3` |
| win | 1 | Level complete | music-jingles | `jingles_SAX02.ogg` | `music-jingles__jingles_SAX02.mp3` |
| win | 2 | Level complete | music-jingles | `jingles_STEEL02.ogg` | `music-jingles__jingles_STEEL02.mp3` |
| win | 3 | Level complete | music-jingles | `jingles_PIZZI02.ogg` | `music-jingles__jingles_PIZZI02.mp3` |
| win | 4 | Level complete | music-jingles | `jingles_STEEL12.ogg` | `music-jingles__jingles_STEEL12.mp3` |
| win | 5 | Level complete | music-jingles | `jingles_STEEL15.ogg` | `music-jingles__jingles_STEEL15.mp3` |
| win | 6 | Level complete | music-jingles | `jingles_NES02.ogg` | `music-jingles__jingles_NES02.mp3` |
| reveal | 1 | The drawing turns into the picture | interface-sounds | `glass_004.ogg` | `interface-sounds__glass_004.mp3` |
| reveal | 2 | The drawing turns into the picture | interface-sounds | `confirmation_004.ogg` | `interface-sounds__confirmation_004.mp3` |
| reveal | 3 | The drawing turns into the picture | impact-sounds | `impactBell_heavy_002.ogg` | `impact-sounds__impactBell_heavy_002.mp3` |
| reveal | 4 | The drawing turns into the picture | interface-sounds | `maximize_004.ogg` | `interface-sounds__maximize_004.mp3` |
| out | 1 | Out of lives | music-jingles | `jingles_SAX07.ogg` | `music-jingles__jingles_SAX07.mp3` |
| out | 2 | Out of lives | music-jingles | `jingles_STEEL04.ogg` | `music-jingles__jingles_STEEL04.mp3` |
| out | 3 | Out of lives | music-jingles | `jingles_STEEL01.ogg` | `music-jingles__jingles_STEEL01.mp3` |
| out | 4 | Out of lives | music-jingles | `jingles_PIZZI11.ogg` | `music-jingles__jingles_PIZZI11.mp3` |
