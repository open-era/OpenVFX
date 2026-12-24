import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import { burst, ring } from '../../shapes/basic.ts';

type Param = 'height' | 'banner' | 'charge' | 'speed' | 'rise' | 'fragments' | 'chunk' | 'dust';

/** Whole play time in seconds. */
const DURATION = 1.72;
/** Seconds the thrown pieces stay in flight before they crumble out at the floor. */
const FLIGHT = 1.18;

/** Upright shaft with ferrule, collar, orb and spear tip, one unit tall. */
const POLE = {
  kind: 'lathe' as const,
  segments: 10,
  profile: [
    [0.040, 0.000], [0.040, 0.018], [0.027, 0.034], [0.026, 0.892], [0.046, 0.904],
    [0.046, 0.919], [0.058, 0.933], [0.058, 0.953], [0.036, 0.976], [0.010, 0.993], [0, 1],
  ] as const,
};

/** Sawn-off lower shaft, one unit tall. */
const LOWER = {
  kind: 'lathe' as const,
  segments: 8,
  profile: [
    [0.060, 0.00], [0.060, 0.05], [0.052, 0.10], [0.052, 0.90], [0.060, 0.95], [0.060, 1.00],
  ] as const,
};

/** Upper shaft end carrying the collar, orb and spear tip, one unit tall. */
const UPPER = {
  kind: 'lathe' as const,
  segments: 8,
  profile: [
    [0.052, 0.000], [0.052, 0.040], [0.047, 0.090], [0.047, 0.780], [0.084, 0.795], [0.084, 0.815],
    [0.105, 0.838], [0.105, 0.874], [0.065, 0.935], [0.018, 0.982], [0, 1],
  ] as const,
};

/** Spear-ended crossbar that carries the banner, two units wide across its arms. */
const BAR = {
  kind: 'extrude' as const,
  depth: 0.1,
  bevel: 0.016,
  outline: [
    [-0.76, 0.0], [-0.68, -0.062], [0.68, -0.062], [0.76, 0.0], [0.68, 0.062], [-0.68, 0.062],
  ] as const,
};

/** Hanging swallowtail banner cloth, centred in its own plane. */
const CLOTH = {
  kind: 'extrude' as const,
  depth: 0.06,
  bevel: 0.013,
  outline: [
    [-0.62, 0.50], [0.62, 0.50], [0.62, -0.58], [0, -0.21], [-0.62, -0.58],
  ] as const,
};

/** Diamond emblem resting on the face of the cloth. */
const EMBLEM = {
  kind: 'extrude' as const,
  depth: 0.04,
  bevel: 0.006,
  outline: [
    [0, 0.3], [0.2, 0], [0, -0.3], [-0.2, 0],
  ] as const,
};

/** A torn cloth shred that tumbles away from the banner. */
const SHRED = {
  kind: 'extrude' as const,
  depth: 0.045,
  bevel: 0.008,
  outline: [
    [-0.17, -0.21], [0.15, -0.24], [0.19, 0.03], [0.12, 0.22], [-0.11, 0.20], [-0.20, 0.02],
  ] as const,
};

