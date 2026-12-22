import { defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { cushionSun, seatSpill } from '../../shapes/cushion-light.ts';

type Params = 'cushions' | 'size' | 'plump' | 'rim' | 'pulse' | 'sun' | 'halo' | 'spill' | 'motes';

// Three seconds: whole steps in toon (45 at 15 fps) and pixel (36 at 12 fps), so the loop never stutters.
const DUR = 3;
const RELEASE = 0.55;

/** Shrinks standing layers cleanly to nothing inside the release, so flat themes leave no ghost. */
function closeShut(e: number): number {
  return e >= 0.72 ? 0 : 1 - ease.in(e / 0.72);
}

/** A cushion slot in world space: right, depth behind the front plane, yaw around the vertical, half-width. */
type Slot = { x: number; size: number; yaw: number; back: number };
// Listed far to near so flat hosts, that keep layer order, stack nearer cushions over farther ones.
const SLOTS: readonly Slot[] = [
  { x: 0.42, size: 0.55, yaw: -0.30, back: 0.30 },
  { x: -0.46, size: 0.60, yaw: 0.20, back: 0.02 },
  { x: 0.60, size: 0.43, yaw: 0.42, back: -0.18 },
  { x: -0.74, size: 0.48, yaw: -0.16, back: 0.36 },
];

// A plump squircle outline for one cushion: the extrude makes a solid the sun can rim in three dimensions.
const N = 26;
const HX = 1.0;
const HY = 0.88;
const EXPO = 3.0;
const OUTLINE: readonly Vec2[] = Array.from({ length: N }, (_, i) => {
  const t = (TAU * i) / N;
  const c = Math.cos(t), s = Math.sin(t);
  return [HX * Math.sign(c) * Math.abs(c) ** (2 / EXPO), HY * Math.sign(s) * Math.abs(s) ** (2 / EXPO)];
});

/** One shared builder for the full play and the calm reduced-motion edition. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { cushions, size, plump, rim, pulse, sun, halo, spill, motes } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const motion = calm ? 0.35 : 1;

  const count = Math.max(2, Math.min(4, Math.round(cushions)));
  const sizeK = size * k;
  const phase = fx.rand.range(0, 1);
  const close = { size: closeShut };

  // The low sun sits off the left edge; raising it slides the rim light up over the cushion tops.
  const sunAngle = 0.32 + 0.92 * sun;
  const dirX = -Math.cos(sunAngle), dirY = Math.sin(sunAngle);

  const depth = 0.52 * plump;
  const geometry = { kind: 'extrude' as const, outline: OUTLINE, depth, bevel: depth * 0.42 };

  // Each cushion warms in turn, so the rim light travels along the row instead of pulsing faces together.
  const beat = (i: number, u: number): number => {
    const c = 0.5 + 0.5 * Math.cos(TAU * (u - phase - i * 0.15));
    return pulse * (calm ? 0.4 : 1) * Math.pow(c, 1.6);
  };

  // ---- 1. Warm sun halo behind the cushions, and a soft light that reaches the lit floor in 3D hosts.
  const haloR = (0.5 + 0.34 * halo) * k;
  fx.shape(cushionSun, {
    name: 'sun', dur: DUR, pos: [-0.46 * k, 0.9 * k, -0.72 * k],
    size: [haloR * 1.06, haloR],
    color: 'accent', color2: 'gold',
    alpha: soft ? (u) => 0.68 + 0.16 * Math.sin(TAU * (u - phase)) : 1,
    glow: soft ? 0.5 : 0.08,
    p: { radius: 0.94, power: 1.9, core: 0.6 },
    close,
  });
  fx.light({
    name: 'sun', pos: [-0.62 * k, 0.92 * k], color: 'gold',
    radius: (2.1 + 0.6 * halo) * k,
    intensity: (u) => (0.3 + 0.25 * halo) * (0.86 + 0.14 * Math.cos(TAU * (u - phase))),
    close: { alpha: keys([0, 1], [0.78, 0], [1, 0]) },
  });

  // ---- 2. Warm light spilled across the seat under the cushions, lying on the floor plane.
  const spillW = (0.86 + 0.46 * spill) * k;
  const spillD = (0.34 + 0.24 * spill) * k;
  fx.shape(seatSpill, {
    name: 'spill', space: 'ground', dur: DUR, pos: [0.02, 0.02, 0.02],
    size: [spillW, spillD],
    color: 'accent', color2: 'gold',
    alpha: soft ? (u) => 0.64 + 0.16 * Math.cos(TAU * (u - phase)) : 1,
    glow: soft ? 0.42 : 0.05,
    p: { radius: 0.9, power: 1.8, core: 0.62 },
    close,
  });

  // ---- 3. The cushions (objects) and the warm rim light catching their edges.
  for (let i = 0; i < count; i++) {
    const slot = SLOTS[i]!;
    const s = slot.size * sizeK;
    const cy = HY * s;
    const cx = slot.x + fx.rand.range(-0.03, 0.03);
    const yaw = slot.yaw + fx.rand.range(-0.07, 0.07);
    // Warm rim light: a slightly larger glowing cushion shell set just behind and shifted toward the sun,
    // so only a warm band shows along the sunlit edges, and it turns with the cushion in three dimensions.
    const offset = 0.04 + 0.066 * rim;
    const swell = 0.032 + 0.038 * rim;
    fx.mesh({
      name: 'rim', dur: DUR, variation: 0,
      pos: (u) => {
        const reach = s * (offset + 0.038 * beat(i, u));
        return [cx + dirX * reach, slot.back + 0.085 * s, cy + dirY * reach];
      },
      rot: yaw,
      size: (u) => s * (1 + swell + 0.014 * beat(i, u)),
      geometry,
      color: 'gold', color2: 'accent', color3: 'core',
      rim: 1.35 + 0.45 * rim,
      emissive: 0.24,
      fallback: 'none',
      close,
    });
    // The cushion itself: a plump fabric solid, shaded deep to lit, with warm light on its bevels.
    fx.mesh({
      name: 'cushions', dur: DUR, variation: 0,
      pos: [cx, slot.back, cy],
      rot: yaw,
      size: s,
      geometry,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.8 + 0.7 * rim,
      emissive: 0.04,
      fallback: 'none',
      close,
    });
  }

  // ---- 4. Warm dust motes drifting through the light, spread through the space around the cushions.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: (motes * n) / 1.0,
    life: [0.5, 1.0],
    from3d: { shape: 'box', at: [0.02, 0.68 * k, 0], w: 1.72 * k, h: 1.18 * k, d: 1.15 * k },
    speed: [0.03 * k, 0.15 * k],
    gravity: -0.12 * k,
    drag: 0.9, dragZ: 1.05,
    flow: { strength: 0.14 * motion, scale: 0.8, scroll: 0.7, z: 0.3 },
    size: [0.026 * k, 0.058 * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    alphaOver: (u) => Math.sin(Math.PI * u),
    color: ['core', 'gold', 'accent'],
    glow: 0.85,
    close: { size: keys([0, 1], [0.35, 1], [0.72, 0], [1, 0]) },
  });

  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 0.88 });
}

export default defineEffect({
  id: 'light.warm-rim-light-on-cushions',
  title: 'Warm rim light on cushions',
  category: 'light',
  use: 'Place over a row of plump cushions on a sofa or bench when low warm light catches their edges and top seams.',
  find: {
    en: [
      'warm rim light on cushions',
      'warm edge light on sofa cushions',
      'sunlit cushion rims',
      'backlit throw pillows',
      'golden light along cushion edges',
    ],
    zh: ['靠垫暖色轮廓光', '沙发垫暖色边缘光', '抱枕逆光金边', '靠垫边缘暖光', '夕阳下的坐垫金边'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: DUR,
  release: RELEASE,
  extent: 1.36,
  extentMax: 1.72,
  center: [0, 0.62],
  kind: 'rim',
  objects: ['cushions'],
  params: {
    cushions: { default: 3, min: 2, max: 4, about: 'Number of plump cushions lined up on the seat.' },
    size: { default: 1, min: 0.78, max: 1.24, about: 'Scale of the cushions and the light around them.' },
    plump: { default: 1, min: 0.55, max: 1.3, about: 'How thick and rounded the cushions are.' },
    rim: { default: 1, min: 0.4, max: 1.6, about: 'Thickness and brightness of the warm rim light along the cushion edges.' },
    pulse: { default: 0.55, min: 0, max: 1, about: 'How deeply the rim light breathes over each cycle; 0 keeps it steady.' },
    sun: { default: 0.6, min: 0.15, max: 1, about: 'Height of the low sun, sliding the rim from the left edges up over the tops.' },
    halo: { default: 0.8, min: 0.3, max: 1.25, about: 'Size and strength of the warm halo behind the cushions.' },
    spill: { default: 1, min: 0.5, max: 1.5, about: 'Spread of warm light spilled across the seat under the cushions.' },
    motes: { default: 36, min: 12, max: 70, about: 'Dust motes drifting through the warm light per second.' },
  },
  variants: {
    goldenHour: {
      about: 'A broad amber sunset floods the cushions, spilling wide warm light and many slow dust motes.',
      colors: ['#ffb24d', '#7a4424', '#ffe0a0', '#fff7e0'],
      params: { rim: 1.3, pulse: 0.75, sun: 0.3, halo: 1.1, spill: 1.35, motes: 58 },
    },
    moonlit: {
      about: 'Cool silver-blue light picks out thin rims on sleek cushions under a high moon.',
      colors: ['#9bc7ea', '#2f3d5c', '#d3e9ff', '#ffffff'],
      params: { rim: 0.85, pulse: 0.35, sun: 0.85, halo: 0.65, spill: 0.8, plump: 0.85, motes: 14 },
    },
    bare: {
      about: 'Only the warm rim light, sun halo, spilled light and motes draw, ready to play over a game\'s own cushions.',
      objects: false,
      params: { rim: 1.25, pulse: 0.7, motes: 48 },
    },
    velvet: {
      about: 'Two large velvet cushions sit close together catching a rich deep rim in slow broad waves.',
      colors: ['#e2604f', '#5e2236', '#ffb56b', '#ffe9cc'],
      params: { cushions: 2, size: 1.14, plump: 1.25, rim: 1.45, pulse: 0.8, spill: 1.2 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
