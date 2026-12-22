import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';
import { pacenoteArrowDot, pacenoteCard, pacenotePenNib } from '../../shapes/ui-pacenote-card-scribbles.ts';

type Param =
  | 'arrowStrokeWidth'
  | 'loopTightness'
  | 'cardSize'
  | 'drawSpeed'
  | 'dotSize'
  | 'cardTilt'
  | 'inkSpecks'
  | 'marginGlints';

const DURATION = 1.25;
const UP = Math.PI / 2;
// The ruled card plate stands a little behind the ink on the co-driver board, so the hairpin stroke curls forward off it.
const CARD_Z = -0.08;
// Peak depth the wet ink peels toward the viewer at the hairpin crest, before it settles back onto the card face.
const INK_ARCH = 0.42;

/**
 * Evaluates a point along the rally hairpin arrow loop that curls back on itself across the pacenote card.
 * `s` runs 0 (entry tail at lower-left) -> 0.55 (tight hairpin crest) -> 1 (curled-back exit arrowhead & closing ink dot).
 */
function hairpinPoint(s: number, scale: number, tightness: number, tilt: number): Vec2 {
  // Higher tightness narrows the loop radius and curls the exit stroke more tightly back across the entry leg
  const k = Math.max(0.35, Math.min(1.85, tightness));
  const loopR = (0.31 / Math.pow(k, 0.32)) * scale;
  const aspectY = 0.78;
  const cx = 0.06 * scale;
  const cy = 0.02 * scale;
  const sweep = Math.PI * (1.26 + 0.46 * (k - 0.35) / 1.5);
  let lx = 0;
  let ly = 0;

  if (s < 0.3) {
    // Entry leg climbing up from lower-left toward the hairpin crest inside the ruled body
    const t = s / 0.3;
    lx = cx - loopR * (1.12 - 0.12 * t);
    ly = -0.44 * scale + (cy - -0.44 * scale) * t;
  } else if (s < 0.8) {
    // Tight curling hairpin arc: sweeps over the top, down the right, and curls back inward toward the entry leg
    const t = (s - 0.3) / 0.5;
    const ang = Math.PI - t * sweep;
    const rad = loopR * (1 - 0.16 * t);
    lx = cx + Math.cos(ang) * rad;
    ly = cy + Math.sin(ang) * rad * aspectY;
  } else {
    // Exit leg sweeping cleanly back across the card toward the closing ink dot
    const t = (s - 0.8) / 0.2;
    const endAng = Math.PI - sweep;
    const endRad = loopR * 0.84;
    const sx = cx + Math.cos(endAng) * endRad;
    const sy = cy + Math.sin(endAng) * endRad * aspectY;
    const tx = Math.sin(endAng);
    const ty = -Math.cos(endAng) * aspectY;
    const len = Math.hypot(tx, ty) || 1;
    const reach = 0.24 * scale;
    lx = sx + (tx / len) * reach * t;
    ly = sy + (ty / len) * reach * t;
  }

  // Rotate by the hand-held card tilt so the ink stays locked to the ruled card
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  return [lx * c - ly * sn, lx * sn + ly * c];
}

