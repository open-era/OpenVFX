import { clamp01, defineEffect, ease, fall, keys, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { capDome, capFlash, capPool, capRim, tubeWall } from '../../shapes/copper-tube-cap-flash.ts';

type Params =
  | 'capWidth'
  | 'flashSize'
  | 'spikes'
  | 'spikeLength'
  | 'ringReach'
  | 'count'
  | 'sparkSpeed'
  | 'motes'
  | 'glowReach';

/** Total play length in seconds. */
const DURATION = 1.2;
/** Height of the upright tube; the crimped cap sits on its top. */
const TUBE_H = 1.46;
/** Flat hosts draw a standing mesh looked down on by 30 degrees, so its height reads at cos(30). */
const TILT = Math.sqrt(3) / 2;
/** The glint is anchored a little below the cap centre so it sits on the crimped rim in space and on the cap face flat. */
const LIFT = 0.9;

function cast(fx: Fx<Params>): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.55 : 1;
  const capY = TUBE_H + p.capWidth * 0.5;
  const flashY = capY * LIFT;
  const seedTurn = fx.rand.range(-0.4, 0.4);
  const seedRoll = fx.rand.range(-0.3, 0.3);

  // The metal prop dissolves in place over the last stretch of the play, and its flat-host stand-in shrinks away.
  const erode = (u: number): number => clamp01((u - 0.84) / 0.135);
  const collapse = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.84) / 0.13));

  // ---- 1. The metal tube standing on the floor (mesh column with a flat-host stand-in) ----
  const tWarm = !fx.recoloured('tube');
  const tubeR = 0.22 * TUBE_H;
  fx.mesh({
    name: 'tube', geometry: 'column', pos: [0, 0, 0],
    size: TUBE_H, erode,
    color: tWarm ? 'gold' : 'primary', color2: tWarm ? 'bad' : 'secondary', color3: tWarm ? 'core' : 'accent',
    rim: 0.35, emissive: 0.04,
    fallback: {
      shape: tubeWall,
      spec: {
        name: 'tube', pos: (u) => [0, TILT * TUBE_H * 0.5 * collapse(u)],
        size: [(u) => (tubeR / 0.8) * collapse(u), (u) => (TILT * TUBE_H * 0.5 / 0.92) * collapse(u)],
        color: tWarm ? 'gold' : 'primary', color2: tWarm ? 'bad' : 'secondary', color3: tWarm ? 'core' : 'accent', glow: 0,
      },
    },
  });

  // ---- 2. The crimped cap over the tube: a dome and two raised rings around its skirt ----
  const cWarm = !fx.recoloured('cap');
  fx.mesh({
    name: 'cap', geometry: 'dome', pos: [0, 0, TUBE_H],
    size: p.capWidth, erode,
    color: cWarm ? 'gold' : 'primary', color2: cWarm ? 'bad' : 'secondary', color3: cWarm ? 'core' : 'accent',
    rim: 0.55, emissive: 0.05,
    fallback: {
      shape: capDome,
      spec: {
        name: 'cap', pos: (u) => [0, TILT * (TUBE_H + p.capWidth * 0.5 * collapse(u))],
        size: [(u) => (p.capWidth / 0.96) * collapse(u), (u) => (TILT * p.capWidth * 0.5 / 0.92) * collapse(u)],
        color: cWarm ? 'gold' : 'primary', color2: cWarm ? 'bad' : 'secondary', color3: cWarm ? 'core' : 'accent', glow: 0,
      },
    },
  });
  for (const [lift, scale, lean] of [[0.02, 1.1, 0.06], [0.14, 1.0, -0.05]] as const) {
    const r = p.capWidth * scale;
    fx.mesh({
      name: 'cap', geometry: 'ring3', pos: [0, 0, TUBE_H + lift],
      size: r, tilt: lean, erode,
      color: cWarm ? 'gold' : 'primary', color2: cWarm ? 'bad' : 'secondary', color3: cWarm ? 'core' : 'accent',
      rim: 0.5, emissive: 0.07,
      fallback: {
        shape: capRim,
        spec: {
          name: 'cap', pos: [0, TILT * (TUBE_H + lift)],
          size: [(u) => (r / 0.95) * collapse(u), (u) => (r * 0.5 / 0.95) * collapse(u)],
          color: cWarm ? 'gold' : 'primary', color2: cWarm ? 'bad' : 'secondary', color3: cWarm ? 'core' : 'accent', glow: 0,
        },
      },
    });
  }

  // ---- 3. The copper flash: a pointed star glint blazing on the cap with a sweeping highlight ----
  const fWarm = !fx.recoloured('flash');
  const starDur = 0.54;
  fx.shape(capFlash, {
    name: 'flash', dur: starDur,
    pos: [0, flashY],
    size: (u) => p.flashSize * k * keys([0, 0.22], [0.16, 1.04], [0.44, 0.96], [0.76, 0.58], [1, 0])(u),
    color: 'core', color2: fWarm ? 'gold' : 'primary', color3: fWarm ? 'bad' : 'accent',
    glow: 0.62,
    alpha: keys([0, 0.85], [0.1, 1], [0.4, 0.86], [0.72, 0.4], [1, 0]),
    p: {
      turn: (u) => seedTurn + u * 0.46 * calm,
      reach: (u) => p.spikeLength * keys([0, 0.3], [0.18, 0.76], [0.5, 0.7], [1, 0.24])(u),
      deep: 0.44 + 0.08 * p.spikeLength,
      core: 0.15 + 0.06 * p.flashSize,
      spikes: p.spikes,
      sweep: (u) => (-0.78 + 1.56 * ease.outCubic(u)) * calm,
      shine: 0.55,
      halo: 0.55,
    },
  });

  // ---- 4. A quick copper ring bursting outward around the cap ----
  fx.shape(ring, {
    name: 'flash', at: 0.02, dur: 0.52,
    pos: [0, flashY], size: p.ringReach * k,
    color: fWarm ? 'gold' : 'accent', color2: fWarm ? 'bad' : 'accent',
    glow: 0.5,
    alpha: keys([0, 0.25], [0.12, 0.9], [0.5, 0.55], [1, 0]),
    p: {
      radius: (u) => 0.44 + 0.42 * ease.outCubic(u),
      width: (u) => 0.2 * Math.pow(1 - clamp01(u), 1.1) + 0.006,
      bloom: 0.6,
    },
  });

  // ---- 5. Copper sparks shed off the rim in three dimensions, arcing out and falling ----
  const sWarm = !fx.recoloured('sparks');
  fx.field({
    name: 'sparks', at: 0.02, count: p.count * fx.intensity,
    sprite: 'spark', life: [0.44, 0.8],
    from3d: { shape: 'sphere', r: p.capWidth * 1.08, at: [0, flashY + 0.04, 0] },
    speed: [p.sparkSpeed * 0.5, p.sparkSpeed],
    gravity: 4.4, drag: 1.5,
    size: [0.055 * k, 0.115 * k], aspect: [2.2, 4.2], rot: 'velocity', spin: [-4, 4],
    color: sWarm ? ['core', 'gold', 'bad'] : ['core', 'primary', 'accent'],
    sizeOver: fall(0.25, ease.out),
    alphaOver: keys([0, 1], [0.55, 0.9], [0.8, 0.35], [1, 0]),
    glow: 0.85,
    flow: { strength: 0.22, scale: 0.65, scroll: 1.5, z: 0.12 },
  });

  // ---- 6. Twinkling copper glints drifting off the cap in the air around it ----
  const mWarm = !fx.recoloured('motes');
  fx.field({
    name: 'motes', at: 0.04, count: p.motes * fx.intensity,
    sprite: 'flare', life: [0.45, 0.82],
    from3d: { shape: 'sphere', r: p.capWidth * 0.95, at: [0, flashY + 0.06, 0] },
    speed: [0.08, 0.42], gravity: -0.32, drag: 1.35,
    size: [0.055 * k, 0.11 * k],
    color: mWarm ? ['core', 'gold'] : ['core', 'accent'],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.85], [1, 0.25]),
    alphaOver: keys([0, 0], [0.12, 1], [0.32, 0.3], [0.55, 1], [0.78, 0.35], [1, 0]),
    glow: 0.8,
    flow: { strength: 0.14, scale: 0.5, scroll: 1.1, z: 0.1 },
  });

  // ---- 7. The copper sheen pooled on the floor around the foot of the tube, with a spreading ripple ----
  const pWarm = !fx.recoloured('pool');
  fx.shape(capPool, {
    name: 'pool', space: 'ground', pos: [0, 0], dur: DURATION,
    size: (u) => p.glowReach * k * keys([0, 0.55], [0.16, 1], [0.5, 0.94], [0.8, 0.58], [1, 0])(u),
    color: pWarm ? 'gold' : 'primary', color2: pWarm ? 'bad' : 'secondary', color3: pWarm ? 'core' : 'accent',
    glow: 0.3,
    alpha: keys([0, 0.85], [0.1, 1], [0.32, 0.82], [0.62, 0.4], [1, 0]),
    p: {
      radius: 0.93,
      ripple: (u) => 0.16 + 0.75 * ease.outCubic(u),
      ringW: 0.05,
      spokes: 10,
    },
  });

  // ---- 8. A brief warm light at the cap, and the sounds of the flash ----
  fx.light({
    name: 'flash', at: 0, dur: 0.5, pos: [0, flashY], radius: 2.1 * k,
    color: fWarm ? 'gold' : 'primary',
    intensity: (u) => 0.85 * k * keys([0, 1], [0.12, 1], [0.45, 0.32], [1, 0])(u),
  });
  fx.feel({ shake: 0.05, zoom: 0.02 });
  fx.sound('sparkle', { at: 0.02, volume: 0.4, pitch: 1.2 });
  fx.sound('chime', { at: 0, volume: 0.22, pitch: 1.35 });
  fx.sound('click', { at: 0.01, volume: 0.16, pitch: 1.1 });
}

