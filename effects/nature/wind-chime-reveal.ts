import { defineEffect, ease, keys, TAU, type Fx, type Vec2, type Vec3 } from '../../core/index.ts';
import { fogBank } from '../../shapes/chime-fog.ts';

type Params = 'ringRadius' | 'tubeLength' | 'tubeCount' | 'swing' | 'clearTime' | 'fogSize' | 'fogLift' | 'fogDensity' | 'drift' | 'motes';

const DURATION = 3.2;
// The garden post stands on the floor at the left; its arm reaches over the hanging chime set at the origin.
const FOOT_X = -0.96;
const ARM_Y = 2.34;
const ARM_PEG_DROP = 0.155;
const PLATE_X = 0.07;
const PLATE_SCALE = 0.72;
const POLE_TOP = 2.58;
const TUBE_LENGTHS: readonly number[] = [1.3, 1.1, 0.92, 0.76, 0.62, 0.50];

const POLE_PROFILE: readonly Vec2[] = [
  [0.19, -2.58], [0.19, -2.53], [0.10, -2.47], [0.062, -2.34], [0.052, -1.43],
  [0.048, -0.28], [0.07, -0.16], [0.088, -0.11], [0.052, -0.04], [0.0, 0.0],
];
const POLE_SOLID = { kind: 'lathe' as const, segments: 10, profile: POLE_PROFILE };

const ARM_OUTLINE: readonly Vec2[] = [
  [-0.06, -0.072], [0.92, -0.062], [0.96, -0.155], [1.10, -0.155], [1.14, -0.064],
  [1.32, -0.052], [1.58, -0.010], [1.58, 0.048], [1.28, 0.072], [0.92, 0.085],
  [0.40, 0.076], [-0.06, 0.066],
];
const ARM_SOLID = { kind: 'extrude' as const, outline: ARM_OUTLINE, depth: 0.15, bevel: 0.022 };

const PLATE_PROFILE: readonly Vec2[] = [
  [0.78, -0.30], [0.94, -0.24], [1.0, -0.16], [0.88, -0.09], [0.52, -0.03], [0.20, 0.0],
];
const PLATE_SOLID = { kind: 'lathe' as const, segments: 12, profile: PLATE_PROFILE };

const CLAPPER_PROFILE: readonly Vec2[] = [
  [0.0, -0.92], [0.105, -0.85], [0.075, -0.75], [0.022, -0.68], [0.115, -0.545],
  [0.07, -0.45], [0.018, -0.39], [0.015, -0.05], [0.016, 0.0],
];
const CLAPPER_SOLID = { kind: 'lathe' as const, segments: 10, profile: CLAPPER_PROFILE };

/** A hollow-looking metal chime tube hanging from its top (local z = 0) down to -len. */
function tubeSolid(len: number) {
  const r = 0.052;
  const profile: Vec2[] = [
    [r * 0.86, -len], [r * 1.04, -len + 0.03], [r * 1.07, -len + 0.09], [r, -len + 0.17],
    [r * 0.97, -0.11], [r * 0.90, -0.02], [r * 0.72, 0.0],
  ];
  return { kind: 'lathe' as const, segments: 10, profile };
}
const TUBE_SOLIDS = TUBE_LENGTHS.map(tubeSolid);

