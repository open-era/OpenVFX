import { defineEffect, ease, fade, clamp01, TAU } from '../../core/index.ts';
import type { Curve, Fx, MeshSpec, ShapeSpec, Vec3 } from '../../core/index.ts';
import { photoFace, sleeveWrap } from '../../shapes/photo-print-slip.ts';

const DURATION = 1.5;

type Param = 'printSize' | 'travel' | 'slide' | 'notch' | 'band' | 'border' | 'shine' | 'glints' | 'flecks';

// Geometry in effect units at printSize 1: the landscape print, the sleeve around it, and the rise that clears it.
const PRINT_HW = 0.8;
const PRINT_HH = 0.6;
const SLEEVE_HW = 0.88;
const SLEEVE_HH = 0.69;
const SLEEVE_CY = -0.6;
const ROUND = 0.055;
const HIDE_START = 0.04; // the print's top sits this far below the sleeve mouth at the start
const CLEAR_GAP = 0.07; // gap from the sleeve mouth to the print's bottom once it is out
const RISE = 2 * PRINT_HH + CLEAR_GAP + HIDE_START;

// Depth layers in the floor view: sleeve body slab, print card stock, printed face, sleeve front artwork.
const SLEEVE_DEPTH = 0.115;
const CARD_DEPTH = 0.034;
const Z_BODY = 0.0575;
const Z_CARD = 0.101;
const Z_FACE = 0.12;
const Z_WRAP = 0.125;

function roundedRect(hw: number, hh: number, r: number, steps: number): [number, number][] {
  const pts: [number, number][] = [];
  const corners: [number, number, number][] = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, 1.5 * Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (i / steps) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  }
  return pts;
}

/** A rounded-rectangle prism for view space: local [right, up, depth toward the viewer], faces wound outward. */
function prism(outline: [number, number][], depth: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const n = outline.length;
  const h = depth / 2;
  const positions: number[] = [];
  for (const [x, y] of outline) positions.push(x, y, h);
  for (const [x, y] of outline) positions.push(x, y, -h);
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1);
  for (let i = 1; i < n - 1; i++) indices.push(n, n + i + 1, n + i);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(i, n + i, n + j, i, n + j, j);
  }
  return { kind: 'custom', positions, indices };
}

