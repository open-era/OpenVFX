import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { landmass } from '../../shapes/splitting-strands-around-earth.ts';

type Controls = 'count' | 'radius' | 'planetSize' | 'tilt' | 'turns' | 'width' | 'split' | 'arc' | 'motes';

/** One cycle in seconds: a whole number of drawings in toon (15 fps) and pixel (12 fps). */
const DURATION = 6;
/** Seconds the effect takes to close after stop(). */
const RELEASE = 0.8;
/** Radius of the earth globe at planetSize 1, in effect units. */
const GLOBE_R = 0.78;
/** Clear gap between the globe's edge and the innermost strand orbit at intensity 1. */
const GAP = 0.48;
/** Extra orbit reach a forked strand gains at split 1. */
const FORK_R = 0.36;
/** Where along its band a strand splits into its fork, 0 tail to 1 head. */
const SPLIT_AT = 0.32;

// Each strand and its fork carry a three-role gradient from the deep tail to the hot leading tip.
const MAIN_PAINT: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'core'],
  ['primary', 'accent', 'core'],
  ['accent', 'secondary', 'core'],
  ['secondary', 'accent', 'core'],
  ['primary', 'secondary', 'core'],
];
const FORK_PAINT: readonly (readonly Role[])[] = [
  ['primary', 'accent', 'core'],
  ['accent', 'primary', 'core'],
  ['secondary', 'core', 'primary'],
  ['primary', 'core', 'secondary'],
  ['accent', 'secondary', 'core'],
];

/** A sphere lathed around the solid's own up axis, bottom to top. */
const EARTH_SOLID: MeshSpec['geometry'] = {
  kind: 'lathe',
  profile: [[0, -1], [0.5, -0.866], [0.866, -0.5], [1, 0], [0.866, 0.5], [0.5, 0.866], [0, 1]],
  segments: 16,
};

/** Three continent patches on the near side of the globe: latitude, longitude, size share of the radius. */
const LAND = [
  { lat: 26, lon: -24, r: 0.52, rot: 0.35 },
  { lat: -22, lon: 12, r: 0.44, rot: -0.8 },
  { lat: 12, lon: 44, r: 0.36, rot: 1.9 },
] as const;

const clampTo = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

interface Orbit { r: number; si: number; ci: number; sy: number; cy: number }

/** A point on an orbit circle: inclined `i` about its line of nodes, turned by `yaw` and precessing by `sway`. */
function orbitPoint(o: Orbit, angle: number, sway: number): [number, number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let x = o.r * (c * o.cy - s * o.ci * o.sy);
  let z = o.r * (c * o.sy + s * o.ci * o.cy);
  const y = o.r * (s * o.si);
  if (sway !== 0) {
    const cs = Math.cos(sway);
    const sn = Math.sin(sway);
    const tx = x * cs + z * sn;
    z = z * cs - x * sn;
    x = tx;
  }
  return [x, y, z];
}