function buildFx(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flatLook = fx.look.solid > 0;
  const swingAmt = p.swing * (calm ? 0.2 : 1);
  const liftAmt = p.fogLift * (calm ? 0.82 : 1);
  const driftAmt = p.drift * (calm ? 0.28 : 1);
  const clearTime = p.clearTime;

  const plateSize = p.ringRadius * PLATE_SCALE;
  const plateX = PLATE_X;
  const shut = keys([0, 1], [0.84, 1], [0.945, 0.42], [0.99, 0]);
  // Every part retracts in step: the arm and plate stay joined at the peg, and the tubes and clapper hang from the
  // plate's underside, so the whole rig folds up into the post top without a gap or a floating piece.
  const armBottom = (u: number) => (ARM_Y - ARM_PEG_DROP * shut(u)) * k;
  const plateBottom = (u: number) => armBottom(u) - 0.30 * plateSize * k * shut(u);

  const phase = fx.rand.range(-0.3, 0.3);
  const fogPh = fx.rand.next();
  const veilPh = fx.rand.next();
  const poolPh = fx.rand.next();

  // Wind arrives as the fog begins to lift, pulses along and eases off as the chimes settle.
  const gust = keys([0, 0.28], [0.16, 0.62], [0.42, 1], [0.8, 0.82], [0.95, 0.5], [1, 0.35]);

  // 1. Low mist patch lying on the floor around the foot of the post: the ground contact of the fog.
  const poolW = 1.45 * p.fogSize * k;
  const poolD = 0.42 * p.fogSize * k;
  fx.shape(fogBank, {
    name: 'fog', space: 'ground',
    pos: [-0.28 * k, 0.05 * k],
    size: [u => poolW * (1 - 0.35 * u), u => poolD * (1 - 0.42 * u)],
    alpha: keys([0, 0.72], [0.4, 0.6], [0.75, 0.18], [0.9, 0], [1, 0]),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.1 : 0,
    p: { billow: 0.85, phase: poolPh, thin: u => 1 - 0.85 * ease.smooth(u), density: 0.9, drift: 0.35 },
  });

  // 2. The garden post and its arm, standing on the floor at the left and reaching over the chimes.
  fx.mesh({
    name: 'stand', geometry: POLE_SOLID, pos: [FOOT_X * k, 0, POLE_TOP * k],
    size: u => shut(u) * k,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.12,
    fallback: 'none',
  });
  fx.mesh({
    name: 'stand', geometry: ARM_SOLID, pos: [FOOT_X * k, 0, ARM_Y * k],
    size: u => shut(u) * k,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.1,
    fallback: 'none',
  });

  // 3. The hanger: a turned wooden plate under the arm's peg, hanging from its top edge.
  fx.mesh({
    name: 'chimes', geometry: PLATE_SOLID, pos: (u: number): Vec3 => [plateX * k, 0, armBottom(u)],
    size: u => shut(u) * plateSize * k,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.55, emissive: 0.14,
    fallback: 'none',
  });

  // 4. The chime tubes: lathe solids hung on a ring in space at distinct depths, each swinging about its hook.
  const count = Math.max(3, Math.min(6, Math.round(p.tubeCount)));
  for (let i = 0; i < count; i++) {
    const angle = phase + TAU * i / count + 0.34;
    const len = TUBE_LENGTHS[i]!;
    const jit = fx.rand.range(0.95, 1.05);
    const hingeX = plateX + p.ringRadius * Math.cos(angle);
    const hingeZ = p.ringRadius * Math.sin(angle);
    const amp = 0.13 * swingAmt * (0.78 + 0.34 * len / 1.3);
    const wPh = fx.rand.range(0, TAU);
    const cycles = 2.65 + 0.18 * (i % 3);
    const tilt = (u: number) => amp * gust(u) * (Math.sin(TAU * cycles * u + wPh) + 0.3 * Math.sin(TAU * cycles * 1.87 * u + wPh * 1.7));
    fx.mesh({
      name: 'chimes', geometry: TUBE_SOLIDS[i]!, pos: (u: number): Vec3 => [hingeX * k, hingeZ * k, plateBottom(u)],
      size: u => shut(u) * k * p.tubeLength * jit,
      tilt,
      color: i % 2 === 0 ? 'primary' : 'accent', color2: 'secondary', color3: i % 2 === 0 ? 'accent' : 'core',
      rim: 0.62, emissive: 0.18,
      fallback: 'none',
    });
  }

  // 5. The central clapper with its wind sail, swinging between the tubes from the underside of the plate.
  const clapAmp = 0.23 * swingAmt;
  const clapPh = fx.rand.range(0, TAU);
  const clapTilt = (u: number) => clapAmp * gust(u) * (Math.sin(TAU * 2.35 * u + clapPh) + 0.22 * Math.sin(TAU * 4.4 * u + clapPh * 1.6));
  fx.mesh({
    name: 'chimes', geometry: CLAPPER_SOLID,
    pos: (u: number): Vec3 => [plateX * k, 0, plateBottom(u)],
    size: u => shut(u) * k * (0.84 + 0.14 * p.tubeLength) * 0.95,
    tilt: clapTilt,
    color: 'secondary', color2: 'primary', color3: 'core', rim: 0.5, emissive: 0.15,
    fallback: 'none',
  });

  // 6. The main fog bank: a thick box of steam standing in front of the chimes that lifts, drifts and thins.
  const bankW = 1.65 * p.fogSize * k;
  const bankH = 1.65 * p.fogSize * k;
  fx.volume({
    name: 'fog', material: 'steam', fallback: fogBank,
    at: 0, dur: clearTime,
    pos: (u: number): Vec3 => [
      (-0.05 + driftAmt * 0.72 * ease.inOut(u)) * k,
      (1.20 * p.fogSize + liftAmt * 0.68 * ease.inOut(u)) * k,
      0.22 * k,
    ],
    size: [u => bankW * (1 - 0.15 * u), u => bankH * (1 - 0.10 * u)],
    thickness: 0.55,
    density: u => (flatLook ? 1 : p.fogDensity * (2.4 - 0.95 * u)) * keys([0, 1], [0.95, 1], [1, 0])(u),
    turbulence: 1.35 + 0.35 * p.fogDensity,
    flow: 0.75 + 0.3 * liftAmt,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.1 : 0,
    alpha: keys([0, 1], [0.72, 0.95], [0.88, 0.42], [0.95, 0], [1, 0]),
    p: {
      billow: 0.85 + 0.25 * p.fogDensity, phase: fogPh,
      thin: u => keys([0, 1], [0.5, 0.94], [0.82, 0.5], [1, 0])(u),
      density: 0.9 + 0.25 * p.fogDensity, drift: 0.9 + 0.6 * p.fogDensity,
    },
  });

  // 7. The upper veil behind the chimes: thinner, lifts faster and parts the other way, uncovering the crown.
  const veilW = 1.05 * p.fogSize * k;
  const veilH = 0.85 * p.fogSize * k;
  fx.volume({
    name: 'fog', material: 'steam', fallback: fogBank,
    at: 0.12, dur: clearTime * 0.88,
    pos: (u: number): Vec3 => [
      (-0.12 - driftAmt * 0.35 * ease.inOut(u)) * k,
      (1.78 * p.fogSize + liftAmt * 0.62 * ease.inOut(u)) * k,
      -0.18 * k,
    ],
    size: [u => veilW * (1 - 0.22 * u), u => veilH * (1 - 0.18 * u)],
    thickness: 0.65,
    density: u => (flatLook ? 1 : 1.2 * p.fogDensity * (1.1 - 0.45 * u)) * keys([0, 1], [0.92, 1], [1, 0])(u),
    turbulence: 1.35 + 0.35 * p.fogDensity,
    flow: 0.85 + 0.3 * liftAmt,
    color: 'primary', color2: 'accent', color3: 'core',
    glow: soft ? 0.08 : 0,
    alpha: keys([0, 0.55], [0.12, 1], [0.62, 1], [0.92, 0], [1, 0]),
    p: {
      billow: 0.8 + 0.2 * p.fogDensity, phase: veilPh,
      thin: u => keys([0, 1], [0.42, 0.9], [0.78, 0.35], [1, 0])(u),
      density: 0.75 + 0.2 * p.fogDensity, drift: 1.1 + 0.5 * p.fogDensity,
    },
  });

  // 8. Spatial fog puffs peeling upward off the bank in three dimensions.
  fx.field({
    name: 'wisps', sprite: 'puff',
    count: Math.round(38 * fx.intensity * p.fogSize),
    at: 0.04, emit: clearTime * 0.55,
    life: [0.85, 1.3],
    from3d: { shape: 'box', at: [0, 1.05 * p.fogSize * k, 0.15 * k], w: 1.9 * p.fogSize * k, h: 1.25 * p.fogSize * k, d: 0.9 * p.fogSize * k },
    dir: Math.PI / 2, spread: 1.3,
    speed: [0.12, 0.5], drag: 1.7,
    gravity: -1.5 * (0.7 + 0.4 * liftAmt) * k,
    flow: { strength: 0.3, scale: 0.85, scroll: 0.5, z: 0.12 },
    size: [0.17 * p.fogSize * k, 0.34 * p.fogSize * k],
    sizeOver: keys([0, 0.32], [0.28, 1], [1, 0.16]),
    alphaOver: keys([0, 0.08], [0.24, 0.64], [0.72, 0.46], [1, 0]),
    aspect: [1.3, 2.1], rot: [-0.35, 0.35],
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.08 : 0,
  });

  // 9. Motes gleaming in the cleared air around the revealed chimes.
  fx.field({
    name: 'motes', sprite: 'mote',
    count: Math.round(p.motes * fx.intensity),
    at: 0.45, emit: 0.85,
    life: [0.8, 1.2],
    from3d: { shape: 'sphere', at: [plateX * k, 1.45 * k, 0.05 * k], r: 0.62 * p.fogSize * k },
    dir: Math.PI / 2, spread: 2.0,
    speed: [0.06, 0.32], drag: 1.5,
    gravity: -0.8 * (0.8 + 0.35 * liftAmt) * k,
    flow: { strength: 0.24, scale: 0.6, scroll: 0.7, z: 0.12 },
    size: [0.022 * k, 0.052 * k],
    sizeOver: keys([0, 0.5], [0.25, 1], [0.75, 0.85], [1, 0.2]),
    alphaOver: keys([0, 0], [0.15, 1], [0.72, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.7 : 0,
  });

  fx.sound('wind', { volume: calm ? 0.2 : 0.32, pitch: 0.8 });
  const chimes: readonly (readonly [number, number, number])[] = [
    [0.34, 1.12, 0.4], [0.50, 1.34, 0.36], [0.66, 0.94, 0.4], [0.84, 1.24, 0.34],
  ];
  for (const [f, pitch, volume] of chimes) {
    fx.sound('chime', { at: clearTime * f, volume, pitch: pitch * (calm ? 0.96 : 1) });
  }
  fx.sound('chime', { at: Math.min(DURATION - 0.4, clearTime + 0.28), volume: 0.3, pitch: 1.05 });
}

export default defineEffect({
  id: 'nature.wind-chime-reveal',
  title: 'Wind chimes in lifting fog',
  category: 'nature',
  use: 'Play at a garden post when a bank of mist lifts and clears to reveal a hanging set of swaying wind chimes.',
  find: {
    en: ['lifting fog reveals wind chimes', 'mist lifts off hanging chimes', 'fog clears to show wind chimes', 'wind chime reveal in morning mist'],
    zh: ['雾气升起露出风铃', '雾散现风铃', '晨雾中显现风铃'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.6,
  center: [0, 1.3],
  kind: 'fog',
  objects: ['stand', 'chimes'],
  elemental: true,
  params: {
    ringRadius: { default: 0.42, min: 0.30, max: 0.56, about: 'Radius of the ring of chime tubes around the hanger.' },
    tubeLength: { default: 1, min: 0.72, max: 1.18, about: 'Length scale of the hanging chime tubes.' },
    tubeCount: { default: 5, min: 3, max: 6, about: 'Number of chime tubes hanging from the top plate.' },
    swing: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the breeze swinging the tubes and clapper.' },
    clearTime: { default: 2.1, min: 1.4, max: 2.6, about: 'Seconds until the lifting fog has cleared off the chimes.' },
    fogSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the fog banks around the chimes.' },
    fogLift: { default: 1, min: 0.65, max: 1.45, about: 'How high the fog climbs as it clears.' },
    fogDensity: { default: 1, min: 0.55, max: 1.35, about: 'Thickness and billowing fullness of the fog.' },
    drift: { default: 0.5, min: 0.15, max: 0.9, about: 'Sideways drift of the fog as it parts.' },
    motes: { default: 16, min: 5, max: 32, about: 'Number of glints drifting in the cleared air.' },
  },
  variants: {
    gusty: {
      about: 'A brisk gust whips the chimes and drags the fog away quickly with bright silver glints.',
      colors: ['#9adcff', '#3f6fe0', '#e6f7ff', '#ffffff'],
      params: { swing: 1.55, drift: 0.85, clearTime: 1.55, motes: 26, fogDensity: 0.82 },
      speed: 1.12,
    },
    stillMorning: {
      about: 'Thin grey-blue mist rises slowly while the chimes barely sway in the calm morning air.',
      colors: ['#9fb6c8', '#5d7489', '#c8dbe8', '#eef6fb'],
      params: { swing: 0.4, clearTime: 2.5, drift: 0.18, fogSize: 1.1, fogDensity: 0.75, fogLift: 0.86, motes: 8 },
      speed: 0.88,
    },
    copperDusk: {
      about: 'Warm amber and copper fog rolls off six long brass-toned chimes at sunset.',
      colors: ['#ffb14a', '#a34a2c', '#ffd884', '#fff4d6'],
      params: { swing: 1.15, clearTime: 2.3, fogSize: 1.15, fogLift: 1.15, fogDensity: 1.15, drift: 0.6, motes: 20, tubeLength: 1.08, ringRadius: 0.48, tubeCount: 6 },
      speed: 0.95,
    },
    jadeGarden: {
      about: 'Jade-green mist peels upward to reveal a compact chime rack with a few drifting motes.',
      colors: ['#63e6a8', '#1c7a5e', '#b9ffd8', '#f0fff8'],
      params: { ringRadius: 0.34, tubeLength: 0.86, tubeCount: 4, swing: 0.8, clearTime: 1.9, fogDensity: 1.1, fogSize: 0.9, drift: 0.4, motes: 12 },
    },
  },
  build(fx) { buildFx(fx, false); },
  reduced(fx) { buildFx(fx, true); },
});
