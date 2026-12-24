import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { prongWave } from '../../shapes/prong-waves.ts';

type Params = 'reach' | 'waves' | 'gap' | 'thickness' | 'ripple' | 'prongHeight' | 'prongSpread' | 'motes';

const DURATION = 2.2;
const BASE_H = 0.45;
const PRONG_UNIT = 1.02;
const PRONG_TILT = 0.1;

const baseProfile: readonly [number, number][] = [
  [0.44, 0], [0.45, 0.055], [0.35, 0.105], [0.29, 0.19], [0.25, 0.29], [0.2, 0.37], [0.14, 0.41], [0.115, 0.45],
];
const prongProfile: readonly [number, number][] = [
  [0.06, 0], [0.086, 0.055], [0.078, 0.36], [0.062, 0.68], [0.036, 0.88], [0, PRONG_UNIT],
];

function emit(fx: Fx<Params>, calm: boolean) {
  const { reach, waves, gap, thickness, ripple, prongHeight, prongSpread, motes } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity) * (calm ? 0.86 : 1);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const floorSolid = flat ? 1 : 0;
  const glowA = soft ? 0.32 : 0.12;
  const phase = fx.rand.angle();
  const ringCount = Math.max(2, Math.round(waves) - (calm ? 1 : 0));
  const sourceY = BASE_H + prongHeight * 0.62;

  // ---- The pronged emitter: a small stepped socket on the floor and four upright tines that splay outward.
  // They stand through the wave pulse, then sink together into the floor as the last echoes fade.
  const sink = keys([0, 1], [0.85, 1], [0.93, 0.55], [0.98, 0]);
  fx.mesh({
    name: 'prongs', dur: DURATION, geometry: { kind: 'lathe', profile: baseProfile, segments: 14 },
    pos: [0, 0, 0], size: u => sink(u), variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.72, emissive: soft ? 0.24 : 0.1, fallback: 'none',
  });
  fx.mesh({
    name: 'prongs', dur: DURATION, geometry: { kind: 'lathe', profile: prongProfile, segments: 10 },
    count: 4, radius: prongSpread, pos: (u: number): Vec3 => [0, 0, 0.44 * sink(u)], tilt: PRONG_TILT, variation: 0,
    size: u => (prongHeight / PRONG_UNIT) * sink(u),
    color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.82, emissive: soft ? 0.32 : 0.12, fallback: 'none',
  });

  // ---- A faint contact pool of light on the floor around the socket.
  const poolR = 0.92 * k;
  if (flat) {
    fx.shape(disc, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.02], at: 0, dur: 1.5, size: poolR,
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: 1, glow: 0.18,
      p: { radius: keys([0, 0.55], [0.14, 0.95], [0.55, 0.7], [0.92, 0]), hole: -0.1, bloom: 0 },
    });
  } else {
    fx.shape(glow, {
      name: 'glow', space: 'ground', pos: [0, 0, 0.02], at: 0, dur: 1.5, size: poolR,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.52,
      alpha: keys([0, 0], [0.1, 0.62], [0.5, 0.42], [0.92, 0]),
      p: { radius: 1, power: 2.2 },
    });
  }

  // ---- Two staggered trains of faint ripples spreading across the floor from the socket.
  const groundH = reach * k * 0.95;
  const rippleSets = [
    { at: 0, dur: 1.82, size: groundH, rings: ringCount, gapUv: gap * 0.92, phase: phase,
      color: 'secondary' as Role, color2: 'primary' as Role, color3: 'accent' as Role, level: 0.5 },
    { at: 0.18, dur: 1.62, size: groundH * 0.86, rings: Math.max(2, ringCount - 1), gapUv: gap * 1.12, phase: phase + 1.9,
      color: 'accent' as Role, color2: 'secondary' as Role, color3: 'primary' as Role, level: 0.4 },
  ].filter(set => !(calm && set.at > 0));
  for (const set of rippleSets) {
    fx.shape(prongWave, {
      name: 'ripples', space: 'ground', pos: [0, 0, 0.03], at: set.at, dur: set.dur, size: set.size,
      color: set.color, color2: set.color2, color3: set.color3, glow: glowA,
      alpha: keys([0, 0], [0.1, set.level], [0.58, set.level * 0.75], [0.9, 0]),
      p: {
        radius: ramp(0.05, 0.94, calm ? ease.smooth : ease.out),
        width: (thickness * 0.78) / set.size, gap: set.gapUv, rings: set.rings,
        ripple: ripple * 0.85, phase: set.phase, cut: -1.5, solid: floorSolid,
        fade: keys([0, 0], [0.1, 1], [0.62, 0.78], [0.9, 0]),
      },
    });
  }

  // ---- Faint wavefronts spreading from the prong cluster: three vertical planes fanned around the upright axis,
  // each paving a train of rings that expands in the air and is clipped where it meets the floor.
  const airH = reach * k;
  const cut = -sourceY / airH;
  const planes: readonly { n: Vec3; at: number; dur: number; color: Role; color2: Role; color3: Role; turn: number }[] = [
    { n: [0, 0, 1], at: 0, dur: 2, color: 'primary', color2: 'secondary', color3: 'core', turn: 0 },
    { n: [Math.sin(1.0), 0, Math.cos(1.0)], at: 0.08, dur: 1.92, color: 'secondary', color2: 'accent', color3: 'core', turn: 1.1 },
    { n: [Math.sin(-1.04), 0, Math.cos(-1.04)], at: 0.16, dur: 1.84, color: 'accent', color2: 'primary', color3: 'core', turn: -0.9 },
  ];
  for (const plane of planes.filter(p => !(calm && p.turn !== 0))) {
    fx.shape(prongWave, {
      name: 'waves', pos: [0, sourceY, 0], facing: plane.n, at: plane.at, dur: plane.dur, size: airH,
      color: plane.color, color2: plane.color2, color3: plane.color3, glow: glowA,
      alpha: keys([0, 0], [0.07, 0.58], [0.56, 0.42], [0.9, 0]),
      p: {
        radius: ramp(0.05, 0.95, calm ? ease.smooth : ease.out),
        width: thickness / airH, gap, rings: ringCount,
        ripple, phase: phase + plane.turn, cut, solid: floorSolid,
        fade: keys([0, 0], [0.08, 1], [0.62, 0.8], [0.9, 0]),
      },
    });
  }

  // ---- A few faint motes lift off the prong tips in three dimensions and drift outward.
  fx.field({
    name: 'motes', sprite: 'mote', at: 0.04, count: motes * fx.intensity, emit: 0.6, life: [0.55, 0.95],
    from3d: { shape: 'sphere', at: [0, sourceY, 0], r: prongSpread * 0.75 + 0.04 },
    speed: [0.18, 0.6], gravity: calm ? -0.15 : -0.35, drag: 1.15,
    size: flat ? [0.035, 0.068] : [0.045, 0.085], sizeOver: keys([0, 1], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'primary', 'accent'], glow: 0.75,
  });

  fx.sound('chime', { volume: 0.26, pitch: 0.86 });
  fx.sound('chime', { at: 0.16, volume: 0.14, pitch: 1.02 });
}

