import { clamp01, defineEffect, ease, keys, TAU, type Fx, type Vec2 } from '../../core/index.ts';
import { kelpFan, kelpRoot } from '../../shapes/kelp-stops-swaying.ts';

type Params = 'blades' | 'height' | 'spread' | 'width' | 'curl' | 'sway' | 'cycles' | 'settle' | 'bubbles' | 'silt';

const DURATION = 4.6;
const CLOSE_FROM = 0.86;
const CLOSE_TO = 0.985;

function kelp(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { blades, height, spread, width, curl, sway, cycles, settle, bubbles, silt } = fx.p as Record<Params, number>;
    const soft = fx.look.edge > 0.2;
    const seed = fx.rand.next();
    const n = Math.max(4, Math.min(8, Math.round(blades)));
    const motion = calm ? 0.26 : 1;
    const waveCycles = cycles * (calm ? 0.6 : 1);
    const restAt = Math.max(0.4, settle);
    // q climbs to 1 at restAt, so bend reaches exactly 0 there and the wave phase freezes.
    const q = (u: number): number => clamp01((u * DURATION) / restAt);
    const phase = (u: number): number => TAU * waveCycles * (0.42 * q(u) + 0.58 * (1 - (1 - q(u)) ** 1.5));
    const bend = (u: number): number => sway * motion * (1 - q(u)) ** 1.3;
    // The resting clump sinks away into the holdfast at the very end: the base stays on the seabed.
    const keep = (u: number): number => u <= CLOSE_FROM ? 1 : 1 - ease.smooth(clamp01((u - CLOSE_FROM) / (CLOSE_TO - CLOSE_FROM)));
    const span = 0.9 * spread + 1.3 * curl + 1.4 * sway + 1.3 * width + 0.18;
    const halfH = 0.56 * height;
    const crown = 0.44 + 0.27 * spread;
    const lobes = Math.round(5 + 2 * spread);

    // 1. The kelp fan: rooted on the holdfast, swaying in the current, then damping to a still rest pose.
    fx.shape(kelpFan, {
      name: 'kelpFronds',
      pos: (u): Vec2 => [0, 0.5 * height * keep(u)],
      size: [u => span * keep(u), u => halfH * keep(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.1 : 0,
      p: { span, height, width, spread, curl, sway: bend, phase, seed, blades: n },
    });

    // 2. The holdfast: a root crown on the seabed (ground space) with reef stones around it (3D mesh).
    fx.shape(kelpRoot, {
      name: 'holdfast', space: 'ground', pos: [0, 0], size: u => crown * keep(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { radius: 0.84, lobes, phase: seed * 4.2, seed },
    });
    fx.mesh({
      name: 'holdfast', geometry: 'chunks',
      count: Math.max(3, Math.round((4 + blades * 0.5) * fx.intensity)),
      size: u => (0.062 + 0.032 * spread) * keep(u),
      radius: 0.34 + 0.26 * spread, variation: 0.58,
      speed: 0, lift: 0, gravity: 0, spin: 0,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.4, emissive: 0.04,
      fallback: 'none',
    });

    // 3. Bubbles lifting out of the fronds through a 3D volume, dwindling before the kelp closes.
    fx.field({
      name: 'bubbles', sprite: 'mote',
      count: Math.max(2, Math.round(bubbles * fx.intensity)),
      emit: 1.3,
      life: [1, 1.8],
      from3d: { shape: 'box', at: [0, 0.42 * height, 0], w: 1.3 * spread, h: 0.75 * height, d: 0.68 },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.08, 0.4], gravity: -0.42, drag: 0.5, dragZ: 0.7,
      size: [0.042, 0.092],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.82, 0.92], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.76, 0.9], [1, 0]),
      color: ['accent', 'primary', 'core'],
      glow: soft ? 0.55 : 0.14,
      flow: { strength: 0.05, scale: 0.55, scroll: 0.7, z: 0.06 },
    });

    // 4. Fine silt drifting in the water column around the bed, sinking as the water calms.
    fx.field({
      name: 'silt', sprite: 'mote',
      count: Math.max(4, Math.round(silt * fx.intensity)),
      emit: 2,
      life: [1, 1.7],
      from3d: { shape: 'box', at: [0, 0.22, 0], w: 2.2 * spread, h: 0.45, d: 0.95 },
      dir: Math.PI / 2, spread: 2.8,
      speed: [0.03, 0.22], gravity: 0.06, drag: 0.85, dragZ: 0.6,
      size: [0.026, 0.056],
      sizeOver: keys([0, 0.2], [0.15, 1], [0.82, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.1, 1], [0.72, 0.88], [1, 0]),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.4 : 0.1,
      flow: { strength: 0.06, scale: 0.5, scroll: 0.55, z: 0.03 },
    });

    fx.sound('water', { volume: 0.3, pitch: 0.9 });
    fx.sound('bubble', { at: restAt, volume: 0.2, pitch: 0.78 });
    fx.signal('still', restAt);
  };
}

