import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { pineLitter, windNeedleWave } from '../../shapes/pine-needle-wave.ts';

type Params = 'sprigs' | 'flecks' | 'span' | 'height' | 'needleSize' | 'crossing' | 'drift' | 'tumble' | 'fan' | 'depth';

const DURATION = 2.4;
const START = 0.12;
const SEGMENTS = 6;

const smooth = (t: number): number => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};

/** One builder for the full and the reduced-motion versions: the calm one is a low, slow, unspinning lift. */
function makeWave(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { sprigs, flecks, span, height, needleSize, crossing, drift, tumble, fan, depth } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const lift = height * (calm ? 0.56 : 1);
    const turn = tumble * (calm ? 0.2 : 1);
    const carryK = drift * (calm ? 0.45 : 1);
    const flight = DURATION - START - crossing - 0.14;
    const halfSpan = span * 0.5;
    const halfDepth = depth * 0.5;
    const phase = fx.rand.angle();
    const playSeed = fx.rand.range(0.15, 0.85);

    // ---- 1. The matted litter on the forest floor: it peels up and strips clean behind the gust front.
    const bedDur = START + crossing + 0.16;
    fx.shape(pineLitter, {
      name: 'litter', dur: bedDur, space: 'ground', glow: 0,
      size: [halfSpan + 0.14, halfDepth + 0.11],
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        progress: u => clamp01((u * bedDur - START) / crossing),
        seed: playSeed,
      },
    });

    // ---- 2. Thin wind wisps curling over the front, in the air above the strip.
    for (let j = 0; j < 2; j++) {
      const dur = crossing + flight * 0.55;
      const lag = flight * 0.42;
      const liftF = lift * (j ? 0.6 : 0.48);
      fx.ribbon({
        name: 'gust', at: START - 0.02, dur, segments: 30, glow: 0.14,
        head: u => ease.out(clamp01((u * dur + 0.06) / (crossing + 0.12))),
        tail: u => clamp01((u * dur - lag) / crossing),
        color: j ? ['secondary', 'primary', 'accent'] : ['accent', 'core', 'primary'],
        width: u => liftF * (j ? 0.036 : 0.06) * Math.sin(Math.PI * u) * k,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.85),
        path: (s, u) => {
          const wave = Math.sin(Math.PI * Math.min(1, u * 1.06));
          const x = span * (s - 0.5) * 1.12 + 0.2 * Math.sin(8.0 * s + phase + j) * Math.sin(Math.PI * u);
          const y = 0.06 + liftF * Math.pow(Math.sin(Math.PI * s), 1.15) * wave
            + 0.16 * Math.sin(8.2 * s + phase * 1.7 + j) * Math.sin(Math.PI * s);
          return [x, y];
        },
      });
    }

    // ---- 3. Low scud racing along the floor, behind the front.
    for (let j = 0; j < 2; j++) {
      const dur = crossing + 0.35;
      fx.ribbon({
        name: 'scud', space: 'ground', at: START, dur, segments: 22, glow: 0,
        head: u => ease.out(clamp01((u * dur + 0.05) / (crossing + 0.1))),
        tail: u => clamp01((u * dur - 0.42) / crossing),
        color: j ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
        width: u => depth * 0.13 * Math.sin(Math.PI * u) * k,
        taper: s => Math.pow(Math.sin(Math.PI * s), 0.7),
        path: (s, u) => {
          const wob = Math.sin(s * 6.2 + phase + j * 2.1) * Math.sin(Math.PI * u);
          return [span * (s - 0.5) * 1.04, depth * (j ? -0.25 : 0.22) * wob];
        },
      });
    }

    // ---- 4. Fine needle flecks and duff lifted in a true 3D volume across the strip, wave by wave.
    const spd = Math.sqrt(height / 1.9);
    const fieldCount = Math.max(3, Math.round((flecks * k) / SEGMENTS));
    for (let s = 0; s < SEGMENTS; s++) {
      const f = (s + 0.5) / SEGMENTS;
      const x = span * (f - 0.5);
      const at = Math.max(0, START + crossing * f - 0.05);
      fx.field({
        name: 'duff', at, sprite: 'spark', count: fieldCount,
        emit: Math.min(0.42, crossing * 0.45),
        life: calm ? [0.62, 0.95] : [0.55, 0.88],
        from3d: { shape: 'box', w: (span / SEGMENTS) * 1.08, h: 0.08, d: depth, at: [x, 0.08, 0] },
        dir: 0.95, spread: 0.75, tilt: 0.18,
        speed: calm ? [1.0, 1.8] : [1.9 * spd, 3.3 * spd],
        gravity: calm ? 3.4 : 4.2, drag: 1.25, gravityZ: 0,
        flow: { strength: calm ? 0.12 : 0.32, scale: 0.5, scroll: 1.2, z: 0.24 },
        size: [needleSize * 0.085, needleSize * 0.18],
        aspect: [2.4, 3.8], rot: [0, Math.PI * 2], spin: [-8 * (calm ? 0.2 : 1), 8 * (calm ? 0.2 : 1)],
        sizeOver: keys([0, 0.12], [0.2, 1], [0.68, 0.88], [1, 0]),
        alphaOver: keys([0, 0], [0.12, 1], [0.7, 1], [1, 0]),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.22,
      });
    }

    // ---- 5. Foreground pine-needle fascicles that peel off the floor and tumble downwind in the wave.
    // The wave is drawn by two packed shape layers, eight fascicles each, inside a quad that fits the lift.
    const total = Math.max(1, Math.round(sprigs));
    const left = -halfSpan - needleSize * 1.2 - 0.27;
    const right = halfSpan + carryK * 1.12 + needleSize * 1.2 + 0.27;
    const bottom = -halfDepth * 0.5 - needleSize * 1.25 - 0.12;
    const top = lift * 1.06 + halfDepth * 0.5 + needleSize + 0.2;
    const cx = (left + right) * 0.5;
    const cy = (bottom + top) * 0.5;
    const halfW = (right - left) * 0.5;
    const halfH = (top - bottom) * 0.5;
    const paints: readonly (readonly [Role, Role, Role])[] = [
      ['primary', 'secondary', 'accent'],
      ['secondary', 'accent', 'core'],
      ['accent', 'primary', 'core'],
    ];
    for (let layer = 0; layer < 3; layer++) {
      const [c0, c1, c2] = paints[layer]!;
      fx.shape(windNeedleWave, {
        name: 'needles', glow: 0.12,
        pos: [cx, cy], size: [halfW, halfH],
        color: c0, color2: c1, color3: c2,
        alpha: keys([0, 1], [0.9, 1], [0.99, 0], [1, 0]),
        p: {
          total, slot: layer, seed: playSeed, cx, cy, duration: DURATION, start: START, crossing, flight,
          span, height: lift, size: needleSize, drift: carryK, turn, fan, depth,
        },
      });
    }

    fx.sound('wind', { volume: calm ? 0.34 : 0.44, pitch: calm ? 1.02 : 0.94 });
    fx.sound('whoosh', { at: START + 0.02, volume: calm ? 0.24 : 0.34, pitch: 1.08 });
  };
}

