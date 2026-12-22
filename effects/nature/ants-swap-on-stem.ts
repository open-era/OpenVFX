import { clamp01, defineEffect, ease, fade, fall, ramp, TAU } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { stemSwapAnt } from '../../shapes/stem-swap-ant.ts';

const DURATION = 2.4;
// Share of the play spent crossing to the far ends; the rest is a short hold and a shrink-out.
const MOVE_END = 0.82;
const EXIT_START = 0.87;
const EXIT_END = 0.975;
// Leaf outline in local units: base at the origin, tip at +x, cut thin from a flat leaf.
const LEAF = {
  kind: 'extrude',
  outline: [[0, 0], [0.16, 0.17], [0.42, 0.23], [0.72, 0.15], [1, 0.02], [0.74, -0.12], [0.44, -0.2], [0.17, -0.13]],
  depth: 0.06,
  bevel: 0.014,
} as const;
// The same leaf mirrored, so the two leaves spread to opposite sides in flat silhouettes too.
const LEAF_LEFT = {
  kind: 'extrude',
  outline: [[0, 0], [-0.16, 0.17], [-0.42, 0.23], [-0.72, 0.15], [-1, 0.02], [-0.74, -0.12], [-0.44, -0.2], [-0.17, -0.13]],
  depth: 0.06,
  bevel: 0.014,
} as const;