function makeEffect(fx: Fx<Param>) {
  const { height, banner, charge, speed, rise, fragments, chunk, dust } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced === true;
  const H = height * k;
  const bw = banner * k;
  const motion = calm ? 0.46 : 1;
  const throwV = speed * k * motion;
  const riseV = rise * k * (calm ? 0.55 : 1);
  const breakY = H * 0.47;
  const crossY = H * 0.86;
  const barSize = 0.82 * bw;
  const clothSize = 0.95 * bw;
  const clothTop = crossY - 0.085 * bw;
  const clothPos: Vec3 = [0, 0, clothTop - 0.5 * clothSize];
  const phase = fx.rand.angle();
  const lean = fx.rand.sign();
  const intactDur = charge + 0.035;

  // ---- The banner staff itself, standing upright on the ground (solid meshes).
  fx.mesh({
    name: 'staff', geometry: POLE, pos: [0, 0, 0], size: H, variation: 0, dur: intactDur,
    spin: 0, speed: 0, lift: 0, gravity: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.44, emissive: 0.2, fallback: 'none',
  });
  fx.mesh({
    name: 'staff', geometry: BAR, pos: [0, 0, crossY], size: barSize, variation: 0, dur: intactDur,
    spin: 0, speed: 0, lift: 0, gravity: 0,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.55, emissive: 0.34, fallback: 'none',
  });
  fx.mesh({
    name: 'banner', geometry: CLOTH, pos: clothPos, size: clothSize, variation: 0, dur: intactDur,
    spin: 0, speed: 0, lift: 0, gravity: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.5, emissive: 0.22, fallback: 'none',
  });
  fx.mesh({
    name: 'banner', geometry: EMBLEM,
    pos: [0, -0.052 * clothSize, (clothPos[2] ?? 0) + 0.04 * clothSize],
    size: clothSize * 0.78, variation: 0, dur: intactDur,
    spin: 0, speed: 0, lift: 0, gravity: 0,
    color: 'accent', color2: 'core', color3: 'primary',
    rim: 0.6, emissive: 0.34, fallback: 'none',
  });

  // ---- A bright fracture glints up the front of the shaft before it gives way.
  const crackPath = (s: number): Vec3 => [
    0.018 * H * Math.sin(s * 24 + phase) * (0.35 + 0.65 * Math.sin(Math.PI * s)),
    H * (0.03 + 0.93 * s),
    0.027 * H + 0.006 * H * Math.sin(s * 17 + phase * 2.3),
  ];
  fx.ribbon({
    name: 'crack', dur: charge, segments: 22,
    head: u => Math.max(0.02, ease.inOut(clamp01(u))),
    tail: u => Math.max(0, ease.inOut(clamp01(u)) - 0.3),
    width: u => 0.115 * k * keys([0, 0.25], [0.1, 1], [0.62, 0.95], [1, 0])(u),
    taper: s => 0.55 + 0.45 * Math.sin(Math.PI * clamp01(s)),
    path: crackPath, color: ['accent', 'primary', 'core'], alpha: 1, glow: 0.85,
  });

  // ---- The shatter itself: a hot star, floor shock ring and dust.
  fx.shape(burst, {
    name: 'flash', at: charge, dur: 0.22, pos: [0, breakY, 0.09 * k],
    size: ramp(0.3 * k, 1.05 * k, ease.outCubic), rot: phase,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: keys([0, 1], [0.34, 1], [0.72, 0.55], [1, 0]),
    glow: 0.9,
    p: { radius: ramp(0.55, 0.95), spikes: 9, sharp: 2.1, inner: 0.17, jitter: 0.45 },
  });
  fx.light({
    name: 'flash', at: charge, dur: 0.26, pos: [0, breakY], radius: 3.6 * k, color: 'accent',
    intensity: u => 1.8 * (1 - u) * (1 - u),
  });
  fx.shape(ring, {
    name: 'dust', space: 'ground', at: charge, dur: 0.62, pos: [0, 0],
    size: [1.5 * k, 0.92 * k],
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: fall(0.4), glow: 0.45,
    p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.15, 0.022, ease.outCubic), bloom: 1 },
  });
  fx.field({
    name: 'dust', sprite: 'puff', at: charge, dur: DURATION - charge,
    count: Math.max(3, Math.round(dust * fx.intensity)),
    emit: 0.14, life: [0.5, 1.02],
    from3d: { shape: 'sphere', at: [0, 0.26 * k, 0], r: 0.36 * k },
    speed: [0.65 * k, 2.35 * k], gravity: 0.45, drag: 2.3, dragZ: 2.3,
    flow: { strength: 0.34, scale: 0.55, scroll: 0.9, z: 0.2 },
    size: [0.09 * k, 0.2 * k], sizeOver: ramp(0.5, 1.32, ease.out),
    alphaOver: fade(0.06, 0.55), color: ['primary', 'secondary'], glow: 0.1,
  });

  // ---- The staff breaks apart: lower and upper shaft, crossbar, cloth shreds.
  const vanish = (a: number, b: number) => (u: number) => keys([0, 1], [a, 1], [b, 0], [1, 0])(u);
  const lowerLen = H * 0.44;
  const upperLen = H * 0.55;
  const lowerTheta = lean > 0 ? Math.PI + 0.28 : -0.28;
  const upperTheta = lean > 0 ? 0.34 : Math.PI - 0.34;
  fx.mesh({
    name: 'staff', geometry: LOWER, at: charge, dur: FLIGHT,
    pos: [0, 0, H * 0.035], size: u => lowerLen * vanish(0.36, 0.58)(u),
    rot: lowerTheta, speed: throwV * 0.8, lift: riseV * 0.62, gravity: 9.5, drag: calm ? 2.6 : 1.15,
    spin: calm ? 1.2 : 4.4, tilt: 0.06, variation: 0.07,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.45, emissive: 0.22, fallback: 'none',
  });
  fx.mesh({
    name: 'staff', geometry: UPPER, at: charge, dur: FLIGHT,
    pos: [0, 0, H * 0.475], size: u => upperLen * vanish(0.62, 0.80)(u),
    rot: upperTheta, speed: throwV * 0.92, lift: riseV * 0.9, gravity: 9.5, drag: calm ? 2.2 : 1.1,
    spin: calm ? 1.4 : 5.4, tilt: 0.04, variation: 0.07,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.48, emissive: 0.24, fallback: 'none',
  });
  const barTheta = lean > 0 ? -0.26 : Math.PI + 0.26;
  fx.mesh({
    name: 'staff', geometry: BAR, at: charge, dur: FLIGHT,
    pos: [0, 0, crossY], size: u => barSize * vanish(0.76, 0.94)(u),
    rot: barTheta, speed: throwV * 0.7, lift: riseV * 1.08, gravity: 9.5, drag: calm ? 2 : 1.0,
    spin: calm ? 1.6 : 6.2, tilt: 0.12, variation: 0.08,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.56, emissive: 0.34, fallback: 'none',
  });
  fx.mesh({
    name: 'banner', geometry: SHRED, at: charge, dur: FLIGHT,
    count: Math.max(2, Math.round(4 * fx.intensity)),
    pos: [0, 0, (clothPos[2] ?? 0) - 0.18 * clothSize],
    size: u => 1.16 * bw * vanish(0.72, 0.92)(u),
    speed: throwV * 0.74, lift: riseV * 0.82, gravity: calm ? 3.4 : 5.6, drag: calm ? 2.4 : 1.4,
    spin: calm ? 1.8 : 5.6, variation: 0.4,
    color: 'primary', color2: 'accent', color3: 'core',
    rim: 0.46, emissive: 0.24, fallback: 'none',
  });
  // One long cloth ribbon flutters off the banner and settles toward the floor.
  const stripLen = 0.9 * bw;
  fx.ribbon({
    name: 'banner', at: charge, dur: FLIGHT, segments: 16,
    width: u => 0.3 * bw * keys([0, 0.3], [0.08, 1], [0.62, 0.9], [0.86, 0], [1, 0])(u),
    taper: s => 1 - 0.35 * s * s,
    path: (s, u): Vec3 => {
      const a = phase * 0.5 + lean * 0.4 + u * (2.6 * motion + 0.5) * (0.4 + 0.6 * motion);
      const cx = -0.52 * bw * lean * ease.outCubic(u) + 0.16 * bw * Math.sin(u * 6.2 + phase);
      const cy = k * (H * 0.63 + 0.5 * u - (H * 0.63 - 0.34) * u * u);
      const cz = k * (0.16 + 0.5 * bw * Math.sin(u * 3.6 + phase) * u);
      const wave = 0.25 + 0.75 * u;
      const dx = (s - 0.5) * stripLen * Math.cos(a) + 0.12 * bw * Math.sin(s * 6 - u * 12 + phase) * wave;
      const dy = (s - 0.5) * stripLen * Math.sin(a) + 0.08 * bw * Math.sin(s * 5 - u * 10 + phase * 1.7) * wave;
      const dz = 0.2 * bw * Math.sin(s * 4.5 - u * 11 + phase * 0.7) * (0.3 + 0.7 * u);
      return [cx + dx, cy + dy, cz + dz];
    },
    color: ['primary', 'secondary', 'accent'], alpha: 1, glow: 0.35,
  });

  // ---- Rigid splinters and shards flying out from the break in every direction.
  fx.mesh({
    name: 'shards', geometry: 'shards', at: charge, dur: FLIGHT,
    count: Math.max(2, Math.round(fragments * fx.intensity)),
    pos: [0, 0, breakY], size: u => chunk * k * vanish(0.6, 0.8)(u),
    speed: throwV, lift: riseV, gravity: 9.5, drag: calm ? 2.2 : 1.1,
    spin: calm ? 1.6 : 8, tilt: 0.3, variation: 0.5,
    color: 'accent', color2: 'secondary', color3: 'core',
    rim: 0.58, emissive: 0.3, fallback: 'none',
  });
  fx.sprites({
    name: 'splinters', sprite: 'spark', at: charge, dur: FLIGHT,
    count: Math.max(5, Math.round(16 * fx.intensity)),
    emit: 0.08, life: [0.34, 0.8],
    from: { shape: 'disc', r: 0.13 * k, at: [0, breakY] },
    flight: { from3d: { shape: 'sphere', at: [0, breakY, 0], r: 0.13 * k }, dragZ: calm ? 3 : 1.4 },
    dir: Math.PI / 2, spread: 2.5,
    speed: [throwV * 0.7, throwV * 1.55], gravity: 7.6, drag: calm ? 3 : 1.4,
    size: [0.04 * k, 0.075 * k], aspect: [2.2, 4.4], spin: [-9, 9],
    sizeOver: fall(0.35), alphaOver: u => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.8,
  });

  fx.signal('shatter', charge);
  fx.sound('pop', { at: charge * 0.52, pitch: 1.5, volume: 0.32 });
  fx.sound('hit', { at: charge, pitch: 0.84, volume: 0.9 });
  fx.sound('slash', { at: charge + 0.03, pitch: 1.2, volume: 0.26 });
  fx.feel({ at: charge, shake: 0.13, hitstop: 24 });
}

