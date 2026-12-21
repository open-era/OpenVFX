import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Param =
  | 'steps'
  | 'run'
  | 'rise'
  | 'curl'
  | 'flakes'
  | 'flakeSize'
  | 'swirl'
  | 'buoyancy'
  | 'streak'
  | 'climb';

const DUR = 2.6;
const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

/** Shared builder for the normal play and the calm reduced-motion play. */
function paint(fx: Fx<Param>, calm: boolean): void {
  const { steps, run, rise, curl, flakes, flakeSize, swirl, buoyancy, streak, climb } = fx.p as Record<Param, number>;
  const n = Math.max(2, Math.round(steps));
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next() * TAU;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const soft = fx.look.edge > 0.2;
  const weight = streak * k * (pixel ? 1.7 : 1.42);
  const lift = buoyancy * 2.0;

  // ---- 1. The worn painted staircase: treads, risers and a chipped highlight along each nosing.
  const edge = (u: number) => smooth((u * DUR) / 0.16) * smooth(((1 - u) * DUR) / 0.5);
  for (let i = 0; i < n; i++) {
    const x = (i - n / 2) * run;
    const y = (i - n / 2) * rise;
    fx.ribbon({
      name: 'stairs', dur: DUR, segments: 2, path: s => [x + run * (s * 1.16 - 0.08), y],
      width: u => 0.24 * rise * edge(u), taper: () => 1,
      color: ['secondary', 'primary', 'secondary'], glow: 0,
    });
    if (i + 1 < n) {
      fx.ribbon({
        name: 'stairs', dur: DUR, segments: 2, path: s => [x + run, y + rise * s],
        width: u => 0.17 * run * edge(u), taper: () => 1,
        color: ['secondary', 'primary'], glow: 0,
      });
    }
    fx.ribbon({
      name: 'stairs', dur: DUR, segments: 2, path: s => [x + run * (s * 0.86 - 0.08), y + rise * 0.09],
      width: u => 0.1 * rise * edge(u), taper: s => 1 - s * s,
      color: 'accent', glow: 0,
    });
  }

  // ---- 2. A thin peeled-paint streamer coiling once per tread, stair to stair.
  const track = (t: number, offset: number): [number, number] => {
    const angle = t * TAU + phase;
    const r = curl * (1 + 0.09 * Math.sin(3.7 * t + phase)) + offset;
    return [
      run * (t - n / 2) + r * Math.sin(angle),
      rise * (t - n / 2 + 0.24) + r * 0.63 * Math.cos(angle),
    ];
  };
  const ribbonLife = DUR * 0.97;
  const envelope = (u: number) => smooth(u * 5.7) * smooth((1 - u) * 3.8);
  for (let j = 0; j < 3; j++) {
    const offset = [0, -0.66, 0.85][j]! * weight;
    fx.ribbon({
      name: 'swirl', dur: ribbonLife, segments: n * 22,
      path: (s, u) => {
        const front = calm ? 1 : clamp((u * ribbonLife - 0.03 * j) / climb);
        const back = calm ? 0 : smooth((u * ribbonLife - climb * 0.42) / (ribbonLife - climb * 0.42));
        const t = n * (back + (front - back) * s);
        return track(t, offset * (1 + 0.23 * Math.cos(t * 9 + phase)));
      },
      width: u => weight * (j === 0 ? 1 : 0.4) * envelope(u),
      taper: s => Math.sin(Math.PI * s) ** 0.4 * (0.82 + 0.18 * Math.cos(32 * s + phase + j)),
      color: j === 0 ? ['secondary', 'primary', 'accent', 'core'] : j === 1 ? 'accent' : 'primary',
      alpha: flat ? 1 : j === 0 ? 0.8 : 0.52, glow: 0.06,
    });
  }

  // ---- 3. Loose paint chips peeling off each tread and swirling up toward the next step.
  const sparkleAt = Math.min(DUR - 0.3, climb * (n - 0.3) / n);
  const orbit: [number, number] = calm ? [swirl * 0.12, swirl * 0.22] : [swirl * 0.82, swirl * 1.2];
  const speedK = calm ? 0.72 : 1;
  const emitAt = (i: number) => (calm ? 0.08 : climb * (i + 0.42) / n);
  const win = calm ? 0.32 : 0.22;
  const lives = (i: number): [number, number] => {
    if (calm) return [1.15, Math.min(2.2, DUR - 0.14)];
    const remain = Math.max(0.3, DUR - (emitAt(i) + win) - 0.05);
    const hi = Math.min(1.25, remain);
    const lo = Math.min(0.62, hi * 0.62);
    return [lo, Math.max(lo + 0.04, hi)];
  };
  const sizeK = soft ? 1.3 : 1;
  const sizeRange: [number, number] = [flakeSize * sizeK * 0.8, flakeSize * sizeK * 1.25];
  const lifeSize = keys([0, 0.16], [0.14, 1], [0.78, 1], [1, 0.2]);
  const lifeAlpha = keys([0, 0], [0.1, 1], [0.72, 1], [1, 0]);

  const chipLayer = (share: number, color: ['core', 'accent', 'primary'] | ['primary', 'secondary'] | ['accent', 'secondary'],
    late: number) => {
    const count = Math.max(1, Math.round(flakes * share * fx.intensity));
    for (let i = 0; i < n; i++) {
      const x = (i - n / 2) * run;
      const y = (i - n / 2) * rise;
      const tread = { shape: 'line' as const, from: [x + run * 0.05, y + rise * 0.13] as [number, number], to: [x + run * 1.02, y + rise * 0.13] as [number, number] };
      const [lo, hi] = lives(i);
      fx.sprites({
        name: 'chips', at: emitAt(i) + late, emit: win,
        count, sprite: 'shard',
        from: tread,
        life: [lo, hi],
        dir: 1.35, spread: 2.4, speed: [0.55 * k * speedK, 1.45 * k * speedK],
        gravity: -lift * (calm ? 0.9 : 1), drag: 1.25,
        orbit, wobble: calm ? undefined : { amp: 0.08 * k, freq: 3.4 },
        size: sizeRange, sizeOver: lifeSize, aspect: [1.2, 1.7],
        rot: [0, TAU], spin: calm ? 0 : [-5.4, 5.4],
        color, alphaOver: lifeAlpha, glow: 0.18,
      });
    }
  };
  chipLayer(0.45, ['core', 'accent', 'primary'], 0);
  chipLayer(0.32, ['primary', 'secondary'], 0.025);
  chipLayer(0.23, ['accent', 'secondary'], 0.05);

  // ---- 4. Fine paint crumbs and dust curling off the treads with the flakes.
  for (let i = 0; i < n; i++) {
    const x = (i - n / 2) * run;
    const y = (i - n / 2) * rise;
    const [lo, hi] = lives(i);
    fx.sprites({
      name: 'crumbs', at: emitAt(i), emit: 0.16,
      count: Math.max(2, Math.round(flakes * 1.7 * fx.intensity)), sprite: 'mote',
      from: { shape: 'line', from: [x + run * 0.05, y + rise * 0.16], to: [x + run * 1.0, y + rise * 0.16] },
      life: [lo * 0.8, hi * 0.82],
      dir: 1.42, spread: 2.8, speed: [0.32 * k * speedK, 0.95 * k * speedK],
      gravity: -lift * (calm ? 0.62 : 0.68), drag: 2.1,
      orbit: calm ? 0 : [swirl * 0.82, swirl * 1.12],
      wobble: calm ? undefined : { amp: 0.07 * k, freq: 4.2 },
      size: [0.028, 0.065], sizeOver: keys([0, 0.3], [0.18, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], alphaOver: lifeAlpha, glow: 0.22,
    });
  }

  fx.sound('rise', { at: 0.04, volume: 0.32, pitch: 0.76 });
  fx.sound('sparkle', { at: sparkleAt, volume: 0.18, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.paint-chips-up-stairs',
  title: 'Paint chips swirling up stairs',
  category: 'ambient',
  use: 'Place at the middle of a staircase when a draft lifts loose paint flakes off the treads and spirals them step by step to the landing.',
  find: {
    en: [
      'paint chips swirl up steps',
      'paint flakes spiraling up a staircase',
      'peeling paint chips swirling upstairs',
      'loose paint flakes lifting off steps',
      'old paint flaking off stairs',
    ],
    zh: [
      '油漆碎片沿楼梯盘旋上升',
      '剥落的漆片旋上台阶',
      '楼梯上飞舞的漆皮',
      '漆片螺旋升上楼梯',
      '旧油漆碎片飘上台阶',
    ],
  },
  events: ['footstep', 'dash'],
  timing: 'once',
  duration: DUR,
  extent: 2.9,
  extentMax: 4.4,
  kind: 'motes',
  objects: ['stairs'],
  elemental: true,
  params: {
    steps: { default: 5, min: 3, max: 6, about: 'Number of treads and spiral turns in the climb.' },
    run: { default: 0.76, min: 0.58, max: 0.88, about: 'Horizontal length of one tread.' },
    rise: { default: 0.61, min: 0.46, max: 0.7, about: 'Vertical distance between successive treads.' },
    curl: { default: 0.42, min: 0.3, max: 0.5, about: 'Sideways roll of the spiral around the staircase.' },
    flakes: { default: 8, min: 4, max: 12, about: 'Loose paint chips peeling off each tread.' },
    flakeSize: { default: 0.145, min: 0.1, max: 0.19, about: 'Size of each paint chip.' },
    swirl: { default: 2.25, min: 1.1, max: 3.2, about: 'How fast the lifted chips spiral around the stairs, in radians per second.' },
    buoyancy: { default: 0.65, min: 0.3, max: 1.0, about: 'Upward lift of the chips in the stairwell draft.' },
    streak: { default: 0.13, min: 0.08, max: 0.2, about: 'Thickness of the swirling paint streamers.' },
    climb: { default: 1.55, min: 1.1, max: 1.85, about: 'Seconds for the peel to travel from the bottom step to the top.' },
  },
  variants: {
    steepAttic: {
      about: 'Six narrow steep steps with slow, heavy flakes peeling lazily up the flight.',
      params: { steps: 6, run: 0.6, rise: 0.7, curl: 0.34, flakes: 5, flakeSize: 0.17, swirl: 1.4, buoyancy: 0.45, streak: 0.09, climb: 1.5 },
    },
    galeSweep: {
      about: 'A fast wide draft whips a cloud of small flakes in tight spirals around the stairs.',
      params: { flakes: 12, flakeSize: 0.1, swirl: 3.1, buoyancy: 0.95, curl: 0.5, streak: 0.19, climb: 1.15 },
      speed: 1.15,
    },
    slabPeel: {
      about: 'A few oversized slabs of old paint lift off the treads with almost no dust.',
      colors: ['#ff5a36', '#ffd166', '#2a9d8f'],
      params: { flakes: 5, flakeSize: 0.19, swirl: 1.7, buoyancy: 0.55, streak: 0.08, climb: 1.75 },
      parts: { crumbs: { off: true } },
    },
  },
  build(fx) {
    paint(fx, false);
  },
  reduced(fx) {
    paint(fx, true);
  },
});
