import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dawnGlow, hillside, mistBank, whiteVillage } from '../../shapes/ambient-white-village-mist.ts';

type Params =
  | 'span'
  | 'houses'
  | 'roofPitch'
  | 'spire'
  | 'mistHeight'
  | 'mistDensity'
  | 'reveal'
  | 'drift'
  | 'puffs'
  | 'windows';

const DURATION = 4.8;
/** Fraction of the play when the mist closes back over the village. */
const CLOSE_AT = 0.74;
/** Share of the play over which the village sinks back into the mist. */
const SINK = 0.16;

/** Both the full and the reduced-motion build, so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, houses, roofPitch, spire, mistHeight, mistDensity, reveal, drift, puffs, windows } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const travel = calm ? 0 : drift;
  const W = 3.4 * span * k;
  const H = 2.5 * k;
  const phFar = fx.rand.range(0.4, 6.2);
  const phNear = fx.rand.range(0.4, 6.2);
  const phGround = fx.rand.range(0.4, 6.2);

  const openAt = (u: number): number => ease.outCubic(clamp01((u - 0.08) / Math.max(0.05, reveal - 0.08)));
  const closeAt = (u: number): number => ease.in(clamp01((u - CLOSE_AT) / SINK));
  const emerge = (u: number): number => openAt(u) * (1 - closeAt(u));
  const driftPhase = (u: number): number => travel * (u - 0.35) * 0.95;
  const bankX = (u: number): number => travel * 0.22 * (u - 0.4) * k;

  const veilIn = keys([0, 0], [0.03, 0], [0.10, 1], [0.86, 1], [0.96, 0]);
  const growIn = keys([0, 0.86], [0.04, 0.86], [0.11, 1], [0.88, 1], [0.97, 0]);
  const groundIn = keys([0, 0], [0.03, 0], [0.11, 1], [0.86, 1], [0.96, 0]);
  const crestIn = keys([0, 0], [0.03, 0], [0.10, 1], [0.88, 0.92], [0.96, 0]);

  // 1. Dawn glow beside the ridge, behind the mist and the hill.
  fx.shape(dawnGlow, {
    name: 'backlight', dur: DURATION,
    pos: [-1.75 * k, 1.65 * k],
    size: [u => 1.6 * k * growIn(u), u => 1.35 * k * growIn(u)],
    color: 'accent', color2: 'core',
    alpha: keys([0, 0], [0.04, 0], [0.14, 1], [0.78, 1], [0.92, 0]),
    glow: soft ? 0.55 : 0.1,
    p: { radius: 0.62 },
  });

  // 2. Far mist bank around the hill, a volumetric layer in 3D hosts with the bank shape as fallback.
  fx.volume({
    name: 'mist', material: 'steam', fallback: mistBank, dur: DURATION,
    pos: u => [bankX(u) - 0.1 * k, 0],
    size: [u => 4.05 * span * k * growIn(u), u => 1.15 * mistHeight * k * growIn(u)],
    thickness: 0.45, density: u => 0.95 * mistDensity * (1 - 0.18 * emerge(u)),
    turbulence: 0.55, flow: calm ? 0.1 : 0.3,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: veilIn, glow: soft ? 0.2 : 0.06,
    p: {
      level: u => 0.52 - 0.22 * emerge(u),
      billow: 1.05,
      density: u => mistDensity * (1.05 - 0.12 * emerge(u)),
      drift: u => driftPhase(u) * 0.9,
      phase: phFar,
    },
  });

  // 3. Far ridge behind the village.
  fx.shape(hillside, {
    name: 'hill', dur: DURATION,
    pos: [0.25 * k, 0.4 * k],
    size: [u => 3.2 * span * k * growIn(u), u => 1 * k * growIn(u)],
    color: 'secondary',
    alpha: crestIn, glow: flat ? 0.04 : 0.12,
    p: { grain: 0.37, tone: 1.15 },
  });

  // 4. The white village: houses, roofs, chapel tower and windows, rising out of the ridge.
  fx.shape(whiteVillage, {
    name: 'village', dur: DURATION,
    pos: [0, 0.15 * k],
    size: [u => W * growIn(u), u => H * growIn(u)],
    color: 'core', color2: 'primary', color3: 'accent',
    alpha: keys([0, 1], [0.90, 1], [0.965, 0]),
    glow: flat ? 0.04 : 0.14,
    p: {
      count: Math.round(houses),
      pitch: roofPitch,
      spire,
      lit: windows,
      emerge: u => emerge(u),
    },
  });

  // 5. The hill terrace the village stands on, drawn over the foot of the walls.
  fx.shape(hillside, {
    name: 'hill', dur: DURATION,
    pos: [0, 0.15 * k],
    size: [u => W * growIn(u), u => H * growIn(u)],
    color: 'secondary',
    alpha: crestIn, glow: flat ? 0.03 : 0.1,
    p: { grain: 0.12, tone: 0.86 },
  });

  // 6. Ground mist pooled on the valley floor around the foot of the hill.
  fx.shape(mistBank, {
    name: 'mist', space: 'ground', material: 'steam', dur: DURATION,
    pos: u => [bankX(u) * 0.6, (-0.55 - 1.15 * mistHeight) * k],
    size: [u => 4.15 * span * k * growIn(u), u => 0.65 * mistHeight * k * growIn(u)],
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: groundIn, glow: soft ? 0.15 : 0.03,
    p: {
      level: u => 0.14 + 0.08 * emerge(u),
      billow: 0.8,
      density: u => 0.8 + 0.2 * mistDensity,
      drift: u => driftPhase(u) * 0.6,
      phase: phGround,
      order: 1,
    },
  });

  // 7. Near mist bank that the village lifts out of, then sinks back behind.
  fx.volume({
    name: 'mist', material: 'steam', fallback: mistBank, dur: DURATION,
    pos: u => [bankX(u), -0.55 * k],
    size: [u => 4 * span * k * growIn(u), u => 1.5 * mistHeight * k * growIn(u)],
    thickness: 0.62, density: u => 1.25 * mistDensity * (1 - 0.25 * emerge(u)),
    turbulence: 0.6, flow: calm ? 0.12 : 0.42,
    color: 'primary', color2: 'accent', color3: 'core',
    alpha: veilIn, glow: soft ? 0.22 : 0.06,
    p: {
      level: u => 0.52 - 0.32 * emerge(u),
      billow: 1,
      density: u => mistDensity * (1.06 - 0.14 * emerge(u)),
      drift: u => driftPhase(u),
      phase: phNear,
    },
  });

  // 8. Vapour motes lifting off the mist in a volume around the village base.
  if (puffs > 0) {
    const count = Math.max(1, Math.round(puffs * fx.intensity * (calm ? 0.55 : 1)));
    fx.field({
      name: 'motes', sprite: 'mote', count, at: 0.42, emit: 2.15,
      life: [1.15, 1.75],
      from3d: { shape: 'box', w: 5 * span * k, h: 0.42 * k, d: 1.3 * k, at: [0, 0.35 * k, 0] },
      dir: Math.PI / 2, spread: calm ? 0.5 : 0.85, tilt: 0.16,
      speed: calm ? [0.22, 0.45] : [0.35, 0.75],
      gravity: -(calm ? 0.35 : 0.95), drag: calm ? 0.8 : 0.7, dragZ: calm ? 0.8 : 0.7,
      flow: { strength: calm ? 0.04 : 0.16, scale: 0.85, scroll: 0.45, z: 0.22 },
      size: [0.09, 0.16], sizeOver: keys([0, 0.15], [0.22, 1], [0.72, 0.8], [1, 0]),
      aspect: 1, color: ['core', 'accent', 'primary'], alpha: 0.85,
      alphaOver: fade(0.18, 0.46), glow: soft ? 0.62 : 0.12,
    });
  }

  // Audio
  fx.sound('wind', { at: 0, volume: 0.3, pitch: 0.7 });
  fx.sound('sweep', { at: 0.2 * DURATION, volume: 0.24, pitch: 0.68 });
  fx.sound('chime', { at: reveal * DURATION * 0.8, volume: 0.2, pitch: 1.02 });
}

export default defineEffect({
  id: 'ambient.white-village-mist',
  title: 'White village emerging from mist',
  category: 'ambient',
  kind: 'fog',
  objects: ['village', 'hill'],
  use: 'Play at a landmark or horizon point when a whitewashed hillside village lifts out of low morning mist as the fog parts.',
  find: {
    en: [
      'white village emerges from mist',
      'white village emerging from mist',
      'misty white village reveal',
      'whitewashed houses in morning fog',
      'hillside village rising from fog',
      'chapel tower in low mist',
      'snowy village through fog',
    ],
    zh: ['白墙村庄从雾中浮现', '薄雾中的白墙民居', '山腰村庄雾气散去', '晨雾里的村庄'],
  },
  events: ['level.start', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 3.5,
  extentMax: 4.4,
  params: {
    span: { default: 1, min: 0.8, max: 1.25, about: 'Width scale of the village, the hill and the mist banks.' },
    houses: { default: 6, min: 4, max: 8, about: 'Number of white houses along the ridge, with the middle one a chapel tower.' },
    roofPitch: { default: 0.55, min: 0.35, max: 0.8, about: 'Steepness and height of the gabled roofs.' },
    spire: { default: 1, min: 0, max: 1.15, about: 'Height of the chapel tower and its spire; 0 for a short flat-topped belfry.' },
    mistHeight: { default: 1, min: 0.75, max: 1.45, about: 'Height of the rolling mist banks.' },
    mistDensity: { default: 1, min: 0.45, max: 1.6, about: 'Thickness and opacity of the mist.' },
    reveal: { default: 0.45, min: 0.3, max: 0.68, about: 'When the mist has fully parted and the village stands clear.' },
    drift: { default: 0.8, min: -1.5, max: 1.5, about: 'Speed and direction the mist drifts; negative drifts left.' },
    puffs: { default: 16, min: 0, max: 32, about: 'Vapour motes lifting off the mist; 0 for none.' },
    windows: { default: 0.55, min: 0, max: 1, about: 'Share of little windows that glow; 0 for dark windows, 1 for all lit.' },
  },
  variants: {
    alpine: {
      about: 'A snow-bright alpine hamlet with steep roofs stands in thick cold blue mist.',
      colors: { core: '#ffffff', primary: '#a8c6e4', secondary: '#42618c', accent: '#ffe9b8' },
      params: { roofPitch: 0.8, mistHeight: 1.2, mistDensity: 1.3, windows: 0.4 },
      speed: 0.9,
    },
    dawn: {
      about: 'A warm sunrise blush lights the mist and gilds every window of the waking village.',
      colors: { core: '#fff8e8', primary: '#f2a35e', secondary: '#8c4a5a', accent: '#ffdf8a' },
      params: { windows: 0.95, mistHeight: 0.85, mistDensity: 0.85, roofPitch: 0.5 },
      glow: 1.2, speed: 0.85,
    },
    dusk: {
      about: 'A deep violet evening settles over the roofs as every little window glows.',
      colors: { core: '#dcd6ff', primary: '#6a5aa8', secondary: '#2b2550', accent: '#ffd166' },
      params: { windows: 1, mistDensity: 1.15, mistHeight: 0.95, houses: 7 },
      speed: 0.8,
    },
    heavyMist: {
      about: 'Thick high mist hides the walls, letting only dark roofs and the chapel spire surface.',
      colors: { core: '#f4f7fb', primary: '#b9c6d6', secondary: '#6c7d96', accent: '#cfe6ff' },
      params: { mistHeight: 1.45, mistDensity: 1.6, span: 1.05, roofPitch: 0.65 },
      speed: 0.75,
    },
    brisk: {
      about: 'A brisk wind sweeps the mist low and the village appears quickly in bright morning light.',
      colors: { core: '#ffffff', primary: '#7fe0c4', secondary: '#3a7f96', accent: '#ffe08a' },
      params: { drift: 1.4, mistDensity: 0.55, mistHeight: 0.75, reveal: 0.3, windows: 0.3 },
      speed: 1.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
