import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { scoreTriangle } from '../../shapes/shuffleboard-score-triangle.ts';

type Param =
  | 'radius'
  | 'fillGlow'
  | 'frameWidth'
  | 'chase'
  | 'ringReach'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'moteCount'
  | 'moteRise'
  | 'pegHeight';

/**
 * A triangular shuffleboard scoring area on the table ignites from the puck spot out to its three
 * corner lamps, with a ground pulse ring, glowing corner pegs and sparks and motes lifting off the table.
 */
function buildScoreTriangle(fx: Fx<Param>, calm: boolean): void {
  const {
    radius, fillGlow, frameWidth, chase, ringReach, sparkCount, sparkSpeed, moteCount, moteRise, pegHeight,
  } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const triDur = 1.08;
  const H = 2.35 * radius * k;
  const vertex = 0.80 * H;
  const chaseDir = fx.rand.sign();
  const chaseStart = fx.rand.range(0.0, 0.14);

  // 1. The triangular scoring area itself, flat on the table, lighting from the centre outward.
  const pop = (u: number): number => {
    if (u < 0.08) return 0.84 + 0.16 * ease.outCubic(u / 0.08);
    if (u < 0.78) return 1;
    return 1 - ease.inCubic(clamp01((u - 0.78) / 0.22));
  };
  fx.shape(scoreTriangle, {
    name: 'scoreZone', space: 'ground', dur: triDur, pos: [0, 0],
    size: [u => H * pop(u), u => H * pop(u)],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0], [0.05, 1], [0.72, 1], [1, 0]),
    glow: soft ? 0.7 : 0.25,
    p: {
      outer: 0.40,
      width: frameWidth,
      front: u => 0.02 + 1.35 * ease.outCubic(clamp01(u / 0.75)),
      zoneGlow: u => keys([0, 1], [0.2, 1], [0.68, 1], [1, 0.35])(u) * fillGlow,
      chase: u => chaseStart + chaseDir * chase * u,
      lamp: 0.07,
    },
  });

  // 2. A ground pulse ring and hot puck spot spreading from the centre.
  const ringQuad = (u: number): number => 1.55 * radius * ringReach * k
    * (calm ? 0.72 + 0.28 * ease.outCubic(u) : 0.35 + 0.65 * ease.outCubic(u));
  fx.shape(ring, {
    name: 'pulseRing', space: 'ground', dur: 0.62, at: 0.02, pos: [0, 0],
    size: [ringQuad, ringQuad],
    color: 'secondary', color2: 'core',
    glow: soft ? 0.85 : 0.3,
    p: { radius: ramp(0.12, 0.94, ease.outCubic), width: ramp(0.26, 0.004, ease.outCubic), bloom: 1 },
  });
  const spotQuad = (u: number): number => 0.9 * radius * k * keys([0, 0.25], [0.1, 1], [0.4, 0.82], [1, 0])(u);
  fx.shape(disc, {
    name: 'pulseRing', space: 'ground', dur: 0.52, pos: [0, 0],
    size: [spotQuad, spotQuad],
    color: 'core', color2: 'primary',
    glow: soft ? 0.85 : 0.3,
    p: { radius: 0.82, hole: -0.1, bloom: 1 },
  });

  // 3. Three glowing corner pegs standing on the table at the triangle vertices.
  const pegPop = keys([0, 0], [0.10, 1], [0.66, 1], [1, 0]);
  const peg = pegHeight * k * (calm ? 0.72 : 1);
  fx.mesh({
    name: 'cornerLamps', geometry: 'spikes', count: 3, dur: 1.15,
    size: u => peg * pegPop(u),
    radius: vertex, rot: Math.PI / 2,
    color: 'accent', color2: 'primary', color3: 'core',
    rim: 0.75, emissive: 0.9,
    fallback: { shape: disc, spec: {
      name: 'cornerLamps', space: 'ground', dur: 1.15, pos: [0, 0],
      size: u => 0.34 * peg * pegPop(u) + 0.12 * k,
      color: 'accent', color2: 'core', alpha: pegPop, glow: 0.8,
      p: { radius: 0.82, hole: -0.1, bloom: 1 },
    } },
  });

  // 4. Sparks thrown up off the table in 3D, falling back under gravity.
  fx.field({
    name: 'sparks', space: 'ground', sprite: 'spark', dur: 0.95,
    count: Math.round(sparkCount * fx.intensity),
    from3d: { shape: 'sphere', r: 0.40 * radius * k, at: [0, 0, 0.06] },
    tilt: 1.12, spread: 0.9,
    life: [0.26, 0.58], emit: 0.05,
    speed: [0.55 * sparkSpeed * radius, sparkSpeed * radius * (calm ? 0.72 : 1)],
    gravityZ: -4.8, drag: 1.3, dragZ: 0.7,
    size: [0.045, 0.085], aspect: [2.2, 3.8], rot: 'velocity', spin: [-5, 5],
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.08, 1], [0.6, 1], [1, 0]), glow: 0.9,
  });

  // 5. Buoyant motes lifting out of the scoring area in 3D.
  fx.field({
    name: 'motes', space: 'ground', sprite: 'mote', dur: 1.1,
    count: Math.round(moteCount * fx.intensity),
    from3d: { shape: 'sphere', r: 0.70 * radius * k, at: [0, 0, 0.05] },
    tilt: 1.35, spread: 0.8,
    life: [0.48, 0.9], emit: 0.08,
    speed: [0.15 * radius * moteRise, 0.55 * radius * moteRise * (calm ? 0.8 : 1)],
    gravityZ: 0.7 * moteRise, drag: 1.4, dragZ: 1.5,
    flow: { strength: 0.07, scale: 0.55, scroll: 0.8, z: 0.10 },
    size: [0.05, 0.095], sizeOver: keys([0, 0.35], [0.25, 1], [1, 0.55]),
    color: ['core', 'accent', 'primary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.68, 0.85], [1, 0]), glow: 0.8,
  });

  // 6. A warm light the table throws as the triangle lights.
  fx.light({
    name: 'scoreLight', color: 'accent', pos: [0, 0],
    intensity: keys([0, 0], [0.08, 1.5], [0.3, 1.15], [0.7, 0.6], [1, 0]),
    radius: 3.5 * radius * k,
  });

  fx.sound('chime', { at: 0.02, volume: 0.85 });
  fx.sound('sparkle', { at: 0.16, volume: 0.65 });
  fx.feel({ shake: 0.09, zoom: 0.025 });
}

