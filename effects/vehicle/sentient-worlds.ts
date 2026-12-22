import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { plainsHaze, plainsLand } from '../../shapes/vehicle-plains.ts';

type Params = 'plainWidth' | 'swell' | 'domes' | 'beats' | 'roll' | 'hazeDepth' | 'rivers' | 'hills' | 'seeds' | 'dawn';

/** One loop in seconds: a slow breath. 6 s is a whole number of drawings at 12 and 15 a second, and 3 s lives divide it. */
const PERIOD = 6;
const RELEASE = 0.6;

/** How the plain closes on stop(): it shrinks shut and fades, solid in the flat themes, reaching nothing before the end. */
const SHUT = { size: keys([0, 1], [0.85, 0]), alpha: keys([0, 1], [0.6, 1], [1, 0]) };

/** The plain, shared by the full and the reduced-motion version. `calm` holds the domes still in a gentle single breath. */
function plains(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.plainWidth / 2;
  // The plain stays shallow as it widens: its height follows its width by a power below 1.
  const H = 1.5 * (fx.p.plainWidth / 8) ** 0.6;
  const domes = Math.round(fx.p.domes);
  const beats = calm ? 1 : Math.round(fx.p.beats);
  const roll = calm ? 0 : fx.p.roll;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const n = fx.intensity;
  // A wave of dawn light follows the swell: the whole plain brightens as it rises.
  const rise = (u: number): number => 0.5 - 0.5 * Math.cos(2 * Math.PI * beats * u);
  // Rims keep at least a couple of art pixels at any size.
  const rim = Math.max(0.1, (fx.look.theme.pixel > 0 ? 0.2 : 0.12) / (H / 1.5));

  // A low sun behind the far hills, only where a theme has soft light to draw it with.
  if (soft && fx.p.dawn > 0) {
    fx.shape(glow, {
      name: 'dawn', pos: [0, 0.2 * H], size: [W * 0.9, H * 1.2], color: 'accent', color2: 'core', glow: 1,
      alpha: (u) => fx.p.dawn * (0.1 + 0.16 * rise(u)), p: { power: 1.7 }, close: { alpha: keys([0, 1], [1, 0]) },
    });
  }

  // The far hills: a second, smaller row of domes behind, swelling a beat later.
  fx.shape(plainsLand, {
    name: 'farHills', pos: [0, 0.5 * H], size: [W * 0.96, H * 0.8], color: 'primary', color2: 'accent', color3: 'secondary',
    p: { swell: 0.5 * fx.p.hills, base: -0.3, domes: domes + 2, beats, roll: roll * 0.6 + 0.3, rim: rim * 1.2, river: 0, lit: 0.6, dim: 0.4 },
    close: SHUT,
  });

  // The near plain.
  fx.shape(plainsLand, {
    name: 'land', size: [W, H], color: 'primary', color2: 'secondary', color3: 'accent',
    p: { swell: fx.p.swell * 0.7, base: -0.25, domes, beats, roll, rim, river: fx.p.rivers, lit: 0.8, dim: 0 },
    close: SHUT,
  });

  // Over a light backdrop the near-white core would vanish, so the haze is the accent colour there.
  const haze = fx.look.backdrop === 'light' ? 'accent' as const : 'core' as const;
  // Haze over the valleys, thinning as the plain swells.
  if (fx.p.hazeDepth > 0) {
    fx.shape(plainsHaze, {
      name: 'haze', size: [W * 0.95, H], color: haze, color2: 'primary', alpha: soft ? 0.5 : 0.9,
      p: { depth: fx.p.hazeDepth * (flat ? 1.25 : 1), beats, low: -0.62, high: 0.15, drift: calm ? 0.4 : 1 },
      close: SHUT,
    });
  }

  // Seeds and pollen the swell lifts off the grass and lets drift down again. Buoyant, so the game's gravity and wind reach them.
  if (fx.p.seeds > 0 && !calm) {
    fx.sprites({
      name: 'seeds', sprite: 'mote', rate: fx.p.seeds * n, life: [1.5, 3], from: { shape: 'box', w: W * 1.6, h: 0.5 * H, at: [0, 0.05 * H] },
      dir: Math.PI / 2, spread: 0.7, speed: [0.15, 0.45], gravity: -0.12, drag: 0.3, wobble: { amp: 0.12, freq: 0.7 },
      size: [0.05, 0.1], sizeOver: keys([0, 0.3], [0.2, 1], [0.8, 0.9], [1, 0]), alphaOver: fade(0.15, 0.4), color: ['core', 'primary', 'accent'], glow: 0.9,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  fx.light({ name: 'dawn', pos: [0, 0.3 * H], color: 'accent', intensity: (u) => (0.2 + 0.5 * rise(u)) * fx.p.dawn, radius: W * 1.4, close: { alpha: ease.in } });
  fx.sound('whoosh', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'vehicle.sentient-worlds',
  title: 'Inhaling plains',
  category: 'vehicle',
  kind: 'deform',
  objects: ['land', 'farHills'],
  use: 'A living world breathes: wide grassland swells into shallow domes at dawn and sinks back as haze thins over its valleys. Play it centred on the strip of land, and stop it when the world falls still.',
  find: {
    en: ['inhaling plains', 'breathing grassland', 'living planet', 'swelling hills', 'sentient world', 'rolling meadow', 'haze valley', 'dawn plains'],
    zh: ['呼吸的平原', '起伏的草原', '活着的星球', '晨雾山谷', '草原隆起'],
  },
  events: ['ambient.fireflies', 'weather.fog'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 4.4,
  extentMax: 9,
  params: {
    plainWidth: { default: 8, min: 3, max: 16, about: 'Width of the stretch of plain, in units; its height grows with it, but more slowly.' },
    swell: { default: 1, min: 0.3, max: 1.4, about: 'How high the domes swell at the top of the breath: 0.3 a faint rise, 1.4 steep hills.' },
    domes: { default: 4, min: 2, max: 7, about: 'Domes in a row across the plain. Rounded to a whole number.' },
    beats: { default: 1, min: 1, max: 3, about: 'Breaths in each 6 second loop: 1 swells and sinks once, 3 breathes three times as fast. Rounded to a whole number so the loop has no jump.' },
    roll: { default: 0.6, min: 0, max: 1.5, about: 'How late each dome swells after the one before it: 0 all domes breathe together, 1.5 a wave rolls across the plain.' },
    hazeDepth: { default: 1, min: 0, max: 2, about: 'How thick the haze lying over the valleys is: 0 for none, 2 a heavy mist.' },
    rivers: { default: 0.6, min: 0, max: 1, about: 'How much of each valley floor a glinting river fills: 0 for no rivers.' },
    hills: { default: 1, min: 0.3, max: 1.6, about: 'How high the far hills behind the plain rise and fall.' },
    seeds: { default: 12, min: 0, max: 40, about: 'Seeds and pollen lifted off the grass per second: 0 for none.' },
    dawn: { default: 1, min: 0, max: 2, about: 'How strongly the low dawn light glows behind the hills and on the crests: 0 for none.' },
  },
  variants: {
    meadow: {
      about: 'A fresh green meadow in morning gold, with a lot of drifting pollen.',
      colors: ['#7ed957', '#2f7d3a', '#ffd36b', '#fff7c2'], params: { seeds: 28, dawn: 1.4 },
    },
    dunes: {
      about: 'Dry sand dunes: fewer, broader domes in hot colours, no rivers and a dusty haze.',
      colors: ['#e8b25a', '#a8622a', '#ffd9a0', '#fff1d0'], params: { domes: 3, rivers: 0, hazeDepth: 1.5, seeds: 30, swell: 0.7 },
    },
    tundra: {
      about: 'A cold, still tundra under a heavy blue haze, rising and sinking slowly.',
      colors: ['#bfe3f2', '#4a6f93', '#9fd0ff', '#ffffff'], params: { hazeDepth: 1.8, swell: 0.5, seeds: 4 }, speed: 0.7,
    },
    heaving: {
      about: 'A restless world that heaves twice a loop in a fast wave, almost clear of haze.',
      params: { swell: 1.4, beats: 2, roll: 1.2, hazeDepth: 0.3, hills: 1.5 }, intensity: 1.2,
    },
    mini: {
      about: 'A small patch of plain for a corner of the screen, with few domes.',
      params: { plainWidth: 3.5, domes: 2, seeds: 6 },
    },
    shimmeringDome: {
      about: 'A lone opalescent dome breathing slowly together in pale icy light, its valley glinting and drifting pollen catching a strong glow.',
      colors: ['#a9e7ff', '#3c4f8a', '#e3c2ff', '#ffffff'],
      glow: 1.8,
      speed: 0.45,
      params: { plainWidth: 4.5, domes: 2, roll: 0, swell: 1.2, hills: 0.7, hazeDepth: 0.6, rivers: 1, seeds: 28, dawn: 2 },
    },
  },
  build(fx) {
    plains(fx, false);
  },
  // Reduced motion: one slow breath, every dome in step, haze barely drifting and no seeds.
  reduced(fx) {
    plains(fx, true);
  },
});
