import { defineEffect, fade, keys } from '../../core/index.ts';
import { sunBough, sunbreak } from '../../shapes/forest-sunbeams.ts';

const day = 3.6;

export default defineEffect({
  id: 'light.forest-sunbeams',
  title: 'Orange sunbeams dimming in a forest',
  category: 'light',
  kind: 'lightcast',
  objects: ['canopy'],
  use: 'Place at the centre of a clearing as the last sunlight filters through leaves, catches pollen and fades from the forest floor.',
  find: {
    en: ['orange sunbeams dimming in forest', 'dappled sunlight fading', 'sun rays through leaves', 'woodland god rays', 'sunset shafts of light', 'forest canopy glow'],
    zh: ['林间橙色阳光渐暗', '林隙光', '夕阳穿过树叶', '森林光束', '斑驳树影', '落日余晖'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: day,
  extent: 3.6,
  extentMax: 4.2,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of gaps in the canopy casting distinct shafts.' },
    breadth: { default: 1, min: 0.58, max: 1.38, about: 'Width of each shaft and its pool of light.' },
    slant: { default: 0.68, min: 0.16, max: 0.84, about: 'Sideways throw of the sun from canopy to ground.' },
    fan: { default: 0.86, min: 0.32, max: 1.12, about: 'How far the rays spread apart as they descend.' },
    height: { default: 3.4, min: 2.4, max: 4, about: 'Half-height of the clearing in game units.' },
    linger: { default: 0.17, min: 0.08, max: 0.46, about: 'Fraction of the afternoon before the shafts begin to dim.' },
    pollen: { default: 46, min: 16, max: 82, about: 'Number of floating grains lit by the sun.' },
    leaves: { default: 0.86, min: 0.58, max: 1, about: 'Spread of the leaf clusters along the boughs.' },
    warming: { default: 0.08, min: 0, max: 1, about: 'How pale the light begins before warming, with 0 for no colour change.' },
  },
  variants: {
    whiteToOrange: {
      about: 'White daylight turns tangerine before fading through a gap in the branches.',
      colors: ['#ff9326', '#ff5109', '#fffefa'],
      params: { warming: 1, linger: 0.45, count: 3, breadth: 1.3, slant: 0.48 },
    },
    moonlit: {
      about: 'A sparse pair of silver-blue shafts falls almost straight down in a quiet grove.',
      colors: ['#699fee', '#4953bb', '#bffaff'], speed: 0.7,
      params: { count: 2, slant: 0.2, fan: 0.45, pollen: 19, height: 3.9 },
    },
    sundust: {
      about: 'Fine rays and thick swirls of pollen cross a low, open clearing without the overhead branches.',
      parts: { canopy: { off: true } }, params: { height: 2.5, count: 6, breadth: 0.62, pollen: 80, slant: 0.8 },
    },
    pinchedShut: {
      about: 'Fresh green boughs grow across narrow gold shafts, squeezing them thin until the clearing closes dark.',
      parts: {
        canopy: { colors: ['#2e8b3d', '#1d5e28', '#b6e86a'], size: 2.05, offset: [0.05, -0.5], glow: 0.2 },
        shafts: { colors: ['#ffd35c', '#e8891a', '#fff5cc'], stretch: [1, 0.26], glow: 1.3 },
        pools: { colors: ['#ffd35c', '#e8891a', '#fff5cc'], stretch: [1, 0.26] },
      },
      params: { count: 2, breadth: 0.62, fan: 0.35, slant: 0.3, height: 3, pollen: 18, leaves: 1, linger: 0.32 },
    },
    bleachingSweep: {
      about: 'A fast, pale sunbeam sweeps across the branches and bleaches the leaves white as it passes.',
      colors: ['#fff6d8', '#ffdd80', '#ffffff'],
      speed: 2, brightness: 1.1, glow: 1.8,
      params: { warming: 1, linger: 0.08, count: 6, breadth: 1.35, slant: 0.82, fan: 1.1, pollen: 70, leaves: 1, height: 3.3 },
      parts: {
        canopy: { colors: ['#fffdf0', '#f2edd2', '#ffffff'], saturation: 0.25, brightness: 1.55, size: 1.15, offset: [0, -0.35] },
        shafts: { glow: 1.6 },
        pools: { glow: 1.3 },
      },
    },
  },
  build(fx) {
    const p = fx.p;
    const w = 3.4 * Math.sqrt(fx.intensity);
    const h = p.height * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const sun = keys([0, 0.34], [0.07, 1], [p.linger, 1], [0.64 + p.linger * 0.4, 0.3], [0.97, 0], [1, 0]);
    const heat = (u: number) => 1 - p.warming * (1 - Math.min(1, Math.max(0, (u - 0.12) / 0.31)));
    const sway = (u: number) => 0.028 * Math.sin(5 * u) - 0.018 * u;
    for (const name of ['shafts', 'pools']) {
      const tint = fx.recoloured(name);
      const ground = name === 'pools';
      fx.shape(sunbreak, {
        name, size: [w, h], at: ground ? 0.08 : 0, dur: day - (ground ? 0.08 : 0),
        color: tint ? 'primary' : 'gold', color2: tint ? 'secondary' : 'gold', color3: tint ? 'accent' : 'core',
        alpha: u => u < 0.97 ? (flat ? 1 : sun(u)) : 0, glow: 0.4,
        p: { count: Math.round(p.count), breadth: p.breadth, slant: p.slant, fan: p.fan,
          energy: sun, heat, sway, ground: ground ? 1 : 0, amber: tint ? 0 : 1 },
      });
    }
    const canopy = fx.recoloured('canopy');
    for (const side of [-1, 1]) {
      const left = side < 0;
      const bough = (u: number) => Math.min(1, 1.5 * sun(u));
      fx.shape(sunBough, {
        name: 'canopy', pos: [w * (left ? -0.6 : 0.08), h * (left ? 0.7 : 0.73)],
        size: [u => w * (left ? 0.43 : 0.49) * bough(u), u => h * 0.29 * bough(u)],
        rot: u => (left ? 0.26 : Math.PI - 0.16) + sway(u),
        color: canopy ? 'secondary' : 'gold', color2: canopy ? 'primary' : 'gold', color3: canopy ? 'accent' : 'gold',
        p: { spread: p.leaves, bend: u => 3 * sway(u) }, glow: 0, alpha: flat ? 1 : sun,
      });
    }
    fx.sprites({
      name: 'pollen', sprite: 'mote', count: p.pollen * fx.intensity, emit: 1.65, life: [0.7, 1.63],
      from: { shape: 'box', w: 1.03 * w, h: 1.24 * h }, gravity: 0.19, speed: [0.05, 0.24], drag: 1.2,
      size: [0.028, 0.071], sizeOver: fade(0.22, 0.48), alphaOver: fade(0.19, 0.45),
      color: fx.recoloured('pollen') ? ['accent', 'primary', 'secondary'] : ['core', 'gold'], glow: 0.72,
    });
    fx.sound('sparkle', {});
  },
});
