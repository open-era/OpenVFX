import { defineEffect, ease, keys, ramp, TAU, type Fx } from '../../core/index.ts';
import { sugarCube, sugarHalo, sugarPool, sugarRays, sugarShadow, sugarWave } from '../../shapes/sugar-cube-glow.ts';

type Params = 'size' | 'grains' | 'reach' | 'rays' | 'pulse' | 'beats' | 'pool' | 'glints' | 'drift' | 'ripple';

// 3 s is a whole number of drawings at 15 fps (toon) and 12 fps (pixel); 1 s rings fit both too.
const PERIOD = 3;
const RELEASE = 0.55;
const OPEN = 0.22;
// Quad centre height over cube half-width: places the base diamond of the cube on the origin.
const LIFT = 0.33 / 0.72;

/** Shared builder: the calm version slows the rays and softens the pulse, keeping every part visible. */
function radiate(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const cube = p.size * k;
  const quad = cube / 0.72;
  const centre = LIFT * cube;
  const reach = p.reach * k;
  const poolR = p.pool * k;
  const beats = Math.max(1, Math.round(p.beats));
  const pulse = calm ? p.pulse * 0.5 : p.pulse;
  const phase = fx.rand.range(0, TAU);
  const turn = fx.rand.range(0, TAU);
  const drift = p.drift;
  const beat = (u: number) => 0.5 - 0.5 * Math.cos(TAU * beats * u + phase);
  const heat = (u: number) => 1 - pulse + pulse * beat(u);

  const closeSize = keys([0, 1], [0.22, 1.06], [0.52, 0.86], [0.76, 0], [1, 0]);
  const closeFade = keys([0, 1], [0.25, 1], [0.6, 0.55], [0.78, 0], [1, 0]);

  // ---- Pool of warm light thrown on the ground, with sugar facets twinkling in it.
  fx.shape(sugarPool, {
    name: 'pool', space: 'ground', size: poolR,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.55,
    p: { heat }, close: { size: closeSize },
  });

  // ---- Warm light rings crossing the floor outward, one every half second.
  for (const at of [0, 0.5]) {
    fx.shape(sugarWave, {
      name: 'waves', space: 'ground', at, dur: 1, size: poolR * 1.04,
      color: 'core', color2: 'primary', glow: 0.8,
      alpha: keys([0, 0], [0.12, 1], [0.55, 0.7], [0.86, 0.22], [1, 0]),
      p: { radius: ramp(0.24, 0.94, ease.outCubic), width: ramp(p.ripple, 0.02, ease.out) },
      close: { size: closeSize, p: { radius: closeSize, width: closeSize } },
    });
  }

  // ---- Contact shadow under the cube, drawn over the pool.
  fx.shape(sugarShadow, {
    name: 'shadow', space: 'ground', size: 1.28 * cube,
    color: 'dark', glow: 0,
    p: { heat: 0.5 }, close: { size: closeSize },
  });

  // ---- Radiating warm rays behind the cube, turning slowly.
  fx.shape(sugarRays, {
    name: 'rays', pos: [0, centre], size: reach,
    color: 'primary', color2: 'core', color3: 'secondary', glow: 0.72,
    p: { rays: Math.max(3, Math.round(p.rays)), turn, spin: calm ? 0.03 : 0.11, heat },
    close: { size: closeSize },
  });

  // ---- Breathing halo around the cube.
  fx.shape(sugarHalo, {
    name: 'halo', pos: [0, centre], size: 0.78 * reach,
    color: 'primary', color2: 'core', glow: 0.85,
    p: { heat, power: 2 },
    close: { size: closeSize },
  });

  // ---- The grainy sugar cube itself, sitting on the ground.
  fx.shape(sugarCube, {
    name: 'cube', pos: [0, centre], size: quad,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.15,
    p: { grain: Math.max(2, Math.round(p.grains)), heat },
    close: { size: closeSize },
  });

  // ---- Warm sugar dust glints shed from the cube in every direction through its volume, drifting up.
  const gk = Math.sqrt(k);
  fx.field({
    name: 'glints', sprite: 'flare', rate: p.glints * fx.intensity,
    life: [0.5, 1], from3d: { shape: 'sphere', at: [0, centre, 0], r: 0.68 * cube },
    speed: [0.5 * drift * k, 1.05 * drift * k],
    gravity: -0.45 * drift * k, drag: 1.4, dragZ: 1.5,
    flow: { strength: 0.16 * k, scale: 0.5, scroll: 1, z: 0.12 },
    size: [0.03 * gk, 0.062 * gk],
    sizeOver: keys([0, 0], [0.16, 1], [0.55, 0.86], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.5, 0.82], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.85,
    close: {
      size: keys([0, 1], [0.1, 1], [0.5, 0.65], [0.78, 0], [1, 0]),
      alpha: keys([0, 1], [0.12, 1], [0.55, 0.55], [0.8, 0], [1, 0]),
    },
  });

  // ---- A warm point light at the heart of the cube, breathing with the glow.
  fx.light({
    name: 'halo', color: 'primary', pos: [0, centre], radius: reach + 1.2 * k,
    intensity: (u) => (0.4 + 1.05 * heat(u)) * k,
    close: { alpha: closeFade },
  });

  fx.sound('hum', { loop: true, volume: 0.3, pitch: 1.02 });
}

