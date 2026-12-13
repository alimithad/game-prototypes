// One spool on screen: the spool image, its yarn layers, stripe patches, knot and glow.
// Where yarn sits on a spool depends on how the art set drew the spool; those numbers come
// from the set's manifest (metrics measured by the asset step, layout tuned per set).
import { art, cssUrl, part } from './assets.js';
import { COLOURS } from './config.js';
import { el, setSprite } from './dom.js';

/** How far a wrapped band sinks below its place, as a share of its height (D120). */
export const WRAPPED_SINK = 0.1;
export const kindOf = (spool) => (spool.cap === 1 ? 'short' : spool.lock !== null ? 'colored' : 'spool');
export const pieceOf = (spool) => (spool.cap === 1 ? 'spool_short' : spool.lock !== null ? `spool_colored_${COLOURS[spool.lock]}` : 'spool_empty');
export const yarnPiece = (colour, hidden) => (hidden ? 'yarn_layer_wrapped' : `yarn_layer_${COLOURS[colour]}`);

/** Size and layer positions of a spool of this kind drawn `width` wide. */
export function geometry(kind, width) {
  const { metrics, layout } = art();
  const m = metrics[kind];
  const l = layout[kind];
  const h = width / m.aspect;
  const full = metrics.spool;
  const fl = layout.spool;
  // Layer height is the same on every kind of spool: that of the ordinary four-layer spool.
  const fullH = width / full.aspect;
  const overlap = fl.overlap ?? 0.14;
  const span = (full.bodyBottom + fl.sink - (full.bodyTop - fl.tuck)) * fullH;
  const layerH = span / (4 - 3 * overlap);
  const pitch = layerH * (1 - overlap);
  const yarnW = l.yarnWidth * width;
  const bottom = kind === 'short' ? ((m.bodyTop + m.bodyBottom) / 2 + l.sink) * h + layerH / 2 : (m.bodyBottom + l.sink) * h;
  return {
    w: width, h, layerH, pitch, yarnW,
    capH: m.bodyTop * h + 1,
    bodyW: (m.bodyRight - m.bodyLeft) * width,
    layerY: (i) => bottom - layerH - i * pitch,
    layerX: (width - yarnW) / 2,
  };
}

export class SpoolView {
  constructor(parent) {
    this.root = el('div', 'spool', parent);
    this.lift = el('div', 'lift', this.root);
    this.glow = el('div', 'spr glow', this.lift);
    this.base = el('div', 'spr', this.lift);
    this.patches = el('div', '', this.lift);
    this.layers = el('div', '', this.lift);
    this.cap = el('div', 'cap', this.lift);
    this.capImg = el('div', '', this.cap);
    this.knot = el('div', 'spr', this.lift);
    this.hit = el('div', 'hit', this.root);
    this.spool = null;
    this.width = 0;
    this.knotShown = null;
  }
  /** Places the spool with its foot centred on (cx, baseY), `width` wide. */
  setBox(cx, baseY, width) {
    this.cx = cx; this.baseY = baseY; this.width = width;
    if (this.spool) this.render(this.spool);
  }
  /** Top-left corner of the spool box on the stage. */
  get x() { return this.cx - this.geo.w / 2; }
  get y() { return this.baseY - this.geo.h; }

