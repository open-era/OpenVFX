import { clamp01, defineEffect, keys, lerp, TAU } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { railBar, railGlint, railHotBar, railPool, railStreak } from '../../shapes/rail-vibration.ts';

type Params = 'length' | 'zone' | 'travel' | 'heat' | 'glints' | 'sparks' | 'tremble';

const DURATION = 2;
const SEG = 4; // solid rail pieces along the floor
const SPARK_SEGS = 5; // bursts of sparks fired as the pulse passes
const RAIL_RATIO = 0.22; // radius over length of the engine's column mesh
const HOT_RATIO = 0.22;
const START = 0.08; // share of the play before the pulse sets off

/** Fast in-place shake: two out-of-step sines, so it never settles into a travelling wave. */
const rattle = (t: number, f1: number, f2: number, p: number): number =>
  0.6 * Math.sin(t * f1 + p) + 0.4 * Math.sin(t * f2 + p * 1.7);

/** Shared by the full and reduced-motion builds so parts, parameters and sounds stay aligned. */
function draw(fx: Fx<Params>, calm: boolean): void {
  const { length: lengthIn, zone: zoneIn, travel, heat, glints: glintIn, sparks: sparkIn, tremble } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const L = lengthIn * k;
  const halfL = L * 0.5;
  const segLen = L / SEG;
  const segSize = segLen + 0.06 * k;
  const segStep = (L - segSize) / (SEG - 1);
  const railR = RAIL_RATIO * segSize;
  const zoneLen = zoneIn * segLen * (0.94 + 0.06 * heat);
  const zH = zoneLen * 0.5;
  const hotR = HOT_RATIO * zoneLen;
  const hotPz = railR + 0.3 * (hotR - railR);
  const t0 = START * DURATION;
  const tCross = travel * DURATION;
  const xA = -halfL + zH + 0.02;
  const xB = halfL - zH - 0.02;
  const u0 = t0 / DURATION;
  const u1 = (t0 + tCross) / DURATION;
  const phaseA = fx.rand.range(0, TAU);
  const phaseB = fx.rand.range(0, TAU);
  const trem = tremble * (calm ? 0.16 : 1);

  // The rail stays rock still: only the hot strip on it moves along the rail, between its two ends.
  const prog = (u: number): number => clamp01((u * DURATION - t0) / Math.max(tCross, 1e-4));
  const front = (u: number): number => (calm ? 0 : lerp(xA, xB, prog(u)));

  // The hot strip fades in as the pulse sets off, then collapses to its centre after reaching the far end.
  const alpha = calm
    ? keys([0, 0], [0.05, 0], [0.14, 1], [0.8, 1], [0.94, 0], [1, 0])
    : keys([0, 0], [u0, 0], [u0 + 0.04, 1], [u1 - 0.01, 1], [u1 + 0.1, 0], [1, 0]);
  // The pool on the floor cools a little slower than the strip, hanging at the far end before it fades.
  const glowAlpha = calm
    ? keys([0, 0], [0.05, 0], [0.14, 1], [0.84, 1], [0.96, 0], [1, 0])
    : keys([0, 0], [u0, 0], [u0 + 0.045, 1], [u1 + 0.04, 1], [u1 + 0.2, 0], [1, 0]);
  const erodeStart = Math.min(0.95, Math.max(0.9, u1 + 0.14));
  const erodeEnd = 0.988;
  const railErode: Curve = (u) => clamp01((u - erodeStart) / (erodeEnd - erodeStart));
  const railFallAlpha = (u: number): number => clamp01((erodeEnd - u) / (erodeEnd - erodeStart));

  const sleeveSize = (u: number): number => {
    const t = u * DURATION;
    const j = rattle(t, 73, 113, phaseA);
    const grow = calm
      ? keys([0, 0], [0.05, 0], [0.14, 1], [0.84, 1], [0.96, 0], [1, 0])(u)
      : keys([0, 0], [u0, 0], [u0 + 0.05, 1], [u1 + 0.02, 1], [u1 + 0.13, 0], [1, 0])(u);
    return Math.max(0, zoneLen * (1 + 0.03 * j * trem * k) * grow);
  };
  const sleeveRadius = (u: number): number => {
    const sz = sleeveSize(u);
    const j = rattle(u * DURATION, 97, 59, phaseB);
    return front(u) + halfL - sz * 0.5 + 0.02 * trem * k * j;
  };
  const sleeveTilt = (u: number): number => {
    const j = rattle(u * DURATION, 73, 113, phaseB + 0.8);
    return Math.PI / 2 + 0.06 * trem * j;
  };

  // ---- 1. floorGlow: warm pool on the ground under the hot strip, and its hot contact streak shivering in place.
  // The pool lies along the whole rail and its hot end follows the pulse; the streak rides right under the strip.
  const spanU = zoneLen * 0.55;
  const tailU = 1.4 * k;
  const poolHalf = halfL + 0.4 * k;
  const poolDepth = 1.05 * k;
  fx.shape(railPool, {
    name: 'floorGlow', space: 'ground', dur: DURATION,
    pos: [0, 0],
    size: [poolHalf, poolDepth],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: glowAlpha,
    p: {
      half: poolHalf, depth: poolDepth, rail: halfL,
      front: (u) => (calm ? 0 : front(u)),
      span: spanU, tail: tailU,
      heat, shiver: trem, phase: (u) => u * DURATION,
    },
  });
  const streakSpan = zH * 1.04;
  const streakHalf = streakSpan + 0.12 * k;
  const streakDepth = 0.32 * k;
  fx.shape(railStreak, {
    name: 'floorGlow', space: 'ground', dur: DURATION,
    pos: (u) => [front(u), 0],
    size: [streakHalf, streakDepth],
    color: 'core', color2: 'primary', color3: 'accent',
    alpha: glowAlpha,
    p: { half: streakHalf, depth: streakDepth, span: streakSpan, heat, shiver: trem, phase: (u) => u * DURATION },
  });

  // ---- 2. rail: four still steel columns lying end to end on the floor (an object the effect happens to).
  for (let i = 0; i < SEG; i += 1) {
    const baseX = -halfL + i * segStep;
    const cx = baseX + segSize * 0.5;
    const slabH = railR + 0.04;
    fx.mesh({
      name: 'rail', dur: DURATION, geometry: 'column', count: 1, variation: 0,
      pos: [baseX, 0, railR], size: segSize, rot: 0, tilt: Math.PI / 2,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.42, emissive: 0,
      erode: railErode,
      fallback: {
        shape: railBar,
        spec: {
          dur: DURATION, pos: [cx, railR], size: [segSize * 0.5 + 0.05, slabH],
          color: 'primary', color2: 'secondary', color3: 'accent', alpha: railFallAlpha,
          p: { hlen: segSize * 0.5 / slabH, hh: railR / slabH },
        },
      },
    });
  }

  // ---- 3. hotStrip: the hot metal strip riding the rail. It trembles in place (fast tilt and length rattle) and
  // never bows into a wave while the pulse runs along the still rail.
  const hotFallH = hotR + 0.05;
  fx.mesh({
    name: 'hotStrip', dur: DURATION, geometry: 'column', count: 1, variation: 0,
    pos: [-halfL, 0, hotPz], size: (u) => sleeveSize(u),
    rot: 0, tilt: sleeveTilt, radius: sleeveRadius,
    color: 'core', color2: 'primary', color3: 'accent',
    rim: 1.05, emissive: 1,
    fallback: {
      shape: railHotBar,
      spec: {
        dur: DURATION, pos: (u) => [front(u), hotPz],
        size: [(u: number) => Math.max(0.01, sleeveSize(u) * 0.5 + 0.04), hotFallH],
        color: 'core', color2: 'primary', color3: 'accent',
        alpha: (u) => clamp01(sleeveSize(u) / (0.35 * zoneLen)),
        p: {
          hlen: (u) => (sleeveSize(u) * 0.5 + 0.04) / hotFallH, hh: hotR / hotFallH,
          heat, shiver: trem, phase: (u) => u * DURATION,
        },
      },
    },
  });

  // ---- 4. glints: bright highlight streaks racing ahead along the rail's foot without moving the rail.
  const glintHalf = halfL + 0.35 * k;
  const glintDepth = 0.42 * k;
  fx.shape(railGlint, {
    name: 'glints', space: 'ground', dur: DURATION,
    pos: [0, 0], size: [glintHalf, glintDepth],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha,
    p: {
      half: glintHalf, depth: glintDepth, rail: halfL,
      front: (u) => (calm ? -halfL * 0.35 : front(u)),
      count: Math.round(glintIn),
      rate: calm ? 0.65 : 2.4,
      heat, shiver: trem, phase: (u) => u,
    },
  });

  // ---- 5. sparks: hot sparks thrown off the strip, burst by burst as the pulse passes each stretch of rail.
  // The field fills a box in world space (along the rail, up, and into depth) so the spray has real thickness.
  const sparkRange: readonly [number, number] = [0.05 * k, 0.105 * k];
  const sparkAspect: readonly [number, number] = [2, 4];
  const sparkLife: readonly [number, number] = [0.18, 0.44];
  const sparkTint: readonly ('core' | 'accent' | 'primary' | 'secondary')[] = ['core', 'accent', 'secondary', 'primary'];
  if (calm) {
    fx.field({
      name: 'sparks', sprite: 'spark', count: Math.max(2, Math.round(sparkIn * fx.intensity * 0.3)),
      at: 0.16, emit: 0.34, life: sparkLife,
      from3d: { shape: 'box', w: halfL * 1.7, h: 0.24 * k, d: 0.36 * k, at: [0, railR * 1.15, 0] },
      dir: Math.PI / 2, spread: 0.9, tilt: 0.55, speed: [0.8, 2.2], gravity: 6.5, gravityZ: -2.2, drag: 0.7,
      size: sparkRange, aspect: sparkAspect, rot: 'velocity',
      sizeOver: (u) => 1 - 0.6 * u * u,
      alphaOver: (u) => 1 - u * u,
      color: sparkTint, glow: 0.9,
    });
  } else {
    const span = xB - xA;
    const segW = span / SPARK_SEGS;
    const sparkCount = Math.max(1, Math.round((sparkIn * fx.intensity) / SPARK_SEGS));
    for (let i = 0; i < SPARK_SEGS; i += 1) {
      const at = Math.max(0.02, t0 + tCross * (i / SPARK_SEGS) - 0.02);
      const emit = tCross / SPARK_SEGS + 0.04;
      const xc = xA + segW * ((i + 0.5) / SPARK_SEGS);
      fx.field({
        name: 'sparks', sprite: 'spark', count: sparkCount, at, emit, life: sparkLife,
        from3d: { shape: 'box', w: segW + zoneLen * 0.35, h: 0.24 * k, d: 0.36 * k, at: [xc, railR * 1.15, 0] },
        dir: Math.PI / 2, spread: 0.95, tilt: 0.6, speed: [1.6, 4.0], gravity: 6.8, gravityZ: -2.6, drag: 0.7,
        size: sparkRange, aspect: sparkAspect, rot: 'velocity',
        sizeOver: (u) => 1 - 0.6 * u * u,
        alphaOver: (u) => 1 - u * u,
        color: sparkTint, glow: 0.9,
      });
    }
  }

  fx.sound('hit', { at: 0.01, pitch: 0.72, volume: 0.34 });
  fx.sound('sweep', { at: t0, pitch: 1.05, volume: 0.42 });
  fx.sound('hiss', { at: calm ? 0.8 * DURATION : Math.min(0.9 * DURATION, t0 + tCross), pitch: 1.3, volume: 0.22 });
}

