// The art set: its manifest, image addresses and loading. The game never names a file of a
// set directly; it asks here by piece name.
let base = '';
let manifest = null;
const images = new Map();

/** Loads the manifest of a set (assets/<set>/manifest.json). */
export async function openSet(name) {
  base = new URL(`../assets/${name}/`, import.meta.url).href;
  const res = await fetch(`${base}manifest.json`, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`art set "${name}" is not built (no manifest)`);
  manifest = await res.json();
  images.clear();
  maps.clear(); mapFile = null;
  return manifest;
}
export const art = () => manifest;
export const has = (name) => Boolean(manifest.parts[name]);
/** Size of a piece in its file's pixels. */
export function part(name) {
  const p = manifest.parts[name];
  if (!p) throw new Error(`piece "${name}" is not in the art set`);
  return p;
}
/**
 * A layout number of the set (tools/sort/sets/<set>.js, copied into the manifest), by dotted
 * path. Where a set says nothing, the number the code was written with is used.
 */
export function tune(path, fallback) {
  let v = manifest.layout;
  for (const key of path.split('.')) { if (v == null) break; v = v[key]; }
  return v ?? fallback;
}
export const url = (name) => `${base}parts/${name}.webp`;
export const cssUrl = (name) => `url("${url(name)}")`;
export function levelUrl(id, kind) { return `${base}levels/L${String(id).padStart(2, '0')}_${kind}.webp`; }
export const levelInfo = (id) => manifest.levels?.[id] ?? null;

function loadImage(src) {
  let entry = images.get(src);
  if (!entry) {
    entry = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`could not load ${src}`));
      img.src = src;
    });
    images.set(src, entry);
  }
  return entry;
}
/** A decoded image of a piece, for drawing on a canvas. */
export const image = (name) => loadImage(url(name));
export const levelImage = (id, kind) => loadImage(levelUrl(id, kind));
/** Loads pieces ahead of use. Missing files reject, so a broken set is noticed at once. */
export function preload(names) { return Promise.all(names.map((n) => image(n))); }

let mapFile = null;
const maps = new Map();
/** The knit map of a level: which share of which spool every map pixel belongs to. */
export function levelMap(id) {
  // All maps are in one file; it is fetched once and a level's map is unpacked when asked for.
  mapFile ??= fetch(`${base}levels/maps.json`).then((r) => r.json());
  if (!maps.has(id)) {
    maps.set(id, mapFile.then((all) => {
      const map = all[id];
      const cells = new Uint8Array(map.w * map.h);
      let p = 0;
      for (const [, letter, run] of map.rle.matchAll(/([A-Z_])([0-9a-z]+)/g)) {
        const len = parseInt(run, 36);
        cells.fill(letter === '_' ? 255 : letter.charCodeAt(0) - 65, p, p + len);
        p += len;
      }
      return { w: map.w, h: map.h, shares: map.shares, cells };
    }));
  }
  return maps.get(id);
}
/** How the unknit part of this level's tableau is shown: 'outline', 'tint' or 'derived'. */
export function unknitMode(id) {
  // ?unknit=outline|tint|derived shows one way on every level, to compare them side by side.
  const asked = new URLSearchParams(globalThis.location?.search ?? '').get('unknit');
  if (['outline', 'tint', 'derived'].includes(asked)) return asked;
  const u = manifest.unknit ?? {};
  return u.levels?.[id] ?? u.default ?? 'outline';
}