export default defineEffect({
  id: 'light.copper-tube-cap-flash',
  title: 'Copper flash on tube cap',
  category: 'light',
  use: 'Place at a standing tube when its crimped copper cap catches the light and flashes.',
  find: {
    en: ['copper flash on tube cap', 'crimped cap catches the light', 'metal tube cap glint', 'copper cap sparkle', 'tube rim flashes copper'],
    zh: ['铜制管帽闪光', '管帽反光', '金属管帽闪亮', '铜色闪光'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once', duration: DURATION,
  center: [0, 1.1], extent: 1.8, extentMax: 2.2,
  kind: 'glints', objects: ['tube', 'cap'],
  params: {
    capWidth: { default: 0.4, min: 0.3, max: 0.5, about: 'Radius of the crimped cap on the tube.' },
    flashSize: { default: 0.95, min: 0.62, max: 1.25, about: 'Half-size of the copper star glint.' },
    spikes: { default: 4, min: 4, max: 10, about: 'Number of points on the glint star.' },
    spikeLength: { default: 0.84, min: 0.6, max: 1.0, about: 'Reach of the glint points across the flash square.' },
    ringReach: { default: 1.15, min: 0.8, max: 1.45, about: 'Half-size of the burst ring around the cap.' },
    count: { default: 28, min: 10, max: 48, about: 'Number of copper sparks shed from the rim.' },
    sparkSpeed: { default: 2.6, min: 1.5, max: 4.0, about: 'Launch speed of the copper sparks in units per second.' },
    motes: { default: 18, min: 6, max: 32, about: 'Number of drifting copper glints around the cap.' },
    glowReach: { default: 0.98, min: 0.7, max: 1.4, about: 'Radius of the copper sheen pool on the floor.' },
  },
  variants: {
    verdigris: {
      about: 'A cool patina flash with a six-pointed glint and a teal pool.',
      colors: ['#39e0b8', '#0d5a5e', '#c8fff2', '#f2fffb'],
      params: { spikes: 6, sparkSpeed: 2.1, motes: 24, glowReach: 1.15 },
    },
    sparkShower: {
      about: 'A dense fast shower of copper sparks from a small quick flash.',
      speed: 1.15, params: { count: 48, sparkSpeed: 3.7, flashSize: 0.68, ringReach: 0.9, motes: 8 },
    },
    heavyCap: {
      about: 'A broad slow cap with a big lazy ring and only a few sparks.',
      speed: 0.78, params: { capWidth: 0.49, flashSize: 1.18, ringReach: 1.42, glowReach: 1.35, sparkSpeed: 1.7, count: 10 },
    },
    brassPolish: {
      about: 'A bright polished brass cap throwing eight pointed glints and many motes.',
      colors: ['#ffe066', '#b87318', '#fff7c2', '#fffdf0'],
      params: { spikes: 8, spikeLength: 0.72, motes: 32, glowReach: 0.88 },
    },
  },
  build(fx) { cast(fx); },
});