export default defineEffect({
  id: 'destruction.banner-staff-shatter',
  title: 'Banner staff shatter',
  category: 'destruction',
  use: 'Place at the foot of an upright banner staff when a blow or spell cracks it and bursts it into tumbling fragments.',
  find: {
    en: ['banner staff shattering', 'standing banner pole breaks apart', 'standard snaps into fragments', 'flagpole shatters', 'banner pole burst'],
    zh: ['旗杆碎裂', '旗杖崩碎', '旗帜长杆断成碎片', '旗杆崩裂飞散'],
  },
  events: ['break.wood', 'hit.heavy'],
  timing: 'once',
  duration: DURATION,
  center: [0, 1.15],
  extent: 2.9,
  extentMax: 4.2,
  kind: 'debris',
  objects: ['staff', 'banner'],
  params: {
    height: { default: 2.85, min: 2.2, max: 3.5, about: 'Height of the standing banner staff in units.' },
    banner: { default: 1, min: 0.72, max: 1.28, about: 'Size of the hanging cloth and the crossbar that carries it.' },
    charge: { default: 0.3, min: 0.16, max: 0.5, about: 'Seconds the bright crack climbs the shaft before it shatters.' },
    speed: { default: 3.7, min: 2.2, max: 5.4, about: 'Outward launch speed of the flying fragments in units per second.' },
    rise: { default: 2.7, min: 1.4, max: 4, about: 'Upward launch speed of the burst in units per second.' },
    fragments: { default: 13, min: 6, max: 24, about: 'Number of tumbling wooden shards thrown out at the break.' },
    chunk: { default: 0.19, min: 0.12, max: 0.28, about: 'Size of the largest tumbling wood shard.' },
    dust: { default: 24, min: 10, max: 44, about: 'Number of dust puffs billowing around the foot of the staff.' },
  },
  variants: {
    royal: {
      about: 'A tall crimson-and-gold ceremonial standard that takes a longer crack and bursts into many bright shards.',
      colors: ['#b3243c', '#ffd45c', '#fff3c2', '#ffe08a'],
      params: { height: 3.4, banner: 1.24, charge: 0.46, fragments: 22, chunk: 0.24, rise: 3.6 },
    },
    snap: {
      about: 'A quick, compact break with a short glint, a tight burst and little dust.',
      params: { height: 2.3, banner: 0.8, charge: 0.17, speed: 2.7, rise: 1.8, fragments: 7, chunk: 0.15, dust: 11 },
    },
    tatters: {
      about: 'The cloth shreds scatter far on a wide, airy flurry while the bright wood shards tumble high.',
      colors: ['#7cf2ff', '#3f3bff', '#ff5bd6', '#fff4c4'],
      params: { banner: 1.28, speed: 4.7, rise: 3.8, fragments: 18, dust: 36 },
    },
    barePole: {
      about: 'A bare standard without its hanging cloth snaps straight into a dense spray of splinters.',
      colors: ['#d8c49a', '#6c5638', '#fff0c4', '#f4e6c8'],
      parts: { banner: { off: true } },
      params: { height: 2.6, charge: 0.22, speed: 4.4, fragments: 20, chunk: 0.16, dust: 28 },
    },
  },
  build: makeEffect,
  reduced: makeEffect,
});
