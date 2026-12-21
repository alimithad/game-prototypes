// The tableau: the level's picture, knit share by share as spools are completed (D034).
// Which pixels belong to which share comes from the level's map (tools/sort/build-assets.js).
// Progress is counted in completed spools, not in pixels: the colour areas of the generated
// pictures are not equal (art/LOG.md).
import { FAST } from './flags.js';

const BLOCK = 8; // map cells per "stitch" of the knitting animation
const HALO = 3; // ground cells around a knit cell that are shown with it (covers the contour line)
const CONTOUR = [219, 186, 204]; // lavender of the contour, from the user's reference (style-reference.md 13)

export class Tableau {
  /**
   * canvas   the element inside the frame; drawn at the picture's own resolution
   * picture  the knit picture, outline: the contour image (or null), map: assets.levelMap()
   * mode     how unknit areas look: 'outline' | 'tint' | 'derived'
   */
  constructor(canvas, { picture, outline, map, mode }) {
    this.canvas = canvas;
    this.picture = picture;
    this.outline = outline;
    this.map = map;
    this.mode = outline ? mode : mode === 'outline' ? 'tint' : mode;
    this.w = canvas.width = picture.naturalWidth;
    this.h = canvas.height = picture.naturalHeight;
    this.g = canvas.getContext('2d');
    this.on = new Uint8Array(map.w * map.h);
    this.knit = new Set();
    this.mask = document.createElement('canvas');
    this.mask.width = map.w; this.mask.height = map.h;
    this.maskG = this.mask.getContext('2d');
    this.maskData = this.maskG.createImageData(map.w, map.h);
    this.layer = document.createElement('canvas');
    this.layer.width = this.w; this.layer.height = this.h;
    this.layerG = this.layer.getContext('2d');
    this.blocks = new Map();
    this.contour = this.mode === 'derived' ? this.deriveContour() : null;
    this.draw();
  }
  get total() { return this.map.shares.length; }
  get complete() { return this.knit.size >= this.total; }

  /** The next share a completed spool knits: by colour, or by the colour order of a Stripe Spool. */
  shareFor(completed) {
    const shares = this.map.shares;
    for (let id = 0; id < shares.length; id++) {
      if (this.knit.has(id) || this.pending?.has(id)) continue;
      const s = shares[id];
      if (completed.kind === 'colour' && s.colour === completed.colour) return id;
      if (completed.kind === 'stripe' && s.stripe && s.stripe.join() === completed.colours.join()) return id;
    }
    return -1;
  }
  /** Marks a share as taken before its animation starts, so the next spool gets the next share. */
  reserve(id) { (this.pending ??= new Set()).add(id); }

