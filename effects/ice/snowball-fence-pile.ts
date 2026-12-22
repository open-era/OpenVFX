import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { snowballSolid, postSolid, railSolid, snowCapSolid, snowDrift } from '../../shapes/snowball-fence-pile.ts';

type Params = 'balls' | 'ballSize' | 'span' | 'fenceHeight' | 'drop' | 'cadence' | 'drift' | 'puffs' | 'flecks';

const DURATION = 2.72;
const FALL = 0.34;
const FADE0 = 2.24;
const FADE1 = 2.66;
const START_AT = 0.1;
const RAIL_H = 0.034;
const PILE_AWAY = 1.0;

interface Spot { x: number; layer: number; z: number; side: number }
const ROW_H = [1, 2.72, 4.44];

/** Lattice slots for a heap of balls: bottom row first, then the row nestled over its gaps, then the crown. */
function pileSpots(count: number): Spot[] {
  const wide = count >= 7;
  const rows: number[][] = wide
    ? [[-3.21, -1.07, 1.07, 3.21], [-2.14, 0, 2.14], [0]]
    : [[-2.14, 0, 2.14], [-1.07, 1.07], [0]];
  const depth = [0.11, -0.09, 0.07, -0.05];
  const spots: Spot[] = [];
  for (let layer = 0; layer < rows.length && spots.length < count; layer++) {
    const xs = rows[layer]!;
    for (let i = 0; i < xs.length && spots.length < count; i++) {
      spots.push({ x: xs[i]!, layer, z: depth[(i + layer * 2) % depth.length]!, side: i % 2 ? 1 : -1 });
    }
  }
  return spots;
}

