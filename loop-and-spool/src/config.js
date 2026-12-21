// Numbers and names the whole game shares. Rules live in rules.js, art-dependent numbers in
// the manifest of the art set (assets/<set>/manifest.json).

/** Design width of the stage. Everything on screen is laid out in these units. */
export const STAGE_W = 402;
/** The stage is between 9:16 and the full height of a tall phone. */
export const STAGE_MIN_H = 715;
export const STAGE_MAX_H = 900;

/** Yarn colour ids of levels.json, in palette order (docs/game1-assets.md). */
export const COLOURS = ['yellow', 'blue', 'red', 'green', 'purple', 'turquoise', 'orange', 'pink'];
export const COLOUR_HEX = ['#FEC701', '#1560F7', '#FC2C29', '#A6E904', '#B42CE8', '#03DADB', '#FD8A0A', '#FC4091'];

/** Coin balance (D078; the user's numbers, D126). A new save starts with START_COINS; saves that exist keep theirs. */
export const START_COINS = 1000;
export const REWARD = { normal: 20, hard: 60, superhard: 100 };
/**
 * D123, combo: completions that follow each other within `ms` (from the start of one to the
 * start of the next; a chain of knots counts too) raise the 'complete' sound a semitone each
 * time (rate × step^n, n at most `max`) and throw more confetti (× 1 + `confetti`·n).
 */
export const COMBO = { ms: 3000, step: 1.06, max: 6, confetti: 0.4 };
export const COST = { refill: 250 };
/**
 * A booster is bought in a pack from its window in a level (D112): `n` uses for `price` coins,
 * each booster its own (the user, D126: Undo three for 900, Shuffle three for 1,200, Extra
 * Spool one for 900).
 */
export const BOOSTER_PACK = { undo: { n: 3, price: 900 }, shuffle: { n: 3, price: 1200 }, extra: { n: 1, price: 900 } };
/**
 * Play On on the "No more moves" screen (D126): `first` coins, then `step` more each time in
 * the same attempt (900, 1,900, 2,900...). Try Again, Restart and a new level start again at
 * `first`.
 */
export const PLAY_ON = { first: 900, step: 1000 };
export const playOnCost = (times) => PLAY_ON.first + PLAY_ON.step * times;
/**
 * The level a booster opens with (D114): it is shut until the player reaches that level and
 * open from then on, in every level. The first level it is open in shows it in a window and
 * gives one of it (D125); there are no other free uses.
 */
export const BOOSTER_UNLOCK = { undo: 2, shuffle: 3, extra: 4 };
export const BOOSTER_GIFT = 1;
export const packCost = (kind) => BOOSTER_PACK[kind].price;
export const FREE_COINS = 100;
/**
 * Test ads a player can watch in a day (D125): the shop's free coins once, a life on the lives
 * page five times. The day is the device's calendar day; the count starts again at midnight.
 */
export const DAILY_ADS = { coins: 1, lives: 5 };

/** Lives (D073; the genre's usual rules, concept 8.6-18). */
export const MAX_LIVES = 5;
export const LIFE_MS = 30 * 60 * 1000;
/**
 * "Watch" on the lives page (D098). The game has no ad network: a test ad runs this long
 * and gives this many lives.
 */
export const AD_MS = 5000;
export const AD_LIVES = 1;
/** The hearts are red (D098). The green ones (plate_lives, icon_heart) stay in the sets. */
export const HEART = 'icon_heart_red';
export const LIFE_PLATE = 'plate_lives_red';

/** Levels played back to back before the home screen opens (D072). */
export const INTRO_LEVELS = 5;

export const BOOSTERS = ['undo', 'shuffle', 'extra'];

/**
 * Pieces that were asked for after the first production and may not be in a set yet. The
 * game uses them when the set has them: the profile page's own ground (D088), and the pieces
 * of the settings (D102): the dark icons of the rows, the small arrow of a row that leads
 * somewhere, the picture of the "Are you sure?" window. Until a piece is there its place
 * stays empty; nothing else is drawn in it (D055).
 */
export const SETTINGS_ICONS = ['icon_set_language', 'icon_set_sound_on', 'icon_set_sound_off', 'icon_set_haptics_on', 'icon_set_haptics_off', 'icon_set_music_on', 'icon_set_music_off', 'icon_set_feedback', 'icon_set_privacy', 'icon_set_terms'];
export const OPTIONAL_PIECES = ['bg_profile', ...SETTINGS_ICONS, 'icon_chevron', 'icon_warning'];

/**
 * Art sets that have been built into assets/. The second set is added here when it exists.
 * Each set is its own version at its own address (D081, D085): index.html names it in data-set.
 */
export const SETS = ['chatgpt', 'gemini'];
/**
 * The opening screen (D107). minMs: the least time the bar takes for its whole length, so a
 * game that is already in the cache does not flash by; fadeMs: its coming and going; ease:
 * how quickly the bar catches up with the loading (ms); margin: what stays free between the
 * round end of the band and the edge of the screen.
 */
export const SPLASH = { minMs: 800, fadeMs: 220, ease: 60, margin: 10 };

/**
 * Shop content (D074, D078). Prices are shown; nothing is charged (concept 8.6-19). The names
 * of the bundles and of their tags are in strings.js (`bundle.<id>`, `tag.<tag>`).
 */
export const SHOP = {
  // D125: sized to the game (780 coins from all 50 levels; Play On 200, a pack of boosters
  // 150-450). Coins for a lira grow with the pack (10.0 to 16.7), and a bundle is worth about
  // a third more than the coin pack of its price (a set of boosters, one of each, = 300 coins).
  special: { coins: 800, boosters: 1, hours: 1, price: 'TRY 49.99' },
  removeAds: { price: 'TRY 229.99' },
  bundles: [
    { id: 'super', coins: 1300, boosters: 1, hours: 1, price: 'TRY 99.99' },
    { id: 'epic', coins: 2800, boosters: 2, hours: 3, price: 'TRY 189.99', tag: 'popular' },
    { id: 'mighty', coins: 7600, boosters: 4, hours: 6, price: 'TRY 449.99' },
    { id: 'legendary', coins: 17000, boosters: 8, hours: 12, price: 'TRY 899.99' },
    { id: 'mythic', coins: 37000, boosters: 13, hours: 24, price: 'TRY 1799.99', tag: 'best' },
  ],
  coins: [
    { coins: 100, free: true },
    { coins: 500, price: 'TRY 49.99' },
    { coins: 1200, price: 'TRY 99.99' },
    { coins: 2500, price: 'TRY 189.99' },
    { coins: 6500, price: 'TRY 449.99' },
    { coins: 14000, price: 'TRY 899.99' },
    { coins: 30000, price: 'TRY 1799.99' },
  ],
};

/**
 * What a level can introduce (levels.json, `intro`): the things that get a card of their own,
 * and the ones that get a line of advice. The texts are in strings.js (`intro.<kind>.title`,
 * `intro.<kind>.text`, `hint.<kind>`).
 */
export const INTRO = ['colored', 'mystery', 'knot', 'stripe'];
export const HINT = ['basics', 'double'];
