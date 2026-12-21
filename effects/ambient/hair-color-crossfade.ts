import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { hairColorFlow } from '../../shapes/hair-color-flow.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
type Param = 'length' | 'fan' | 'bands' | 'crossfade' | 'slide' | 'strands' | 'sway' | 'glints';

const ROOT_X = -0.86;
const TIP_X = 0.88;
const SPAN = TIP_X - ROOT_X;
const BASE_W = 2.15;
const BASE_H = 1.55;

/** Same centreline as the hair-color-flow shape, in uv units. */
function lockCentre(t: number, bend: number): number {
  return 0.22 * Math.sin(t * 2.6 + bend) + 0.10 * Math.sin(t * 5.2 + bend * 1.6) * t;
}

/** Same half-height as the hair-color-flow shape, in uv units. */
function lockHalf(t: number): number {
  const tt = clamp01(t);
  return 0.66 * (0.40 + 0.60 * ease.smooth(clamp01(tt / 0.55)));
}

/** Same strand wave as the hair-color-flow shape, in uv units at lane coordinate v. */
function lockWave(t: number, v: number, bend: number): number {
  return 0.085 * Math.sin(t * 5.6 + v * 2.4 + bend) * (0.3 + 0.7 * t);
}

/** Same tip reach as the hair-color-flow shape, for a lane at v. */
function laneReach(v: number): number {
  return Math.min(0.995 - 0.20 * v * v + 0.035 * Math.sin(v * 7 + 1.3), 1.02);
}

function paint(fx: Builder, calm: boolean): void {
  const { length, fan, bands, crossfade, slide, strands, sway, glints } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const W = BASE_W * length * k;
  const H = BASE_H * fan * k;
  const phase = fx.rand.range(0, 3);
  const bend = fx.rand.range(0, Math.PI * 2);
  const swayAmt = sway * (calm ? 0.28 : 1);
  const slideAmt = calm ? slide * 0.22 : slide;
  const strandsN = Math.max(2, Math.round(strands));

  const intro = 0.17;
  const outro = 0.26;
  const trimEnd = (u: number): number => ease.outCubic(clamp01(u / intro));
  const trimStart = (u: number): number => ease.inOut(clamp01((u - (1 - outro)) / outro));
  const progress = (u: number): number => ease.inOut(clamp01((u - 0.09) / 0.74));
  const flow = (u: number): number => slideAmt * 3 * progress(u);

  // The lock itself: broad colour bands slide from its roots to its tips and crossfade.
  fx.shape(hairColorFlow, {
    name: 'hair',
    size: [W, H],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: keys([0, 1], [0.84, 1], [1, 0]),
    glow: 0.5,
    p: {
      bands, slide: flow, crossfade, strands: strandsN, sway: swayAmt, phase, bend,
      trimStart, trimEnd,
    },
  });

  // Two slim glints ride the colour front along the upper and lower edges of the lock.
  const edgePath = (side: number) => (s: number): [number, number] => {
    const t = clamp01(s);
    const x = (ROOT_X + t * SPAN) * W;
    const lane = side * 0.62;
    const yUv = swayAmt * (lockCentre(t, bend) + lockWave(t, lane, bend)) + lane * lockHalf(t);
    return [x, yUv * H];
  };
  const shift = slideAmt / Math.max(bands, 0.2);
  const front = (u: number): number => 0.46 + ((shift * progress(u)) % 1);
  const sheenW = 0.078 * k * (0.72 + 0.28 * fan);
  for (const side of [1, -1]) {
    const reach = laneReach(side * 0.62);
    const glintTail = (u: number): number => {
      const a = trimStart(u);
      const b = Math.min(trimEnd(u), reach);
      return Math.max(a, Math.min(b, front(u) - 0.4));
    };
    const glintHead = (u: number): number => {
      const a = trimStart(u);
      const b = Math.min(trimEnd(u), reach);
      return Math.max(a, Math.min(b, front(u)));
    };
    fx.ribbon({
      name: 'sheen', dur: D, path: edgePath(side), head: glintHead, tail: glintTail,
      width: sheenW,
      alpha: keys([0, 1], [0.84, 1], [1, 0]),
      taper: (s) => 0.3 + 0.7 * Math.sin(Math.PI * clamp01(s)),
      color: side > 0 ? ['secondary', 'core', 'accent'] : ['accent', 'core', 'primary'], glow: 0.85,
    });
  }

  // Small motes lift off the strands as the new colour passes through them.
  const glintCount = Math.max(0, Math.round(glints)) * fx.intensity * (calm ? 0.55 : 1);
  if (glintCount >= 1) {
    fx.sprites({
      name: 'glints', sprite: 'spark', count: glintCount,
      at: 0.12, emit: D * 0.55, life: [0.52, 0.82],
      from: { shape: 'box', w: 1.35 * W, h: 0.78 * H, at: [0.02 * W, 0.02 * H] },
      dir: Math.PI / 2, spread: 2.4,
      speed: calm ? [0.12, 0.35] : [0.25, 0.75],
      gravity: -0.35, drag: 1.4,
      size: [0.06, 0.105], aspect: [1.7, 3.0], rot: [-0.9, 0.9],
      sizeOver: bump(0.28), alphaOver: fade(0.14, 0.4),
      color: ['core', 'primary', 'accent'], glow: 0.9,
    });
  }

  fx.sound('shimmer', { volume: calm ? 0.3 : 0.42 });
  fx.sound('sweep', { at: 0.08, volume: 0.22 });
}

