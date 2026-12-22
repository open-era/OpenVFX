import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lampHalo, roadPool } from '../../shapes/truck-taillight-mist.ts';

type Params =
  | 'mistRate'
  | 'mistSize'
  | 'drift'
  | 'lampGlow'
  | 'propSize'
  | 'lift'
  | 'motes'
  | 'pulse'
  | 'poolSize';

/** Three seconds: a whole number of drawings at 15 fps toon (45) and 12 fps pixel (36); every life divides it. */
const PERIOD = 3;
/** Seconds after stop(): the mist thins out and the truck corner, lamps and their glow close away. */
const RELEASE = 0.9;

// Truck rear panels and wheel, as flat outlines (right, up) extruded along depth; 1 = default prop scale.
const BODY_OUTLINE: readonly [number, number][] = [
  [-0.89, -0.78], [0.89, -0.78], [0.89, 0.62], [0.66, 0.78], [-0.66, 0.78], [-0.89, 0.62],
];
const LAMP_HOUSING_OUTLINE: readonly [number, number][] = [
  [-0.40, -0.50], [0.40, -0.50], [0.44, -0.46], [0.44, 0.46],
  [0.40, 0.50], [-0.40, 0.50], [-0.44, 0.46], [-0.44, -0.46],
];
const LENS_OUTLINE: readonly [number, number][] = [
  [-0.30, -0.16], [0.30, -0.16], [0.30, 0.16], [-0.30, 0.16],
];
const FENDER_OUTLINE: readonly [number, number][] = [
  [-0.71, -0.07], [0.71, -0.07], [0.71, 0.07], [-0.71, 0.07],
];

/** A regular polygon outline, for the extruded wheel and hub solids. */
function circleOutline(radius: number, sides: number): readonly [number, number][] {
  return Array.from({ length: sides }, (_, i) => {
    const a = (i * TAU) / sides;
    return [Math.cos(a) * radius, Math.sin(a) * radius] as [number, number];
  });
}
const TYRE_OUTLINE = circleOutline(0.56, 20);
const HUB_OUTLINE = circleOutline(0.24, 12);