  // Stitch blocks of a share, in knitting order: rows from the bottom up, alternating direction.
  blocksOf(id) {
    if (this.blocks.has(id)) return this.blocks.get(id);
    const { w, cells } = this.map;
    const byBlock = new Map();
    for (let p = 0; p < cells.length; p++) {
      if (cells[p] !== id) continue;
      const bx = Math.floor((p % w) / BLOCK), by = Math.floor(Math.floor(p / w) / BLOCK);
      const key = by * 1000 + bx;
      if (!byBlock.has(key)) byBlock.set(key, { bx, by, cells: [] });
      byBlock.get(key).cells.push(p);
    }
    // Bottom row first; every other row runs right to left, like knitting back and forth.
    const list = [...byBlock.values()].sort((a, b) => b.by - a.by || (a.by % 2 ? b.bx - a.bx : a.bx - b.bx));
    this.blocks.set(id, list);
    return list;
  }
  reveal(block) {
    const { w, h, cells } = this.map;
    for (const p of block.cells) {
      this.on[p] = 1;
      const x = p % w, y = (p / w) | 0;
      for (let dy = -HALO; dy <= HALO; dy++) for (let dx = -HALO; dx <= HALO; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const q = yy * w + xx;
        if (cells[q] === 255) this.on[q] = 1;
      }
    }
  }
  /** Shows these shares as knit, without animation. */
  set(ids) {
    for (const id of ids) { this.knit.add(id); for (const block of this.blocksOf(id)) this.reveal(block); }
    this.draw();
  }
  /** Centre of a share's first stitch and its bounding box, as fractions of the picture. */
  place(id) {
    const list = this.blocksOf(id);
    const { w, h } = this.map;
    if (!list.length) return { start: [0.5, 0.5], box: [0.3, 0.3, 0.7, 0.7] };
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    for (const b of list) { x0 = Math.min(x0, b.bx); x1 = Math.max(x1, b.bx); y0 = Math.min(y0, b.by); y1 = Math.max(y1, b.by); }
    const c = (b) => [((b.bx + 0.5) * BLOCK) / w, ((b.by + 0.5) * BLOCK) / h];
    return { start: c(list[0]), box: [(x0 * BLOCK) / w, (y0 * BLOCK) / h, ((x1 + 1) * BLOCK) / w, ((y1 + 1) * BLOCK) / h] };
  }
  /**
   * Knits one share over `ms` (V21). onStitch([x, y]) gets the place of the newest stitch as
   * fractions of the picture, for the strand and the sparkles.
   */
  knitShare(id, ms, onStitch) {
    const list = this.blocksOf(id);
    const { w, h } = this.map;
    if (FAST) { for (const b of list) this.reveal(b); this.knit.add(id); this.pending?.delete(id); this.draw(); return Promise.resolve(); }
    return new Promise((resolve) => {
      const t0 = performance.now();
      let shown = 0;
      const step = (now) => {
        const t = Math.min(1, (now - t0) / ms);
        const target = Math.ceil(list.length * t);
        while (shown < target) {
          const b = list[shown++];
          this.reveal(b);
          onStitch?.([((b.bx + 0.5) * BLOCK) / w, ((b.by + 0.5) * BLOCK) / h]);
        }
        this.draw();
        if (t < 1) requestAnimationFrame(step);
        else { this.knit.add(id); this.pending?.delete(id); this.draw(); resolve(); }
      };
      requestAnimationFrame(step);
    });
  }

  // Contour lines along the borders of the colour areas (mode 'derived').
  deriveContour() {
    const { w, h, cells } = this.map;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const cg = c.getContext('2d');
    const data = cg.createImageData(w, h);
    for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
      const p = y * w + x;
      if (cells[p] !== cells[p + 1] || cells[p] !== cells[p + w]) {
        data.data[4 * p] = CONTOUR[0]; data.data[4 * p + 1] = CONTOUR[1]; data.data[4 * p + 2] = CONTOUR[2]; data.data[4 * p + 3] = 255;
      }
    }
    cg.putImageData(data, 0, 0);
    return c;
  }

  draw() {
    const { g, w, h } = this;
    g.clearRect(0, 0, w, h);
    if (this.complete) { g.drawImage(this.picture, 0, 0, w, h); return; }
    if (this.mode === 'outline') g.drawImage(this.outline, 0, 0, w, h);
    // The unknit areas carry a faint tone of their colour (D059).
    g.globalAlpha = this.mode === 'outline' ? 0.17 : 0.26;
    g.drawImage(this.picture, 0, 0, w, h);
    g.globalAlpha = 1;
    if (this.contour) { g.imageSmoothingEnabled = true; g.drawImage(this.contour, 0, 0, w, h); }
    // Knit so far: the picture through the mask of revealed cells.
    const d = this.maskData.data;
    let any = false;
    for (let p = 0; p < this.on.length; p++) { const a = this.on[p] ? 255 : 0; d[4 * p + 3] = a; if (a) any = true; }
    if (!any) return;
    this.maskG.putImageData(this.maskData, 0, 0);
    const lg = this.layerG;
    lg.globalCompositeOperation = 'source-over';
    lg.clearRect(0, 0, w, h);
    lg.imageSmoothingEnabled = true;
    lg.drawImage(this.mask, 0, 0, w, h);
    lg.globalCompositeOperation = 'source-in';
    lg.drawImage(this.picture, 0, 0, w, h);
    g.drawImage(this.layer, 0, 0);
  }
}