export default defineEffect({
  id: 'water.kelp-stops-swaying',
  title: 'Kelp stops swaying',
  category: 'water',
  use: 'Place the holdfast on a seabed when the current dies so the fronds swing in shrinking undulations and come to rest still in place.',
  find: {
    en: ['underwater kelp stops swaying', 'kelp comes to rest', 'seaweed stops swaying', 'fronds settle still in water', 'kelp forest goes calm'],
    zh: ['水下海带停止摆动', '海带静止下来', '海草停止摇曳', '水流停止海带静止', '海带归于平静'],
  },
  events: ['spawn'],
  timing: 'once', duration: DURATION,
  center: [0, 1.5], extent: 2.4, extentMax: 3.4,
  kind: 'strips', objects: ['kelpFronds', 'holdfast'],
  params: {
    blades: { default: 7, min: 4, max: 8, about: 'How many kelp fronds rise from the holdfast.' },
    height: { default: 3, min: 2.2, max: 3.6, about: 'Height of the tallest frond above the seabed.' },
    spread: { default: 1, min: 0.6, max: 1.4, about: 'How far the fan of fronds leans out at rest.' },
    width: { default: 0.2, min: 0.13, max: 0.29, about: 'Half-width of the broadest part of each frond.' },
    curl: { default: 0.2, min: 0.08, max: 0.32, about: 'Gentle curve of the fronds in their resting pose.' },
    sway: { default: 0.56, min: 0.2, max: 0.78, about: 'How far the current sweeps the frond tips before they stop.' },
    cycles: { default: 2.4, min: 1.2, max: 3.8, about: 'Undulations the fronds make before the current dies.' },
    settle: { default: 2.6, min: 1.6, max: 3.5, about: 'Seconds from the start until the fronds stop swaying and hold still.' },
    bubbles: { default: 12, min: 3, max: 24, about: 'Bubbles rising through the kelp over the play.' },
    silt: { default: 22, min: 8, max: 36, about: 'Silt motes drifting through the water around the bed.' },
  },
  variants: {
    deepKelp: {
      about: 'A tall dense thicket of broad fronds that swings hard then slows to stillness.',
      colors: ['#17654f', '#0a2e3a', '#63c9a1', '#e0fff0'],
      params: { blades: 8, height: 3.3, spread: 1.3, width: 0.29, curl: 0.2, sway: 0.56, cycles: 2, settle: 3, bubbles: 22, silt: 34 },
    },
    slackHush: {
      about: 'A short pale clump that gives one small trembling sway and goes still almost at once.',
      colors: ['#8fae5b', '#3b4a2c', '#d3e8a1', '#f6ffdc'],
      params: { blades: 5, height: 2.35, spread: 0.7, width: 0.16, curl: 0.08, sway: 0.2, cycles: 1.2, settle: 1.6, bubbles: 6, silt: 12 },
    },
    luminous: {
      about: 'A pale glowing stand of slender fronds with extra bubbles and drifting silt for a bright reef.',
      colors: ['#2fd3b0', '#13425c', '#9bffdf', '#ffffff'],
      params: { blades: 6, height: 2.9, spread: 0.9, width: 0.2, curl: 0.24, sway: 0.38, cycles: 2.8, settle: 2.6, bubbles: 22, silt: 34 },
    },
  },
  build: kelp(false), reduced: kelp(true),
});