const SLEEVE_SOLID: MeshSpec['geometry'] = prism(roundedRect(SLEEVE_HW, SLEEVE_HH, ROUND, 4), SLEEVE_DEPTH);
const PRINT_SOLID: MeshSpec['geometry'] = prism(roundedRect(PRINT_HW, PRINT_HH, ROUND, 4), CARD_DEPTH);

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function build(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const D = DURATION;
  const k = p.printSize;
  const root = Math.sqrt(fx.intensity);

  const mouthY = (SLEEVE_CY + SLEEVE_HH) * k;
  const y0 = (SLEEVE_CY + SLEEVE_HH - HIDE_START - PRINT_HH) * k;
  const y1 = y0 + RISE * p.travel * k;

  // Seed: which way the print drifts as it slides out.
  const drift = fx.rand.range(-0.12, 0.12) * k;

  const slideStart = 0.1 * D;
  const slideDur = p.slide * D;
  const emergeAt = slideStart + slideDur;
  const endStart = 0.8;
  const endAt = 0.95; // everything shrinks to nothing before the stepped themes' last drawing
  const vanish = (u: number): number => 1 - smooth((u - endStart) / (endAt - endStart));

  const moveEase = calm ? ease.inOut : ease.outCubic;
  const rise = (u: number): number => moveEase(clamp01((u * D - slideStart) / slideDur));

  // Damped settle once the print clears the mouth.
  const emergeU = emergeAt / D;
  const spring = (u: number): number => {
    const x = (u - (emergeU - 0.04)) / 0.3;
    const inside = x > 0 && x < 1 ? 1 : 0;
    return calm ? 0 : Math.sin(x * TAU) * (1 - x) * (1 - x) * inside;
  };
  const cardY = (u: number): number => y0 + (y1 - y0) * rise(u) + 0.045 * k * spring(u);
  const cardX = (u: number): number => drift * rise(u);

  // The gloss sweeps diagonally across the print face once it is nearly out.
  const sheenStart = clamp01(emergeAt / D - 0.02);
  const sheenSpan = Math.max(0.08, Math.min(0.34, 0.98 - sheenStart));
  const sheenT = (u: number): number => clamp01((u - sheenStart) / sheenSpan);
  const sheenPos: Curve = (u) => -1.15 + 2.3 * ease.inOut(sheenT(u));
  const sheenAmt = (u: number): number => p.shine * smooth(sheenT(u) / 0.18) * smooth((1 - sheenT(u)) / 0.22);

  const sleevePos: Vec3 = [0, SLEEVE_CY * k, Z_BODY];
  const wrapPos: Vec3 = [0, SLEEVE_CY * k, Z_WRAP];
  const cardPos = (u: number): Vec3 => [cardX(u), cardY(u), Z_CARD];
  const facePos = (u: number): Vec3 => [cardX(u), cardY(u), Z_FACE];
  const shrink = (u: number): number => k * vanish(u);

  // The printed sleeve front and photographic print face. Each solid mesh uses its artwork shape as the flat/lite
  // fallback so the 2D view is exactly the artwork, and the same shape draws the face over the solid in 3D.
  const wrapPaint: ShapeSpec = {
    name: 'sleeve', dur: D,
    pos: wrapPos,
    facing: 'upright',
    size: shrink,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { halfW: SLEEVE_HW, halfH: SLEEVE_HH, round: ROUND, notch: p.notch, band: p.band, lip: 0.07 },
  };
  const printPaint: ShapeSpec = {
    name: 'print', dur: D,
    pos: facePos,
    facing: 'upright',
    size: shrink,
    color: 'core', color2: 'secondary', color3: 'accent',
    glow: 0,
    p: { halfW: PRINT_HW, halfH: PRINT_HH, round: ROUND, border: p.border, sheen: sheenPos, sheenW: 0.17, sheenAmt },
  };

  // 1. The paper sleeve's solid body: a thick slab behind the printed front, seen edge-on as the camera turns.
  fx.mesh({
    name: 'sleeve', geometry: SLEEVE_SOLID, space: 'view', dur: D,
    pos: sleevePos,
    size: shrink,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.45, emissive: 0.06,
    fallback: { shape: sleeveWrap, spec: wrapPaint },
  });

  // 2. The photo print's card stock: a thin solid card rising out of the pocket.
  fx.mesh({
    name: 'print', geometry: PRINT_SOLID, space: 'view', dur: D,
    pos: cardPos,
    size: shrink,
    color: 'core', color2: 'secondary', color3: 'accent',
    rim: 0.35, emissive: 0.05,
    fallback: { shape: photoFace, spec: printPaint },
  });

  // 3. The revealed photographic print face, in front of its card stock.
  fx.shape(photoFace, printPaint);

  // 4. The paper sleeve front artwork with its thumb notch, drawn after the print so the print shows through the
  //    notch while inside and emerges past the mouth.
  fx.shape(sleeveWrap, wrapPaint);

  // 5. Sparkles popping around the revealed print, spread in depth around its face.
  const glintAt = Math.max(0, Math.min(emergeAt - 0.22 * D, D - 0.62));
  fx.sprites({
    name: 'glints', sprite: 'flare',
    count: Math.round(p.glints * fx.intensity),
    at: glintAt, emit: 0.09, life: [0.3, 0.48],
    from: { shape: 'box', w: 1.4 * k, h: 1.0 * k, at: [drift, y1 + 0.04 * k] },
    dir: Math.PI / 2, spread: 2.7, speed: [0.12, 0.5],
    size: [0.07 * k * root, 0.14 * k * root],
    aspect: [1, 1.35], rot: [0, TAU],
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.12, 0.5), glow: 0.85,
    depthOffset: (pt) => 0.06 + (pt.r[3] - 0.5) * 0.3 * pt.u,
  });

  // 6. Paper flecks scraped from the sleeve mouth, fluttering up and falling back.
  const emitT = Math.max(0.06, Math.min(slideDur * 0.72, D - slideStart - 0.66));
  fx.sprites({
    name: 'specks', sprite: 'shard',
    count: Math.round(p.flecks * fx.intensity),
    at: slideStart + 0.02 * D, emit: emitT, life: [0.34, 0.6],
    from: { shape: 'line', from: [-0.84 * k, mouthY - 0.02 * k], to: [0.84 * k, mouthY - 0.02 * k] },
    dir: Math.PI / 2, spread: 2.2, speed: [0.45, 1.3], gravity: 3.4, drag: 1.15,
    size: [0.05 * k * root, 0.1 * k * root], aspect: [1, 1.6],
    rot: [0, TAU], spin: [-5, 5],
    color: ['core', 'accent', 'secondary'],
    alphaOver: fade(0.08, 0.45), glow: 0.1,
    depthOffset: (pt) => 0.1 + (pt.r[3] - 0.5) * 0.24 * pt.u,
  });

  fx.sound('sweep', { at: slideStart, volume: 0.32, pitch: 1.3 });
  fx.sound('pop', { at: Math.max(0, emergeAt - 0.04), volume: 0.22, pitch: 1.5 });
  fx.sound('sparkle', { at: glintAt + 0.05, volume: 0.2, pitch: 1.45 });
}

