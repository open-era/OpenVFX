import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec2, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { rainHoodPuddle } from '../../shapes/rain-hood.ts';

type Params = 'hoodSize' | 'swing' | 'flap' | 'gustTime' | 'rain' | 'slant' | 'spray' | 'ripple';

/** Overall play length, seconds. */
const DURATION = 1.9;
/** Height of the neck base above the floor at hoodSize 1 and size 1. */
const HEAD_BASE = 1.08;
const DEG = Math.PI / 180;

// Solid hood parts in ground-local mesh units: x right, y away, z up. Each outline is the front (x, z) cut.

// The cowl shell: a thick horseshoe arch around a snug face opening, open at the collar.
const COWL_OUTLINE: readonly Vec2[] = [
  [-0.68, 0.0], [-0.67, 0.32], [-0.58, 0.62], [-0.42, 0.86], [-0.18, 1.03], [0.1, 1.08], [0.38, 1.03],
  [0.62, 0.87], [0.76, 0.62], [0.79, 0.34], [0.73, 0.12], [0.7, 0.0],
  [0.38, 0.0], [0.38, 0.18], [0.36, 0.38], [0.29, 0.56], [0.14, 0.68], [-0.06, 0.72], [-0.24, 0.64],
  [-0.33, 0.47], [-0.35, 0.22], [-0.34, 0.0],
];

// The shoulder cape below the cowl, with its windward corner flared out to the right.
const COLLAR_OUTLINE: readonly Vec2[] = [
  [-0.5, 0.1], [-0.68, -0.06], [-0.86, -0.28], [-0.92, -0.5], [-0.72, -0.62], [-0.36, -0.6], [0.02, -0.62],
  [0.42, -0.66], [0.82, -0.62], [1.08, -0.46], [1.0, -0.28], [0.78, -0.12], [0.52, 0.08], [0.2, 0.16],
  [-0.2, 0.16],
];

// The floppy peak at the crown, streaming to the right from its root at the origin.
const PEAK_OUTLINE: readonly Vec2[] = [
  [-0.16, 0.06], [-0.02, 0.17], [0.2, 0.22], [0.48, 0.23], [0.78, 0.19], [1.06, 0.07], [0.92, -0.02],
  [0.64, -0.08], [0.34, -0.12], [0.09, -0.11], [-0.11, -0.04], [-0.18, 0.0],
];

// The head seen through the cowl opening: a plain turned oval, base at local z 0.
const HEAD_PROFILE: readonly Vec2[] = [
  [0.2, 0.0], [0.28, 0.12], [0.33, 0.32], [0.335, 0.5], [0.3, 0.66], [0.22, 0.78], [0.11, 0.84], [0.0, 0.86],
];

const cowlGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: COWL_OUTLINE, depth: 0.62, bevel: 0.06 };
const collarGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: COLLAR_OUTLINE, depth: 0.56, bevel: 0.05 };
const peakGeometry: MeshSpec['geometry'] = { kind: 'extrude', outline: PEAK_OUTLINE, depth: 0.34, bevel: 0.03 };
const headGeometry: MeshSpec['geometry'] = { kind: 'lathe', profile: HEAD_PROFILE, segments: 16 };

