import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clothLift, indigoRings } from '../../shapes/cloth-reveal.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'radius' | 'rings' | 'lineWidth' | 'foldCount' | 'billow' | 'curl' | 'liftTime' | 'spin' | 'motes';

// Outer ring radius inside the circle shape's quad, leaving room for the soft bloom around the last ring.
const RIM = 0.82;
// Radius of the cloth quad relative to the circle radius: the square of fabric hides the whole circle pattern.
const CLOTH = 1.4;
// Total length of the play; the circles finish thinning away before this so the effect ends empty.
const DURATION = 1.85;
// Share of the cloth's lifting time at which the middle of the circles comes clear, for the pulse ring and glints.
const REVEAL = 0.46;
// Window (in the circles layer's own 0..1 age) over which the circles end: fading in soft themes, shrinking in flat.
const FADE_FROM = 0.66;
const FADE_TO = 0.86;

/** Both builds share one body; `calm` is the reduced-motion version: stiller pleats and no spinning markings. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { radius, rings, lineWidth, foldCount, billow, curl, liftTime, spin, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const flat = fx.look.solid > 0;
  const grow = R / 1.5;
  const seedCloth = fx.rand.next();
  const seedRings = fx.rand.next();
  const range = (a: number, b: number): [number, number] => [a * grow, b * grow];

  const revealAt = liftTime * REVEAL;
  const revealU = revealAt / DURATION;
  const progress = (u: number): number => ease.inOut(clamp01(u));

  // ---- The circles underneath: drawn first so the opaque cloth hides them until its hem rises past.
  const circleDraw = keys([0, 0], [0.03, 0], [0.2, 1]);
  const circlePulse = keys(
    [0, 0], [Math.max(0, revealU - 0.08), 0], [Math.min(1, revealU + 0.05), 1],
    [Math.min(FADE_FROM, revealU + 0.26), 0.45], [FADE_FROM, 0],
  );
  // Soft themes dissolve the lines and their glow; flat themes keep solid strokes and shrink the whole pattern away.
  const circleFade = flat
    ? keys([0, 0], [FADE_TO, 0], [FADE_TO + 0.01, 1], [1, 1])
    : keys([0, 0], [FADE_FROM, 0], [FADE_TO, 1], [1, 1]);
  const circleShrink = (u: number): number => (u <= FADE_FROM ? 1
    : Math.max(0, 1 - ease.in(Math.min(1, (u - FADE_FROM) / (FADE_TO - FADE_FROM)))));
  const circleSize = flat ? (u: number): number => (R / RIM) * circleShrink(u) : R / RIM;
  const circleAlpha = flat ? 1 : keys([0, 1], [FADE_FROM, 1], [FADE_TO, 0], [1, 0]);
  fx.shape(indigoRings, {
    name: 'circles', dur: DURATION, size: circleSize, color: 'primary', color2: 'accent', color3: 'secondary',
    alpha: circleAlpha, glow: flat ? 0 : 0.85,
    p: {
      radius: RIM, inner: 0.3, rings, width: lineWidth, ticks: 16,
      turn: calm ? 0 : spin, draw: circleDraw, fade: circleFade, pulse: circlePulse,
      solid: flat ? 1 : 0, bloom: 1, seed: seedRings,
    },
  });

  // ---- A ring of light sweeps outward across the circle the moment the center is uncovered.
  const pulseQuad = R * 1.28;
  if (flat) {
    fx.shape(solidRing, {
      name: 'pulse', at: revealAt, dur: 0.5, size: pulseQuad, color: 'core', color2: 'accent', glow: 0,
      p: { radius: ramp(0.26, 1.02, ease.outCubic), width: ramp(0.15, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'pulse', at: revealAt, dur: 0.55, size: pulseQuad, color: 'core', color2: 'accent', glow: 0.9,
      alpha: fall(0.3, ease.out),
      p: { radius: ramp(0.26, 1.08, ease.outCubic), width: ramp(0.16, 0.012, ease.out), bloom: 0.7 },
    });
  }

  // ---- The cloth itself: a draped square whose rolled hem lifts from the centre outward.
  fx.shape(clothLift, {
    name: 'cloth', dur: liftTime, size: R * CLOTH, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      progress, folds: foldCount, billow: calm ? billow * 0.4 : billow, curl,
      solid: flat ? 1 : 0, seed: seedCloth,
    },
  });

  // ---- Dust motes shaken loose as the cloth lifts, and a ring of motes popped out at the reveal.
  const totalMotes = Math.max(1, Math.round(motes * fx.intensity));
  const liftEmit = Math.min(0.5, liftTime * 0.45);
  fx.sprites({
    name: 'motes', sprite: 'mote', at: Math.min(0.5, revealAt * 0.55), emit: liftEmit,
    count: Math.max(1, Math.round(totalMotes * 0.7)), life: [0.45, 0.9],
    from: { shape: 'disc', r: R * 0.85 }, dir: Math.PI / 2, spread: calm ? 0.35 : 0.95,
    speed: [0.15, 0.7], gravity: -0.55, drag: 0.8,
    size: range(0.055, 0.11), sizeOver: bump(0.25), alphaOver: bump(0.35),
    spin: calm ? 0 : [-1.5, 1.5], color: ['accent', 'primary', 'secondary'], glow: 0.9,
  });
  fx.sprites({
    name: 'motes', sprite: 'mote', at: revealAt, count: Math.max(1, Math.round(totalMotes * 0.55)), life: [0.4, 0.85],
    from: { shape: 'ring', r: R * 0.8 }, speed: [0.3, 1.05], gravity: -0.38, drag: 1.6,
    size: range(0.045, 0.085), sizeOver: bump(0.2), alphaOver: bump(0.3),
    spin: calm ? 0 : [-2, 2], color: ['primary', 'accent'], glow: 0.95,
  });

  fx.feel({ at: revealAt, shake: 0.04, zoom: 0.015 });
  fx.sound('whoosh', { volume: 0.65 });
  fx.sound('sparkle', { at: revealAt, volume: 0.7 });
}

export default defineEffect({
  id: 'arcane.cloth-lift-circles',
  title: 'Cloth lift circles',
  category: 'arcane',
  use: 'Place over a covered floor, altar or seal: a draped cloth lifts away and uncovers glowing concentric circles underneath.',
  find: {
    en: ['cloth lifts revealing indigo circles', 'cloth lifting off circles', 'veil lifts over glowing circles', 'uncover hidden circles', 'sheet pulled off ring sigil', 'cloth reveal rings'],
    zh: ['布料掀起露出靛蓝圆圈', '掀开布料露出圆环', '布下隐藏的圆圈', '掀布显露法阵'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.45,
  extentMax: 3.15,
  kind: 'rings',
  objects: ['cloth'],
  params: {
    radius: { default: 1.5, min: 1.1, max: 2.0, about: 'Radius of the outermost circle in units; the cloth grows with it.' },
    rings: { default: 4, min: 2, max: 6, about: 'Number of concentric circles from the center ring out to the rim.' },
    lineWidth: { default: 0.045, min: 0.028, max: 0.08, about: 'Thickness of the circle lines, ticks and dots.' },
    foldCount: { default: 5.5, min: 3, max: 8.5, about: 'Number of vertical pleats across the cloth.' },
    billow: { default: 0.55, min: 0.15, max: 1, about: 'How strongly the lifting hem bows and flutters: low stays flat, high billows wide.' },
    curl: { default: 0.6, min: 0.1, max: 1, about: 'Thickness and highlight of the rolled hem edge.' },
    liftTime: { default: 1.0, min: 0.65, max: 1.4, about: 'Seconds the cloth takes to lift clear of the circles.' },
    spin: { default: 0.35, min: 0, max: 1.1, about: 'Whole turns the circle markings make as they are revealed: 0 stays still.' },
    motes: { default: 20, min: 4, max: 40, about: 'How many glowing dust motes the lifting cloth shakes loose.' },
  },
  variants: {
    indigo: {
      about: 'Deep indigo cloth lifting off bright violet-indigo rings, with five circles and a slightly quicker lift.',
      colors: ['#6f5cff', '#21165e', '#c9b8ff', '#e6e0ff'],
      params: { rings: 5, spin: 0.42, liftTime: 0.95 },
    },
    silkVeil: {
      about: 'A pale gold silk sheet whips away quickly from fine rose-pale circles with a wide flutter.',
      colors: ['#ffd583', '#8a4a3a', '#ffe6f0'],
      params: { liftTime: 0.72, billow: 0.92, foldCount: 7.4, curl: 0.95, lineWidth: 0.034, spin: 0.6 },
    },
    tapestry: {
      about: 'A slow, heavy tapestry in deep folds drags off a large many-ringed seal.',
      colors: ['#c8a35a', '#33254f', '#8fdccf'],
      params: { radius: 1.78, rings: 6, foldCount: 8.2, billow: 0.28, curl: 0.32, liftTime: 1.32, spin: 0, motes: 12 },
      speed: 0.85,
    },
    brisk: {
      about: 'A brisk flick of the cloth in half a second over bold, few, bright rings.',
      colors: ['#5cf0ff', '#123a6e', '#ff8ae0'],
      params: { liftTime: 0.68, billow: 0.95, curl: 0.9, rings: 2, lineWidth: 0.066, spin: 0.85, motes: 34 },
    },
    wickerSeat: {
      about: 'A matte linen seat cover lifts slowly to uncover a small, warm woven cane seat of thick straw rings and radial spokes.',
      colors: ['#cfa557', '#7f603a', '#ead8ad', '#f8efd8'],
      solid: 1,
      scale: 0.82,
      params: { radius: 1.12, rings: 6, lineWidth: 0.08, foldCount: 6.8, billow: 0.32, curl: 0.55, liftTime: 1.18, spin: 0, motes: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