export default defineEffect({
  id: 'ui.photo-print-slip',
  title: 'Photo print slips from paper sleeve',
  category: 'ui',
  use: 'Play on a reward slot or photo pickup when a photographic print slides out of its paper sleeve and shows its face.',
  find: {
    en: ['photo slips from paper sleeve', 'photo print slides out of sleeve', 'photograph slips from envelope', 'picture print comes out of paper wrap', 'reveal a photo from its sleeve'],
    zh: ['照片从纸套滑出', '相片抽出纸袋', '照片从纸封滑出', '相片滑出', '照片露出'],
  },
  events: ['ui.confirm', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.0,
  center: [0, 0.28],
  kind: 'peel',
  objects: ['sleeve'],
  params: {
    printSize: { default: 1, min: 0.82, max: 1.18, about: 'Overall size of the photo print and its paper sleeve.' },
    travel: { default: 1, min: 0.9, max: 1.15, about: 'How far the print rises out of the sleeve, as a multiple of clearing it.' },
    slide: { default: 0.56, min: 0.34, max: 0.68, about: 'Fraction of the play the print spends sliding out.' },
    notch: { default: 0.17, min: 0.09, max: 0.24, about: 'Radius of the thumb notch at the sleeve mouth.' },
    band: { default: 0.16, min: 0.06, max: 0.24, about: 'Height of the coloured band printed across the sleeve.' },
    border: { default: 0.105, min: 0.06, max: 0.16, about: 'Width of the white print border around the photo picture.' },
    shine: { default: 0.85, min: 0.2, max: 1, about: 'Strength of the gloss sheen sweeping across the print.' },
    glints: { default: 6, min: 2, max: 12, about: 'Number of sparkles around the print as it emerges.' },
    flecks: { default: 12, min: 0, max: 24, about: 'Number of paper flecks scattered from the mouth; 0 for none.' },
  },
  variants: {
    instant: {
      about: 'A warm sepia instant-style print slips briskly from a compact sleeve with a wide border and a sharp gloss.',
      colors: { primary: '#c98a4b', secondary: '#5a2f1d', accent: '#ffb85c', core: '#fff6e8' },
      params: { printSize: 0.92, slide: 0.4, travel: 1.04, border: 0.155, shine: 1, glints: 3, flecks: 6 },
      speed: 1.1,
    },
    slowDevelop: {
      about: 'A cool blue sleeve eases a larger print out slowly with a generous border and many drifting flecks.',
      colors: { primary: '#3f7f9c', secondary: '#1c3a52', accent: '#f2c14e', core: '#f6f1e4' },
      params: { printSize: 1.08, slide: 0.66, travel: 0.95, border: 0.15, shine: 0.35, glints: 3, notch: 0.21, flecks: 20 },
      speed: 0.8,
    },
    bareSlip: {
      about: 'A small plain green sleeve slips the print out alone, with no sparkles and no paper flecks.',
      colors: { primary: '#7fb88a', secondary: '#274a34', accent: '#ffe066', core: '#f7fbf5' },
      parts: { glints: { off: true }, specks: { off: true } },
      params: { slide: 0.36, printSize: 0.9, border: 0.08, band: 0.08 },
    },
    showy: {
      about: 'A big violet sleeve presents a broad bright print with a full band, strong gloss and plenty of sparkles.',
      colors: { primary: '#b06cff', secondary: '#4b1e8a', accent: '#ffd84d', core: '#fffbe0' },
      params: { printSize: 1.14, travel: 1.1, band: 0.24, border: 0.12, glints: 12, flecks: 24, shine: 1 },
      speed: 1.1,
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