export default defineEffect({
  id: 'tech.prong-waves',
  title: 'Faint waves from prongs',
  category: 'tech',
  use: 'Place the pronged emitter upright on the floor when a device pulses a quiet, spreading field of faint waves.',
  find: {
    en: ['faint waves spread from prongs', 'prong emitter pulse', 'quiet ripples from a pronged antenna', 'faint ring wave ping'],
    zh: ['叉尖扩散出微弱波纹', '叉状发射器发出淡波', '微弱扩散波', '叉齿波纹'],
  },
  events: ['charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 2.52,
  extentMax: 3.3,
  center: [0, 0.6],
  kind: 'rings',
  objects: ['prongs'],
  elemental: true,
  params: {
    reach: { default: 2, min: 1.5, max: 2.6, about: 'How far the faint wave rings spread from the prongs in units.' },
    waves: { default: 3, min: 2, max: 6, about: 'Number of faint wave rings in each spreading train, rounded.' },
    gap: { default: 0.13, min: 0.08, max: 0.17, about: 'Spacing between the rings of a train as a share of the reach.' },
    thickness: { default: 0.12, min: 0.08, max: 0.21, about: 'Thickness of each wave ring in world units.' },
    ripple: { default: 0.02, min: 0, max: 0.055, about: 'How wavy each ring edge is, 0 for clean circles.' },
    prongHeight: { default: 1.05, min: 0.78, max: 1.32, about: 'Height of the four prongs above their socket in units.' },
    prongSpread: { default: 0.28, min: 0.2, max: 0.36, about: 'Radius of the ring of prongs around the socket.' },
    motes: { default: 14, min: 0, max: 30, about: 'Faint motes lifting off the prong tips, 0 for none.' },
  },
  variants: {
    sonar: {
      about: 'Five thin cyan rings fan out in a quick, wide sonar ping from pale steel prongs.',
      colors: ['#35d4e6', '#146a99', '#d8fbff'], params: { reach: 2.35, waves: 5, gap: 0.15, thickness: 0.09, ripple: 0.012, motes: 24 },
    },
    deepPulse: {
      about: 'Two thick slow amber rings roll heavily out from the prongs with a wide wobble.',
      colors: ['#ffb347', '#a84a1e', '#ffe9b0'], speed: 0.8,
      params: { reach: 2.5, waves: 2, gap: 0.12, thickness: 0.2, ripple: 0.042, motes: 8 },
    },
    whisper: {
      about: 'A small pale violet pulse spreads with the prongs hidden, for devices with their own art.',
      colors: ['#b79bff', '#5a3fa8', '#f0e6ff'], scale: 0.82, parts: { prongs: { off: true } },
      params: { reach: 1.7, waves: 3, gap: 0.1, thickness: 0.1, motes: 6, prongHeight: 0.9 },
    },
    quiver: {
      about: 'A dense quick train of rippled green rings shivers tightly around the prongs.',
      colors: ['#8cff8a', '#1f7a4d', '#e9ffd6'], speed: 1.25,
      params: { reach: 1.9, waves: 6, gap: 0.085, thickness: 0.085, ripple: 0.05, motes: 18, prongSpread: 0.22 },
    },
  },
  build(fx) { emit(fx, false); },
  reduced(fx) { emit(fx, true); },
});