/** Shared builder for the full play and the calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { mistRate, mistSize, drift, lampGlow, propSize, lift, motes, pulse, poolSize } = fx.p;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const S = propSize;
  const driftNow = drift * (calm ? 0.62 : 1);
  const salt = fx.rand.next();

  // Flat themes enlarge small marks by up to `chunk`; pre-shrink so a puff keeps its size there.
  const pScale = mistSize / chunk;
  const glowA = clamp01(0.34 + 0.56 * lampGlow);
  const haloR = (0.36 + 0.58 * lampGlow) * S;
  const rateSoft = mistRate;
  const rateFlat = Math.max(8, mistRate * 0.27);
  const mistRateNow = (soft ? rateSoft : rateFlat) * n;

  // Lamps breathe once per period; calm (reduced motion) keeps them nearly steady.
  const lit = (u: number): number => clamp01(1 - pulse * (calm ? 0.14 : 0.5 - 0.5 * Math.cos(TAU * u)));

  // Closing curves: everything collapses to nothing well before the release ends.
  const closeShut = (e: number): number => {
    const v = 1 - ease.in(clamp01(e / 0.72));
    return flat && v < 0.22 ? 0 : v;
  };
  const closeFade = (e: number): number => 1 - ease.in(clamp01(e / 0.78));
  const meshClose = flat ? { size: closeShut } : { size: closeShut, alpha: closeFade };
  const shapeClose = flat ? { size: closeShut } : { alpha: closeFade };
  const fieldClose = flat ? { size: closeShut } : { alpha: closeFade };

  // Growing rolls and dispersing thin-out over each puff's life.
  const grow = keys([0, 0.3], [0.2, 0.75], [0.55, 1.1], [0.82, 1.2], [1, flat ? 0.06 : 1.35]);
  const thin = keys([0, 0.5], [0.14, 1], [0.56, 0.82], [0.83, 0.3], [1, 0]);
  const moteFade = keys([0, 0], [0.12, 1], [0.68, 0.85], [1, 0]);

  const mistPaint: readonly Role[] = ['secondary', 'primary', 'accent', 'core'];
  const litPaint: readonly Role[] = ['primary', 'accent', 'core'];
  const motePaint: readonly Role[] = ['core', 'accent', 'primary'];

  // ---- 1. Truck rear corner props, standing in space (ground axes: right, away, height).
  const bodyPos: [number, number, number] = [0.95 * S, 0, 1.02 * S];
  const fenderPos: [number, number, number] = [-0.52 * S, 0.02 * S, 1.16 * S];
  const tyrePos: [number, number, number] = [-0.58 * S, 0.16 * S, 0.56 * S];
  const hubPos: [number, number, number] = [-0.58 * S, -0.02 * S, 0.56 * S];
  const lampX = 1.27 * S;
  const housingPos: [number, number, number] = [lampX, -0.30 * S, 1.22 * S];
  const upperLensPos: [number, number, number] = [lampX, -0.42 * S, 1.43 * S];
  const lowerLensPos: [number, number, number] = [lampX, -0.42 * S, 1.01 * S];

  fx.mesh({
    name: 'truckBody', pos: bodyPos, size: S, fallback: 'none',
    geometry: { kind: 'extrude', outline: BODY_OUTLINE, depth: 0.42, bevel: 0.05 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0.02,
    close: meshClose,
  });
  fx.mesh({
    name: 'truckBody', pos: fenderPos, size: S, fallback: 'none',
    geometry: { kind: 'extrude', outline: FENDER_OUTLINE, depth: 0.44, bevel: 0.03 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.38, emissive: 0.02,
    close: meshClose,
  });
  fx.mesh({
    name: 'tyre', pos: tyrePos, size: S, fallback: 'none',
    geometry: { kind: 'extrude', outline: TYRE_OUTLINE, depth: 0.36, bevel: 0.07 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.48, emissive: 0,
    close: meshClose,
  });
  fx.mesh({
    name: 'tyre', pos: hubPos, size: S, fallback: 'none',
    geometry: { kind: 'extrude', outline: HUB_OUTLINE, depth: 0.12, bevel: 0.03 },
    color: 'accent', color2: 'primary', color3: 'core', rim: 0.62, emissive: 0.04,
    close: meshClose,
  });
  fx.mesh({
    name: 'taillight', pos: housingPos, size: S, fallback: 'none',
    geometry: { kind: 'extrude', outline: LAMP_HOUSING_OUTLINE, depth: 0.14, bevel: 0.025 },
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.52, emissive: 0.08,
    close: meshClose,
  });
  for (const lensPos of [upperLensPos, lowerLensPos]) {
    fx.mesh({
      name: 'taillight', pos: lensPos, size: S, fallback: 'none',
      geometry: { kind: 'extrude', outline: LENS_OUTLINE, depth: 0.09, bevel: 0.018 },
      color: 'primary', color2: 'core', color3: 'accent', rim: 0.25, emissive: 0.95,
      close: meshClose,
    });
  }

  // ---- 2. The tail lamps' glow: a halo over each lens and a pool of lamp light thrown across the road.
  for (const lensY of [1.43, 1.01]) {
    fx.shape(lampHalo, {
      name: 'lampGlow',
      pos: [lampX, lensY * S, 0.5 * S],
      size: (u: number) => haloR * (0.86 + 0.14 * lit(u)),
      color: 'accent', color2: 'core',
      alpha: (u: number) => clamp01(lit(u) * glowA),
      glow: soft ? 0.85 : 0.1,
      p: { radius: 0.95, power: 1.9, inner: 0.36, flatScale: 0.6 },
      close: shapeClose,
    });
  }
  fx.shape(roadPool, {
    name: 'lampGlow', space: 'ground',
    pos: [0.46 * S, 0, 0.02],
    size: [
      (u: number) => poolSize * (0.78 + 0.22 * lit(u)),
      (u: number) => poolSize * 0.4 * (0.8 + 0.2 * lit(u)),
    ],
    color: 'primary', color2: 'secondary',
    alpha: flat ? 1 : (u: number) => clamp01(lit(u) * glowA),
    glow: soft ? 0.55 : 0.05,
    p: { mottle: 0.42, power: 1.5, salt },
    close: shapeClose,
  });
  fx.light({
    name: 'lampGlow',
    color: 'primary',
    intensity: (u: number) => (1 + 1.4 * lampGlow) * lit(u),
    radius: haloR * 2.3,
    pos: [lampX, 1.22 * S],
  });

  // ---- 3. Mist rolling off the rear tyre, spreading through depth with real buoyancy and drag.
  fx.field({
    name: 'mist', sprite: 'puff',
    rate: mistRateNow, life: [0.75, 1.5],
    from: { shape: 'box', w: 0.5 * S, h: 0.32 * S, at: [-0.52 * S, 0.18 * S] },
    from3d: { shape: 'box', w: 0.54 * S, h: 0.36 * S, d: 0.86 * S, at: [-0.52 * S, 0.2 * S, 0.34 * S] },
    dir: 0.12, spread: 0.6, tilt: 0.34,
    speed: [0.4 * driftNow, 1.35 * driftNow],
    drag: 1.0, gravity: -0.85 * lift * (calm ? 0.65 : 1),
    size: [0.95 * pScale, 1.65 * pScale],
    sizeOver: grow, aspect: [1.06, 1.5],
    spin: calm ? [-0.2, 0.2] : [-1.2, 1.2],
    color: mistPaint,
    alpha: flat ? 1 : 0.68, alphaOver: thin,
    glow: soft ? 0.25 : 0,
    flow: { strength: 0.14, scale: 0.7, scroll: 0.5, z: 0.24 },
    close: fieldClose,
  });

  // ---- 4. Mist already hanging in front of the lamps, catching the red light as it curls upward.
  fx.field({
    name: 'litMist', sprite: 'puff',
    rate: Math.max(5, mistRateNow * 0.75), life: [0.75, 1.5],
    from: { shape: 'box', w: 1.0 * S, h: 0.85 * S, at: [0.95 * S, 0.6 * S] },
    from3d: { shape: 'box', w: 1.05 * S, h: 0.8 * S, d: 0.85 * S, at: [0.95 * S, 0.58 * S, 0.62 * S] },
    dir: Math.PI / 2 + 0.16, spread: 0.85, tilt: 0.36,
    speed: [0.22 * driftNow, 0.72 * driftNow],
    drag: 1.25, gravity: -0.7 * lift * (calm ? 0.65 : 1),
    size: [0.8 * pScale, 1.35 * pScale],
    sizeOver: grow, aspect: [1.06, 1.45],
    spin: calm ? [-0.18, 0.18] : [-1.0, 1.0],
    color: litPaint,
    alpha: flat ? 1 : 0.64, alphaOver: thin,
    glow: soft ? 0.78 : 0.1,
    flow: { strength: 0.09, scale: 0.55, scroll: 0.45, z: 0.16 },
    close: fieldClose,
  });

  // ---- 5. Glowing grit motes shed by the tyre and lifted toward the lamps.
  fx.field({
    name: 'motes', sprite: 'mote',
    rate: Math.max(4, motes * (soft ? 1.1 : 0.75)) * n, life: [0.5, 1.0],
    from: { shape: 'disc', r: 0.3 * S, at: [-0.5 * S, 0.12 * S] },
    from3d: { shape: 'sphere', r: 0.32 * S, at: [-0.5 * S, 0.16 * S, 0.24 * S] },
    dir: 0.14, spread: 0.7, tilt: 0.42,
    speed: [0.35 * driftNow, 1.5 * driftNow],
    drag: 1.15, gravity: -0.3 * lift * (calm ? 0.65 : 1),
    size: [0.03, 0.06],
    sizeOver: keys([0, 0.22], [0.25, 1], [0.68, 0.82], [1, 0.05]),
    spin: calm ? [-0.3, 0.3] : [-2.2, 2.2],
    color: motePaint,
    alpha: flat ? 1 : 0.94, alphaOver: moteFade,
    glow: soft ? 0.9 : 0.3,
    flow: { strength: 0.18, scale: 0.45, scroll: 0.8, z: 0.22 },
    close: fieldClose,
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.62 });
  fx.sound('hiss', { loop: true, volume: 0.16, pitch: 0.9 });
}

export default defineEffect({
  id: 'vehicle.truck-taillight-tyre-mist',
  title: 'Truck tire mist in red taillights',
  category: 'vehicle',
  use: 'Play at the rear corner of an idling or rolling truck at night: mist sheds off the rear tyre and hangs in the red glow of the tail lamps.',
  find: {
    en: [
      'truck tire mist in taillights',
      'tyre mist lit by red taillights',
      'truck wheel mist red tail lights night',
      'diesel mist around rear truck lamps',
      'mist rolling past truck brake lights',
    ],
    zh: ['卡车尾灯里的轮胎雾气', '货车轮胎雾气与红色尾灯', '尾灯照亮轮胎水雾', '卡车后轮白烟红灯'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.72,
  extentMax: 2.55,
  center: [0.42, 1.13],
  kind: 'vapour',
  objects: ['truckBody', 'tyre', 'taillight'],
  params: {
    mistRate: { default: 44, min: 20, max: 70, about: 'Mist puffs born at the tyre every second.' },
    mistSize: { default: 0.3, min: 0.22, max: 0.42, about: 'Half width of a fresh mist puff, in units.' },
    drift: { default: 0.85, min: 0.45, max: 1.3, about: 'How fast the mist rolls off the tyre toward the lamps.' },
    lampGlow: { default: 0.8, min: 0.35, max: 1.25, about: 'Reach and brightness of the lamp halo and the light pool on the road.' },
    propSize: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the truck rear corner, wheel and lamp cluster.' },
    lift: { default: 0.55, min: 0.2, max: 1, about: 'How high the warm mist rises off the road.' },
    motes: { default: 18, min: 8, max: 36, about: 'Glowing grit motes the tyre sheds per second.' },
    pulse: { default: 0.35, min: 0.08, max: 0.7, about: 'How deeply the tail lamps breathe once per cycle.' },
    poolSize: { default: 1.2, min: 0.85, max: 1.7, about: 'Half width of the pool of lamp light on the road.' },
  },
  variants: {
    redTail: {
      about: 'Classic red taillights glowing through thick diesel mist on a dark highway.',
      colors: ['#ff3d2e', '#7a1412', '#ffb199', '#fff1e6'],
      params: { mistRate: 52, mistSize: 0.34, lampGlow: 0.95, pulse: 0.42, motes: 24 },
    },
    brakeHeat: {
      about: 'A hard, hot brake light with dense mist pouring around wide amber lamps.',
      colors: ['#ff8a2a', '#7a2c0a', '#ffd08a', '#fff7e6'],
      params: { mistRate: 62, mistSize: 0.4, drift: 1.15, lampGlow: 1.2, lift: 0.35, motes: 34, pulse: 0.12, poolSize: 1.55 },
    },
    coldIdle: {
      about: 'A cold white-blue idle with thin fast mist and a small cool lamp glow.',
      colors: ['#9fd4ff', '#22457a', '#e4f7ff', '#ffffff'],
      params: { mistRate: 26, mistSize: 0.24, drift: 0.7, lampGlow: 0.5, lift: 0.9, motes: 12, pulse: 0.2, propSize: 0.92, poolSize: 1.05 },
    },
    slowCrawl: {
      about: 'A slow rolling crawl with big low billows and a softly breathing lamp.',
      colors: ['#ff2f5e', '#5c0f2e', '#ff9fb8', '#fff0f5'],
      speed: 0.8,
      params: { mistRate: 38, mistSize: 0.42, drift: 0.55, lampGlow: 0.8, lift: 0.25, motes: 16, pulse: 0.6, poolSize: 1.45 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