/** Shared builder for the full and the reduced-motion (calm) play. */
function hoodGust(fx: Fx<Params>, calm: boolean): void {
  const { hoodSize, swing, flap, gustTime, rain, slant, spray, ripple } = fx.p as Record<Params, number>;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);
  // Gentle intensity response on the hood itself so the frame stays inside extent at high intensity.
  const S = 1.15 * hoodSize * (0.9 + 0.1 * fx.intensity);
  const phase = fx.rand.range(0, Math.PI * 2);
  const side = fx.rand.range(-0.045, 0.045);
  const hx = 0.03 * S;
  const gust = Math.max(0.2, gustTime);
  const tOf = (u: number): number => u * DURATION;

  // Visible envelope of the fittings: grow in quickly, hold, and collapse before the play ends.
  const open = (u: number): number => {
    const t = tOf(u);
    return ease.smooth(clamp01(t / 0.14)) * (1 - ease.smooth(clamp01((t - (DURATION - 0.3)) / 0.27)));
  };
  // Strength of the gust: quick attack to its peak, a short hold, then a release that has settled by the ending.
  const env = (u: number): number => {
    const t = tOf(u);
    const rise = ease.outCubic(clamp01(t / gust));
    const release = 1 - ease.smooth(clamp01((t - gust - 0.08) / Math.max(0.22, DURATION - 0.34 - gust - 0.08)));
    return rise * release;
  };
  const push = (u: number): number => env(u) * (calm ? 0.55 : 1);
  const flutter = (u: number): number => (calm ? 0 : env(u) * Math.sin(tOf(u) * 15 + phase));

  // The whole hood tips sideways about the neck base; the peak and the ties whip further.
  const swingRad = swing * DEG;
  const lean = (u: number): number => swingRad * push(u) + (0.02 + side) * open(u) + 0.05 * flutter(u);
  const flapRad = flap * DEG;
  const peakExtra = (u: number): number => flapRad * (0.12 + 0.58 * push(u) + 0.22 * flutter(u));
  const collarLean = (u: number): number => lean(u) * 1.15 + 0.08 * flapRad * flutter(u);
  const yaw = (u: number): number => -0.16 * push(u) - 0.05 * open(u);
  const sz = (u: number): number => S * open(u);

  // Live crown point in the cowl's local frame, carried along with its lean so the peak stays attached.
  const peakPos = (u: number): Vec3 => {
    const a = lean(u);
    const o = open(u);
    const rx = 0.14 * Math.cos(a) + 0.96 * Math.sin(a);
    const rz = -0.14 * Math.sin(a) + 0.96 * Math.cos(a);
    return [hx + rx * S * o, 0.0, HEAD_BASE * S + rz * S * o];
  };

  // 1. Head inside the hood (object part). Drawn first so the cowl rim overlaps it in flat views.
  fx.mesh({
    name: 'head', geometry: headGeometry, size: sz, pos: [hx + 0.01 * S, 0.06 * S, HEAD_BASE * S],
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.25, emissive: soft ? 0.04 : 0.01, fallback: 'none',
  });

  // 2. Shoulder cape: the lower hood, billowing and trailing further to the right than the cowl.
  fx.mesh({
    name: 'hood', geometry: collarGeometry, size: sz, pos: [hx, 0.0, HEAD_BASE * S],
    tilt: collarLean, rot: yaw, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35,
    emissive: soft ? 0.04 : 0.02, fallback: 'none',
  });

  // 3. Cowl shell: the thick arch wrapped around the head, tipped sideways around it by the gust.
  fx.mesh({
    name: 'hood', geometry: cowlGeometry, size: sz, pos: [hx, 0.0, HEAD_BASE * S],
    tilt: lean, rot: yaw, color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45,
    emissive: soft ? 0.05 : 0.02, fallback: 'none',
  });

  // 4. Floppy peak at the crown, whipping sideways past the cowl.
  fx.mesh({
    name: 'hood', geometry: peakGeometry, size: sz, pos: peakPos,
    tilt: (u: number): number => lean(u) + peakExtra(u), rot: yaw,
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.4, emissive: soft ? 0.06 : 0.02, fallback: 'none',
  });

  // 5. Two wide neck ties streaming in the wind, one in front of the hood and one behind it, waving in depth.
  const flapNorm = flap / 26;
  const tieReach = (1.5 + 0.55 * flapNorm) * S;
  fx.ribbon({
    name: 'hood', color: ['primary', 'accent', 'core'], glow: soft ? 0.18 : 0, segments: 22,
    alpha: (u: number): number => open(u),
    width: (u: number): number => 0.22 * S * open(u) * (0.32 + 0.68 * env(u)),
    taper: (s: number): number => 1 - 0.4 * s,
    path: (s, u): Vec3 => {
      const t = tOf(u);
      const p = push(u);
      const reach = tieReach * (0.42 + 0.58 * p);
      const wave = Math.sin(s * 5.4 - t * 10 + phase);
      return [
        -0.5 * S + s * reach,
        (1.0 - 0.2 * s * s * (1 - 0.55 * p) + 0.16 * s * p + 0.14 * s * wave * (0.35 + 0.65 * p)) * S,
        (0.34 + 0.14 * Math.sin(s * 3.2 + t * 5 + phase)) * S,
      ];
    },
  });
  const tieReachB = tieReach * 0.78;
  fx.ribbon({
    name: 'hood', color: ['primary', 'accent', 'core'], glow: soft ? 0.16 : 0, segments: 20,
    alpha: (u: number): number => open(u),
    width: (u: number): number => 0.17 * S * open(u) * (0.3 + 0.7 * env(u)),
    taper: (s: number): number => 1 - 0.4 * s,
    path: (s, u): Vec3 => {
      const t = tOf(u);
      const p = push(u);
      const wave = Math.sin(s * 5.0 - t * 12 + phase + 1.6);
      return [
        0.34 * S + s * tieReachB,
        (1.02 - 0.2 * s * s * (1 - 0.5 * p) + 0.12 * s * p + 0.12 * s * wave * (0.35 + 0.65 * p)) * S,
        (-0.36 + 0.16 * Math.sin(s * 3.0 + t * 6 + phase + 2.1)) * S,
      ];
    },
  });

  // 6. Puddle on the floor beneath the hood and two rain rings spreading on the wet ground.
  const puddleR = 1.05 * ripple * S ** 0.8;
  fx.shape(rainHoodPuddle, {
    name: 'puddle', space: 'ground', pos: [0.08, 0.02], size: (u: number): number => puddleR * open(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.04 : 0,
    p: { phase, rings: calm ? 0.55 : 1 },
  });
  const dropRing = (at: number, x: number, y: number, size: number): void => {
    fx.shape(ring, {
      name: 'puddle', space: 'ground', at, dur: 0.62, pos: [x * S, y * S], size: size * Math.sqrt(ripple * S),
      color: 'accent', color2: 'primary', glow: soft ? 0.25 : 0,
      alpha: (u: number): number => 1 - ease.smooth(clamp01((u - 0.2) / 0.8)),
      p: { radius: ramp(0.16, 0.86, ease.out), width: ramp(0.17, 0.03), bloom: 0.6 },
    });
  };
  dropRing(0.24, 0.74, 0.12, 0.5);
  dropRing(0.62, -0.44, 0.3, 0.44);

  // 7. Wind streamlines sweeping left to right through the hood's depth, with a slant set by the wind.
  const slantK = calm ? 0.4 : 1;
  const gustSpeed = (3.4 + 1.4 * slant) * (calm ? 0.55 : 1);
  fx.field({
    name: 'gust', sprite: 'mote',
    at: 0.04, dur: 1.05, rate: (120 + 30 * slant) * fx.intensity, life: 0.42,
    from3d: { shape: 'box', at: [-1.0 * S, 1.45 * S, 0], w: 1.4 * S, h: 1.5 * S, d: 1.7 * S },
    dir: 0.02, spread: 0.2, speed: [gustSpeed, gustSpeed + 1.8],
    gravity: [0.8, -0.5], drag: 0.7,
    flow: { strength: 0.35, scale: 0.5, z: 0.55, scroll: 0.9 },
    size: [0.016, 0.032], aspect: [8.0, 13.0], rot: 'velocity',
    sizeOver: keys([0, 0.4], [0.2, 1], [0.8, 0.9], [1, 0.15]),
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.85], [1, 0]),
    color: ['accent', 'core', 'primary'],
    alpha: soft ? 0.78 : 1, glow: soft ? 0.8 : 0,
  });

  // 8. Sideways-driven rain: a deep 3D sheet of streaks falling down and across to the right.
  const rainDir = -Math.PI / 2 + (0.35 + 0.55 * slant) * slantK;
  const rainGx = 2.4 * slant * (calm ? 0.35 : 1);
  fx.field({
    name: 'rain', sprite: 'spark', material: 'water',
    at: 0.04, dur: 1.08, rate: rain * fx.intensity, life: [0.48, 0.68],
    from3d: { shape: 'box', at: [-0.75 * S, 2.55 * S, 0], w: 2.0 * S, h: 0.4 * S, d: 2.0 * S },
    dir: rainDir, spread: 0.1, speed: [2.4, 3.2],
    gravity: [rainGx, -6.0], drag: 0.6,
    size: [0.032, 0.056], aspect: [4.5, 7.5], rot: 'velocity',
    sizeOver: keys([0, 0.7], [0.15, 1], [0.8, 0.9], [1, 0.2]),
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'],
    alpha: soft ? 0.95 : 1, glow: soft ? 0.75 : 0,
  });

  // 9. Droplets flung off the snapped hood peak and rim as the gust peaks.
  const sprayAt = Math.max(0.05, gust * 0.58);
  const sprayX = hx + 0.72 * S;
  const sprayY = 1.36 * S;
  const spraySpeed = 0.6 + 0.4 * S;
  fx.sprites({
    name: 'spray', sprite: 'mote', material: 'water',
    at: sprayAt, emit: 0.3, count: spray * fx.intensity, life: [0.32, 0.62],
    from: { shape: 'disc', at: [sprayX, sprayY], r: 0.38 * S },
    flight: { from3d: { shape: 'sphere', at: [sprayX, sprayY, 0.05], r: 0.36 * S }, tilt: 0.16, dragZ: 1.4, flowZ: 0.25 },
    dir: 0.05, spread: 0.95,
    speed: [(1.2 + 0.9 * slant) * spraySpeed * (calm ? 0.5 : 1), (2.0 + 1.2 * slant) * spraySpeed * (calm ? 0.5 : 1)],
    gravity: 8.5, drag: 2.2,
    wobble: { amp: 0.06, freq: 3.4 },
    size: [0.032 * k, 0.066 * k], aspect: [1.3, 2.2], rot: 'velocity',
    velocityStretch: { amount: 0.16, max: 2 },
    sizeOver: (u: number): number => 1 - ease.smooth(clamp01((u - 0.25) / 0.75)),
    alphaOver: keys([0, 0], [0.08, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'primary', 'accent'],
    alpha: soft ? 0.95 : 1, glow: soft ? 0.55 : 0,
  });

  fx.sound('wind', { at: 0.03, volume: 0.42 });
  fx.sound('splash', { at: sprayAt + 0.02, volume: 0.28 });
}