/** Build the normal and reduced-motion plays. `calm` holds the strands in a slow sway instead of full laps. */
function make(fx: Fx<Controls>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(2, Math.round(p.count));
  const R = GLOBE_R * p.planetSize * k;
  const innerR = R + GAP * k;
  const outerR = Math.max(innerR + 0.16 * k, p.radius * k);
  const tilt0 = (p.tilt * Math.PI) / 180;
  const laps = calm ? 0 : Math.max(1, Math.round(p.turns));
  const arc = (p.arc * Math.PI) / 180;
  const split = p.split;
  const width = p.width * k;
  const soft = fx.look.edge > 0.2;

  // Closing curves over the release (0 at stop, 1 at the end): every standing part shrinks shut well before the
  // release ends, so no ghost or stray block is left in the flat styles.
  const closeShrink = (r: number): number => 1 - ease.inCubic(clamp01(r / 0.42));
  const closeAlpha = keys([0, 1], [0.42, 1], [0.47, 0]);

  // ---- soft light behind the globe, so the planet and its strands read on dark and on light scenes.
  fx.shape(glow, {
    name: 'halo',
    pos: [0, 0, -0.22 * R],
    size: R * 2.15,
    color: 'primary',
    color2: 'accent',
    alpha: 0.52,
    glow: 0.7,
    p: { radius: 0.9, power: 2.2 },
    close: { size: closeShrink, alpha: closeAlpha },
  });

  // ---- the earth: a solid globe with irregular continent patches seated on its near side.
  fx.mesh({
    name: 'earth',
    geometry: EARTH_SOLID,
    size: R,
    space: 'view',
    pos: [0, 0, 0],
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.55,
    emissive: 0.22,
    fallback: 'none',
    close: { size: closeShrink },
  });
  for (let j = 0; j < LAND.length; j += 1) {
    const l = LAND[j]!;
    const lat = (l.lat * Math.PI) / 180;
    const lon = (l.lon * Math.PI) / 180;
    const nx = Math.cos(lat) * Math.sin(lon);
    const ny = Math.sin(lat);
    const nz = Math.cos(lat) * Math.cos(lon);
    const d = R * 1.015;
    fx.shape(landmass, {
      name: 'earth',
      pos: [nx * d, ny * d, nz * d],
      facing: [nx, ny, nz],
      size: R * l.r,
      rot: l.rot,
      color: 'accent',
      color2: 'secondary',
      color3: 'primary',
      glow: 0.16,
      p: { wobble: 0.22, seed: 0.17 + j * 0.31, bloom: 0.5 },
      close: { size: closeShrink },
    });
  }

  // ---- colored strands winding around the earth, each forking into a second strand along its run.
  const basePhase = fx.rand.range(0, TAU);
  for (let i = 0; i < count; i += 1) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const r = innerR + (outerR - innerR) * Math.pow(t, 0.9) + fx.rand.range(-0.025, 0.025) * k;
    const inc = clampTo(tilt0 + (i - (count - 1) / 2) * 0.07 + fx.rand.range(-0.035, 0.035), 0.72, 1.53);
    const yaw = -(0.1 + 0.22 * t) + fx.rand.range(-0.04, 0.04);
    const orbit: Orbit = { r, si: Math.sin(inc), ci: Math.cos(inc), sy: Math.sin(yaw), cy: Math.cos(yaw) };
    const inc2 = clampTo(inc + 0.24 * split, 0.72, 1.53);
    const yaw2 = yaw + ((i % 2 === 0) ? 0.2 : -0.2) * split;
    const fork: Orbit = {
      r: r + FORK_R * split * k,
      si: Math.sin(inc2), ci: Math.cos(inc2), sy: Math.sin(yaw2), cy: Math.cos(yaw2),
    };
    const phase0 = basePhase + i * 1.9 + fx.rand.range(-0.32, 0.32);
    const weavePhase = i * 1.3 + basePhase * 0.4;
    // Head angle around the orbit over the period: whole laps so the loop meets itself, or a small sway when calm.
    const headAngle = (u: number): number => phase0 + (calm ? 0.16 * Math.sin(TAU * u) : TAU * laps * u);
    const sway = (u: number): number => (calm ? 0.035 : 0.11) * Math.sin(TAU * u + weavePhase);
    const angleAt = (s: number, u: number): number => headAngle(u) - arc * (1 - s);

    fx.ribbon({
      name: 'strands',
      path: (s, u) => orbitPoint(orbit, angleAt(s, u), sway(u)),
      width,
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.55),
      color: MAIN_PAINT[i % MAIN_PAINT.length]!,
      alpha: 1,
      glow: 0.85,
      segments: 26,
      close: { size: closeShrink, alpha: closeAlpha },
    });

    fx.ribbon({
      name: 'forks',
      path: (s, u) => {
        const q = clamp01((s - SPLIT_AT) / (1 - SPLIT_AT));
        const a = angleAt(s, u);
        const w = sway(u);
        const p1 = orbitPoint(orbit, a, w);
        if (q <= 0) return p1;
        const blend = Math.pow(q, 0.85);
        const p2 = orbitPoint(fork, a, w);
        return [
          p1[0] + (p2[0] - p1[0]) * blend,
          p1[1] + (p2[1] - p1[1]) * blend,
          p1[2] + (p2[2] - p1[2]) * blend,
        ];
      },
      width: width * 0.9,
      taper: (t) => {
        if (t <= SPLIT_AT) return 0;
        const q = (t - SPLIT_AT) / (1 - SPLIT_AT);
        return Math.pow(q, 0.5) * (1 - 0.35 * q * q * q);
      },
      color: FORK_PAINT[i % FORK_PAINT.length]!,
      alpha: 1,
      glow: 0.9,
      segments: 30,
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }

  // ---- sparkling motes born through the space around the earth and curling gently outward.
  fx.field({
    name: 'motes',
    sprite: 'spark',
    rate: p.motes * fx.intensity,
    life: [0.6, 1.2],
    from3d: { shape: 'sphere', r: outerR * 0.98 },
    from: { shape: 'disc', r: outerR * 0.92 },
    speed: [0.08 * k, 0.34 * k],
    drag: 1.6,
    size: [0.038 * k, 0.082 * k],
    sizeOver: keys([0, 0.4], [0.2, 1], [0.72, 0.78], [1, 0]),
    alphaOver: keys([0, 0.18], [0.15, 1], [0.68, 0.8], [1, 0]),
    color: ['primary', 'accent', 'core'],
    glow: 0.9,
    flow: { strength: calm ? 0.12 : 0.34, scale: 0.55, scroll: calm ? 0.2 : 0.8, z: calm ? 0.05 : 0.4 },
    close: { size: closeShrink },
  });

  fx.sound('charge', { loop: true, pitch: 0.62, volume: 0.08 });
  fx.sound('sparkle', { at: 0.18, pitch: 0.74, volume: 0.22 });
}

