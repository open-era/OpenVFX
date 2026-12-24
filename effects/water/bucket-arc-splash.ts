import { clamp01, defineEffect, ease, keys, lerp, materialPaint, materialShape } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec2, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { arcPuddle } from '../../shapes/arcing-pour.ts';
import { splash as splashCrown } from '../../shapes/matter.ts';

type P = 'height' | 'reach' | 'arc' | 'streamWidth' | 'bucket' | 'tilt' | 'hold' | 'drops' | 'splash' | 'puddle';
type Solid = Exclude<MeshSpec['geometry'], string>;

const DUR = 2.2;
const OPEN = 0.14;
// Azimuth of the pour, measured from +x toward the viewer: the pail hangs left and behind, the arc lands right.
const AZ = 0.24;
const COS_AZ = Math.cos(AZ);
const SIN_AZ = Math.sin(AZ);
const LAND_X = 0.72;
const LAND_Z = 0;
const G = 22;
const RIM_R = 0.468;
const RIM_H = 0.985;
const pt = (r: number, z: number): Vec2 => [r, z];

/** Bail handle: a thin arch band over the pail mouth, cut in the pour plane and extruded across its depth. */
function handleOutline(): Vec2[] {
  const n = 7;
  const samples = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const cx = -0.455 + 0.91 * t;
    const cz = RIM_H + 1.5 * t * (1 - t);
    const dx = 0.91;
    const dz = 1.5 * (1 - 2 * t);
    const len = Math.hypot(dx, dz);
    const nx = -dz / len;
    const nz = dx / len;
    return {
      outer: [cx + nx * 0.019, cz + nz * 0.019] as Vec2,
      inner: [cx - nx * 0.019, cz - nz * 0.019] as Vec2,
    };
  });
  const outer = samples.map((s) => s.outer);
  const inner = samples.map((s) => s.inner).reverse();
  return [...outer, ...inner];
}

// The pail is four turned and cut solids in its own frame: a tapered wooden body, a flared rim hoop,
// a low hoop and the bail handle. Local height runs 0 (base) to 1 (mouth); the lip sits at (RIM_R, 0, RIM_H).
const BUCKET_BODY: Solid = {
  kind: 'lathe', segments: 12,
  profile: [pt(0, 0), pt(0.325, 0), pt(0.345, 0.025), pt(0.385, 0.42), pt(0.442, 0.84), pt(RIM_R, RIM_H), pt(0, RIM_H)],
};
const BUCKET_RIM: Solid = {
  kind: 'lathe', segments: 12,
  profile: [pt(0.452, 0.905), pt(0.5, 0.925), pt(0.506, 0.99), pt(0.458, 1.008)],
};
const BUCKET_LOW: Solid = {
  kind: 'lathe', segments: 12,
  profile: [pt(0.35, 0.185), pt(0.386, 0.198), pt(0.396, 0.3), pt(0.36, 0.315)],
};
const HANDLE: Solid = { kind: 'extrude', outline: handleOutline(), depth: 0.05 };