export default defineEffect({
  id: 'nature.ants-swap-on-stem',
  title: 'Ants swap places on a stem',
  category: 'nature',
  use: 'Play on the ground at the foot of a plant stem when two climbing ants meet, slip around the stalk and trade ends.',
  find: {
    en: ['ants swap places on stem', 'two ants trading places on a stalk', 'ants passing each other on a stem', 'foragers crossing on a plant stalk', 'ants changing ends on a stem'],
    zh: ['蚂蚁在茎上交换位置', '两只蚂蚁在茎上错过', '蚂蚁交换位置', '茎秆上的蚂蚁', '蚂蚁互相绕过'],
  },
  events: ['hit.light'],
  kind: 'flock',
  objects: ['stem', 'leaves'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.1],
  extent: 1.55,
  extentMax: 1.85,
  params: {
    height: { default: 2.2, min: 1.5, max: 2.8, about: 'Height of the stem in units.' },
    girth: { default: 0.19, min: 0.12, max: 0.26, about: 'Radius of the stem at its middle, in units.' },
    antSize: { default: 0.38, min: 0.24, max: 0.48, about: 'Half-length of each ant in units.' },
    sidestep: { default: 0.26, min: 0.14, max: 0.4, about: 'How far each ant swings out around the stem as they trade sides.' },
    meet: { default: 0.5, min: 0.36, max: 0.64, about: 'Share of the stem height where the two ants meet and pass.' },
    specks: { default: 10, min: 0, max: 24, about: 'Pollen specks knocked loose at the pass; 0 for none.' },
    grain: { default: 0.065, min: 0.04, max: 0.095, about: 'Radius of the largest pollen specks in units.' },
  },
  variants: {
    scouts: {
      about: 'Small scouts hurry up a slender stem and trade sides with a tight, quick pass.',
      speed: 1.18,
      params: { girth: 0.13, antSize: 0.26, sidestep: 0.16, specks: 5, grain: 0.044 },
    },
    carpenters: {
      about: 'Big amber carpenters jostle past each other on a thick low stem in a dense cloud of pollen.',
      speed: 0.88,
      colors: ['#9c4a2b', '#3a1d12', '#ffb066', '#ffe6c2'],
      params: { height: 1.7, girth: 0.25, antSize: 0.46, sidestep: 0.38, meet: 0.46, specks: 22, grain: 0.09 },
    },
    quietPass: {
      about: 'Two dark ants swap places silently on a tall thin stem with no pollen at all.',
      speed: 0.85,
      colors: ['#3d4c66', '#141b2b', '#9fc1ff', '#eaf3ff'],
      params: { height: 2.5, girth: 0.13, antSize: 0.34, sidestep: 0.2, meet: 0.62, specks: 0, grain: 0.045 },
    },
    tallStem: {
      about: 'A tall golden stalk makes the foragers climb far before they pass low and swap ends in a burst of pollen.',
      colors: ['#d6c04a', '#4a3a1c', '#fff2a8', '#ffffff'],
      params: { height: 2.8, girth: 0.22, antSize: 0.38, sidestep: 0.3, meet: 0.38, specks: 14, grain: 0.072 },
    },
  },
  build(fx) {
    const { height, girth, antSize, sidestep, meet, specks, grain } = fx.p as Record<
      'height' | 'girth' | 'antSize' | 'sidestep' | 'meet' | 'specks' | 'grain', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const yLow = 0.28 * height;
    const yHigh = 0.78 * height;
    const yMeet = meet * height;
    const lane = girth * 0.62;
    const outward = girth * 0.85 + sidestep;
    const depth = girth * 0.7 + sidestep * 0.5;
    const surface = (x: number): number => Math.sqrt(Math.max(0, girth * girth - x * x)) + 0.03;
    // Crossing is centred half way through the move, where the eased progress reaches 0.5.
    const tCross = 0.5 * MOVE_END * DURATION;
    const progress = (u: number): number => ease.inOut(clamp01(u / MOVE_END));
    const crossing = (p: number): number => ease.smooth(clamp01((p - 0.3) / 0.4));
    const climb = (p: number, from: number, mid: number, to: number): number =>
      p < 0.5
        ? from + (mid - from) * ease.inOut(clamp01(p * 2))
        : mid + (to - mid) * ease.inOut(clamp01((p - 0.5) * 2));
    const side = (c: number, sign: number): number => sign * (lane * Math.cos(Math.PI * c) - outward * Math.sin(Math.PI * c));
    const arc = (u: number): number => Math.sin(Math.PI * crossing(progress(u)));
    // Everything shrinks away together after the swap settles, so the effect leaves the scene empty.
    const leave = (u: number): number => 1 - ease.in(clamp01((u - EXIT_START) / (EXIT_END - EXIT_START)));

    // ---- the stem: a solid lathe standing on the floor with a node ring and a flared foot
    const soft = fx.look.edge > 0.2;
    if (soft) {
      fx.shape(glow, {
        name: 'stem', space: 'ground', pos: [0, 0], size: (u) => girth * 2.4 * leave(u), color: 'secondary',
        color2: 'secondary', glow: 0, alpha: 0.45, p: { radius: 1, power: 2.2 },
      });
    } else {
      fx.shape(disc, {
        name: 'stem', space: 'ground', pos: [0, 0], size: (u) => girth * 1.5 * leave(u), color: 'dark',
        color2: 'dark', glow: 0, p: { radius: 0.9, hole: -0.1, bloom: 0 },
      });
    }
    const profile: [number, number][] = [
      [girth * 1.22, 0],
      [girth * 1.06, height * 0.035],
      [girth * 1.0, height * 0.12],
      [girth * 0.93, height * 0.34],
      [girth * 0.98, height * 0.4],
      [girth * 1.02, height * 0.42],
      [girth * 0.98, height * 0.44],
      [girth * 0.91, height * 0.66],
      [girth * 0.96, height * 0.7],
      [girth * 1.0, height * 0.72],
      [girth * 0.96, height * 0.74],
      [girth * 0.88, height * 0.94],
      [girth * 0.8, height],
    ];
    fx.mesh({
      name: 'stem', geometry: { kind: 'lathe', profile, segments: 14 }, pos: [0, 0, 0],
      size: (u) => leave(u), color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.38, emissive: 0.1, variation: 0, fallback: 'none',
    });

    // ---- two solid leaves at the stem's nodes, angled into depth
    const leafSize = girth * 3.05;
    fx.mesh({
      name: 'leaves', geometry: LEAF, pos: (u) => [girth * 0.55, 0, height * 0.42 * leave(u)],
      size: (u) => leafSize * leave(u), rot: 0.34,
      tilt: (u) => -0.62 + 0.05 * Math.sin(TAU * u * 1.25 + phase),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.2, variation: 0, fallback: 'none',
    });
    fx.mesh({
      name: 'leaves', geometry: LEAF_LEFT, pos: (u) => [-girth * 0.55, 0, height * 0.72 * leave(u)],
      size: (u) => leafSize * 0.84 * leave(u), rot: 0.34,
      tilt: (u) => 0.52 + 0.05 * Math.sin(TAU * u * 1.1 + phase + 1.7),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.2, variation: 0, fallback: 'none',
    });

    // ---- the touch of antennae where the pair meets and passes
    fx.shape(ring, {
      name: 'contact', at: tCross - 0.02, dur: 0.44, pos: [0, yMeet, girth + 0.055], facing: 'upright',
      size: (u) => 0.07 + 0.24 * ease.outCubic(u), color: 'core', color2: 'accent', alpha: fall(0.25, ease.out),
      p: { radius: ramp(0.22, 0.94, ease.outCubic), width: ramp(0.16, 0.05, ease.out), bloom: 0.45 }, glow: 0.4,
    });
    fx.shape(disc, {
      name: 'contact', at: tCross - 0.02, dur: 0.3, pos: [0, yMeet, girth + 0.06], facing: 'upright',
      size: ramp(0.12, 0, ease.in), color: 'core', color2: 'accent', glow: 0.55,
      p: { radius: 0.85, hole: -0.1, bloom: 0.8 },
    });

    // ---- the two foragers: one climbs from the lower lane, the other descends from the upper, and they swap
    for (const up of [1, -1] as const) {
      const gait = fx.rand.angle();
      const spin = up > 0 ? 0 : Math.PI;
      fx.shape(stemSwapAnt, {
        name: 'ants', facing: 'upright', dur: DURATION,
        pos: (u) => {
          const p = progress(u);
          const c = crossing(p);
          const b = Math.sin(Math.PI * c);
          const x = side(c, up > 0 ? -1 : 1);
          const y = up > 0 ? climb(p, yLow, yMeet, yHigh) : climb(p, yHigh, yMeet, yLow);
          const z = up > 0 ? surface(x) + b * depth : surface(x) * (1 - b) - b * depth;
          return [x, y, z];
        },
        rot: (u) => spin + (up > 0 ? 1 : -1) * 0.08 * arc(u) + 0.02 * Math.sin(TAU * u * (calm ? 2 : 7) + gait),
        size: (u) => antSize * ease.outCubic(clamp01(u / 0.055)) * leave(u),
        color: 'accent', color2: 'primary', color3: 'core', glow: 0,
        p: {
          stepPhase: (u) => (calm ? 0.28 : 1) * (1 - 0.7 * arc(u)) * Math.sin(TAU * u * (calm ? 2.4 : 9.5) + gait),
          feel: (u) => (calm ? 0.35 : 1) * arc(u) * Math.sin(TAU * u * 8 + gait) + 0.22 * Math.sin(TAU * u * 2.5 + gait),
        },
      });
    }

    // ---- pollen knocked off the stem at the pass, flung in every direction in space
    fx.field({
      name: 'pollen', sprite: 'mote', count: Math.round(specks * fx.intensity), at: tCross - 0.03, emit: 0.12,
      life: [0.3, 0.58], from3d: { shape: 'sphere', at: [0, yMeet, girth * 0.7], r: 0.07 },
      speed: [0.3, 0.95], gravity: 0.8, drag: 1.7, size: [grain * 0.55, grain], sizeOver: (u) => 1 - 0.35 * u,
      alphaOver: fade(0.1, 0.5), color: ['core', 'primary', 'accent'], glow: 0.55,
    });

    fx.sound('step', { at: 0.1, volume: 0.16, pitch: 1.5 });
    fx.sound('click', { at: tCross - 0.02, volume: 0.34, pitch: 1.55 });
  },
});
