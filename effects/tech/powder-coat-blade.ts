import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { billow } from '../../shapes/matter.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'bladeSize'
  | 'coatTime'
  | 'coatThickness'
  | 'sprayCount'
  | 'spraySpeed'
  | 'sprayFan'
  | 'grainSize'
  | 'cloudSize'
  | 'cloudDensity'
  | 'floorRadius';

/** Whole play: pale powder is sprayed onto a standing steel blade, creeps over it as a coat, and settles to dust. */
const D = 2.8;
const T = (u: number): number => u * D;

/** Steel blade in local units (right, up), base on the guard; `size` scales it. */
const BLADE_OUTLINE = [
  [-0.075, 0.0],
  [0.075, 0.0],
  [0.088, 0.10],
  [0.082, 0.62],
  [0.068, 1.06],
  [0.038, 1.24],
  [0.0, 1.32],
  [-0.038, 1.24],
  [-0.068, 1.06],
  [-0.082, 0.62],
  [-0.088, 0.10],
] as const;
/** The powder coat shell: the blade outline a hair larger, so it wraps the steel when full. */
const COAT_OUTLINE = BLADE_OUTLINE.map(([x, y]) => [x * 1.03, y * 1.02] as const);
/** Swept crossguard with upswept wing tips (extrude outline in local right/up). */
const GUARD_OUTLINE = [
  [-0.335, 0.0],
  [0.335, 0.0],
  [0.352, 0.055],
  [0.305, 0.118],
  [0.115, 0.080],
  [-0.115, 0.080],
  [-0.305, 0.118],
  [-0.352, 0.055],
] as const;
/** Turned grip and pommel profiles (radius, height), bottom to top. */
const GRIP_PROFILE = [
  [0.052, -0.145],
  [0.061, -0.120],
  [0.057, -0.055],
  [0.053, 0.0],
  [0.057, 0.055],
  [0.061, 0.120],
  [0.052, 0.145],
] as const;
const POMMEL_PROFILE = [
  [0.042, -0.058],
  [0.070, -0.042],
  [0.083, 0.0],
  [0.070, 0.042],
  [0.042, 0.058],
] as const;

/** Anchor heights along the standing blade (effect units before bladeSize). */
const POMMEL_Z = 0.062;
const GRIP_Z = 0.262;
const GUARD_Z = 0.405;
const BLADE_Z = 0.505;

/** Powder gun nozzle in effect space: right, height, depth toward the viewer. */
const NOZ_X = 1.02;
const NOZ_Y = 1.34;
const NOZ_Z = 0.40;
/** Aim point on the blade mid-blade; the jet runs from the nozzle toward it. */
const AIM_X = 0.02;
const AIM_Y = 1.0;
const SPRAY_DIR = Math.atan2(AIM_Y - NOZ_Y, AIM_X - NOZ_X);
const SPRAY_TILT = -Math.atan2(NOZ_Z, Math.hypot(AIM_X - NOZ_X, AIM_Y - NOZ_Y));

/** Moments in seconds. */
const tSpray = 0.1;
const tCoat = 0.3;
const tCool = D - 0.62;