export default defineEffect({
  id: 'ambient.hair-color-crossfade',
  title: 'Sliding hair colors',
  category: 'ambient',
  use: 'Centre on a flowing lock of hair to slide broad bands of hair colour along it, crossfading from one colour to the next.',
  find: {
    en: ['sliding hair colors with crossfade', 'hair color slide', 'hair dye crossfade', 'sliding color bands on hair', 'green violet bands sliding hair', 'hair color transition'],
    zh: ['头发颜色滑动渐变', '发丝色彩滑过', '滑动的发色带', '头发染色过渡'],
  },
  events: ['ui.select'],
  timing: 'once',
  duration: 2.4,
  extent: 2.1,
  extentMax: 2.7,
  kind: 'sweep',
  objects: ['hair'],
  elemental: true,
  params: {
    length: { default: 1, min: 0.72, max: 1.24, about: 'Length of the hair lock along its flow; longer locks reach further.' },
    fan: { default: 0.95, min: 0.6, max: 1.18, about: 'How widely the lock fans from the combed roots out to its tips.' },
    bands: { default: 1.05, min: 0.85, max: 2.2, about: 'Number of three-colour repeats along the hair: fewer makes broad bands, more makes narrow stripes.' },
    crossfade: { default: 0.42, min: 0.06, max: 0.66, about: 'Softness of the blend between neighbouring hair colours: small for crisp bands, large for a smooth crossfade.' },
    slide: { default: 1.25, min: 0, max: 2.4, about: 'How many whole colour repeats slide from roots to tips over the effect; 0 keeps the bands still.' },
    strands: { default: 8, min: 4, max: 12, about: 'Number of combed hair strands across the lock.' },
    sway: { default: 0.65, min: 0, max: 1, about: 'How wavy the lock bends, from 0 for a straight lock to 1 for a lively sway.' },
    glints: { default: 9, min: 0, max: 18, about: 'Sparkling motes that lift off the hair as colours pass; 0 for none.' },
  },
  variants: {
    duoSweep: {
      about: 'A broad, slow crossfade of two wide colour fields sliding once across a long straight lock.',
      colors: ['#ff9d2e', '#7a2d8f', '#ffe7b0'],
      params: { bands: 0.85, crossfade: 0.62, slide: 0.7, sway: 0.12, strands: 6, glints: 5, length: 1.18, fan: 0.85 },
    },
    candyBands: {
      about: 'Many narrow, quick bands of vivid colour flick through a wavy lock with plenty of glints.',
      colors: ['#ff3b8d', '#30d5c8', '#ffe14d'],
      params: { bands: 2.1, crossfade: 0.07, slide: 2.2, strands: 11, sway: 0.92, glints: 16, fan: 1.1 },
      speed: 1.15,
    },
    midnightDye: {
      about: 'A deep, slow two-tone dye glides over a slim, calmer lock with only a few glints.',
      colors: ['#5a3df0', '#22e3c4', '#e6d6ff'],
      params: { bands: 1, crossfade: 0.48, slide: 0.55, strands: 6, sway: 0.35, glints: 4, length: 1.1, fan: 0.78 },
      speed: 0.8,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