/** Full and reduced-motion builds share this body; `calm` stills the stream's shiver and lowers the crown. */
function make(fx: Fx<P>, calm: boolean): void {
  const { height, reach, arc, streamWidth, bucket, tilt, hold, drops, splash: splashAmt, puddle } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const seedPhase = fx.rand.range(0, 6.283185307179586);
  const seedGap = fx.rand.range(0.08, 0.2);

  // The ballistic stream: leaves the lip with an upward kick `arc` above the lip, lands at tLand.
  const tStop = OPEN + hold;
  const vy0 = Math.sqrt(2 * G * arc);
  const T = (vy0 + Math.sqrt(vy0 * vy0 + 2 * G * height)) / G;
  const tLand = OPEN + T;

  // Pour line from the lip back to the landing point: the pail sits behind and left, tipped along this azimuth.
  const lipX = LAND_X - reach * COS_AZ;
  const lipZ = LAND_Z - reach * SIN_AZ;

  // Base centre that puts the full-tilt lip at [lipX, height, lipZ]. Ground mesh pos is [right, away, height].
  const sB = Math.sin(tilt);
  const cB = Math.cos(tilt);
  const uLip = RIM_R * cB + RIM_H * sB;
  const hLip = -RIM_R * sB + RIM_H * cB;
  const Bx = lipX - bucket * uLip * COS_AZ;
  const By = height - bucket * hLip;
  const Bz = lipZ - bucket * uLip * SIN_AZ;

  // Pail clock: appears, tips to pour before the first water leaves, holds through the pour, then rights and shrinks away.
  const b0 = tilt * 0.4;
  const tVanishStart = Math.min(DUR - 0.42, tStop + 0.34);
  const tVanishEnd = Math.min(DUR - 0.06, tStop + 0.7);
  const bucketDur = tVanishEnd;
  const appear = (t: number): number => ease.outCubic(clamp01(t / 0.11));
  const vanish = (t: number): number => 1 - ease.smooth(clamp01((t - tVanishStart) / (tVanishEnd - tVanishStart)));
  const tipAt = (t: number): number => {
    const up = ease.outCubic(clamp01(t / 0.12));
    const back = ease.smooth(clamp01((t - (tStop + 0.06)) / Math.max(0.12, tVanishEnd - (tStop + 0.06))));
    return lerp(b0, tilt, up * (1 - back));
  };

  // ---- 1. The pail (`bucket`, object): tipped turned solids that hang above the floor.
  const pail = (geometry: Solid, color: Role, color2: Role, color3: Role, rim: number, emissive: number): void => {
    fx.mesh({
      name: 'bucket', at: 0, dur: bucketDur, geometry,
      size: (u) => bucket * appear(u * bucketDur) * vanish(u * bucketDur),
      pos: [Bx, -Bz, By], rot: -AZ, tilt: (u) => tipAt(u * bucketDur), variation: 0,
      color, color2, color3, rim, emissive, fallback: 'none',
    });
  };
  pail(BUCKET_BODY, 'primary', 'secondary', 'core', 0.45, 0.08);
  pail(BUCKET_RIM, 'secondary', 'accent', 'core', 0.55, 0.16);
  pail(BUCKET_LOW, 'secondary', 'primary', 'core', 0.5, 0.1);
  pail(HANDLE, 'accent', 'secondary', 'core', 0.5, 0.12);

  // ---- 2. The arcing stream (`stream`): ballistic path in space from the lip to the landing point.
  const streamPath = (q: number, u: number): Vec3 => {
    const x = lipX + reach * COS_AZ * q;
    const z = lipZ + reach * SIN_AZ * q;
    const y = Math.max(0, height + vy0 * T * q - 0.5 * G * T * T * q * q);
    const env = Math.sin(Math.PI * q);
    const sway = calm ? 0 : env * Math.sin(q * 8.6 - u * 13.0 + seedPhase);
    const swell = calm ? 0 : env * Math.sin(q * 6.2 - u * 9.5 + seedPhase * 1.7);
    const lat = 0.026 * streamWidth / 0.17;
    return [x + lat * sway * SIN_AZ, y, z - lat * sway * COS_AZ + lat * 0.8 * swell];
  };
  const streamDur = hold + T;
  const head = (u: number): number => clamp01((u * streamDur) / T);
  const tail = (u: number): number => clamp01((u * streamDur - hold) / T);
  const streamPulse = (u: number): number => 0.93 + 0.07 * Math.sin(u * streamDur * 17 + seedPhase);

  // Main body of the jet: fresh bright water at the lip, deepening to accent and secondary at the fall.
  fx.ribbon({
    name: 'stream', at: OPEN, dur: streamDur, head, tail, segments: 20,
    path: streamPath,
    width: (u) => streamWidth * k * streamPulse(u),
    taper: (q) => Math.sin(Math.PI * q) ** 0.48 * (0.86 + 0.14 * Math.cos(6.2831853 * q)),
    color: materialPaint('water'), glow: 0.24,
  });
  // Wet highlight riding the upper front of the jet.
  fx.ribbon({
    name: 'stream', at: OPEN, dur: streamDur, head, tail, segments: 20,
    path: (q, u) => {
      const p = streamPath(q, u);
      const env = Math.sin(Math.PI * q);
      return [p[0] - 0.012, p[1] + 0.034 * env + 0.006, p[2] + 0.05 * env + 0.004];
    },
    width: (u) => streamWidth * k * streamPulse(u) * 0.36,
    taper: (q) => Math.sin(Math.PI * q) ** 0.42,
    color: ['core', 'accent', 'core'], glow: 0.55,
  });
  // Shaded underside behind the body, giving the jet thickness in the floor view.
  fx.ribbon({
    name: 'stream', at: OPEN, dur: streamDur, head, tail, segments: 18,
    path: (q, u) => {
      const p = streamPath(q, u);
      const env = Math.sin(Math.PI * q);
      return [p[0] + 0.018 * env, p[1] - 0.035 * env, p[2] - 0.055 * env];
    },
    width: (u) => streamWidth * k * streamPulse(u) * 0.56,
    taper: (q) => Math.sin(Math.PI * q) ** 0.5,
    color: ['secondary', 'primary', 'secondary'], glow: 0.08,
  });
  // The rolling bulge of water where it spills over the lip.
  const lipDur = hold + 0.14;
  fx.shape(disc, {
    name: 'stream', at: Math.max(0.02, OPEN - 0.03), dur: lipDur,
    pos: [lipX + 0.015 * COS_AZ, height + 0.028, lipZ + 0.015 * SIN_AZ],
    size: (u) => ((0.5 * streamWidth + 0.055) / 0.68) * k * (0.82 + 0.18 * Math.sin(u * lipDur * 15 + seedPhase)) * ease.outCubic(clamp01((u * lipDur) / 0.05)),
    color: 'accent', color2: 'core', glow: 0.42,
    alpha: keys([0, 0], [0.08, 1], [0.8, 1], [1, 0]),
    p: { radius: 0.68, hole: -0.12, bloom: 0.4 },
  });

  // ---- 3. Splash crowns (`splash`) standing at the landing point where the jet strikes the floor.
  const crownR = 0.66 * splashAmt * (0.84 + 0.16 * k);
  fx.shape(splashCrown, {
    name: 'splash', at: tLand - 0.03, dur: 0.62, pos: [LAND_X, 0.71 * crownR, LAND_Z],
    size: (u) => crownR * (0.78 + 0.24 * ease.outCubic(u)),
    ...materialShape('water'), glow: 0.2,
    alpha: keys([0, 0], [0.07, 1], [0.6, 1], [0.95, 0], [1, 0]),
    p: { age: (u) => Math.min(1, u * 1.12), lift: (calm ? 0.76 : 0.84) * (0.72 + 0.28 * splashAmt), spread: 0.7 + 0.2 * splashAmt },
  });
  const crownR2 = crownR * (0.58 + 0.14 * seedGap * 5);
  fx.shape(splashCrown, {
    name: 'splash', at: tLand + 0.05 + seedGap * 0.25, dur: 0.56,
    pos: [LAND_X + 0.12 + 0.18 * splashAmt, 0.7 * crownR2, LAND_Z + 0.1],
    size: (u) => crownR2 * (0.74 + 0.26 * ease.outCubic(u)),
    ...materialShape('water'), glow: 0.16,
    alpha: keys([0, 0], [0.08, 1], [0.58, 1], [0.94, 0], [1, 0]),
    p: { age: (u) => Math.min(1, u * 1.16), lift: (calm ? 0.7 : 0.78) * (0.72 + 0.28 * splashAmt), spread: 0.66 + 0.2 * splashAmt },
  });

  // ---- 4. Flung droplets (`droplets`): a 3D cone of drops thrown up and outward from the impact.
  const dropEmit = Math.max(0.12, (tStop + T * 0.86) - (tLand - 0.02));
  const dropCount = Math.max(1, Math.round(drops * fx.intensity));
  const dropSpeed = (0.8 + 0.2 * splashAmt) * k;
  fx.field({
    name: 'droplets', sprite: 'drop', at: Math.max(0, tLand - 0.02), emit: dropEmit, count: dropCount,
    life: [0.26, 0.46],
    from3d: { shape: 'cone', at: [LAND_X, 0.06, LAND_Z], r: 0.85 * splashAmt, h: 1 },
    speed: [1.3 * dropSpeed, 2.7 * dropSpeed],
    gravity: 11.5 * (0.82 + 0.18 * splashAmt), drag: 0.42, dragZ: 0.42,
    size: [0.04 * k, 0.085 * k], sizeOver: keys([0, 0.55], [0.1, 1], [0.68, 0.92], [0.96, 0]),
    aspect: [1.05, 1.45], rot: 'velocity',
    color: materialPaint('water'), glow: 0.3,
    alphaOver: keys([0, 0.8], [0.08, 1], [0.62, 0.95], [0.86, 0], [1, 0]),
  });

  // ---- 5. Ripples (`ripples`) on the wet floor around the impact, in ground space.
  const ripple = (at: number, x: number, z: number, reachR: number, dur: number, thick: number): void => {
    fx.shape(ring, {
      name: 'ripples', space: 'ground', at, dur, pos: [x, -z, 0.012],
      size: (u) => (reachR / 0.8) * (0.18 + 0.82 * ease.outCubic(u)),
      color: 'primary', color2: 'core', glow: 0.3, alpha: (u) => 1 - u * u,
      p: { radius: 0.8, width: (u) => thick * (1 - 0.7 * u) + 0.02, bloom: 0.18 },
    });
  };
  ripple(tLand + 0.03, LAND_X - 0.02, LAND_Z + 0.02, 0.5 + 0.18 * splashAmt, 0.6, 0.09);
  ripple(Math.min(DUR - 0.5, tStop + T * 0.72), LAND_X + 0.08, LAND_Z - 0.05, 0.36 + 0.12 * splashAmt, 0.48, 0.075);

  // ---- 6. Wet puddle (`puddle`) spreading on the ground under the landing, in ground space.
  const poolX = 0.56 * puddle;
  const poolY = 0.36 * puddle;
  const poolAt = Math.max(0.24, tLand - 0.18);
  fx.shape(arcPuddle, {
    name: 'puddle', space: 'ground', at: poolAt, dur: DUR - poolAt,
    pos: [LAND_X - 0.05, -(LAND_Z + 0.02), 0.014],
    size: [
      (u) => poolX * (0.32 + 0.68 * ease.outCubic(clamp01(u / 0.5))),
      (u) => poolY * (0.32 + 0.68 * ease.outCubic(clamp01(u / 0.5))),
    ],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
    alpha: keys([0, 0], [0.1, 0.92], [0.72, 0.88], [0.92, 0], [1, 0]),
    p: {
      grow: (u) => 0.12 + 0.88 * ease.outCubic(clamp01(u / 0.62)),
      foam: keys([0, 1], [0.35, 0.9], [0.8, 0.5], [1, 0.2]),
      sheen: keys([0, 0.35], [0.3, 1], [0.85, 0.55], [1, 0.3]),
    },
  });

  // ---- Sounds and a small knock in the camera when the jet lands.
  fx.sound('water', { at: OPEN, volume: 0.34, pitch: 1.02 });
  fx.sound('splash', { at: tLand, volume: 0.3, pitch: 1.05 });
  fx.sound('drip', { at: tLand + 0.26, volume: 0.22, pitch: 1.18 });
  fx.sound('drip', { at: tStop + T * 0.86, volume: 0.2, pitch: 1.32 });
  fx.feel({ at: tLand, shake: 0.05 });
}

