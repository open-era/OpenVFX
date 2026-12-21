import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { ruinBlocks, ruinFlames, ruinStreets } from '../../shapes/fire-burning-ruins-grid.ts';

type Params = 'radius' | 'blocks' | 'roadWidth' | 'spread' | 'flicker' | 'flames' | 'embers' | 'smoke';

const DUR = 3.4;
const SHAPE_DUR = 3.12;
const UP = Math.PI / 2;

/** One builder for the full-motion play and the calmer reduced-motion version. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, blocks, roadWidth, spread, flicker, flames, embers, smoke } = fx.p;
  const n = Math.max(3, Math.min(7, Math.round(blocks)));
  const k = fx.intensity;
  const phase = fx.rand.next();
  const layout = { blocks: n, road: roadWidth, spread, flicker, flames, phase, calm: calm ? 1 : 0 };

  // 1. The ruined city blocks on their district plate.
  fx.shape(ruinBlocks, {
    name: 'blocks', dur: SHAPE_DUR, space: 'ground', pos: [0, 0, 0.01], size: radius, color: 'secondary', color2: 'primary', color3: 'core',
    glow: 0.15, p: layout,
  });

  // 2. The burning trace that runs along the street grid.
  fx.shape(ruinStreets, {
    name: 'streets', dur: SHAPE_DUR, space: 'ground', pos: [0, 0, 0.035], size: radius, color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.75, p: layout,
  });

  // 3. Ragged flame licks licking up off the trace.
  fx.shape(ruinFlames, {
    name: 'flames', dur: SHAPE_DUR, space: 'ground', pos: [0, 0, 0.075], size: radius, color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0.85, p: layout,
  });

  // 4. Embers lifting off the burning district.
  const emberCount = Math.round(embers * k);
  if (emberCount > 0) {
    fx.sprites({
      name: 'embers', at: 0.12, space: 'ground', sprite: 'spark', count: emberCount, emit: 2.0, life: [0.5, 0.95],
      from: { shape: 'box', w: 1.44 * radius, h: 1.44 * radius },
      dir: UP, spread: 1.25, speed: [0.12, 0.6], gravity: -0.45, drag: 0.75,
      size: [0.032, 0.072], aspect: [1.6, 2.8], rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.22, 1], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.85,
      depthOffset: (p) => 0.06 + (0.65 * p.u + 1.05 * p.u * p.u) * (0.6 + 0.8 * p.r[3]),
    });
  }

  // 5. Smoke puffs rolling up from the fires.
  if (smoke > 0.004) {
    const puffs = Math.max(1, Math.round(18 * smoke * k));
    fx.sprites({
      name: 'smoke', at: 0.4, space: 'ground', sprite: 'puff', count: puffs, emit: 1.5, life: [0.8, 1.35],
      from: { shape: 'box', w: 1.36 * radius, h: 1.36 * radius },
      dir: UP, spread: 1.3, speed: [0.1, 0.35], gravity: -0.18, drag: 0.8,
      size: [0.14, 0.26], sizeOver: keys([0, 0.5], [0.3, 1], [1, 1.25]),
      alphaOver: keys([0, 0], [0.18, 0.85], [0.55, 0.7], [1, 0]),
      color: fx.recoloured('smoke') ? ['secondary', 'primary'] : ['secondary', 'dark'], glow: 0.12,
      depthOffset: (p) => 0.14 + (0.85 * p.u + 0.45 * p.u * p.u) * (0.65 + 0.7 * p.r[3]),
    });
  }

  // 6. A warm light for hosts that have lighting.
  fx.light({
    name: 'glow', color: 'primary', radius: radius * 1.15,
    intensity: keys([0, 0.1], [0.12, 0.55], [0.42, 1], [0.68, 0.85], [0.84, 0.2], [0.94, 0]),
  });

  fx.sound('fire', { at: calm ? 0.1 : 0.14, volume: 0.85 });
  fx.feel({ at: 0.12, shake: 0.05 });
}

export default defineEffect({
  id: 'fire.burning-ruins-grid',
  title: 'Burning ruins grid',
  category: 'fire',
  use: 'Place over a ruined city district map when fire traces the street grid and outlines the broken blocks as it spreads and burns out.',
  find: {
    en: [
      'burning ruins street grid',
      'fire tracing ruined city blocks',
      'burning city block outlines',
      'ember street grid map',
      'ruined district fire trace',
    ],
    zh: ['燃烧的废墟街区', '火焰描出街道网格', '废墟城市街区火线', '街区网格燃烧', '城市废墟火痕'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DUR,
  extent: 2.55,
  extentMax: 3.1,
  kind: 'trace',
  objects: ['blocks'],
  params: {
    radius: { default: 2.3, min: 1.7, max: 3, about: 'Half the width of the ruined district.' },
    blocks: { default: 5, min: 3, max: 7, about: 'Number of ruined city blocks along either side of the street grid.' },
    roadWidth: { default: 0.085, min: 0.035, max: 0.15, about: 'Width of the burning street trace as a share of a block.' },
    spread: { default: 1, min: 0.55, max: 1.6, about: 'How fast the fire front traces across the street grid.' },
    flicker: { default: 1, min: 0.3, max: 2, about: 'How strongly the fire trace, cracks and flames flicker.' },
    flames: { default: 1, min: 0.5, max: 1.6, about: 'Reach of the flame licks licking up off the street trace.' },
    embers: { default: 60, min: 14, max: 110, about: 'Number of ember sparks lifting off the burning district.' },
    smoke: { default: 0.7, min: 0, max: 1, about: 'Amount of smoke puffing up from the fires; 0 for none.' },
  },
  variants: {
    wildfire: {
      about: 'A fast orange wildfire with wider traces, taller flame licks and a thick shower of embers.',
      params: { spread: 1.55, roadWidth: 0.125, flames: 1.5, embers: 105, smoke: 0.85, flicker: 1.4 },
      colors: ['#ff6a1e', '#8c2410', '#ffd166'],
    },
    ashfall: {
      about: 'A slow smouldering burn with narrow traces, heavy smoke and only a few drifting embers.',
      params: { spread: 0.7, roadWidth: 0.05, flames: 0.75, embers: 30, smoke: 1, flicker: 0.6 },
      colors: ['#c98a4b', '#6c3b2c', '#f1d6a8'],
    },
    blueFlame: {
      about: 'A cold blue ghost fire over six dense blocks with pale white-hot streets and no smoke.',
      params: { blocks: 6, roadWidth: 0.1, spread: 1.3, flicker: 1.6, flames: 1.2, smoke: 0.35 },
      colors: ['#52d6ff', '#173d8a', '#e8fbff'],
      parts: { smoke: { off: true } },
    },
    oldQuarter: {
      about: 'A sparse old quarter of three big blocks with wide golden streets and a slow burn.',
      params: { blocks: 3, radius: 2, roadWidth: 0.14, spread: 0.8, flames: 1.35, embers: 75, smoke: 0.55 },
      colors: ['#ffb03a', '#8a3a12', '#fff0b0'],
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
