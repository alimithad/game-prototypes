# Game prototypes

Two mobile puzzle games that run in the browser, with 50 levels each. Made for a phone held upright; they also run on a computer.

**[Play both games](https://alimithad.github.io/game-prototypes/)**

| [Tangle Flow](https://alimithad.github.io/game-prototypes/tangle-flow/) | [Loop & Spool](https://alimithad.github.io/game-prototypes/loop-and-spool/) |
| :---: | :---: |
| <img src="site/tangle-flow.gif" width="270" alt="Tangle Flow gameplay"> | <img src="site/loop-and-spool.gif" width="270" alt="Loop &amp; Spool gameplay"> |
| Tap a ball and its line slides away, unless another ball is in the way. Every level is a picture that turns into a finished illustration. | Sort the yarn until every spool holds one colour. Finished spools knit the level's picture, which becomes a knitted toy. |

## What to look at

| | Tangle Flow | Loop & Spool |
| --- | --- | --- |
| New mechanics | [11 Lock & Key](https://alimithad.github.io/game-prototypes/tangle-flow/?level=11), [16 Spike Ball](https://alimithad.github.io/game-prototypes/tangle-flow/?level=16), [21 Bolt](https://alimithad.github.io/game-prototypes/tangle-flow/?level=21), [28 Ice](https://alimithad.github.io/game-prototypes/tangle-flow/?level=28), [36 Countdown](https://alimithad.github.io/game-prototypes/tangle-flow/?level=36) | [9 Colored Spool](https://alimithad.github.io/game-prototypes/loop-and-spool/?level=9), [17 Mystery Yarn](https://alimithad.github.io/game-prototypes/loop-and-spool/?level=17), [25 Knot](https://alimithad.github.io/game-prototypes/loop-and-spool/?level=25), [33 Stripe Spool](https://alimithad.github.io/game-prototypes/loop-and-spool/?level=33) |
| Hard levels | 14, 24, 34, 44 | 14, 24, 34, 44 |
| Super Hard levels | 19, 29, 39, 49 | 19, 29, 39, 49, 50 |

Add `?level=N` to a game's address to open any level from 1 to 50.

## How they were made

- **Difficulty is measured, not guessed.** Automated checks confirm that every level can be finished. Tangle Flow uses a difficulty score for each level; Loop & Spool uses how often a simulated player, who never looks ahead, loses.
- **No framework and no build step.** Plain JavaScript modules, HTML and CSS.
- **Made with AI tools.** I made the design decisions; Claude Code wrote the code and ChatGPT made the art.
- **Purchases are not real.** The shops are there to show the game economy; nothing is charged.

## Credits

Sounds: [Kenney](https://kenney.nl) (CC0). Music: OpenGameArt (CC0), including "Cozy Puzzle In-Game 1" by MintoDog. Font: [Fredoka](https://fonts.google.com/specimen/Fredoka) (SIL Open Font License).
