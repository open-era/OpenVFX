import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { grassBlade, grassMeadow } from '../../shapes/grass-stripe-horse.ts';

type P = 'stripes' | 'size' | 'gallop' | 'stride' | 'clippings' | 'dust' | 'meadow';

const DURATION = 2.5;

const smooth = (v: number): number => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};

/** Grass clumps that make up the horse body: x, base height, depth (away), blade length, ring radius and splay. */
interface Clump {
  x: number; base: number; away: number; len: number; ring: number; tilt: number; count: number; delay: number;
}
const CLUMPS: readonly Clump[] = [
  { x: -0.76, base: 0.88, away: 0.02, len: 0.8, ring: 0.26, tilt: 0.34, count: 16, delay: 0.0 },
  { x: -0.4, base: 0.84, away: 0.0, len: 0.86, ring: 0.3, tilt: 0.15, count: 18, delay: 0.03 },
  { x: 0.02, base: 0.84, away: 0.0, len: 0.86, ring: 0.3, tilt: 0.14, count: 18, delay: 0.06 },
  { x: 0.44, base: 0.96, away: -0.02, len: 0.68, ring: 0.23, tilt: 0.3, count: 13, delay: 0.09 },
];

/** Single grass-blade legs rooted at the hip or shoulder, each swinging about its root through the gallop. */
interface Leg {
  x: number; y: number; away: number; len: number; rest: number; phase: number; amp: number; delay: number;
}
const LEGS: readonly Leg[] = [
  { x: -0.74, y: 1.0, away: 0.16, len: 1.02, rest: -0.14, phase: 0.0, amp: 0.86, delay: 0.05 },
  { x: -0.72, y: 0.98, away: -0.15, len: 1.0, rest: -0.12, phase: 0.44, amp: 0.82, delay: 0.07 },
  { x: 0.42, y: 0.98, away: 0.15, len: 0.98, rest: 0.12, phase: Math.PI, amp: 0.84, delay: 0.09 },
  { x: 0.4, y: 0.96, away: -0.16, len: 0.96, rest: 0.14, phase: Math.PI + 0.44, amp: 0.8, delay: 0.11 },
];