export default defineEffect({
  id: 'tech.rail-vibration',
  title: 'Rail vibration',
  category: 'tech',
  use: 'Center on a horizontal metal rail or steel beam when a hot vibration pulse runs along it: the strip trembles in place while highlights race ahead and sparks fly off.',
  find: {
    en: ['vibration traveling along metal rail', 'vibration along rail', 'rail vibration pulse', 'vibrating steel rail', 'hot metal strip trembling', 'pulse running down a rail'],
    zh: ['金属轨道振动', '轨道上的振动波', '振动沿铁轨传播', '金属轨震颤', '高温金属条颤动', '铁轨振动'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  extentMax: 3.4,
  kind: 'pathpulse',
  objects: ['rail'],
  params: {
    length: { default: 4.4, min: 3.2, max: 5.4, about: 'End to end length of the metal rail.' },
    zone: { default: 1.15, min: 1.04, max: 1.42, about: 'Length and girth of the hot strip as a multiple of one rail segment.' },
    travel: { default: 0.55, min: 0.38, max: 0.64, about: 'Share of the play the pulse takes to run the rail end to end.' },
    heat: { default: 1, min: 0.5, max: 1.6, about: 'How hot the travelling strip and its glow on the floor burn.' },
    glints: { default: 4, min: 3, max: 7, about: 'Number of bright highlight streaks racing ahead along the rail.' },
    sparks: { default: 110, min: 30, max: 170, about: 'Hot sparks thrown off the rail as the pulse passes.' },
    tremble: { default: 1, min: 0.2, max: 2, about: 'How hard the hot strip and its contact streak shake in place.' },
  },
  variants: {
    fastStreak: {
      about: 'A quick bright pass with long racing highlights and a tight white-hot strip.',
      colors: ['#ffd27a', '#b85412', '#fff1cc', '#ffffff'],
      speed: 1.15,
      params: { travel: 0.38, glints: 7, tremble: 1.5, zone: 1.06, heat: 1.3, sparks: 70 },
    },
    slowForge: {
      about: 'A slow heavy pass along a thick hot strip with many sparks and a long cooling tail.',
      colors: ['#ff9b54', '#5a2410', '#ffd9a0', '#fff6e8'],
      speed: 0.9,
      params: { travel: 0.64, zone: 1.42, heat: 1.4, glints: 3, sparks: 140, tremble: 0.7, length: 4.8 },
    },
    iceSteel: {
      about: 'A cold blue pulse over a frosted steel rail with sharp glints and few sparks.',
      colors: ['#9ec9ff', '#27436e', '#e8f6ff', '#ffffff'],
      params: { heat: 0.7, glints: 5, sparks: 50, tremble: 0.6, zone: 1.08 },
    },
    longRail: {
      about: 'A long rail with a fast pulse, a dense shower of sparks and plenty of racing glints.',
      colors: ['#ffe2a8', '#7a3a16', '#ffb347', '#ffffff'],
      params: { length: 5.4, sparks: 170, travel: 0.5, glints: 6, tremble: 1.3 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