  /**
   * Draws the spool as this state says. `holdKnot` keeps a ribbon on screen that the rules
   * have already untied, until its cutting animation has played.
   */
  render(spool, { holdKnot = null } = {}) {
    this.spool = spool;
    const kind = kindOf(spool);
    const geo = this.geo = geometry(kind, this.width);
    const piece = pieceOf(spool);
    const s = this.root.style;
    s.left = `${this.x}px`; s.top = `${this.y}px`; s.width = `${geo.w}px`; s.height = `${geo.h}px`;
    setSprite(this.base, piece, null);
    Object.assign(this.base.style, { left: 0, top: 0, width: `${geo.w}px`, height: `${geo.h}px` });
    // The upper flange is drawn again above the yarn, so the yarn tucks under it.
    this.cap.style.height = `${geo.capH}px`;
    this.capImg.style.backgroundImage = cssUrl(piece);
    Object.assign(this.capImg.style, { width: `${geo.w}px`, height: `${geo.h}px` });
    const gl = art().layout.glow;
    setSprite(this.glow, 'spool_glow', null);
    const gw = geo.w * gl.scaleX, gh = geo.h * gl.scaleY;
    Object.assign(this.glow.style, { width: `${gw}px`, height: `${gh}px`, left: `${(geo.w - gw) / 2}px`, top: `${(geo.h - gh) / 2 + gl.dy * geo.h}px` });

    this.patches.textContent = '';
    if (spool.stripe) {
      const pw = geo.bodyW * art().layout.patch.width;
      const ph = Math.min(geo.pitch * 0.92, (pw * part('stripe_patch_red').h) / part('stripe_patch_red').w);
      spool.stripe.forEach((colour, i) => {
        if (i < spool.layers.length) return; // covered by its yarn
        const node = el('div', `spr patch${i === spool.layers.length ? ' next' : ''}`, this.patches);
        setSprite(node, `stripe_patch_${COLOURS[colour]}`, null);
        Object.assign(node.style, { width: `${pw}px`, height: `${ph}px`, left: `${(geo.w - pw) / 2}px`, top: `${geo.layerY(i) + (geo.layerH - ph) / 2}px` });
      });
    }
    this.layers.textContent = '';
    this.layerEls = spool.layers.map((colour, i) => this.makeLayer(colour, spool.hidden[i], i, this.layers));

    const knot = spool.knot ?? holdKnot;
    this.knotShown = knot;
    if (knot === null || knot === undefined) this.knot.style.display = 'none';
    else {
      const name = `knot_${COLOURS[knot]}`;
      const k = art().layout.knot;
      const kh = geo.h * k.height;
      const kw = (kh * part(name).w) / part(name).h;
      setSprite(this.knot, name, null);
      Object.assign(this.knot.style, { display: '', width: `${kw}px`, height: `${kh}px`, left: `${(geo.w - kw) / 2}px`, top: `${(geo.h - kh) / 2 + k.dy * geo.h}px`, opacity: 1 });
    }
  }
  makeLayer(colour, hidden, i, parent) {
    const node = el('div', 'spr yarn', parent);
    setSprite(node, yarnPiece(colour, hidden), null);
    const geo = this.geo;
    Object.assign(node.style, { width: `${geo.yarnW}px`, height: `${geo.layerH}px`, left: `${geo.layerX}px`, top: `${geo.layerY(i)}px` });
    // The layer above lies on the upper part of this one. A wrapped band (Mystery Yarn) is
    // drawn whole, as wide as the yarn and as high as its own image (not squeezed), with its
    // lower edge on the lower edge of its place; the layer above lies on its upper part as on
    // yarn, so two bands one on another leave no wood between them. It sinks a little
    // (layout.wrapped.sink, a share of its height) so the "?" in its middle stays in sight
    // under the layer above. A set whose "?" would not fit in the part of a band that stays in
    // sight draws it a little lower (layout.wrapped.height, a share of its own height). The
    // `wrapped` class darkens it a little (game.css).
    if (hidden) {
      const p = part('yarn_layer_wrapped');
      const w = art().layout.wrapped ?? {};
      const h = ((geo.yarnW * p.h) / p.w) * (w.height ?? 1);
      const sink = (w.sink ?? WRAPPED_SINK) * h;
      node.classList.add('wrapped');
      Object.assign(node.style, { height: `${h}px`, top: `${geo.layerY(i) + geo.layerH - h + sink}px` });
    }
    // A set may draw a layer as several wraps of yarn; the layout says how much of the image
    // (from its lower edge) is one layer on the spool. The wrapped band is always whole.
    const show = hidden ? 1 : art().layout.spool.yarnShow ?? 1;
    node.style.backgroundSize = `100% ${100 / show}%`;
    node.style.backgroundPosition = '50% 100%';
    return node;
  }
  /** Centre of layer i on the stage (i may be one above the current top: where yarn arrives). */
  layerPoint(i) {
    const lifted = this.root.classList.contains('selected') ? -0.09 * this.geo.h : 0;
    return [this.cx, this.y + this.geo.layerY(Math.min(i, 3)) + this.geo.layerH / 2 + lifted];
  }
  /** Top of the spool: where a strand to the tableau starts. */
  topPoint() { return [this.cx, this.y + this.geo.capH * 0.45]; }
  center() { return [this.cx, this.y + this.geo.h / 2]; }

  setSelected(on) { this.root.classList.toggle('selected', on); }
  setDimmed(on) { this.root.classList.toggle('dimmed', on); }
  /** V24, V25: a short sideways shake. */
  shake() { restart(this.lift, 'shake'); }
  /** V24: grows and shrinks twice, to show where the yarn belongs. */
  pulse() { restart(this.lift, 'pulse'); }
  /** D123, a move a knot stops: the ribbon twitches. */
  twitchKnot() { if (this.knot.style.display !== 'none') restart(this.knot, 'knot-twitch'); }
  /** D123, a colour a Colored Spool does not take: the spool flashes in its own colour. */
  flashLock() { restart(this.lift, 'lock-flash'); }
  /** D123, a colour out of a Stripe Spool's order: the patch that comes next flashes. */
  flashPatch() { const next = this.patches.querySelector('.patch.next'); if (next) restart(next, 'flash'); }
  remove() { this.root.remove(); }
}
function restart(node, cls) {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
  node.addEventListener('animationend', () => node.classList.remove(cls), { once: true });
}
