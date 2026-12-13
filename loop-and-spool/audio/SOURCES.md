# Sounds of Loop & Spool

Every file here is a converted copy (Ogg Vorbis to MP3, mono, by `tools/sort/build-audio.js`) of a
sound from Kenney's packs (kenney.nl), licence CC0. The packs and their record are in
`sources/audio/kenney/` of the project's private repository.

These are candidates: several per event, so that the choice could be made by ear on
`sounds.html`. The user chose one per event (D115); the game plays the chosen one, the
others stay for the listening page. The table is written by the build step from
`src/sounds.js`.

| Event | Candidate | Chosen | Used for | Pack | Original file | File here |
| --- | --- | --- | --- | --- | --- | --- |
| select | 1 |  | Tapping a spool (it lifts) | interface-sounds | `select_001.ogg` | `interface-sounds__select_001.mp3` |
| select | 2 |  | Tapping a spool (it lifts) | interface-sounds | `select_005.ogg` | `interface-sounds__select_005.mp3` |
| select | 3 | **chosen** | Tapping a spool (it lifts) | ui-audio | `click2.ogg` | `ui-audio__click2.mp3` |
| select | 4 |  | Tapping a spool (it lifts) | interface-sounds | `tick_001.ogg` | `interface-sounds__tick_001.mp3` |
| move | 1 |  | Yarn leaves a spool | impact-sounds | `impactSoft_medium_000.ogg` | `impact-sounds__impactSoft_medium_000.mp3` |
| move | 2 |  | Yarn leaves a spool | impact-sounds | `footstep_carpet_001.ogg` | `impact-sounds__footstep_carpet_001.mp3` |
| move | 3 | **chosen** | Yarn leaves a spool | interface-sounds | `scratch_003.ogg` | `interface-sounds__scratch_003.mp3` |
| move | 4 |  | Yarn leaves a spool | interface-sounds | `pluck_001.ogg` | `interface-sounds__pluck_001.mp3` |
| land | 1 |  | Yarn settles on a spool | impact-sounds | `impactSoft_heavy_001.ogg` | `impact-sounds__impactSoft_heavy_001.mp3` |
| land | 2 |  | Yarn settles on a spool | impact-sounds | `impactWood_light_002.ogg` | `impact-sounds__impactWood_light_002.mp3` |
| land | 3 | **chosen** | Yarn settles on a spool | interface-sounds | `drop_002.ogg` | `interface-sounds__drop_002.mp3` |
| land | 4 |  | Yarn settles on a spool | impact-sounds | `footstep_carpet_003.ogg` | `impact-sounds__footstep_carpet_003.mp3` |
| invalid | 1 | **chosen** | A move that is not allowed | interface-sounds | `error_004.ogg` | `interface-sounds__error_004.mp3` |
| invalid | 2 |  | A move that is not allowed | interface-sounds | `error_006.ogg` | `interface-sounds__error_006.mp3` |
| invalid | 3 |  | A move that is not allowed | interface-sounds | `error_008.ogg` | `interface-sounds__error_008.mp3` |
| invalid | 4 |  | A move that is not allowed | interface-sounds | `back_002.ogg` | `interface-sounds__back_002.mp3` |
| complete | 1 | **chosen** | A spool is completed | interface-sounds | `confirmation_001.ogg` | `interface-sounds__confirmation_001.mp3` |
| complete | 2 |  | A spool is completed | interface-sounds | `confirmation_002.ogg` | `interface-sounds__confirmation_002.mp3` |
| complete | 3 |  | A spool is completed | interface-sounds | `confirmation_004.ogg` | `interface-sounds__confirmation_004.mp3` |
| complete | 4 |  | A spool is completed | music-jingles | `jingles_PIZZI01.ogg` | `music-jingles__jingles_PIZZI01.mp3` |
| knit | 1 | **chosen** | The tableau is knit (repeats quickly) | interface-sounds | `tick_002.ogg` | `interface-sounds__tick_002.mp3` |
| knit | 2 |  | The tableau is knit (repeats quickly) | interface-sounds | `tick_004.ogg` | `interface-sounds__tick_004.mp3` |
| knit | 3 |  | The tableau is knit (repeats quickly) | ui-audio | `click4.ogg` | `ui-audio__click4.mp3` |
| knit | 4 |  | The tableau is knit (repeats quickly) | impact-sounds | `impactGeneric_light_002.ogg` | `impact-sounds__impactGeneric_light_002.mp3` |
| reveal | 1 | **chosen** | A Mystery Yarn layer opens | interface-sounds | `question_002.ogg` | `interface-sounds__question_002.mp3` |
| reveal | 2 |  | A Mystery Yarn layer opens | interface-sounds | `open_001.ogg` | `interface-sounds__open_001.mp3` |
| reveal | 3 |  | A Mystery Yarn layer opens | interface-sounds | `maximize_006.ogg` | `interface-sounds__maximize_006.mp3` |
| reveal | 4 |  | A Mystery Yarn layer opens | interface-sounds | `glass_002.ogg` | `interface-sounds__glass_002.mp3` |
| untie | 1 | **chosen** | A knot is cut | interface-sounds | `scratch_001.ogg` | `interface-sounds__scratch_001.mp3` |
| untie | 2 |  | A knot is cut | impact-sounds | `impactTin_medium_001.ogg` | `impact-sounds__impactTin_medium_001.mp3` |
| untie | 3 |  | A knot is cut | interface-sounds | `switch_004.ogg` | `interface-sounds__switch_004.mp3` |
| untie | 4 |  | A knot is cut | impact-sounds | `impactGlass_light_000.ogg` | `impact-sounds__impactGlass_light_000.mp3` |
| undo | 1 |  | Undo booster | interface-sounds | `back_001.ogg` | `interface-sounds__back_001.mp3` |
| undo | 2 |  | Undo booster | interface-sounds | `back_003.ogg` | `interface-sounds__back_003.mp3` |
| undo | 3 | **chosen** | Undo booster | interface-sounds | `minimize_004.ogg` | `interface-sounds__minimize_004.mp3` |
| undo | 4 |  | Undo booster | ui-audio | `switch7.ogg` | `ui-audio__switch7.mp3` |
| shuffle | 1 | **chosen** | Shuffle booster | interface-sounds | `scroll_003.ogg` | `interface-sounds__scroll_003.mp3` |
| shuffle | 2 |  | Shuffle booster | ui-audio | `switch10.ogg` | `ui-audio__switch10.mp3` |
| shuffle | 3 |  | Shuffle booster | interface-sounds | `switch_003.ogg` | `interface-sounds__switch_003.mp3` |
| shuffle | 4 |  | Shuffle booster | interface-sounds | `glitch_002.ogg` | `interface-sounds__glitch_002.mp3` |
| extra | 1 |  | Extra Spool / Play On: a spool is added | impact-sounds | `impactWood_medium_001.ogg` | `impact-sounds__impactWood_medium_001.mp3` |
| extra | 2 |  | Extra Spool / Play On: a spool is added | interface-sounds | `maximize_001.ogg` | `interface-sounds__maximize_001.mp3` |
| extra | 3 |  | Extra Spool / Play On: a spool is added | impact-sounds | `impactPlank_medium_002.ogg` | `impact-sounds__impactPlank_medium_002.mp3` |
| extra | 4 | **chosen** | Extra Spool / Play On: a spool is added | interface-sounds | `drop_004.ogg` | `interface-sounds__drop_004.mp3` |
| click | 1 | **chosen** | Buttons | interface-sounds | `click_001.ogg` | `interface-sounds__click_001.mp3` |
| click | 2 |  | Buttons | interface-sounds | `click_003.ogg` | `interface-sounds__click_003.mp3` |
| click | 3 |  | Buttons | ui-audio | `click1.ogg` | `ui-audio__click1.mp3` |
| click | 4 |  | Buttons | ui-audio | `mouseclick1.ogg` | `ui-audio__mouseclick1.mp3` |
| open | 1 |  | A window opens | interface-sounds | `open_002.ogg` | `interface-sounds__open_002.mp3` |
| open | 2 |  | A window opens | interface-sounds | `maximize_003.ogg` | `interface-sounds__maximize_003.mp3` |
| open | 3 | **chosen** | A window opens | ui-audio | `switch2.ogg` | `ui-audio__switch2.mp3` |
| open | 4 |  | A window opens | interface-sounds | `select_007.ogg` | `interface-sounds__select_007.mp3` |
| close | 1 |  | A window closes | interface-sounds | `close_002.ogg` | `interface-sounds__close_002.mp3` |
| close | 2 |  | A window closes | interface-sounds | `minimize_003.ogg` | `interface-sounds__minimize_003.mp3` |
| close | 3 | **chosen** | A window closes | ui-audio | `switch3.ogg` | `ui-audio__switch3.mp3` |
| close | 4 |  | A window closes | interface-sounds | `back_004.ogg` | `interface-sounds__back_004.mp3` |
| bubble | 1 |  | "Not available" bubble | interface-sounds | `error_002.ogg` | `interface-sounds__error_002.mp3` |
| bubble | 2 | **chosen** | "Not available" bubble | interface-sounds | `bong_001.ogg` | `interface-sounds__bong_001.mp3` |
| bubble | 3 |  | "Not available" bubble | interface-sounds | `question_004.ogg` | `interface-sounds__question_004.mp3` |
| bubble | 4 |  | "Not available" bubble | ui-audio | `rollover2.ogg` | `ui-audio__rollover2.mp3` |
| coin | 1 |  | A coin reaches the counter | interface-sounds | `glass_005.ogg` | `interface-sounds__glass_005.mp3` |
| coin | 2 |  | A coin reaches the counter | impact-sounds | `impactMetal_light_001.ogg` | `impact-sounds__impactMetal_light_001.mp3` |
| coin | 3 | **chosen** | A coin reaches the counter | interface-sounds | `confirmation_003.ogg` | `interface-sounds__confirmation_003.mp3` |
| coin | 4 |  | A coin reaches the counter | impact-sounds | `impactGlass_light_003.ogg` | `impact-sounds__impactGlass_light_003.mp3` |
| buy | 1 | **chosen** | A purchase or a reward | interface-sounds | `confirmation_003.ogg` | `interface-sounds__confirmation_003.mp3` |
| buy | 2 |  | A purchase or a reward | music-jingles | `jingles_PIZZI09.ogg` | `music-jingles__jingles_PIZZI09.mp3` |
| buy | 3 |  | A purchase or a reward | music-jingles | `jingles_STEEL01.ogg` | `music-jingles__jingles_STEEL01.mp3` |
| buy | 4 |  | A purchase or a reward | interface-sounds | `maximize_008.ogg` | `interface-sounds__maximize_008.mp3` |
| banner | 1 |  | Hard level banner drops | music-jingles | `jingles_HIT13.ogg` | `music-jingles__jingles_HIT13.mp3` |
| banner | 2 |  | Hard level banner drops | music-jingles | `jingles_NES13.ogg` | `music-jingles__jingles_NES13.mp3` |
| banner | 3 |  | Hard level banner drops | music-jingles | `jingles_HIT05.ogg` | `music-jingles__jingles_HIT05.mp3` |
| banner | 4 | **chosen** | Hard level banner drops | impact-sounds | `impactBell_heavy_001.ogg` | `impact-sounds__impactBell_heavy_001.mp3` |
| intro | 1 |  | New feature card | music-jingles | `jingles_PIZZI06.ogg` | `music-jingles__jingles_PIZZI06.mp3` |
| intro | 2 |  | New feature card | music-jingles | `jingles_STEEL09.ogg` | `music-jingles__jingles_STEEL09.mp3` |
| intro | 3 |  | New feature card | interface-sounds | `confirmation_002.ogg` | `interface-sounds__confirmation_002.mp3` |
| intro | 4 | **chosen** | New feature card | interface-sounds | `maximize_009.ogg` | `interface-sounds__maximize_009.mp3` |
| win | 1 |  | Level completed | music-jingles | `jingles_PIZZI12.ogg` | `music-jingles__jingles_PIZZI12.mp3` |
| win | 2 |  | Level completed | music-jingles | `jingles_STEEL12.ogg` | `music-jingles__jingles_STEEL12.mp3` |
| win | 3 |  | Level completed | music-jingles | `jingles_SAX12.ogg` | `music-jingles__jingles_SAX12.mp3` |
| win | 4 |  | Level completed | music-jingles | `jingles_NES12.ogg` | `music-jingles__jingles_NES12.mp3` |
| win | 5 |  | Level completed | music-jingles | `jingles_HIT12.ogg` | `music-jingles__jingles_HIT12.mp3` |
| win | 6 |  | Level completed | music-jingles | `jingles_PIZZI03.ogg` | `music-jingles__jingles_PIZZI03.mp3` |
| win | 7 | **chosen** | Level completed | music-jingles | `jingles_STEEL08.ogg` | `music-jingles__jingles_STEEL08.mp3` |
| fail | 1 |  | No more moves | music-jingles | `jingles_PIZZI11.ogg` | `music-jingles__jingles_PIZZI11.mp3` |
| fail | 2 |  | No more moves | music-jingles | `jingles_STEEL04.ogg` | `music-jingles__jingles_STEEL04.mp3` |
| fail | 3 | **chosen** | No more moves | music-jingles | `jingles_SAX07.ogg` | `music-jingles__jingles_SAX07.mp3` |
| fail | 4 |  | No more moves | music-jingles | `jingles_NES04.ogg` | `music-jingles__jingles_NES04.mp3` |
| fail | 5 |  | No more moves | music-jingles | `jingles_HIT11.ogg` | `music-jingles__jingles_HIT11.mp3` |
| fail | 6 |  | No more moves | music-jingles | `jingles_PIZZI00.ogg` | `music-jingles__jingles_PIZZI00.mp3` |
| life | 1 | **chosen** | A life is lost | interface-sounds | `error_003.ogg` | `interface-sounds__error_003.mp3` |
| life | 2 |  | A life is lost | interface-sounds | `minimize_008.ogg` | `interface-sounds__minimize_008.mp3` |
| life | 3 |  | A life is lost | impact-sounds | `impactSoft_heavy_003.ogg` | `impact-sounds__impactSoft_heavy_003.mp3` |
| life | 4 |  | A life is lost | interface-sounds | `back_003.ogg` | `interface-sounds__back_003.mp3` |

## Music

Four short loops from "Short Loops Background Music Pack" by hernandack, OpenGameArt.org
(https://opengameart.org/content/short-loops-background-music-pack), licence CC0. Each file
here is a converted copy (Ogg Vorbis to AAC in an MPEG-4 file, stereo, 128 kbit/s, by
`tools/sort/build-audio.js`); the originals and their record are in
`sources/audio/opengameart/` of the project's private repository. They are candidates too;
the user chose by ear on `sounds.html` which one plays where (D115).

| Candidate | Title | Original file | File here | Length | Chosen for |
| --- | --- | --- | --- | --- | --- |
| 1 | A Brand New Wisdom | `short-loops/A Brand New Wisdom.ogg` | `music__a-brand-new-wisdom.mp4` | 16.6 s | - |
| 2 | Just Saying Tho | `short-loops/Just Saying Tho.ogg` | `music__just-saying-tho.mp4` | 24.1 s | - |
| 3 | Winter Dust | `short-loops/Winter Dust_0.ogg` | `music__winter-dust.mp4` | 23.0 s | menu |
| 4 | Swinging Sweet | `short-loops/Swinging Sweet_0.ogg` | `music__swinging-sweet.mp4` | 24.9 s | game |