/** Shared builder for normal and reduced-motion plays. `calm` keeps the full hairpin drawing & sounds without jitter. */
function make(fx: Fx<Param>, calm: boolean): void {
  const S = fx.p.cardSize;
  const strokeW = fx.p.arrowStrokeWidth;
  const tight = fx.p.loopTightness;
  const speed = fx.p.drawSpeed;
  const dotSc = fx.p.dotSize;
  const tilt = fx.p.cardTilt;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const hotRole: Role = fx.look.backdrop === 'light' ? 'accent' : 'core';
  const strokeColors: readonly Role[] = ['primary', 'primary', 'accent'];
  const speckColors: readonly Role[] = ['accent', 'primary', 'secondary'];
  const glintColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];

  // Key timings: card appears (0..0.09), pen draws full hairpin (0.08..tDrawEnd), dot seals loop & holds on card,
  // then everything cleans up cleanly before the last stepped frame (0.88).
  const drawDurU = Math.max(0.24, Math.min(0.5, 0.38 / Math.sqrt(speed)));
  const tStart = 0.08;
  const tEnd = tStart + drawDurU;
  const endSec = tEnd * DURATION;
  const apexSec = (tStart + drawDurU * 0.52) * DURATION;

  // Compute exact end position & tangent angle for the arrowhead chevron + closing ink dot
  const endPt = hairpinPoint(1, S, tight, tilt);
  const prevPt = hairpinPoint(0.96, S, tight, tilt);
  const endAng = Math.atan2(endPt[1] - prevPt[1], endPt[0] - prevPt[0]);
  const apexPt = hairpinPoint(0.52, S, tight, tilt);
  // Depth in space: the sealed ink dot sits on the card face, while the loose stroke bows toward the viewer.
  const cardZ = CARD_Z * S;
  const faceZ = cardZ + 0.015 * S;
  const archAmp = INK_ARCH * (0.72 + 0.28 * Math.min(1.7, tight));
  const arch = (s: number): number => archAmp * Math.pow(Math.sin(Math.PI * s), 1.25);
  const inkZ = (s: number, sc = 1): number => (cardZ + 0.03 * S + arch(s) * S) * sc;

  // Card enter & clean exit scale (snaps cleanly to 0 in flat themes before the final stepped frame)
  const cardScale = (u: number): number => {
    if (u < 0.08) return 0.4 + 0.6 * ease.outBack(u / 0.08);
    if (u < 0.74) return 1;
    const sc = 1 - ease.in(Math.min(1, (u - 0.74) / 0.12));
    return flat && sc < 0.22 ? 0 : sc;
  };
  const cardAlpha = flat ? keys([0, 1], [0.85, 1], [0.86, 0]) : keys([0, 0.25], [0.06, 1], [0.74, 1], [0.89, 0]);

  // ---- 1. Ruled pacenote index card ----
  fx.shape(pacenoteCard, {
    name: 'card',
    dur: DURATION,
    pos: (u) => [0, 0, cardZ * cardScale(u)] as Vec3,
    facing: 'upright',
    size: (u) => (S / 0.76) * cardScale(u),
    rot: tilt,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.05 : 0.2,
    alpha: cardAlpha,
    p: { phase, px },
  });

  // ---- 2. Hairpin arrow loop drawn live across the card, then thinning into a fine trailing paper mark ----
  const ribbonStart = tStart * DURATION;
  const ribbonDur = DURATION * 0.78;
  const drawEndU = drawDurU / 0.78;
  fx.ribbon({
    name: 'hairpinStroke',
    at: ribbonStart,
    dur: ribbonDur,
    segments: 38,
    path: (s, u) => {
      const sc = cardScale(tStart + u * 0.78);
      const pt = hairpinPoint(s, S * sc, tight, tilt);
      return [pt[0], pt[1], inkZ(s, sc)] as Vec3;
    },
    head: (u) => ease.inOut(Math.min(1, u / Math.max(drawEndU, 0.05))),
    tail: (u) => {
      // Stays on the card while the hairpin holds, then zips cleanly off in sync with the card exit
      if (u < 0.84) return 0;
      return ease.in(Math.min(1, (u - 0.84) / 0.14));
    },
    // Freshly drawn stroke is bold wet ink, then settles into a thinner trailing paper mark after the pen lifts
    width: (u) => {
      const settle = u <= drawEndU ? 1.18 : Math.max(0.54, 1.18 - 0.64 * ease.out(Math.min(1, (u - drawEndU) / 0.24)));
      const endCut = u < 0.84 ? 1 : Math.max(0, 1 - (u - 0.84) / 0.14);
      return strokeW * settle * endCut;
    },
    taper: (s) => 0.72 + 0.28 * Math.sin(s * Math.PI),
    color: strokeColors,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.94, 0]) : keys([0, 0.96], [0.82, 0.9], [0.96, 0]),
    glow: flat ? 0.15 : 0.88,
  });

  // ---- 3. Hand-drawn arrowhead chevron & small closing ink dot sealing the hairpin loop ----
  const dotDur = Math.max(0.3, DURATION * 0.86 - endSec);
  fx.shape(pacenoteArrowDot, {
    name: 'arrowEnd',
    at: Math.max(0, endSec - 0.02),
    dur: dotDur,
    pos: (u) => {
      const gU = (endSec - 0.02 + u * dotDur) / DURATION;
      const sc = cardScale(gU);
      return [endPt[0] * sc, endPt[1] * sc, cardZ * sc + 0.022 * S * sc] as Vec3;
    },
    facing: 'upright',
    size: (u) => {
      const gU = (endSec - 0.02 + u * dotDur) / DURATION;
      const pop = u < 0.16 ? 0.45 + 0.55 * ease.outBack(u / 0.16) : 1;
      return (0.29 * S + strokeW * 0.55) * pop * cardScale(gU);
    },
    rot: endAng,
    color: 'accent',
    color2: 'primary',
    color3: hotRole,
    glow: flat ? 0.18 : 0.9,
    alpha: flat ? keys([0, 1], [0.9, 1], [0.92, 0]) : keys([0, 0.5], [0.1, 1], [0.76, 1], [0.94, 0]),
    p: {
      open: keys([0, 0.5], [0.15, 1], [0.8, 1], [0.95, 0]),
      dotScale: dotSc,
      px,
    },
  });

  // ---- 4. Moving pen nib riding the exact live hairpin curve, lifting cleanly after placing the ink dot ----
  const nibDur = drawDurU * DURATION + 0.14;
  fx.shape(pacenotePenNib, {
    name: 'penNib',
    at: ribbonStart,
    dur: nibDur,
    pos: (u) => {
      const drawU = (drawDurU * DURATION) / nibDur;
      const p = ease.inOut(Math.min(1, u / Math.max(drawU, 0.05)));
      const pt = hairpinPoint(p, S, tight, tilt);
      // Slight lift upward-right after placing the closing dot
      const lift = u > drawU ? ease.out((u - drawU) / Math.max(1 - drawU, 0.05)) * 0.26 * S : 0;
      return [pt[0] + lift * 0.72, pt[1] + lift, inkZ(p) + 0.05 * S + lift * 0.8] as Vec3;
    },
    facing: 'upright',
    size: 0.54 * S,
    color: 'accent',
    color2: hotRole,
    color3: 'primary',
    glow: flat ? 0.15 : 0.78,
    alpha: flat ? keys([0, 1], [0.85, 1], [0.88, 0]) : keys([0, 0.4], [0.1, 1], [0.75, 1], [0.95, 0]),
    p: {
      open: keys([0, 0.4], [0.14, 1], [0.75, 1], [0.92, 0]),
      px,
    },
  });

  // ---- 5. Wet ink specks flicked off the pen tip at the closing dot under real gravity ----
  const speckSize = pix ? keys([0, 0.6], [0.18, 1], [0.7, 0.65], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.72, 0.5], [1, 0]);
  fx.sprites({
    name: 'inkSpecks',
    sprite: 'mote',
    at: endSec,
    count: fx.p.inkSpecks * k,
    emit: 0.05,
    life: [0.18, 0.32],
    from: { shape: 'ring', r: 0.14 * S, at: endPt },
    flight: { from3d: { shape: 'sphere', at: [endPt[0], endPt[1], faceZ + 0.008 * S], r: 0.14 * S }, tilt: 0.5, dragZ: 2.4 },
    dir: endAng,
    spread: 2.1,
    speed: [0.85 * S, 2.0 * S],
    gravity: 2.8,
    drag: 2.4,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.36 * S * p.u,
    size: [0.045, 0.08],
    sizeOver: speckSize,
    alphaOver: pix ? undefined : fade(0.06, 0.34),
    color: speckColors,
    glow: flat ? 0.2 : 0.85,
  });

  // ---- 6. Crisp highlighter sparkles flashing on the hairpin apex & closing dot ----
  const glintSize = pix ? keys([0, 0.55], [0.22, 1], [0.68, 0.7], [1, 0]) : keys([0, 0.2], [0.24, 1], [0.72, 0.65], [1, 0]);
  const halfGlints = fx.p.marginGlints * 0.5 * k;
  fx.sprites({
    name: 'marginGlints',
    sprite: 'flare',
    at: apexSec,
    count: halfGlints,
    emit: 0.08,
    life: [0.2, 0.32],
    from: { shape: 'ring', r: 0.24 * S, at: apexPt },
    depthOffset: (p) => inkZ(0.52) + (p.r[3] - 0.5) * 0.32 * S * p.u,
    dir: UP,
    spread: 2.4,
    speed: [0.14, 0.42],
    gravity: 0.65,
    drag: 1.8,
    size: [0.06, 0.11],
    sizeOver: glintSize,
    alphaOver: pix ? undefined : fade(0.14, 0.36),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.2, 1.2],
    color: glintColors,
    glow: flat ? 0.25 : 0.95,
  });
  fx.sprites({
    name: 'marginGlints',
    sprite: 'flare',
    at: endSec,
    count: halfGlints,
    emit: 0.08,
    life: [0.2, 0.32],
    from: { shape: 'ring', r: 0.24 * S, at: endPt },
    depthOffset: (p) => faceZ + 0.01 * S + (p.r[3] - 0.5) * 0.26 * S * p.u,
    dir: UP,
    spread: 2.4,
    speed: [0.14, 0.42],
    gravity: 0.65,
    drag: 1.8,
    size: [0.065, 0.115],
    sizeOver: glintSize,
    alphaOver: pix ? undefined : fade(0.14, 0.36),
    rot: [-0.4, 0.4],
    spin: calm ? 0 : [-1.2, 1.2],
    color: glintColors,
    glow: flat ? 0.25 : 0.95,
  });

  // ---- 7. Subtle co-driver cabin map-lamp light ----
  fx.light({
    name: 'light',
    dur: DURATION * 0.85,
    pos: [0, 0.1 * S],
    color: 'primary',
    intensity: keys([0, 0.3], [0.25, 0.95], [0.65, 0.8], [1, 0]),
    radius: S * 2.8,
  });

  // ---- Pen scratch & closing ink-dot tap sounds ----
  if (!calm) {
    fx.feel({ at: endSec, zoom: 0.02 });
  }
  fx.sound('sweep', { at: ribbonStart, pitch: 1.45 * Math.sqrt(speed), volume: 0.42 });
  fx.sound('pop', { at: endSec, pitch: 1.55, volume: 0.55 });
  fx.sound('sparkle', { at: endSec + 0.02, pitch: 1.35, volume: 0.35 });
}