export default defineEffect({
  id: 'wind.rain-hood-sideways',
  title: 'Rain hood blown sideways',
  category: 'wind',
  use: 'Play on a rain-soaked character when a sudden gust catches their hood and tips it sideways around the head.',
  find: {
    en: ['wind blows rain hood sideways', 'gust pushes hood off head', 'rain hood whipped sideways', 'storm wind on a hood'],
    zh: ['风把雨帽吹到一边', '大风吹歪雨帽', '雨帽被风吹侧', '狂风吹动雨帽'],
  },
  events: ['dash'],
  timing: 'once',
  duration: DURATION,
  center: [0.06, 1.25],
  extent: 2.1,
  extentMax: 2.9,
  kind: 'strips',
  objects: ['hood', 'head'],
  params: {
    hoodSize: { default: 1, min: 0.8, max: 1.25, about: 'Overall size of the rain hood and head.' },
    swing: { default: 30, min: 14, max: 46, about: 'Degrees the gust tips the hood sideways around the head.' },
    flap: { default: 26, min: 8, max: 44, about: 'Degrees the hood peak and ties whip out sideways.' },
    gustTime: { default: 0.62, min: 0.42, max: 0.86, about: 'Seconds until the gust peaks.' },
    rain: { default: 130, min: 55, max: 260, about: 'Raindrops driven across the scene per second.' },
    slant: { default: 0.85, min: 0.35, max: 1.5, about: 'How steeply the wind drives the rain and streamlines sideways.' },
    spray: { default: 24, min: 8, max: 44, about: 'Droplets flung off the hood and peak.' },
    ripple: { default: 1, min: 0.5, max: 1.5, about: 'Size of the puddle and rain rings on the ground.' },
  },
  variants: {
    squall: {
      about: 'A hard gale bends a dark navy oilskin hood far sideways and drives a thick sheet of rain past it.',
      colors: ['#3f6a86', '#16304a', '#a8ecff', '#e6fbff'],
      params: { swing: 44, flap: 42, slant: 1.4, rain: 200, spray: 40, ripple: 1.25 },
    },
    drizzle: {
      about: 'A gentle breeze tips a mossy hood slightly as light rain drifts past and slow rings spread on the puddle.',
      colors: ['#5f8c73', '#274040', '#c6dfae'],
      speed: 0.8,
      params: { swing: 15, flap: 10, slant: 0.4, rain: 60, spray: 10, gustTime: 0.8 },
    },
    steep: {
      about: 'A sudden heavy gust throws a crimson hood sideways in a quick snap with a dense burst of drops and a wide puddle.',
      colors: ['#b23a52', '#4c142c', '#ffc978', '#fff3d6'],
      speed: 1.15,
      params: { swing: 38, flap: 34, gustTime: 0.44, rain: 150, spray: 34, ripple: 1.35 },
    },
  },
  build(fx) {
    hoodGust(fx, false);
  },
  reduced(fx) {
    hoodGust(fx, true);
  },
});
