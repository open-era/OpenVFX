import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sandBed, sandPrisms } from '../../shapes/sand-prisms.ts';

type Controls = 'area' | 'count' | 'patchSize' | 'spread' | 'drift' | 'bands' | 'warp' | 'ripple' | 'glints' | 'dust';

/** Both the normal and the calm (reduced-motion) play come from one builder so they cannot drift apart. */
function drift(fx: Fx<Controls>, calm: boolean): void {
  const { area, count, patchSize, spread, drift: travel, bands, warp, ripple, glints, dust } = fx.p;
  const sandPhase = fx.rand.next();
  const tilt = fx.rand.next() * Math.PI;
  const phase = fx.rand.next();
  const flat = fx.look.solid > 0;
  const tint = flat ? 0.52 : fx.look.backdrop === 'light' ? 0.9 : 0.5;
  const motion = calm ? 0.28 : 1;
  const patchCount = Math.round(count);
  const halfW = area;
  const halfD = area * 0.8;

  // The sand drift the light falls on (an object part: off leaves the patches over the game's own floor).
  fx.shape(sandBed, {
    name: 'sand', space: 'ground', size: [halfW, halfD],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { ripple, phase: sandPhase, tilt, tint },
  });

  // The moving rainbow patches: a cool iridescent body and warm caustic veins sharing one moving shape.
  const body = {
    count: patchCount, size: patchSize, spread, drift: travel * motion, bands, flow: calm ? 1 : 2,
    warp: warp * (calm ? 0.55 : 1), phase, sandPhase, sandTilt: tilt,
  };
  fx.shape(sandPrisms, {
    name: 'patches', space: 'ground', size: [halfW, halfD],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
    p: { ...body, mode: 0 },
  });
  fx.shape(sandPrisms, {
    name: 'patches', space: 'ground', size: [halfW, halfD],
    color: 'bad', color2: 'gold', color3: 'good', glow: 0.45,
    p: { ...body, mode: 1 },
  });

  // Glittering sand grains floating just above the lit drift, spread through space off the floor.
  fx.field({
    name: 'glints', sprite: 'mote', rate: glints * fx.intensity, life: 1.5,
    from3d: { shape: 'box', w: area * 1.35, h: 0.22, d: area * 1.0, at: [0, 0.11, 0] },
    dir: tilt, spread: 2.6, speed: [0.04, 0.28], gravity: -0.07, drag: 0.9,
    flow: { strength: 0.10, scale: 0.55, scroll: calm ? 0.35 : 0.8 },
    size: [0.032, 0.065], sizeOver: keys([0, 0.25], [0.45, 1], [0.75, 0.7], [1, 0]),
    alphaOver: keys([0, 0.2], [0.2, 0.9], [0.7, 0.8], [1, 0]),
    color: ['core', 'gold', 'accent'], glow: 0.9,
  });

  // Fine warm dust lifting off the sand in the light, rising slowly through the air above it.
  fx.field({
    name: 'dust', sprite: 'puff', rate: dust * fx.intensity, life: 2,
    from3d: { shape: 'box', w: area * 1.2, h: area * 0.34, d: area * 0.9, at: [0, area * 0.17 + 0.06, 0] },
    dir: tilt + 0.4, spread: 2.4, speed: [0.05, 0.24], gravity: -0.09, drag: 0.8,
    flow: { strength: 0.14, scale: 0.8, scroll: calm ? 0.25 : 0.6, z: 0.05 },
    size: [0.07, 0.16], sizeOver: keys([0, 0.3], [0.55, 1], [1, 1.1]),
    alphaOver: keys([0, 0], [0.22, 0.75], [0.7, 0.6], [1, 0]),
    color: ['primary', 'secondary', 'accent'], glow: 0.4, alpha: flat ? 1 : 0.42,
  });

  fx.sound('shimmer', { loop: true, volume: 0.16, pitch: 1.05 });
}

export default defineEffect({
  id: 'light.rainbow-sand-patches',
  title: 'Moving rainbow patches on sand',
  category: 'light',
  use: 'Place on a sunlit stretch of sand where prismatic rainbow light patches drift, break and shimmer across the dunes.',
  find: {
    en: ['moving rainbow patches on sand', 'drifting rainbow light on sand', 'iridescent light patches over sand', 'prismatic caustic patches on dunes', 'spectral patches sliding across sand'],
    zh: ['沙地上移动的彩虹光斑', '沙面漂移的彩虹光', '沙滩上的虹彩光斑', '沙丘上流动的棱彩光斑'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 1, attack: 0.4,
  extent: 2.75, extentMax: 3.5,
  kind: 'lightcast', objects: ['sand'],
  params: {
    area: { default: 2.6, min: 1.9, max: 3.4, about: 'Half-width of the sand drift the light falls across.' },
    count: { default: 4, min: 1, max: 7, about: 'Number of separate rainbow patches sliding over the sand.' },
    patchSize: { default: 0.28, min: 0.2, max: 0.4, about: 'Size of each rainbow patch relative to the sand drift.' },
    spread: { default: 0.75, min: 0.45, max: 0.95, about: 'How widely the patches are scattered across the sand.' },
    drift: { default: 0.16, min: 0.04, max: 0.30, about: 'How far each patch slides across the sand in one cycle.' },
    bands: { default: 1.7, min: 0.8, max: 3, about: 'Number of spectral ripples across a patch; higher splits it into more colour bands.' },
    warp: { default: 0.42, min: 0.15, max: 0.75, about: 'How ragged and shifting each patch outline is.' },
    ripple: { default: 0.55, min: 0.15, max: 1, about: 'Depth of the wind ripples in the sand.' },
    glints: { default: 60, min: 18, max: 120, about: 'Glittering sand grains per second that catch the light.' },
    dust: { default: 12, min: 4, max: 26, about: 'Fine dust motes per second lifted off the sand.' },
  },
  variants: {
    prismStorm: {
      about: 'Many small fast rainbow patches scatter and race over the sand in a bright prismatic storm.',
      speed: 1.25, params: { count: 7, patchSize: 0.21, spread: 0.92, bands: 2.6, drift: 0.26, glints: 110, dust: 18 },
    },
    lowSun: {
      about: 'Two broad amber patches slide slowly over deeply rippled sand in low warm light.',
      speed: 0.7, colors: ['#ffb347', '#ff5e2b', '#ffe27a'],
      params: { count: 2, patchSize: 0.37, spread: 0.5, drift: 0.08, bands: 1.0, ripple: 0.95, glints: 30, dust: 6 },
    },
    moonlit: {
      about: 'A quiet pale blue sheen drifts over sand in cool moonlight with sparse glints.',
      speed: 0.55, colors: ['#a9c8ff', '#4a5fd0', '#d9f0ff'],
      params: { count: 2, patchSize: 0.34, spread: 0.52, drift: 0.07, bands: 1.1, glints: 22, dust: 5, warp: 0.28 },
    },
    emberDusk: {
      about: 'A single wide fiery patch crawls over the dune at dusk, glowing red and gold.',
      speed: 0.85, colors: ['#ff7a3d', '#b32e2e', '#ffd451'],
      params: { count: 1, patchSize: 0.38, spread: 0.5, drift: 0.12, bands: 1.4, ripple: 0.75, glints: 80, dust: 20 },
    },
  },
  build: fx => drift(fx, false),
  reduced: fx => drift(fx, true),
});
