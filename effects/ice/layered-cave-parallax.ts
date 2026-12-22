import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { farIceWall, iceCaveFloor, midIceWall, nearIceColumn } from '../../shapes/ice-layered-cave-parallax.ts';

type Params = 'spread' | 'height' | 'pan' | 'depth' | 'jagged' | 'columns' | 'relief';

const DURATION = 8;

/** Shared builder: `calm` is the reduced-motion look, a gentle drift instead of the full sweep. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spread, height, pan, depth, jagged, columns, relief } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const seed = fx.rand.range(0, 20);
  const phase = fx.rand.range(0, 1);
  // Deeper walls trail the nearest one by this fraction of its sideways travel.
  const farFactor = 0.75 - 0.6 * depth;
  const midFactor = (1 + farFactor) * 0.5;
  const travel = (calm ? 0 : 1) * pan;
  const sway = (factor: number) => (u: number) => travel * factor * Math.sin(TAU * (u + phase));
  const close = { size: keys([0, 1], [1, 0]) };
  const cols = Math.max(3, Math.round(columns));
  const farHw = spread * k;
  const midHw = spread * k * 0.95;
  const nearHw = spread * k * 0.32;
  const farHh = height * k * 0.52;
  const midHh = height * k * 0.4;
  const nearHh = height * k * 0.5;
  const nearX = spread * k * 0.58;
  const farZ = -2.2;
  const midZ = -0.75;
  const nearZ = 0.55;

  fx.shape(farIceWall, {
    name: 'farWall', pos: u => [sway(farFactor)(u), farHh, farZ], size: [farHw, farHh], close,
    color: 'secondary', color2: 'primary', color3: 'primary', glow: 0, facing: 'upright',
    p: {
      seed, teeth: Math.round(columns * 0.4) + 2, jag: jagged, cols: Math.max(4, Math.round(columns * 0.7)), strata: 7, relief,
    },
  });
  fx.shape(midIceWall, {
    name: 'midWall', pos: u => [sway(midFactor)(u), midHh, midZ], size: [midHw, midHh], close,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0, facing: 'upright',
    p: {
      seed: seed + 4.7, cols: Math.max(3, Math.round(columns * 0.5)), jag: jagged, relief,
    },
  });
  for (const side of [-1, 1]) {
    fx.shape(nearIceColumn, {
      name: 'nearWall', pos: u => [side * nearX + sway(1)(u), nearHh, nearZ], size: [nearHw, nearHh], close,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0, facing: 'upright',
      p: { seed: seed + (side < 0 ? 11.3 : 17.9), jag: jagged, relief },
    });
  }
  fx.shape(iceCaveFloor, {
    name: 'iceFloor', space: 'ground', pos: [0, 0], size: [spread * k * 0.98, 1.15 * k], close,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: {
      seed: seed + 8.1, teeth: Math.round(columns * 0.55) + 2, jag: jagged, cols: Math.max(4, Math.round(columns * 0.8)), relief,
    },
  });

  fx.sound('wind', { loop: true, pitch: 0.72, volume: 0.22 });
}

export default defineEffect({
  id: 'ice.layered-cave-parallax',
  title: 'Layered ice cave parallax',
  category: 'ice',
  use: 'Place behind a cave scene as a looping backdrop where near and distant ice cave walls glide past at different speeds.',
  find: {
    en: ['layered ice cave parallax', 'near and distant ice cave walls moving at different speeds', 'parallax ice cave background', 'drifting cave wall layers', 'ice cavern backdrop with depth'],
    zh: ['分层冰洞视差', '远近冰洞岩壁错速移动', '冰洞岩壁视差背景', '层层冰洞岩壁漂移'],
  },
  events: ['ambient.dust'],
  elemental: true,
  timing: 'loop',
  duration: DURATION,
  attack: 0,
  release: 3,
  center: [0, 3.25],
  extent: 4.5,
  extentMax: 5.45,
  kind: 'sky',
  objects: [],
  params: {
    spread: { default: 3.9, min: 3.2, max: 4.4, about: 'Half-width of the far ice wall in scene units, which sets how much of the cave the layers span.' },
    height: { default: 6.4, min: 5, max: 8, about: 'Height of the tallest ice wall from the cave floor in scene units.' },
    pan: { default: 0.95, min: 0.25, max: 1.4, about: 'Sideways travel of the nearest ice wall; the deeper walls move a fraction of it.' },
    depth: { default: 0.58, min: 0.25, max: 0.9, about: 'How slowly the distant walls trail the nearest one, from a little slower to barely moving.' },
    jagged: { default: 0.55, min: 0.15, max: 0.95, about: 'Height of the jagged crystal peaks and splinters along the wall tops and floor shelf.' },
    columns: { default: 10, min: 5, max: 15, about: 'Number of crystal columns and fluted ridges across the ice walls.' },
    relief: { default: 0.55, min: 0.2, max: 0.95, about: 'Contrast of the faceted ice shading, frozen seams and fissures.' },
  },
  variants: {
    deepCavern: {
      about: 'A wide, deep cavern where the far walls barely creep while tall near crystals sweep across them.',
      colors: ['#4fb4f0', '#1f3f8c', '#9ee6ff', '#f4fdff'],
      speed: 0.85,
      params: { spread: 4.25, height: 7.4, pan: 1.25, depth: 0.88, jagged: 0.35, columns: 8, relief: 0.4 },
    },
    iceRush: {
      about: 'A fast, close passage with sharp tall crystals rushing past the far wall.',
      speed: 1.35,
      params: { spread: 3.7, height: 6, pan: 1.35, depth: 0.72, jagged: 0.9, columns: 14, relief: 0.85 },
    },
    tightFissure: {
      about: 'A narrower blue-green cleft of close fissured ice drifting calmly sideways.',
      colors: ['#7cf0d8', '#2a6d7a', '#e8fff4'],
      params: { spread: 3.35, height: 7.2, pan: 0.55, depth: 0.45, jagged: 0.65, columns: 12, relief: 0.75 },
    },
    amberGlow: {
      about: 'Warm amber-lit ice walls slide past slowly like a torch-lit frozen vault.',
      colors: ['#e8862f', '#8f3d2b', '#ffcf7a'],
      speed: 0.9,
      params: { spread: 3.8, height: 6.8, pan: 0.8, depth: 0.55, jagged: 0.5, columns: 9, relief: 0.62 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