function compose(fx: Fx<P>, calm: boolean): void {
  const p = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const S = p.size * k;
  const rate = p.gallop * (calm ? 0.5 : 1);
  const drive = calm ? 0.36 : 1;
  const stride = p.stride * (calm ? 0.55 : 1);
  const seedPhase = fx.rand.range(0, TAU);
  const tailSeed = fx.rand.range(0, TAU);

  const gal = (t: number): number => smooth((t - 0.42) / 0.2) * (1 - smooth((t - 1.86) / 0.26)) * drive;
  const spin = (t: number): number => TAU * rate * Math.min(1.46, Math.max(0, t - 0.45)) + seedPhase;
  const bob = (t: number): number => gal(t) * Math.sin(2 * spin(t) + 0.55);
  const surge = (t: number): number => gal(t) * Math.sin(spin(t) + 0.35);
  const grow = (t: number, delay: number): number => ease.outCubic(clamp01((t - delay) / 0.36));
  const erode = (t: number, delay: number): number => clamp01((t - (1.92 + delay * 0.45)) / 0.42);

  // ---- 1. The striped meadow floor lying under the horse: scrolling bands, shadow and dust smudge.
  const fieldScale = p.meadow;
  const halfW = 1.85 * S * fieldScale;
  const halfD = 1.05 * S * fieldScale;
  const scroll = (u: number): number => -rate * 0.55 * Math.max(0, u * DURATION - 0.3);
  fx.shape(grassMeadow, {
    name: 'meadow', space: 'ground', pos: [0, 0.02 * S], size: [halfW, halfD],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    alpha: (u: number) => {
      const t = u * DURATION;
      return smooth(t / 0.16) * (1 - smooth((t - 1.84) / 0.52));
    },
    p: {
      stripes: p.stripes,
      scroll,
      shadow: (u: number) => 0.92 * grow(u * DURATION, 0.1),
      surge: (u: number) => 0.17 * surge(u * DURATION),
      dust: (u: number) => 0.26 + 0.62 * smooth((u * DURATION - 0.3) / 0.5),
    },
  });

  // ---- 2. One grass blade as a real 3D solid (cone) standing in the scene at depth, with its lean animated.
  const blade = (
    x: number, y: number, away: number, len: number, aim: (t: number) => number, startAim: number, delay: number,
    color: Role, color2: Role, color3: Role,
  ): void => {
    const tilt = (u: number): number => {
      const t = u * DURATION;
      return lerp(startAim, aim(t), grow(t, delay));
    };
    const size = (u: number): number => len * S * (0.48 + 0.52 * grow(u * DURATION, delay));
    fx.mesh({
      name: 'horse', geometry: 'spikes', count: 1, variation: 0, radius: 0,
      pos: [x * S, away * S, y * S], size, tilt, rot: 0,
      color, color2, color3, rim: 0.46, emissive: 0.2,
      erode: (u: number) => erode(u * DURATION, delay),
      fallback: {
        shape: grassBlade,
        spec: {
          pos: (u: number): Vec2 => {
            const a = tilt(u), l = size(u);
            return [x * S + Math.sin(a) * l * 0.5, y * S + Math.cos(a) * l * 0.5];
          },
          size: [(u: number) => 0.21 * size(u), (u: number) => 0.5 * size(u)],
          rot: (u: number) => -tilt(u),
          color, color2, color3, glow: 0.2,
          alpha: (u: number) => 1 - erode(u * DURATION, delay),
        },
      },
    });
  };

  // ---- 3. Torso: a row of tall grass bands (rings of upright blades) whose tops carry the horse's back line.
  for (const [i, c] of CLUMPS.entries()) {
    const count = Math.max(4, Math.round((c.count * p.stripes) / 10));
    const form = (u: number): number => grow(u * DURATION, c.delay);
    const size = (u: number): number => c.len * S * (0.48 + 0.52 * form(u)) * (1 + 0.055 * bob(u * DURATION));
    const tilt = (u: number): number => lerp(c.tilt + 0.7, c.tilt, form(u)) + 0.06 * bob(u * DURATION);
    const radius = (u: number): number => c.ring * S * (1.8 - 0.8 * form(u)) * (1 + 0.04 * bob(u * DURATION));
    fx.mesh({
      name: 'horse', geometry: 'spikes', count, variation: 0.22,
      pos: [c.x * S, c.away * S, c.base * S], size, tilt, radius,
      rot: (u: number) => i * 1.3 + 0.04 * surge(u * DURATION),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.42, emissive: 0.16,
      erode: (u: number) => erode(u * DURATION, c.delay),
      fallback: {
        shape: grassBlade,
        spec: {
          pos: [c.x * S, (c.base + c.len * 0.5) * S],
          size: [(u: number) => 0.4 * size(u), (u: number) => 0.5 * size(u)],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.16,
          alpha: (u: number) => 1 - erode(u * DURATION, c.delay),
        },
      },
    });
  }

  // ---- 4. Tail, neck, head and mane: single blades that rise out of the field and lean into the horse's line.
  const neckAim = (t: number): number => 0.62 + 0.055 * gal(t) * Math.sin(spin(t) - 0.4);
  const neck2Aim = (t: number): number => 0.7 + 0.05 * gal(t) * Math.sin(spin(t) - 0.35);
  const headAim = (t: number): number => 1.84 + 0.1 * gal(t) * Math.sin(spin(t) - 0.7);
  const tailAim = (t: number): number =>
    -2.15 + 0.2 * gal(t) * Math.sin(2 * spin(t) + 1 + tailSeed) + 0.1 * gal(t) * Math.sin(spin(t) + 0.4);
  const maneAim = (t: number): number =>
    -2.36 + 0.16 * gal(t) * Math.sin(2 * spin(t) + 0.3 + tailSeed) + 0.08 * gal(t) * Math.sin(spin(t));
  blade(-0.98, 1.54, 0.02, 1.14, tailAim, -0.35, 0.03, 'accent', 'secondary', 'core');
  blade(0.44, 1.14, -0.02, 1.12, neckAim, 0.08, 0.1, 'primary', 'secondary', 'core');
  blade(0.56, 1.34, 0.01, 0.86, neck2Aim, 0.18, 0.11, 'primary', 'secondary', 'core');
  blade(1.06, 2.0, -0.03, 0.76, headAim, 0.4, 0.13, 'primary', 'secondary', 'core');
  blade(1.02, 2.0, -0.04, 0.86, maneAim, -0.45, 0.16, 'accent', 'secondary', 'core');

  // ---- 5. Four legs: grass blades rooted at the shoulders and hips, swinging like pendulums in the gallop.
  const startLeg = Math.PI - 1;
  for (const leg of LEGS) {
    const aim = (t: number): number =>
      Math.PI - leg.rest - leg.amp * stride * gal(t) * Math.sin(spin(t) + leg.phase);
    blade(leg.x, leg.y, leg.away, leg.len, aim, startLeg, leg.delay, 'secondary', 'primary', 'accent');
  }

  // ---- 6. Clippings kicked backwards by the hooves, thrown through the air in 3D.
  const clipCount = Math.max(4, Math.round(p.clippings * fx.intensity));
  fx.field({
    name: 'clippings', sprite: 'shard', at: 0.44, emit: 1.34,
    count: clipCount, life: [0.32, 0.58],
    from3d: { shape: 'box', at: [-0.28 * S, 0.4 * S, 0], w: 1.9 * S, h: 0.42 * S, d: 0.62 * S },
    dir: Math.PI - 0.34, spread: 0.85,
    speed: [(calm ? 0.7 : 1.1) * S, (calm ? 1.6 : 2.6) * S], gravity: 5.2 * S, drag: 1.2,
    tilt: 0.46, dragZ: 2,
    size: [0.05 * S, 0.1 * S], aspect: [2, 3.4], rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.15, 1], [0.7, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.72, 0.9], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.42,
  });

  // ---- 7. Low hoof dust rolling back behind the run, carried through depth.
  const dustCount = Math.max(2, Math.round(p.dust * fx.intensity));
  fx.field({
    name: 'dust', sprite: 'puff', at: 0.46, emit: 1.3,
    count: dustCount, life: [0.4, 0.66],
    from3d: { shape: 'box', at: [-0.68 * S, 0.17 * S, 0], w: 1.3 * S, h: 0.2 * S, d: 0.66 * S },
    dir: Math.PI - 0.16, spread: 0.55,
    speed: [(calm ? 0.3 : 0.55) * S, (calm ? 0.8 : 1.55) * S], gravity: -0.22 * S, drag: 1.8,
    tilt: 0.4, dragZ: 2.4,
    size: [0.13 * S, 0.26 * S],
    sizeOver: keys([0, 0.5], [0.22, 1], [1, 1.8]),
    alphaOver: keys([0, 0], [0.14, 0.68], [0.68, 0.42], [1, 0]),
    color: ['secondary', 'primary', 'accent'], glow: 0.14,
  });

  // ---- 8. A soft light on the meadow around the formed horse.
  fx.light({
    name: 'horse', at: 0.15, dur: 2.1, color: 'accent', radius: 2.2 * S, pos: [-0.1 * S, 1.05 * S],
    intensity: keys([0, 0], [0.2, 0.55], [0.62, 0.42], [1, 0]),
  });

  fx.feel({ shake: 0.06 * drive });
  fx.sound('wind', { at: 0.04, volume: 0.3, pitch: 1.12 });
  fx.sound('whoosh', { at: 0.4, volume: 0.42, pitch: 1.05 });
  fx.sound('step', { at: 0.62, volume: 0.2, pitch: 0.74 });
  fx.sound('step', { at: 0.98, volume: 0.2, pitch: 0.78 });
  fx.sound('step', { at: 1.34, volume: 0.2, pitch: 0.74 });
  fx.sound('step', { at: 1.7, volume: 0.18, pitch: 0.7 });
  fx.sound('wind', { at: 1.9, volume: 0.22, pitch: 0.9 });
}

