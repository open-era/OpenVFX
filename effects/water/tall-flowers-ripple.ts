import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { flowerBloom, rippleCrests } from '../../shapes/tall-flowers-ripple.ts';

const PERIOD = 4;
const RELEASE = 0.72;
/** How flat the water ellipse lies on the ground plane (a side or three-quarter view foreshortens it). */
const RATIO = 0.42;
/** Outer reach of the ripple rings as a share of the water quad's half-width. */
const EDGE_UV = 0.94;

type Params =
  | 'count'
  | 'spread'
  | 'height'
  | 'bloom'
  | 'petals'
  | 'turns'
  | 'swivel'
  | 'bend'
  | 'reach'
  | 'crests'
  | 'rippleWidth'
  | 'droplets'
  | 'pollen';

/** Shared builder for the full looping play and its calmer reduced-motion version. */
function compose(fx: Fx<Params>, calm: boolean): void {
  const { count, spread, height, bloom, petals, turns, swivel, bend, reach, crests, rippleWidth, droplets, pollen } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.round(count));
  const C = Math.max(1, Math.round(crests));
  const spins = Math.max(0, Math.round(turns));
  const R = reach * k; // half-width of the water patch in units
  const soft = calm ? 0.45 : 1;

  // Age of a ripple ring when it reaches the radial uv distance `d` on the water quad.
  const arrivalAge = (d: number): number => {
    const q = clamp01((d - 0.055) / (EDGE_UV - 0.055));
    return 1 - Math.pow(1 - q, 1 / 1.7);
  };

  // 1. Water ripples: concentric crests expanding across the ground plane in 3D (flat on the water in a floor view),
  //    with the 2D view as their projection.
  fx.shape(rippleCrests, {
    name: 'ripples', space: 'ground', dur: PERIOD,
    size: [R, R * RATIO], rot: fx.rand.range(-0.045, 0.045),
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.26,
    p: { phase: u => u * TAU, reach: EDGE_UV, width: rippleWidth, rings: C, wobble: 0.014, gleam: 1 },
    close: { size: keys([0, 1], [0.36, 0]) },
  });

  // 2. Tall flowers rooted on the water line, drawn far to near.
  const berths: { x: number; y: number; weight: number; seed: number }[] = [];
  for (let i = 0; i < n; i++) {
    const lane = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const r4 = fx.rand.next();
    const x = (lane * 0.82 + (r4 - 0.5) * 0.16) * spread * k;
    const y = (r1 - 0.5) * 0.12;
    berths.push({ x, y, weight: 1.06 - r2 * 0.14 - y * 0.6, seed: r3 });
  }
  berths.sort((a, b) => b.y - a.y);

  for (const b of berths) {
    const { x: bx, y: by, weight } = b;
    const h = height * k * weight * (0.92 + 0.14 * b.seed);
    const outward = bx >= 0 ? 1 : -1;
    const phase = fx.rand.range(0, TAU);
    const phase2 = fx.rand.range(0, TAU);
    const lean = (bx / Math.max(spread * k, 0.001)) * 0.07 + fx.rand.range(-0.05, 0.05);
    const yaw0 = fx.rand.range(0, TAU);
    const bPhase = fx.rand.range(0, TAU);
    const arrive = arrivalAge(Math.abs(bx) / R);
    const hit = (u: number): number => Math.pow(Math.max(0, Math.cos(TAU * C * (u - arrive))), 2) * soft;
    const yaw = (u: number): number => yaw0 + TAU * spins * u + swivel * Math.sin(TAU * C * (u - arrive)) * soft;
    const stemAt = (s: number, u: number): Vec2 => {
      const p = hit(u);
      const yw = yaw(u);
      const bow = outward * bend * k * p;
      const sway = 0.035 * k * Math.sin(TAU * u + phase) * (calm ? 0.5 : 1);
      const twist = 0.06 * k * Math.sin(yw + phase) * (calm ? 0.5 : 1);
      const arc = 0.05 * k * Math.sin(Math.PI * s) * Math.sin(phase) * (calm ? 0.5 : 1);
      const dx = h * lean * s * s + arc * s + (bow + twist + sway) * Math.pow(s, 1.75);
      const relay = (bow + twist + sway) / Math.max(h, 0.01);
      const dy = h * s * (1 - 0.14 * Math.pow((lean + relay) * s, 2));
      return [bx + dx, by + dy];
    };
    const stemW = 0.115 * k * weight;
    fx.ribbon({
      name: 'stems', dur: PERIOD, segments: 12, path: stemAt, taper: s => 1.08 - 0.34 * s,
      width: stemW, color: ['secondary', 'primary', 'accent'], glow: 0.07,
      close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.34, 0]) },
    });

    // A matched pair of leaves from one node, meeting in a pinched band.
    const nodeS = 0.4 + 0.16 * fx.rand.next();
    const leafLen = h * 0.3 * fx.rand.range(0.88, 1.12);
    const leafSide = fx.rand.sign();
    fx.ribbon({
      name: 'leaves', dur: PERIOD, segments: 14,
      width: 0.46 * leafLen, taper: s => Math.abs(Math.sin(TAU * s)) ** 0.8,
      color: ['accent', 'primary', 'secondary', 'primary', 'accent'], glow: 0.09,
      close: { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.34, 0]) },
      path: (s, u) => {
        const side = (s < 0.5 ? -1 : 1) * leafSide;
        const v = Math.abs(2 * s - 1);
        const [nx, ny] = stemAt(nodeS, u);
        const p = hit(u);
        const yw = yaw(u);
        const flutter = (0.05 + 0.16 * p) * Math.sin(v * Math.PI) * (0.6 + 0.4 * Math.sin(yw + phase2));
        return [nx + side * leafLen * v * (0.92 + 0.2 * v), ny + leafLen * v * (0.9 - 1.25 * v + flutter + 0.05 * p)];
      },
    });

    // Blossom at the stem tip. It turns about the stem's vertical axis, so its width narrows edge-on and opens
    // again, and its petal whorl spins with the same angle.
    const bq = (bloom * k * weight) / 0.8;
    const face = (u: number): number => 0.28 + 0.72 * Math.abs(Math.cos(yaw(u)));
    fx.shape(flowerBloom, {
      name: 'flowers', dur: PERIOD,
      pos: u => {
        const [px, py] = stemAt(1, u);
        return [px, py + 0.03 * bq];
      },
      size: [u => bq * face(u), u => bq * (0.97 + 0.03 * Math.abs(Math.sin(yaw(u))))],
      rot: u => 0.09 * Math.sin(yaw(u) + bPhase) * soft + outward * 0.06 * Math.sin(TAU * u + phase),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.12,
      p: { petals: Math.round(petals), turn: yaw, twist: 0.45, reach: 0.86 },
      close: { size: keys([0, 1], [0.36, 0]) },
    });
  }

  // 3. Water droplets kicked up as each crest sweeps the pool, emitted in 3D around the water plane.
  fx.field({
    name: 'droplets', sprite: 'mote',
    at: 0, dur: PERIOD / C, emit: (PERIOD / C) * 0.5,
    count: Math.max(1, Math.round(droplets * fx.intensity * (calm ? 0.5 : 1))),
    life: [0.5, 1.0],
    from3d: { shape: 'box', w: R * 1.7, h: 0.06, d: 0.6, at: [0, 0.04, 0] },
    dir: Math.PI / 2, spread: 1.0, tilt: 0.18,
    speed: [0.7 * k, 1.75 * k], gravity: 3.4, drag: 0.7,
    size: [0.026, 0.055],
    sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.72], [1, 0]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.72,
    close: { size: keys([0, 1], [0.36, 0]) },
  });

  // 4. Pollen motes drifting upward off the blossoms in a shallow 3D volume around the flower heads.
  fx.field({
    name: 'pollen', sprite: 'mote',
    rate: Math.max(1, Math.round(pollen)) * fx.intensity * (calm ? 0.55 : 1),
    life: [2 / 3, 4 / 3],
    from3d: { shape: 'box', w: spread * k * 1.8, h: height * k * 0.42, d: 0.5, at: [0, height * k * 0.55, 0] },
    dir: Math.PI / 2, spread: 0.9, tilt: 0.12,
    speed: [0.05, 0.26], gravity: -0.26, drag: 0.4,
    flow: { strength: 0.14, scale: 0.6, scroll: 0.35, z: 0.08 },
    size: [0.032, 0.062],
    sizeOver: keys([0, 0], [0.16, 1], [0.66, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.85,
    close: { size: keys([0, 1], [0.36, 0]) },
  });

  fx.sound('water', { loop: true, volume: 0.24, pitch: 0.6 });
}

export default defineEffect({
  id: 'water.tall-flowers-ripple',
  title: 'Tall flowers turning in ripples',
  category: 'water',
  use: 'Place on a shallow pool or pond where tall blossoms spin and sway on their stems as rings of ripples sweep past.',
  find: {
    en: [
      'tall flowers turning in ripple',
      'tall flowers in rippling water',
      'blossoms spinning in pond ripples',
      'turning flowers on tall stems',
      'flower heads twist in water rings',
    ],
    zh: ['高花在涟漪中转动', '浅水中挺立的花朵随波纹旋转', '花丛水面涟漪', '高茎花朵在水波中旋转'],
  },
  events: ['weather.rain'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.4,
  center: [0, 0.95],
  kind: 'wave',
  objects: ['stems', 'leaves', 'flowers'],
  elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of tall flowers standing in the water.' },
    spread: { default: 1.25, min: 0.9, max: 1.65, about: 'Half-width of the flower cluster in units.' },
    height: { default: 2.15, min: 1.6, max: 2.65, about: 'Height of a tall stem in units.' },
    bloom: { default: 0.48, min: 0.34, max: 0.62, about: 'Radius of each open blossom in units.' },
    petals: { default: 6, min: 5, max: 8, about: 'Number of petals on each blossom.' },
    turns: { default: 1, min: 0, max: 3, about: 'Full turns each blossom makes around its stem per loop; 0 for no steady spin.' },
    swivel: { default: 0.85, min: 0.25, max: 1.5, about: 'Extra twist a passing ripple crest gives a blossom, in radians.' },
    bend: { default: 0.3, min: 0.1, max: 0.45, about: 'Sideways bow of a stem pushed by a crest, in units.' },
    reach: { default: 2.4, min: 1.85, max: 3.0, about: 'Half-width of the rippling water patch in units.' },
    crests: { default: 3, min: 2, max: 4, about: 'How many ripple crests travel across the water each loop.' },
    rippleWidth: { default: 0.085, min: 0.055, max: 0.12, about: 'Thickness of the ripple crests.' },
    droplets: { default: 14, min: 6, max: 28, about: 'Water droplets thrown up by each passing crest.' },
    pollen: { default: 10, min: 4, max: 22, about: 'Pollen motes per second drifting up from the blossoms.' },
  },
  variants: {
    nightPond: {
      about: 'Cool blue blossoms turn slowly over deep indigo ripples for a moonlit garden pool.',
      colors: ['#7a8cff', '#2b2f78', '#7df2ff', '#f2fbff'],
      params: { turns: 1, crests: 2, reach: 2.55, rippleWidth: 0.1, swivel: 0.55, bend: 0.24 },
      speed: 0.82,
    },
    springCrowd: {
      about: 'A crowded bed of smaller pink blossoms turns quickly as four ripples sweep past.',
      colors: ['#ff86b0', '#b83a6a', '#ffe27a', '#fffbe8'],
      params: { count: 4, bloom: 0.36, height: 1.85, spread: 1.45, petals: 8, turns: 2, crests: 4, rippleWidth: 0.07 },
      speed: 1.12,
    },
    twinBlooms: {
      about: 'Two very tall pale blossoms stand in a narrow patch of fast, fine ripples.',
      colors: ['#f4f0ff', '#8f8ac9', '#ffd76a', '#ffffff'],
      params: { count: 2, spread: 0.95, height: 2.45, bloom: 0.52, reach: 1.95, crests: 4, turns: 3, rippleWidth: 0.06, droplets: 8, pollen: 6 },
      speed: 0.92,
    },
    golden: {
      about: 'Warm amber blooms on very tall stems sway through wide, slow golden ripples.',
      colors: ['#ffcc55', '#c26a1f', '#fff0b0', '#fffdf0'],
      params: { height: 2.6, bloom: 0.5, reach: 2.85, rippleWidth: 0.105, bend: 0.4, swivel: 1.1, turns: 1, crests: 2 },
      speed: 0.86,
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