export default defineEffect({
  id: 'water.bucket-arc-splash',
  category: 'water',
  title: 'Bucket pours arcing water splash',
  use: 'Place on the floor where a tipped pail hangs over a landing spot and empties an arcing stream of water onto the ground in a splash.',
  find: {
    en: ['bucket pours arcing water splash', 'bucket pouring an arcing stream of water', 'pail tips out a water arc', 'water arcs from a bucket onto the floor', 'bucket splash arc'],
    zh: ['水桶倒出弧形水柱', '水桶倒水溅起水花', '提桶倾倒弧形水流', '桶里泼出的弧形水花'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DUR,
  center: [0.05, 0.7],
  extent: 1.66,
  extentMax: 2.1,
  kind: 'liquid',
  objects: ['bucket'],
  elemental: true,
  params: {
    height: { default: 1.62, min: 1.3, max: 1.9, about: 'Height of the pail lip above the floor.' },
    reach: { default: 1.32, min: 0.95, max: 1.68, about: 'How far the arcing stream carries from the lip to where it lands.' },
    arc: { default: 0.42, min: 0.14, max: 0.72, about: 'How high the stream rises above the lip before it falls.' },
    streamWidth: { default: 0.17, min: 0.11, max: 0.25, about: 'Thickness of the pouring stream.' },
    bucket: { default: 0.78, min: 0.62, max: 0.92, about: 'Size of the wooden pail and its bail handle.' },
    tilt: { default: 1.06, min: 0.78, max: 1.26, about: 'How far the pail tips while it pours, in radians.' },
    hold: { default: 0.62, min: 0.36, max: 0.88, about: 'Seconds the pail pours steadily before it empties.' },
    drops: { default: 260, min: 80, max: 480, about: 'Number of droplets flung from the landing splash.' },
    splash: { default: 1, min: 0.62, max: 1.42, about: 'Size and strength of the landing splash and its reach.' },
    puddle: { default: 1, min: 0.7, max: 1.32, about: 'Size of the wet puddle spreading on the floor.' },
  },
  variants: {
    trickle: {
      about: 'A small tipped pail lets a narrow stream fall a short way into a modest splash and pool.',
      params: { bucket: 0.66, streamWidth: 0.11, hold: 0.4, splash: 0.68, drops: 110, reach: 1.05, arc: 0.26, puddle: 0.78, tilt: 0.86 },
    },
    gush: {
      about: 'A large pail empties a thick, long pour that slams down into a huge splash and spreading pool.',
      params: { bucket: 0.91, streamWidth: 0.24, hold: 0.84, splash: 1.4, drops: 400, reach: 1.64, height: 1.88, arc: 0.7, puddle: 1.28, tilt: 1.24 },
    },
    slowPour: {
      about: 'A heavy slow-motion pour hangs in the air and lands in a broad, languid splash.',
      speed: 0.72,
      params: { hold: 0.8, streamWidth: 0.22, arc: 0.6, splash: 1.2, height: 1.84, reach: 1.44 },
    },
    frostPour: {
      about: 'Cool silver-blue water spills from a tall small pail in a high, crisp arc.',
      colors: ['#6fe8ff', '#1d4fa8', '#d8f8ff', '#ffffff'],
      speed: 0.92,
      params: { streamWidth: 0.15, arc: 0.64, splash: 1.24, height: 1.86, hold: 0.72, reach: 1.4, bucket: 0.72 },
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