export default defineEffect({
  id: 'nature.grass-stripe-horse',
  title: 'Grass-stripe running horse',
  category: 'nature',
  use: 'Place on a meadow floor to raise a galloping horse out of tall grass stripes: the bands assemble, run and settle back into the field.',
  find: {
    en: ['grass stripes form running horse', 'grass bands assemble into galloping horse', 'tall grass horse silhouette', 'meadow stripes running horse', 'grass sculpture galloping horse'],
    zh: ['草条汇成奔马', '草地条纹奔跑的马', '草丛组成的马', '草带奔马剪影', '草条纹奔马'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: DURATION,
  extent: 1.95, extentMax: 2.5, center: [0, 0.5],
  kind: 'figure', objects: [],
  params: {
    stripes: { default: 10, min: 6, max: 16, about: 'Number of tall grass stripes, in the meadow and in each clump of the horse.' },
    size: { default: 1, min: 0.82, max: 1.18, about: 'Overall scale of the grass horse and its meadow.' },
    gallop: { default: 2.2, min: 1.2, max: 3.4, about: 'Gallop strides per second while the horse runs.' },
    stride: { default: 0.95, min: 0.55, max: 1.25, about: 'How far the grass legs reach on each stride.' },
    clippings: { default: 85, min: 10, max: 160, about: 'Grass clippings kicked up over the run.' },
    dust: { default: 22, min: 4, max: 48, about: 'Dust puffs raised behind the hooves.' },
    meadow: { default: 1, min: 0.62, max: 1.22, about: 'Size of the striped meadow patch around the horse.' },
  },
  variants: {
    pony: {
      about: 'A small, quick pony of short sparse stripes that flicks a cloud of clippings behind.',
      params: { size: 0.85, gallop: 3.1, stride: 1.12, stripes: 7, clippings: 100, dust: 8 },
    },
    mustang: {
      about: 'A tall, thick-coated horse of dense tall stripes tearing heavy grass and dust from the lane.',
      params: { size: 1.16, gallop: 1.75, stride: 1.2, stripes: 15, clippings: 150, dust: 42, meadow: 1.16 },
    },
    harvest: {
      about: 'A golden harvest stallion streaming over sun-browned field stripes.',
      colors: ['#f0b03a', '#8a5a1c', '#ffe27a', '#fff6cf'],
      params: { stripes: 12, gallop: 2.5, size: 1.06 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