export default defineEffect({
  id: 'ui.pacenote-card-scribbles',
  title: 'Pacenote Card Scribbles',
  category: 'ui',
  objects: ['card', 'penNib'],
  use: 'Call out a sharp turn, waypoint note or stage instruction: a pen tip draws a tight curling hairpin arrow across a ruled pacenote card and seals the loop with a dot of ink.',
  find: {
    en: ['pacenote', 'hairpin arrow', 'scribble', 'rally note', 'pen draw', 'index card', 'turn callout', 'ink loop'],
    zh: ['路书卡片', '发卡弯箭头', '手绘涂鸦', '钢笔绘制', '拉力提示', '转弯标记'],
  },
  events: ['ui.select', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 3.6,
  elemental: true,
  kind: 'trace',
  source: 'pacenote-card-scribbles/pacenote-hairpin-arrow-loop',
  params: {
    arrowStrokeWidth: {
      default: 0.14,
      min: 0.06,
      max: 0.28,
      about: 'Thickness of the hand-drawn hairpin arrow stroke on the card, in units.',
    },
    loopTightness: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'How tightly the hairpin arrow curls back on itself: lower is a broad open U-bend, higher a tight overlapping loop.',
    },
    cardSize: {
      default: 1.25,
      min: 0.72,
      max: 1.8,
      about: 'Half-size of the ruled pacenote index card in units; 1.25 frames a clear UI turn callout.',
    },
    drawSpeed: {
      default: 1,
      min: 0.5,
      max: 2,
      about: 'How rapidly the pen tip scratches the hairpin loop across the card.',
    },
    dotSize: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Size of the closing ink dot and arrowhead chevron at the end of the hairpin stroke.',
    },
    cardTilt: {
      default: -0.08,
      min: -0.28,
      max: 0.28,
      about: 'Slight hand-held tilt angle of the pacenote card on the co-driver board, in radians.',
    },
    inkSpecks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Fine wet-ink specks flicked off the pen tip around the tight bend and closing dot; 0 for none.',
    },
    marginGlints: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Crisp highlight sparkles flashing on the hairpin apex and closing dot; 0 for none.',
    },
  },
  variants: {
    stageHairpin: {
      about: 'Urgent red-marker rally warning: tight overlapping scarlet hairpin arrow, bold stroke, heavy ink dot and lively flicked specks.',
      colors: ['#ff3b30', '#2b2838', '#ffd43b'],
      params: { loopTightness: 1.75, arrowStrokeWidth: 0.24, dotSize: 1.5, inkSpecks: 26 },
    },
    nightCabin: {
      about: 'Co-driver map-lamp cyan ink over a deep navy pacenote card with bright glowing glints and a tilted clipboard angle.',
      colors: ['#3cf0ff', '#1a2540', '#ff64c8'],
      params: { cardTilt: 0.2, marginGlints: 22, loopTightness: 1.35 },
    },
    quickCallout: {
      about: 'A snappy fast HUD turn indicator at nearly twice the speed, with a compact card and crisp open U-bend.',
      colors: ['#ffe04a', '#2e3345', '#52f2c4'],
      speed: 1.7,
      params: { cardSize: 0.85, loopTightness: 0.5, drawSpeed: 1.85 },
    },
    pencilDraft: {
      about: 'Fine graphite reconnaissance note: thin silver-grey stroke, broad bend, steady draw and zero flicked ink specks.',
      colors: ['#b8c4d4', '#383d4a', '#70b8ff'],
      params: { arrowStrokeWidth: 0.075, loopTightness: 0.65, inkSpecks: 0 },
      parts: { inkSpecks: { off: true } },
    },
    bareGlyph: {
      about: 'Pure floating hairpin arrow glyph drawn in open space with the index card switched off, suited to direct HUD overlays.',
      colors: ['#ff9c38', '#30244a', '#64f5ff'],
      params: { arrowStrokeWidth: 0.2, loopTightness: 1.45, dotSize: 1.4 },
      parts: { card: { off: true } },
    },
    fadingGreyInk: {
      about: 'A softly glowing pen scribble on a neutral dark card that settles into plain grey ink, for quiet low-key notes.',
      colors: ['#888888', '#3c3c44', '#b6b6c0', '#ececf2'],
      glow: 0.45,
      params: { arrowStrokeWidth: 0.11, loopTightness: 1.2, drawSpeed: 0.85, dotSize: 0.9, inkSpecks: 6, marginGlints: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