/** Shared builder for the ordinary and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { balls, ballSize, span, fenceHeight, drop, cadence, drift, puffs, flecks } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const r = ballSize * k;
  const n = Math.max(4, Math.min(7, Math.round(balls)));
  const grav = Math.max(0, fx.look.gravity);
  const dropH = drop * grav * (calm ? 0.14 : 1);
  const seed = fx.rand.next();
  const solid = fx.look.solid > 0;
  const out = (tt: number): number => 1 - ease.inCubic(clamp01((tt - FADE0) / (FADE1 - FADE0)));

  // The fence: two posts, two rails and a ridge of snow gathered on each rail, standing in 3D.
  const railScale = span * 1.08;
  const railHeights = [fenceHeight * 0.32, fenceHeight * 0.7];
  const railAway = 0.07;
  fx.mesh({
    name: 'fence', dur: DURATION, geometry: postSolid, count: 2, radius: u => span * out(u * DURATION),
    pos: [0, 0, 0], variation: 0, size: u => fenceHeight * out(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.35, emissive: 0.05, fallback: 'none',
  });
  for (const ry of railHeights) {
    fx.mesh({
      name: 'fence', dur: DURATION, geometry: railSolid, size: u => railScale * out(u * DURATION),
      pos: [0, railAway, ry], variation: 0, color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.34, emissive: 0.05, fallback: 'none',
    });
    fx.mesh({
      name: 'fence', dur: DURATION, geometry: snowCapSolid, size: u => railScale * out(u * DURATION),
      pos: [0, railAway, ry + RAIL_H * railScale], variation: 0, color: 'core', color2: 'accent', color3: 'secondary',
      rim: 0.5, emissive: 0.14, fallback: 'none',
    });
  }

  // The drift spreads on the floor front of the fence as the pile grows under it.
  const driftDur = DURATION - 0.04;
  const driftOut = (u: number): number => out(0.04 + u * driftDur);
  fx.shape(snowDrift, {
    name: 'drift', space: 'ground', at: 0.04, dur: driftDur,
    pos: [0, PILE_AWAY * 0.58],
    size: [
      u => span * 0.86 * drift * driftOut(u),
      u => drift * (0.72 + 1.6 * r) * driftOut(u),
    ],
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.06,
    p: { spread: u => 0.16 + 0.84 * ease.outCubic(clamp01(u / 0.72)), lump: 0.62, seed },
  });

  // Each snowball falls from its own height, rolls in sideways and settles into the lattice.
  const spots = pileSpots(n);
  let firstLand = Infinity;
  let lastLand = 0;
  for (let i = 0; i < spots.length; i++) {
    const spot = spots[i]!;
    const at = START_AT + i * cadence;
    const land = at + FALL;
    const dur = DURATION - at;
    firstLand = Math.min(firstLand, land);
    lastLand = Math.max(lastLand, land);
    const bx = spot.x * r;
    const away = PILE_AWAY + spot.z * r;
    const baseCenter = ROW_H[spot.layer]! * r;
    const side = spot.side;
    const grow = (s: number): number => 0.55 + 0.45 * ease.outCubic(clamp01(s / 0.07));
    fx.mesh({
      name: 'snowballs', at, dur, geometry: snowballSolid, variation: 0,
      size: u => 2 * r * grow(u * dur) * out(at + u * dur),
      pos: u => {
        const s = u * dur;
        const e = out(at + s);
        const q = clamp01(s / FALL);
        const fall = 1 - q * q;
        const bounce = calm ? 0 : Math.sin(Math.PI * clamp01((s - FALL) / 0.17));
        const cy = baseCenter + dropH * fall + dropH * 0.13 * bounce;
        const x = bx + side * (calm ? 0.12 : 0.8) * r * (1 - q) * (1 - q);
        return [x * e, away * e, (cy - r) * e];
      },
      color: i % 2 ? 'accent' : 'core', color2: 'secondary', color3: i % 2 ? 'core' : 'primary',
      rim: 0.42, emissive: 0.07, fallback: 'none',
    });
    fx.sound('hit', { at: land, pitch: 0.68 + 0.06 * spot.layer + 0.03 * (spot.z + 0.1), volume: 0.24 + 0.03 * spot.layer });
    fx.feel({ at: land, shake: 0.028 + 0.012 * spot.layer });
  }

  // Loose snow puffs kicked up around the pile and fine flecks thrown off the landings.
  const emitSpan = Math.max(0.06, lastLand - firstLand);
  fx.field({
    name: 'puffs', sprite: 'puff', count: Math.max(1, Math.round(puffs * fx.intensity)),
    at: firstLand, emit: emitSpan, life: [0.42, 0.78],
    from3d: { shape: 'box', at: [0, 0.24, PILE_AWAY], w: Math.max(0.85, r * 6.2), h: 0.26, d: r * 2.6 },
    dir: Math.PI / 2, spread: 2.7, speed: [0.55 * k, 2.0 * k], gravity: 2.7, drag: 1.7,
    size: [0.085, 0.19], sizeOver: keys([0, 0.3], [0.3, 0.42], [0.62, 0.95], [1, 1.35]),
    alphaOver: keys([0, 0], [0.16, 0.95], [0.55, 0.8], [1, 0]),
    color: ['core', 'core', 'accent'], glow: solid ? 0 : 0.16,
  });
  fx.field({
    name: 'flecks', sprite: 'mote', count: Math.max(1, Math.round(flecks * fx.intensity)),
    at: firstLand, emit: emitSpan, life: [0.3, 0.62],
    from3d: { shape: 'box', at: [0, 0.3, PILE_AWAY], w: Math.max(1.1, r * 6), h: 0.3, d: r * 2.4 },
    dir: Math.PI / 2, spread: 2.3, speed: [0.9 * k, 3.0 * k], gravity: 6.5, drag: 0.9,
    size: [0.03, 0.068], sizeOver: u => 1 - u * u, spin: [-5, 5],
    color: ['core', 'core', 'accent'], glow: 0.3,
  });

  fx.signal('piled', lastLand);
  fx.sound('sparkle', { at: Math.min(lastLand + 0.07, DURATION - 0.34), pitch: 1.08, volume: 0.16 });
}

export default defineEffect({
  id: 'ice.snowball-fence-pile',
  title: 'Snowballs piling up by fence',
  category: 'ice',
  use: 'Place at the foot of a snow-capped fence when a pile of packed snowballs thumps down and settles in the snow beside it.',
  find: {
    en: ['snowballs piling by fence', 'pile of snowballs beside fence', 'snowballs stacking in snow', 'snowball heap by fence', 'snowballs collecting by rail'],
    zh: ['雪球堆在栅栏旁', '雪球堆积在围栏边', '雪球落在雪地堆成一堆', '栅栏旁的雪球堆'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  extent: 2.5, extentMax: 3.0, center: [0, 1.0],
  kind: 'debris', objects: ['fence'],
  params: {
    balls: { default: 6, min: 4, max: 7, about: 'Number of snowballs in the pile.' },
    ballSize: { default: 0.21, min: 0.14, max: 0.28, about: 'Radius of each snowball in units.' },
    span: { default: 1.55, min: 1.15, max: 1.95, about: 'Half-width of the fence section in units.' },
    fenceHeight: { default: 1.1, min: 0.8, max: 1.4, about: 'Height of the fence posts in units.' },
    drop: { default: 0.85, min: 0.4, max: 1.3, about: 'Clearance above the resting pile each snowball falls from.' },
    cadence: { default: 0.16, min: 0.09, max: 0.23, about: 'Seconds between successive snowball landings.' },
    drift: { default: 1, min: 0.5, max: 1.6, about: 'Size of the snow drift spread under the pile.' },
    puffs: { default: 10, min: 4, max: 20, about: 'Number of loose snow puffs kicked up as the pile builds.' },
    flecks: { default: 38, min: 14, max: 80, about: 'Number of snow flecks thrown off the landings.' },
  },
  variants: {
    deepDrift: {
      about: 'A heavy blue winter snowfall packs big snowballs into a broad drift.',
      colors: ['#7fc4f0', '#2b5f8f', '#bfe6ff', '#f4fbff'],
      params: { balls: 7, ballSize: 0.23, drift: 1.55, drop: 1.05, puffs: 18, flecks: 70, cadence: 0.17 },
      speed: 0.86,
    },
    hail: {
      about: 'Small hard icy balls rattle down fast and stack in a neat pile.',
      colors: ['#cfeaff', '#2e5a86', '#8fd2f0', '#ffffff'],
      params: { balls: 7, ballSize: 0.14, cadence: 0.09, drop: 1.15, puffs: 6, flecks: 26, drift: 0.7 },
      speed: 1.15,
    },
    tallFence: {
      about: 'A tall weathered farm fence with a slow heavy pile settling beside it.',
      colors: ['#e8c79e', '#5a3c2e', '#f5e7d2', '#ffffff'],
      params: { span: 1.9, fenceHeight: 1.38, balls: 5, ballSize: 0.21, cadence: 0.22, drop: 1.1 },
      speed: 0.92,
    },
    barePile: {
      about: 'Only the snowballs and their drift, for a game that draws its own fence.',
      colors: ['#dff3ff', '#3f6b96', '#a7d8f2', '#ffffff'],
      params: { balls: 7, ballSize: 0.21, cadence: 0.13, drift: 1.25, puffs: 14 },
      parts: { fence: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