/** Shared builder for normal and reduced-motion plays. `calm` keeps the coat and sounds while steadying the cloud. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { bladeSize, coatTime, coatThickness, sprayCount, spraySpeed, sprayFan, grainSize, cloudSize, cloudDensity, floorRadius } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const s = bladeSize * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();

  // Beats across the play.
  const tComplete = tCoat + coatTime;
  const close = (u: number): number => 1 - ease.inOut(clamp01((T(u) - tCool) / (D - tCool)));
  const turn = (u: number): number => ease.inOut(clamp01((T(u) - tCoat) / coatTime));

  // ---- 1. Floor contact: a pale powder pool and an expanding dust ring at the blade's foot.
  const POOL_R = 0.52;
  const poolGrow = (u: number): number => ease.outCubic(clamp01((T(u) - 0.18) / 1.05));
  const poolSize = (u: number): number => POOL_R * s * floorRadius * (0.4 + 0.6 * poolGrow(u)) * close(u);
  const RING_R = 0.86;
  const ringGrow = (u: number): number => ease.outCubic(clamp01((T(u) - 0.28) / 1.1));
  const ringWide = (u: number): number =>
    ease.outCubic(clamp01((T(u) - 0.28) / 0.22)) * (1 - ease.in(clamp01((T(u) - 1.25) / 0.85)));
  if (flat) {
    fx.shape(disc, {
      name: 'floorDust', space: 'ground', dur: D, pos: [0, 0], size: poolSize,
      color: 'accent', color2: 'core', glow: 0, p: { radius: 0.85, hole: -0.1, bloom: 0 },
    });
    fx.shape(solidRing, {
      name: 'floorDust', space: 'ground', dur: D, pos: [0, 0], size: RING_R * s * floorRadius,
      color: 'secondary', color2: 'secondary', glow: 0, alpha: (u: number) => 0.95 * ringWide(u),
      p: { radius: (u: number) => 0.2 + 0.6 * ringGrow(u), width: (u: number) => 0.15 * (0.35 + 0.65 * ringWide(u)) },
    });
  } else {
    fx.shape(glow, {
      name: 'floorDust', space: 'ground', dur: D, pos: [0, 0], size: (u: number) => POOL_R * s * floorRadius * (0.45 + 0.55 * poolGrow(u)),
      color: 'accent', color2: 'core', glow: 0.5, alpha: (u: number) => 0.72 * poolGrow(u) * close(u), p: { radius: 1, power: 2 },
    });
    fx.shape(ring, {
      name: 'floorDust', space: 'ground', dur: D, pos: [0, 0], size: RING_R * s * floorRadius,
      color: 'secondary', color2: 'core', glow: 0.6, alpha: (u: number) => 0.8 * ringWide(u),
      p: { radius: (u: number) => 0.2 + 0.6 * ringGrow(u), width: (u: number) => 0.09 * ringWide(u), bloom: 1 },
    });
  }
  // Powder grains shaken loose over the blade, falling to the floor around its foot.
  fx.sprites({
    name: 'floorDust', sprite: 'mote', at: 0.42, emit: 0.85,
    count: Math.max(1, Math.round(26 * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.55, 0.95],
    from: { shape: 'disc', r: 0.34 * s, at: [0, 0.38 * s] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.38 * s, 0.16 * s], r: 0.34 * s }, dragZ: 1.1 },
    speed: [0.04 * s, 0.24 * s], drag: 0.6, gravity: 2.2 * s,
    size: [0.45 * grainSize * s, 0.9 * grainSize * s],
    sizeOver: keys([0, 0.75], [0.22, 1], [0.8, 0.85], [1, 0]),
    alphaOver: flat ? 1 : fade(0.05, 0.4),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.45 : 0.15,
  });

  // ---- 2. The steel blade prop: extruded blade and guard, turned grip and pommel, all standing on the floor.
  const propAlpha = flat ? 1 : (u: number) => close(u);
  const propSize = (u: number): number => s * close(u);
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'extrude', outline: BLADE_OUTLINE, depth: 0.07, bevel: 0.01 },
    pos: [0, 0, BLADE_Z * s], size: propSize, color: 'primary', color2: 'secondary', color3: 'core',
    rim: 0.7, emissive: 0.1, alpha: propAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'extrude', outline: GUARD_OUTLINE, depth: 0.1, bevel: 0.012 },
    pos: [0, 0, GUARD_Z * s], size: propSize, color: 'secondary', color2: 'secondary', color3: 'core',
    rim: 0.65, emissive: 0.08, alpha: propAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'lathe', profile: GRIP_PROFILE, segments: 10 },
    pos: [0, 0, GRIP_Z * s], size: propSize, color: 'secondary', color2: 'secondary', color3: 'core',
    rim: 0.6, emissive: 0.06, alpha: propAlpha, fallback: 'none',
  });
  fx.mesh({
    name: 'blade', dur: D, geometry: { kind: 'lathe', profile: POMMEL_PROFILE, segments: 10 },
    pos: [0, 0, POMMEL_Z * s], size: propSize, color: 'secondary', color2: 'secondary', color3: 'core',
    rim: 0.65, emissive: 0.08, alpha: propAlpha, fallback: 'none',
  });

  // ---- 3. The pale powder coat: a shell wrapping the blade, creeping up from the guard as it turns.
  const coatScale = 0.96 + 0.14 * coatThickness;
  fx.mesh({
    name: 'coat', dur: D, geometry: { kind: 'extrude', outline: COAT_OUTLINE, depth: 0.078, bevel: 0.012 },
    pos: [0, 0, BLADE_Z * s],
    size: flat ? (u: number) => s * coatScale * turn(u) * close(u) : s * coatScale,
    color: 'core', color2: 'accent', color3: 'primary',
    rim: 0.6, emissive: 0.3,
    alpha: flat ? 1 : (u: number) => turn(u) * close(u),
    erode: flat ? 0 : (u: number) => 1 - 0.985 * turn(u),
    fallback: 'none',
  });

  // ---- 4. The powder jet: a pale puff at the nozzle while the gun sprays, and grains flung in a 3D cone.
  const jetEnv = (u: number): number => ease.outCubic(clamp01(u / 0.12)) * (1 - ease.in(clamp01((u - 0.72) / 0.28)));
  const nozzlePos = (): readonly [number, number, number] => [NOZ_X * s, NOZ_Y * s, NOZ_Z * s];
  if (flat) {
    fx.shape(disc, {
      name: 'spray', at: tSpray, dur: 0.74, pos: nozzlePos(), size: (u: number) => 0.16 * s * jetEnv(u),
      color: 'primary', color2: 'core', glow: 0, p: { radius: 0.85, hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'spray', at: tSpray, dur: 0.74, pos: nozzlePos(),
      size: (u: number) => (0.16 + 0.04 * Math.sin(u * TAU * 3 + phase * TAU)) * s,
      color: 'core', color2: 'primary', glow: 0.6, alpha: (u: number) => 0.9 * jetEnv(u), p: { radius: 1, power: 2 },
    });
  }
  fx.field({
    name: 'spray', sprite: 'mote', at: tSpray, emit: 0.72,
    count: Math.max(1, Math.round((sprayCount + 10) * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.4, 0.72],
    from3d: { shape: 'cone', r: 0.15 * s, h: 0.32 * s, at: [NOZ_X * s, NOZ_Y * s, NOZ_Z * s] },
    dir: SPRAY_DIR, tilt: SPRAY_TILT, spread: sprayFan,
    speed: [1.6 * spraySpeed * s, 3.7 * spraySpeed * s],
    gravity: 0.8 * s, drag: 1.8, dragZ: 1.8,
    size: [0.55 * grainSize * s, grainSize * s], aspect: [1, 1.5],
    sizeOver: keys([0, 0.78], [0.14, 1], [0.76, 0.85], [1, 0]),
    alphaOver: flat ? 1 : fade(0.04, 0.3),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.45 : 0.16,
  });

  // ---- 5. The billowing pale powder cloud: a 3D volume with a billow fallback, plus drifting puffs.
  const cloudAt = 0.15;
  const cloudDur = D - cloudAt - 0.28;
  const grow = (u: number): number => ease.outCubic(clamp01(u / 0.16));
  const collapse = (u: number): number => 1 - ease.in(clamp01((u - 0.76) / 0.24));
  const volG = (u: number): number => (flat ? grow(u) * collapse(u) : 1);
  const cloudSpread = (u: number): number => ease.outCubic(clamp01(u / 0.42));
  const cloudW = (u: number): number => (0.24 + 0.3 * cloudSpread(u)) * cloudSize * s * volG(u);
  const cloudH = (u: number): number => (0.32 + 0.34 * cloudSpread(u)) * cloudSize * s * volG(u);
  const puffBase = keys([0, 0.35], [0.12, 1], [0.6, 0.86], [1, 0.15]);
  fx.volume({
    name: 'cloud', material: 'earth', color: 'core', color2: 'primary', color3: 'secondary', fallback: billow,
    at: cloudAt, dur: cloudDur,
    pos: (u: number) => [
      (0.88 - 0.54 * cloudSpread(u)) * s,
      (1.34 - 0.22 * cloudSpread(u) + 0.10 * u) * s,
    ] as const,
    size: [cloudW, cloudH] as const,
    thickness: 0.85,
    density: flat ? 1 : (u: number) => puffBase(u) * (0.62 + 0.38 * cloudDensity)
      * (0.84 + 0.16 * Math.sin(u * TAU * 1.4 + phase * TAU)),
    turbulence: calm ? 0.2 : 0.55,
    flow: calm ? 0.15 : 0.4,
    glow: 0.12,
    alpha: flat ? 1 : (u: number) => keys([0, 0], [0.14, 0.95], [0.58, 0.7], [1, 0])(u),
    p: { age: (u: number) => clamp01(u * 1.04), light: 2.0, relief: 1 },
  });
  fx.field({
    name: 'cloud', sprite: 'puff', at: 0.14, emit: 0.62,
    count: Math.max(1, Math.round(40 * cloudDensity * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.7, 1.05],
    from3d: { shape: 'box', w: 0.22 * s, h: 0.24 * s, d: 0.22 * s, at: [0.82 * s, 1.28 * s, 0.36 * s] },
    dir: SPRAY_DIR, spread: 0.5, tilt: SPRAY_TILT * 0.6,
    speed: [0.5 * s, 1.1 * s], drag: 1.6, dragZ: 1.5, gravity: -0.2 * s,
    size: [0.09 * cloudSize * s, 0.19 * cloudSize * s],
    sizeOver: keys([0, 0.3], [0.28, 1], [0.72, 1.18], [1, 0]),
    alphaOver: flat ? 1 : fade(0.12, 0.45),
    color: ['core', 'primary', 'accent'], glow: soft ? 0.28 : 0.1,
  });

  // ---- 6. Steel glints on the bare blade before the powder covers it.
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0.02, emit: 0.16,
    count: Math.max(1, Math.round(7 * fx.intensity * (calm ? 0.7 : 1))),
    life: [0.16, 0.32],
    from: { shape: 'box', w: 0.16 * s, h: 1.05 * s, at: [0, 1.08 * s] },
    flight: { from3d: { shape: 'sphere', at: [0, 1.08 * s, 0.06 * s], r: 0.42 * s }, tilt: 0.35, dragZ: 1.2 },
    speed: [0.02 * s, 0.16 * s], aspect: [1, 1.3],
    size: [0.045 * s, 0.075 * s],
    sizeOver: keys([0, 0.25], [0.3, 1], [0.78, 0.75], [1, 0]),
    alphaOver: flat ? 1 : fade(0.05, 0.3),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.9 : 0.3,
  });

  // ---- 7. Sounds and the small knock as the coat locks over the tip.
  fx.sound('whoosh', { at: tSpray, pitch: 1.18, volume: 0.35 });
  fx.sound('hiss', { at: 0.16, pitch: 1.05, volume: 0.3 });
  fx.sound('sparkle', { at: Math.min(D - 0.12, tCoat + coatTime * 0.86), pitch: 1.12, volume: 0.24 });
  if (!calm) fx.feel({ at: Math.min(D - 0.15, tComplete * 0.86), shake: 0.05, zoom: 0.012 });
}

export default defineEffect({
  id: 'tech.powder-coat-blade',
  title: 'Powder-coated steel blade',
  category: 'tech',
  use: 'Play at the foot of a standing steel blade when pale powder is sprayed over it and creeps into a matte coat; place it on the blade foot.',
  find: {
    en: ['powder coating a steel blade', 'pale powder on blade', 'powder spray coating', 'electrostatic powder coat', 'dusting a blade white', 'coated steel blade'],
    zh: ['粉末喷涂钢刃', '刀剑喷粉', '刀刃覆盖白粉', '粉末涂层'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: D,
  center: [0.15, 0.98],
  extent: 1.65,
  extentMax: 2.7,
  kind: 'spray',
  objects: ['blade'],
  params: {
    bladeSize: { default: 1, min: 0.75, max: 1.3, about: 'Overall scale of the standing blade and its coat in units; grows the prop, coat, jet target and floor dust together.' },
    coatTime: { default: 0.85, min: 0.45, max: 1.35, about: 'Seconds the pale coat takes to creep from the guard to the tip once the powder lands.' },
    coatThickness: { default: 1, min: 0.2, max: 2, about: 'How proud the pale coat sits over the steel; scales the coat shell from a thin skin to a thick shell.' },
    sprayCount: { default: 84, min: 24, max: 150, about: 'Powder grains flung from the nozzle onto the blade.' },
    spraySpeed: { default: 1, min: 0.6, max: 1.5, about: 'Speed of the powder jet from the nozzle; scales how hard the grains hit.' },
    sprayFan: { default: 0.42, min: 0.24, max: 0.7, about: 'Width of the spray fan in radians.' },
    grainSize: { default: 0.06, min: 0.04, max: 0.085, about: 'Size of the largest powder grain in units.' },
    cloudSize: { default: 1, min: 0.6, max: 1.5, about: 'Size of the pale powder cloud billowing around the blade.' },
    cloudDensity: { default: 1, min: 0.4, max: 1.6, about: 'Thickness of the billowing powder cloud and how many puffs drift in it.' },
    floorRadius: { default: 1, min: 0.6, max: 1.4, about: 'Reach of the pale dust pool and ring spreading on the floor at the blade foot.' },
  },
  variants: {
    quickCoat: {
      about: 'A fast pass: the powder snaps into a thin pale coat in about half the time under a lighter cloud.',
      speed: 1.15,
      params: { coatTime: 0.48, coatThickness: 0.85, sprayCount: 42, cloudDensity: 0.65, cloudSize: 0.85 },
    },
    thickDip: {
      about: 'A heavy dip: a big blade buried in a thick, proud pale coat under a dense billowing cloud.',
      speed: 0.85,
      params: { bladeSize: 1.22, coatTime: 1.1, coatThickness: 1.75, sprayCount: 104, cloudDensity: 1.45, cloudSize: 1.35, floorRadius: 1.28 },
    },
    charcoalCoat: {
      about: 'Dark graphite powder coats the blade in a smoky charcoal finish with a thin grey haze.',
      colors: ['#9aa6b4', '#5c6675', '#3d434d', '#171b21'],
      speed: 0.95,
      params: { coatThickness: 1.35, cloudDensity: 0.8, grainSize: 0.04, sprayCount: 50 },
    },
    hazeOnly: {
      about: 'The pale powder cloud billows over the blade with no jet or sparkle glints, only the coat and floor dust.',
      parts: { spray: { off: true }, glints: { off: true } },
      params: { coatTime: 0.7, coatThickness: 1.2, cloudDensity: 1.35, cloudSize: 1.2, floorRadius: 1.15 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