export default defineEffect({
  id: 'cosmic.splitting-strands-around-earth',
  title: 'Splitting colored strands around earth',
  category: 'cosmic',
  use: 'Play it at the centre of a globe or star chart: colored strands wind around the earth and fork apart as they sweep past.',
  find: {
    en: ['splitting colored strands around earth', 'colored strands orbiting a planet', 'strands splitting around a globe', 'orbital ribbons around earth', 'branching light strands around planet'],
    zh: ['绕地球分裂的彩色光带', '环绕地球的彩色丝带', '地球周围分叉的光带', '绕行星轨道分裂的彩带', '地球周围的彩色光轨'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.4,
  extentMax: 3.0,
  kind: 'orbit',
  objects: ['earth'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'How many colored strands wind around the earth; rounded to a whole number.' },
    radius: { default: 1.95, min: 1.5, max: 2.35, about: 'Radius of the outermost strand orbit in effect units.' },
    planetSize: { default: 1, min: 0.7, max: 1.3, about: 'Size of the earth globe at the centre.' },
    tilt: { default: 76, min: 52, max: 86, about: 'How steeply the strand orbits stand in degrees: flatter rings to upright hoops.' },
    turns: { default: 2, min: 1, max: 3, about: 'Whole laps each strand makes around the earth in one cycle.' },
    width: { default: 0.17, min: 0.07, max: 0.26, about: 'Thickness of each glowing strand in effect units.' },
    split: { default: 1, min: 0.35, max: 1.8, about: 'How far each forked strand peels away from the strand it split from.' },
    arc: { default: 150, min: 90, max: 210, about: 'Length of each strand along its orbit, in degrees.' },
    motes: { default: 40, min: 8, max: 100, about: 'How many sparkling motes drift around the earth each second.' },
  },
  variants: {
    tripleStorm: {
      about: 'Three thick bright strands race round the planet and fork wide apart in fire and sky colours.',
      colors: ['#ff7a3c', '#2fd6ff', '#ffe07a'],
      params: { count: 3, width: 0.18, split: 1.65, turns: 3, arc: 175 },
    },
    fineWeave: {
      about: 'Five thin slow strands weave a fine green net around a smaller earth.',
      colors: ['#8dff6b', '#1f8a4c', '#e6ffd0'],
      params: { count: 5, width: 0.07, split: 0.55, turns: 1, arc: 110, planetSize: 0.85 },
    },
    giantWorld: {
      about: 'A large golden earth fills the view while two broad strands split wide around it.',
      colors: ['#ffd166', '#b4552a', '#fff3c4'],
      params: { count: 2, planetSize: 1.25, radius: 2.25, width: 0.16, split: 1.25, arc: 185, motes: 70 },
    },
    bareRoutes: {
      about: 'Colored strands split around an empty glowing spot, for a scene that brings its own planet.',
      objects: false,
      params: { count: 3, width: 0.14, split: 1.2, radius: 1.8 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
