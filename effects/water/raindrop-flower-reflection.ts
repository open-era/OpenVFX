import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { pondBlossom, pondReflection, pondRipple, pondWater, rainDrop } from '../../shapes/raindrop-flower-reflection.ts';

const DURATION = 2.6;
const HIT = 0.5; // seconds until the raindrop meets the pond
const WL = 0.50; // ground position of the waterline under the flower
const FLX = -0.24; // flower base x, just behind the impact
const DROP_X = 0.55; // drop starts to the right of the impact
const RIPPLE_SPEED = 1.22;
const TAU = Math.PI * 2;

type Params = 'pond' | 'height' | 'bloom' | 'petals' | 'bend' | 'depth' | 'dropSize' | 'spray';

/** Shared builder for the full play and its calmer reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { pond, height, bloom, petals, bend, depth, dropSize, spray } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = calm ? 0.5 : 1;
  const R = pond * k;
  const Dy = R * 0.78;
  const qcy = WL - 0.30 * Dy;
  const H = height * k;
  const B = bloom * k;
  const N = Math.max(3, Math.round(petals));
  const phase = fx.rand.range(0, TAU);
  const turn0 = fx.rand.range(-0.22, 0.22);
  const dropLean = fx.rand.range(0.86, 1.14);
  const speed = RIPPLE_SPEED * (calm ? 0.75 : 1);

  const swayAt = (t: number): number => {
    const kick = t > HIT ? 0.10 * soft * k * Math.exp(-2.6 * (t - HIT)) * Math.sin(11.0 * (t - HIT)) : 0;
    const breeze = 0.042 * soft * k * Math.sin(t * 2.1 + phase + 0.4);
    return breeze + kick;
  };
  const turnAt = (t: number): number => {
    const kick = t > HIT ? 0.42 * soft * Math.exp(-2.4 * (t - HIT)) * Math.sin(9.0 * (t - HIT)) : 0;
    return turn0 + 0.26 * soft * Math.sin(t * 1.5 + phase) + kick;
  };
  const winks = (t: number): number => 0.012 * soft * k * Math.sin(t * 2.0 + phase);

  // Bounds shared by the pond, its reflection and the ripple rings. World x/y of a uv point are
  // (uv.x * R, uv.y * Dy) measured from the quad's centre, which sits at ground y = qcy.
  const shared = {
    wide: R, tall: Dy, cx: 0, cy: -qcy, speed,
  };

  const fadeOut = keys([0, 0], [0.055, 1], [0.84, 1], [0.97, 0], [1, 0]);

  // 1. The pond surface lies flat on the ground; its waterline and reflection are part of that plane.
  fx.shape(pondWater, {
    name: 'pond', space: 'ground', dur: DURATION, pos: [0, qcy, 0], size: [R, Dy],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12, alpha: fadeOut,
    p: {
      ...shared, time: (u: number) => Math.max(0, u * DURATION - HIT), motion: calm ? 0.35 : 1,
    },
  });

  // 2. The flower's inverted image in the water, bent and sliced by the rings from the impact.
  fx.shape(pondReflection, {
    name: 'reflection', space: 'ground', dur: DURATION, pos: [0, qcy, 0.004], size: [R, Dy],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.24, alpha: fadeOut,
    p: {
      ...shared, depth,
      bend: bend * k * soft,
      flowerX: FLX,
      flowerH: H,
      bloomR: B,
      petals: N,
      time: (u: number) => Math.max(0, u * DURATION - HIT),
      turn: (u: number) => turnAt(u * DURATION),
      sway: (u: number) => swayAt(u * DURATION),
    },
  });

  // 3. Bright ripple crests spreading from the impact, drawn on the same water plane.
  fx.shape(pondRipple, {
    name: 'ripple', space: 'ground', at: HIT, dur: DURATION - HIT, pos: [0, qcy, 0.008], size: [R, Dy],
    color: 'accent', color2: 'primary', color3: 'core', glow: 0.55,
    alpha: keys([0, 0], [0.07, 1], [0.82, 1], [0.97, 0], [1, 0]),
    p: {
      ...shared, rings: 3, width: 0.034,
      time: (u: number) => u * (DURATION - HIT),
    },
  });

  // 4. The upright flower above the waterline: stem, two leaves and the open blossom, standing in space.
  const stemAt = (s: number, u: number): [number, number, number] => {
    const t = u * DURATION;
    const sw = swayAt(t);
    const x = FLX + sw * Math.pow(s, 2) + 0.012 * Math.sin(t * 1.7 + phase + s * 2.0) * s;
    const y = WL + H * s;
    const z = 0.02 + 0.035 * Math.sin(Math.PI * s) + 0.02 * s;
    return [x, y, z];
  };
  fx.ribbon({
    name: 'flower', dur: DURATION, segments: 12, path: stemAt,
    width: 0.10 * k, taper: s => 0.62 + 0.38 * (1 - s),
    color: ['secondary', 'primary', 'accent'], glow: 0.1, alpha: fadeOut,
  });

  const leafAt = (side: number, node: number, length: number) => (s: number, u: number): [number, number, number] => {
    const t = u * DURATION;
    const sw = swayAt(t);
    const bx = FLX + sw * Math.pow(node, 2);
    const by = WL + H * node;
    const flutter = 0.018 * k * Math.sin(t * 2.6 + phase + node * 5.0) * s;
    const x = bx + side * length * s * (0.94 - 0.08 * s) + flutter;
    const y = by + length * (0.52 * s - 0.40 * s * s);
    const z = 0.03 + side * 0.06 * s + 0.05 * Math.sin(Math.PI * s);
    return [x, y, z];
  };
  const leafLen = 0.42 * H + 0.45 * B;
  for (const [side, node, stretch] of [[-1, 0.38, 1.0], [1, 0.48, 0.86]] as const) {
    fx.ribbon({
      name: 'flower', dur: DURATION, segments: 12, path: leafAt(side, node, leafLen * stretch),
      width: leafLen * stretch * 0.32, taper: s => Math.pow(Math.sin(Math.PI * s), 1.0),
      color: ['secondary', 'primary', 'accent'], glow: 0.1, alpha: fadeOut,
    });
  }

  fx.shape(pondBlossom, {
    name: 'flower', dur: DURATION, facing: 'upright',
    pos: (u: number) => {
      const t = u * DURATION;
      return [FLX + swayAt(t), WL + H + 0.04 + winks(t), 0.045];
    },
    size: B * 1.22, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12, alpha: fadeOut,
    p: { petals: N, reach: 0.86, turn: (u: number) => turnAt(u * DURATION) },
  });

  // 5. The raindrop falls in an arc of space from above the pond to the impact point, with its streak behind it.
  const dropStart = WL + H + 0.62;
  const fall = (t: number): number => Math.min(1, Math.max(0, t / HIT));
  const dropAt = (t: number): [number, number, number] => {
    const q = fall(t);
    const qx = Math.pow(q, 1.35);
    const qy = Math.pow(q, 1.9);
    return [DROP_X * dropLean * (1 - qx), dropStart * (1 - qy) + 0.02, 0.42 * (1 - qx)];
  };
  const dropHalf = (t: number): number => {
    if (t > HIT + 0.02) return 0;
    const q = fall(t);
    const squeeze = t > HIT ? Math.max(0, 1 - (t - HIT) / 0.02) : 1;
    return dropSize * k * (0.55 + 0.45 * q) * squeeze;
  };
  fx.shape(rainDrop, {
    name: 'drop', dur: DURATION, facing: 'upright',
    pos: (u: number) => dropAt(u * DURATION),
    size: [(u: number) => dropHalf(u * DURATION), (u: number) => dropHalf(u * DURATION) * 1.32],
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.55,
    alpha: keys([0, 0], [0.04, 1], [0.9, 1], [1, 0]),
    p: { stretch: 1 },
  });
  fx.ribbon({
    name: 'drop', dur: DURATION, segments: 8,
    path: (s: number, u: number): [number, number, number] => {
      const head = dropAt(u * DURATION);
      const len = 0.46 * k * (0.45 + 0.55 * fall(u * DURATION));
      return [head[0] + 0.03 * Math.sin((1 - s) * 1.4), head[1] + (1 - s) * len, head[2] + 0.02 * s];
    },
    width: 0.07 * k, taper: s => Math.pow(s, 1.4),
    color: ['secondary', 'primary', 'core'], glow: 0.45,
    alpha: keys([0, 0], [0.04, 1], [0.16, 1], [0.2, 0], [1, 0]),
  });

  // 6. A crown of droplets kicked up from the water at the impact point, spread through space with from3d.
  fx.field({
    name: 'spray', sprite: 'mote', at: HIT,
    count: Math.max(1, Math.round(spray * fx.intensity * (calm ? 0.6 : 1))),
    life: [0.4, 0.76],
    from3d: { shape: 'sphere', r: 0.06 * k, at: [0, 0.03, 0] },
    dir: Math.PI / 2, spread: 0.95, tilt: 0.2,
    speed: [1.0 * k, 2.3 * k], gravity: 4.6, drag: 0.5,
    size: [dropSize * 0.28 * k, dropSize * 0.58 * k],
    sizeOver: keys([0, 0.35], [0.12, 1], [0.7, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.8,
    close: { size: (u: number) => Math.max(0, 1 - 3 * u) },
  });

  fx.sound('drip', { at: HIT, volume: 0.75, pitch: 1.15 });
  fx.sound('splash', { at: HIT, volume: 0.35, pitch: 1.05 });
}

export default defineEffect({
  id: 'water.raindrop-flower-reflection',
  title: 'Raindrop bends a flower reflection',
  category: 'water',
  use: 'Place on a pond surface with a blossom at the far bank when a raindrop lands and its rings bend and break the flower reflection.',
  find: {
    en: [
      'raindrop distorts flower reflection',
      'rain drop bends blossom reflection in pond',
      'flower mirrored in rippling pond',
      'drop landing warps flower reflection',
      'rain ripple across water lily reflection',
    ],
    zh: ['雨滴扭曲花朵倒影', '雨滴打乱水面花影', '池塘涟漪中的花朵倒影', '落雨波纹扭曲镜中花'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.84],
  extent: 1.98,
  extentMax: 2.3,
  kind: 'reflect',
  objects: ['flower'],
  elemental: true,
  params: {
    pond: { default: 1.7, min: 1.3, max: 2.0, about: 'Half-width of the pond surface in units.' },
    height: { default: 1.5, min: 1.12, max: 1.72, about: 'Height of the flower stem above the waterline.' },
    bloom: { default: 0.58, min: 0.4, max: 0.64, about: 'Radius of the open blossom and its reflection.' },
    petals: { default: 6, min: 5, max: 8, about: 'Number of petals around the blossom.' },
    bend: { default: 0.17, min: 0.08, max: 0.22, about: 'How far the ripple bends the flower reflection sideways.' },
    depth: { default: 0.7, min: 0.52, max: 0.76, about: 'Length of the mirrored flower relative to the upright one.' },
    dropSize: { default: 0.13, min: 0.09, max: 0.17, about: 'Half-width of the falling raindrop and its splash.' },
    spray: { default: 18, min: 6, max: 28, about: 'Number of splash droplets kicked up by the impact.' },
  },
  variants: {
    stillMirror: {
      about: 'A heavy bead falls into a glassy pond where the mirrored flower barely stirs.',
      colors: ['#8fd7d0', '#2f5f7a', '#bff2ff', '#fff8e6'],
      speed: 0.72,
      params: { bend: 0.08, depth: 0.76, pond: 1.95, height: 1.35, petals: 7, spray: 8, dropSize: 0.16 },
    },
    splashStorm: {
      about: 'A fat drop smacks a compact pond and throws a wide crown of spray across the warped blossom.',
      colors: ['#ff9b4a', '#7a3560', '#ffd56e', '#fff4dc'],
      speed: 1.35,
      params: { pond: 1.35, bend: 0.22, height: 1.14, bloom: 0.44, petals: 5, dropSize: 0.17, spray: 28, depth: 0.52 },
    },
    twinBloom: {
      about: 'A tall pale blossom with eight petals stands over deep ripples in a wide turquoise pond.',
      colors: ['#9c8cff', '#3a2f8c', '#7df2ff', '#f6fbff'],
      speed: 0.9,
      params: { pond: 2.0, height: 1.7, bloom: 0.63, petals: 8, depth: 0.75, bend: 0.19, dropSize: 0.095, spray: 12 },
    },
    violetDusk: {
      about: 'A violet blossom sways in a sleepy pond as a slim drop drops into the last pink light.',
      colors: ['#c08bff', '#4a2a78', '#ff9ac1', '#fff0fb'],
      speed: 0.78,
      params: { pond: 1.85, height: 1.58, bloom: 0.55, depth: 0.62, bend: 0.11, spray: 20, dropSize: 0.10, petals: 6 },
    },
  },
  build(fx) { compose(fx, false); },
  reduced(fx) { compose(fx, true); },
});
