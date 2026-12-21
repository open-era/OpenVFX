import { defineEffect, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { calfLimb, softPatch } from '../../shapes/calf-rub-glow.ts';

type Params = 'length' | 'width' | 'glowSize' | 'strokes' | 'trail' | 'warmth' | 'motes' | 'drift' | 'pool';

const PERIOD = 2;
const RELEASE = 0.6;

/** Shared builder for the full and reduced-motion versions so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { length: lengthIn, width: widthIn, glowSize, strokes, trail, warmth, motes, drift, pool } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const L = lengthIn;
  const W = widthIn * k;
  const glow = glowSize * k;
  const n = calm ? 1 : Math.max(1, Math.round(strokes));
  const phase = fx.rand.range(0, TAU);
  const lean = fx.rand.range(-0.07, 0.07) * W;
  const seed = fx.rand.next();
  const baseY = L * 0.55;
  const ampY = L * (calm ? 0.05 : 0.24);
  const ampX = W * (calm ? 0.10 : 0.30);

  // Rubbing path: a figure-eight massage stroke travelling up and down the calf, repeated n times per period.
  const rubAt = (t: number): Vec2 => {
    const a = TAU * n * t + phase;
    return [lean + ampX * Math.sin(2 * a + 0.7), baseY + ampY * Math.sin(a)];
  };
  // Pressure of the rubbing hand and the warm flush left behind, both repeating with the strokes.
  const pulse = (u: number): number =>
    calm ? 0.82 + 0.12 * Math.sin(TAU * u) : 0.74 + 0.26 * Math.cos(TAU * 2 * n * u + phase * 2);
  const flush = (u: number): number =>
    calm ? 0.72 + 0.16 * Math.sin(TAU * u) : 0.55 + 0.45 * Math.cos(TAU * n * u + phase);

  const shrink = keys([0, 1], [0.18, 1.05], [0.72, 0], [1, 0]);
  const shrinkMotes = keys([0, 1], [0.12, 1], [0.62, 0], [1, 0]);

  const calfHW = W * 1.5;
  const calfHH = L * 0.5;

  // ---- 1. Spill: soft light spilling onto the floor around the foot.
  const spillR = (0.72 + 0.6 * pool) * k;
  fx.shape(softPatch, {
    name: 'spill',
    space: 'ground',
    pos: [0, 0],
    size: spillR,
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: 0.7,
    p: { core: 0.27, soft: 0.58, heat: (u) => 0.75 + 0.35 * pulse(u) },
    close: { size: shrink },
  });

  // ---- 2. Calf (object): the lower leg standing on the floor, warm where the rubbing light passes.
  fx.shape(calfLimb, {
    name: 'calf',
    pos: [0, L * 0.5],
    size: [calfHW, calfHH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0,
    p: {
      seed,
      bulge: 0.5,
      flush: (u) => 0.3 + 0.7 * Math.max(0, flush(u)),
      rx: (u) => rubAt(u)[0] / calfHW,
      ry: (u) => (rubAt(u)[1] - L * 0.5) / calfHH,
    },
    close: { size: shrink },
  });

  // ---- 3. Warmth: the lingering warm flush left across the rubbed muscle.
  const washK = 0.72 + 0.42 * warmth;
  const washHW = calfHW * 1.18 * washK;
  const washHH = calfHH * 1.10 * washK;
  fx.shape(softPatch, {
    name: 'warmth',
    pos: [0, L * 0.52],
    size: [(u) => washHW * (0.88 + 0.14 * flush(u)), (u) => washHH * (0.88 + 0.14 * flush(u))],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: 0.55,
    p: { core: 0.3, soft: 0.62, heat: (u) => warmth * (0.42 + 0.58 * flush(u)) * 1.25 },
    close: { size: shrink },
  });

  // ---- 4. Rub: the soft light patch that follows the rubbing hand, its trailing smear and a point light.
  fx.shape(softPatch, {
    name: 'rub',
    pos: (u) => rubAt(u),
    size: [(u) => glow * 0.86 * (0.92 + 0.12 * pulse(u)), (u) => glow * 1.08 * (0.92 + 0.12 * pulse(u))],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.85,
    p: { core: 0.58, soft: 0.62, heat: (u) => 0.9 + 0.35 * pulse(u) },
    close: { size: shrink },
  });

  const trailFrac = trail * (calm ? 0.14 : 0.32);
  const trailW = glow * 0.78;
  fx.ribbon({
    name: 'rub',
    path: (s, u) => rubAt(u - (1 - s) * trailFrac),
    width: (u) => trailW * (0.86 + 0.14 * pulse(u)),
    taper: (s) => Math.pow(s, 1.35),
    color: ['primary', 'accent', 'core'],
    alpha: 1,
    glow: 0.75,
    segments: 22,
    close: { alpha: keys([0, 1], [0.6, 0], [1, 0]) },
  });

  fx.light({
    name: 'rub',
    color: 'primary',
    intensity: (u) => 0.65 + 0.45 * pulse(u),
    radius: glow * 4.2,
    pos: [lean, baseY],
  });

  // ---- 5. Motes: soothing specks of light lifting off the calf from a volume around it.
  fx.field({
    name: 'motes',
    sprite: 'mote',
    rate: motes * fx.intensity,
    life: [0.5, 1],
    from3d: { shape: 'box', w: W * 1.9, h: L * 0.68, d: 0.85, at: [0, L * 0.55, 0] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.1, 0.34 * drift],
    gravity: -0.55 * drift,
    gravityZ: -0.12 * drift,
    drag: 0.55,
    dragZ: 0.55,
    tilt: 0.32,
    size: [0.08, 0.17],
    sizeOver: ramp(0.72, 1.12),
    alphaOver: fade(0.16, 0.5),
    color: ['core', 'primary', 'accent'],
    glow: 0.9,
    close: { size: shrinkMotes },
  });

  fx.sound('heal', { loop: true, volume: 0.45 });
  fx.sound('shimmer', { when: 'stop', volume: 0.28 });
}

export default defineEffect({
  id: 'heal.calf-rub-glow',
  title: 'Soft light following calf rub',
  category: 'heal',
  use: "Place its origin at a character's foot while a hand rubs the calf: a soft warm light follows the rubbing strokes and leaves a soothing glow.",
  find: {
    en: [
      'soft light following calf rub',
      'rubbing calf glow',
      'massage light on calf',
      'soothing leg rub',
      'liniment rub glow',
      'healing calf massage',
    ],
    zh: ['小腿揉搓的柔光', '按摩小腿发光', '揉小腿的光', '舒缓小腿', '药油按摩微光'],
  },
  events: ['heal', 'buff.regen'],
  kind: 'glow',
  objects: ['calf'],
  needs: ['light'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.95,
  extentMax: 2.95,
  center: [0, 1.1],
  params: {
    length: { default: 1.9, min: 1.35, max: 2.5, about: 'Length of the calf from sole to knee in units.' },
    width: { default: 0.5, min: 0.36, max: 0.72, about: 'Half-width of the calf.' },
    glowSize: { default: 0.62, min: 0.38, max: 0.95, about: 'Reach of the soft light patch following the rub.' },
    strokes: { default: 3, min: 2, max: 5, about: 'Rubbing passes up and down the calf each period.' },
    trail: { default: 0.3, min: 0.08, max: 0.62, about: 'Length of the soft smear left behind the rubbing light.' },
    warmth: { default: 0.62, min: 0.2, max: 1, about: 'Strength of the warm flush left on the rubbed calf.' },
    motes: { default: 34, min: 0, max: 60, about: 'Glowing motes lifting off the calf per second; 0 for none.' },
    drift: { default: 0.5, min: 0.18, max: 1, about: 'How fast the motes lift off the calf.' },
    pool: { default: 0.8, min: 0.3, max: 1.4, about: 'Size of the soft light pool on the floor under the foot.' },
  },
  variants: {
    liniment: {
      about: 'A cool blue rub passing a wide light slowly over the calf.',
      colors: ['#63e6ff', '#2a4a9a', '#59b7f2', '#effcff'],
      params: { glowSize: 0.8, strokes: 2, trail: 0.46, drift: 0.65 },
      speed: 0.8,
    },
    mini: {
      about: 'A small faint rub for a brief touch-up.',
      colors: ['#ffcf8a', '#8c4a2a', '#ffb45e', '#fff4da'],
      params: { length: 1.4, width: 0.38, glowSize: 0.42, strokes: 2, trail: 0.18, motes: 8, warmth: 0.34, pool: 0.45 },
      speed: 0.85,
    },
    vigorous: {
      about: 'A brisk hot rub with fast strokes, a broad glow and a bright warm flush.',
      colors: ['#ff6a3d', '#8a1f3f', '#ff9a2e', '#fff0c2'],
      params: { glowSize: 0.84, strokes: 5, trail: 0.52, warmth: 0.95, motes: 46, drift: 0.88, pool: 1.15 },
      speed: 1.25,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