export default defineEffect({
  id: 'light.shuffleboard-score-triangle',
  title: 'Shuffleboard score triangle',
  category: 'light',
  use: 'Play over the triangular scoring area at the end of a shuffleboard table when a puck lands in it and scores.',
  find: {
    en: [
      'shuffleboard triangle lights on score', 'shuffleboard scoring triangle', 'table shuffleboard score lights',
      'triangular score zone lights up', 'puck scores in triangle',
    ],
    zh: ['沙狐球得分三角亮灯', '沙狐球三角得分区', '推盘得分三角灯光', '三角计分区点亮'],
  },
  events: ['score.gain'],
  timing: 'once',
  duration: 1.35,
  extent: 2.55,
  extentMax: 4.7,
  kind: 'lamprow',
  objects: [],
  params: {
    radius: { default: 1, min: 0.6, max: 1.5, about: 'Scale of the triangular scoring area and its pulse.' },
    fillGlow: { default: 0.85, min: 0, max: 1, about: 'Brightness of the lit scoring zones; 0 lights only the frame lines.' },
    frameWidth: { default: 0.045, min: 0.02, max: 0.075, about: 'Thickness of the triangle boundary lines in the shape quad.' },
    chase: { default: 1.1, min: 0, max: 2.6, about: 'Laps the corner lamp chase makes; 0 holds the lamps still.' },
    ringReach: { default: 1, min: 0.5, max: 1.6, about: 'How far the ground pulse ring reaches from the centre.' },
    sparkCount: { default: 52, min: 14, max: 96, about: 'Number of sparks thrown up off the scoring area.' },
    sparkSpeed: { default: 2.5, min: 1.2, max: 3.8, about: 'Speed of the sparks leaving the table in units per second.' },
    moteCount: { default: 64, min: 16, max: 120, about: 'Number of motes rising out of the triangle.' },
    moteRise: { default: 1, min: 0.5, max: 1.6, about: 'Lift of the rising motes.' },
    pegHeight: { default: 0.34, min: 0.18, max: 0.58, about: 'Height of the glowing corner pegs on the table.' },
  },
  variants: {
    sweep: {
      about: 'A brisk lamp chase sweeps a tight ring across the triangle with a handful of sparks.',
      colors: ['#ffd24a', '#ff7a1a', '#fff3c4'],
      params: { chase: 2.5, ringReach: 0.62, sparkCount: 20, sparkSpeed: 3.1, moteCount: 36 },
    },
    fullBoard: {
      about: 'A huge scoring triangle with tall corner pegs and a full shower of motes.',
      colors: ['#7cff8a', '#1f8f4d', '#eaffd8'],
      params: { radius: 1.34, pegHeight: 0.52, fillGlow: 1, moteCount: 105, moteRise: 1.4, sparkCount: 80 },
    },
    quiet: {
      about: 'A quiet, dim triangle with a slow hover of motes and almost no sparks.',
      colors: ['#79d7ff', '#2a5fb8', '#e8f8ff'],
      params: { chase: 0.25, ringReach: 0.75, fillGlow: 0.5, sparkCount: 14, moteCount: 30, sparkSpeed: 1.4, pegHeight: 0.22 },
    },
  },
  build(fx) {
    buildScoreTriangle(fx, false);
  },
  reduced(fx) {
    buildScoreTriangle(fx, true);
  },
});