export default defineEffect({
  id: 'wind.pine-needle-wave',
  title: 'Pine needle wind wave',
  category: 'wind',
  use: 'Place over a needle-strewn forest floor when a gust rolls through and lifts a wave of fallen pine needles from left to right.',
  find: {
    en: ['wind wave lifting pine needles', 'gust lifting pine needles', 'pine needle gust wave', 'fallen pine needles lifted by wind', 'forest floor needle wave', 'pine needles sweeping in the wind'],
    zh: ['风吹起松针成浪', '松针被风吹起', '松针波浪', '风卷松针', '林间松针翻飞'],
  },
  events: ['spawn', 'dash'],
  timing: 'once',
  duration: DURATION,
  kind: 'wave',
  objects: [],
  elemental: true,
  center: [0.7, 1.0],
  extent: 3.6,
  extentMax: 4.8,
  params: {
    sprigs: { default: 15, min: 6, max: 24, about: 'Number of great pine-needle fascicles peeled off the floor.' },
    flecks: { default: 360, min: 140, max: 640, about: 'Fine needle flecks and duff carried in the air across the strip.' },
    span: { default: 4.2, min: 3.0, max: 5.2, about: 'Width of the forest floor swept by the gust, in units.' },
    height: { default: 1.9, min: 1.2, max: 2.6, about: 'Peak height in units reached by the lifted needles.' },
    needleSize: { default: 0.42, min: 0.3, max: 0.55, about: 'Half-length of a foreground pine-needle fascicle.' },
    crossing: { default: 0.62, min: 0.42, max: 0.86, about: 'Seconds the gust wave takes to cross the strip.' },
    drift: { default: 1.2, min: 0.7, max: 1.7, about: 'Downwind distance the lifted needles travel, in units.' },
    tumble: { default: 5.0, min: 1.0, max: 8.5, about: 'Radians each fascicle turns end over end in the air.' },
    fan: { default: 0.42, min: 0.12, max: 0.85, about: 'How widely the three needles of a fascicle splay.' },
    depth: { default: 1.25, min: 0.6, max: 1.8, about: 'Depth of the needle strip along the ground, in units.' },
  },
  variants: {
    autumn: {
      about: 'A warm russet and gold gust rolls a heavy, slow wave of autumn needles across the forest floor.',
      colors: ['#e0812e', '#8f3a1c', '#ffd05a'],
      params: { sprigs: 20, height: 2.15, tumble: 4.2, crossing: 0.72, drift: 1.3 },
      speed: 0.92,
    },
    squall: {
      about: 'A sharp cold squall whips the needles up fast and high in a pale green-grey sheet.',
      colors: ['#c9d79a', '#4d6b4a', '#f2f0c2'],
      params: { crossing: 0.46, drift: 1.55, height: 2.3, flecks: 520, tumble: 7.2 },
      speed: 1.08,
    },
    dryDrift: {
      about: 'A low, lazy wind barely lifts the pale straw needles in a slow shallow ripple.',
      colors: ['#d8b16a', '#7a5a32', '#f2e2a8'],
      params: { crossing: 0.82, height: 1.35, sprigs: 18, flecks: 460, tumble: 2.4, drift: 0.85 },
      speed: 0.85,
    },
  },
  build: makeWave(false),
  reduced: makeWave(true),
});
