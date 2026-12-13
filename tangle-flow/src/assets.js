// Loads the generated images the board paints with. Every picture in the game is one of these
// files (made in ChatGPT, cut by tools/art/slice.js); the code only places them.

const BASE = new URL('../assets/', import.meta.url);
const COLOURS = 10;

/** Images used inside the canvas. The interface around it loads its images through CSS. */
export const BOARD_IMAGES = [
  ...Array.from({ length: COLOURS }, (_, i) => `ball-${i}`),
  ...Array.from({ length: COLOURS }, (_, i) => `tube-${i}`),
  ...Array.from({ length: COLOURS }, (_, i) => `peg-${i}`),
  ...Array.from({ length: COLOURS }, (_, i) => `cracked-${i}`),
  ...Array.from({ length: COLOURS }, (_, i) => `trail-${i}`),
  ...Array.from({ length: COLOURS }, (_, i) => `star-${i}`),
  'tube-ice',
  'lock-gold',
  'lock-silver',
  'key-gold',
  'key-silver',
  'spike',
  'ice-back',
  'ice-front',
  'ice-shatter',
  'bomb',
  'fuse-flame',
  'glow',
  'pop',
  'impact',
  'sparkle',
];

/** Loaded images by name. */
export const IMG = {};

export const assetUrl = (name, ext = 'webp') => new URL(`${name}.${ext}`, BASE).href;

export function loadAssets(names = BOARD_IMAGES) {
  return Promise.all(
    names.map(
      (name) =>
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => {
            IMG[name] = img;
            resolve();
          };
          img.onerror = () => reject(new Error(`missing image: ${name}`));
          img.src = assetUrl(name);
        }),
    ),
  );
}