export default defineEffect<Params>({
  id: 'light.sugar-cube-glow',
  title: 'Glowing sugar cube',
  category: 'light',
  use: 'Place on a sugar cube resting on the ground while it radiates a soft warm glow, light rays and sweet dust.',
  find: {
    en: ['sugar cube radiating warm light', 'glowing sugar cube', 'warm light from a sugar lump', 'grainy sugar cube glow', 'sugar cube lamp', 'sweet warm cube glow'],
    zh: ['方糖散发暖光', '发光的方糖', '方糖暖光', '糖块光芒', '方糖灯', '糖晶透出暖光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.0,
  extentMax: 2.6,
  kind: 'glow',
  objects: ['cube'],
  params: {
    size: { default: 0.74, min: 0.55, max: 0.92, about: 'Half-width of the sugar cube across, in units.' },
    grains: { default: 9, min: 4, max: 16, about: 'Number of sugar grains across each face of the cube; rounded to a whole number.' },
    reach: { default: 1.55, min: 1.15, max: 2.0, about: 'Reach of the warm light rays and halo from the cube centre, in units.' },
    rays: { default: 12, min: 6, max: 20, about: 'Number of warm light rays radiating from the cube; rounded to a whole number.' },
    pulse: { default: 0.32, min: 0.08, max: 0.6, about: 'Depth of the breathing swell in the warm glow.' },
    beats: { default: 3, min: 1, max: 4, about: 'Warm pulses in each loop period; rounded to a whole number.' },
    pool: { default: 1.18, min: 0.9, max: 1.6, about: 'Spread of the warm pool of light on the ground, in units.' },
    glints: { default: 15, min: 6, max: 32, about: 'Sugar glints shed from the cube per second.' },
    drift: { default: 0.55, min: 0.3, max: 0.95, about: 'How quickly the sugar glints rise and drift away from the cube.' },
    ripple: { default: 0.16, min: 0.09, max: 0.26, about: 'Width of the warm light rings crossing the ground, relative to their reach.' },
  },
  variants: {
    honey: {
      about: 'A golden honey-coloured lump glowing slowly with a broad warm pool around it.',
      colors: ['#ffb43c', '#b34a1f', '#fff3cf'], speed: 0.8,
      params: { reach: 1.72, pool: 1.42, pulse: 0.45, beats: 2 },
    },
    mint: {
      about: 'A pale mint candy cube with many thin rays and lively sweet glints for a quick pickup.',
      colors: ['#8ff5d6', '#2f8f9a', '#f2fffb'], speed: 1.12,
      params: { rays: 18, reach: 1.85, grains: 13, glints: 26, pulse: 0.22, beats: 4 },
    },
    ember: {
      about: 'A small dark cube smouldering with short red rays and fast rising embers.',
      colors: ['#ff6a2a', '#7a1f1f', '#ffe6b0'], speed: 1.3,
      params: { size: 0.6, reach: 1.24, pool: 0.95, rays: 8, glints: 28, drift: 0.9, pulse: 0.55, beats: 4 },
    },
    shrine: {
      about: 'A big slow sugar lump with a huge pool and long steady rays for a shrine centrepiece.',
      colors: ['#ffd37a', '#a35b21', '#fffbe8'], speed: 0.7,
      params: { size: 0.88, reach: 1.98, pool: 1.58, rays: 16, grains: 7, pulse: 0.18, beats: 1, ripple: 0.24 },
    },
  },
  build(fx) { radiate(fx, false); },
  reduced(fx) { radiate(fx, true); },
});
