import { defineEffect } from '../../core/index.ts';
import { wickingBand } from '../../shapes/wicking-band.ts';

export default defineEffect({
  id: 'liquid.wicking-band',
  title: 'Widening dark wet band',
  category: 'liquid',
  use: 'Centre on a leaking seam to show moisture soaking sideways into a porous surface.',
  find: {
    en: ['dark wet band widening', 'water spreading along a seam', 'wicking moisture', 'growing damp stripe', 'soaked ground'],
    zh: ['深色湿带逐渐变宽', '水分沿缝隙渗开', '毛细吸水', '地面湿痕扩散'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.4,
  extent: 2.2, extentMax: 3.2,
  kind: 'creep', objects: [],
  params: {
    radius: { default: 2.2, min: 1.3, max: 3.2, about: 'Half span of the porous surface in world units.' },
    breadth: { default: 0.37, min: 0.2, max: 0.44, about: 'Final depth of the advancing wet front relative to the surface.' },
    roundness: { default: 0, min: 0, max: 1, about: 'Use 0 for a straight wet seam and 1 for a circular wet boundary.' },
    spreadTime: { default: 0.73, min: 0.36, max: 0.84, about: 'Fraction of the play taken to saturate the surface.' },
    tooth: { default: 0.069, min: 0.018, max: 0.11, about: 'Unevenness of the leading edge as water follows the pores.' },
    grain: { default: 15, min: 7, max: 27, about: 'Number of coarse grains across one radius of dry material.' },
    gloss: { default: 0.78, min: 0.4, max: 1.2, about: 'Width of the sheen and density of reflected streaks.' },
  },
  variants: {
    crustRing: {
      about: 'A single dark wet ring spreads outward on a pale patch of dry crust.',
      params: { roundness: 1, breadth: 0.42, grain: 21, tooth: 0.056 },
      colors: ['#e5b774', '#895538', '#ffd893', '#fff9da'],
      parts: { sheen: { colors: ['#64b8c6', '#90d8d4', '#fffdeb'] } },
    },
    hairline: {
      about: 'A fine slow leak leaves a narrow satin seam on tightly packed material.',
      params: { breadth: 0.2, tooth: 0.029, grain: 24, gloss: 0.47, spreadTime: 0.83 },
      speed: 0.76,
    },
    flood: {
      about: 'A wide fast wash soaks coarse ground and leaves a mirror finish.',
      params: { radius: 2.7, spreadTime: 0.38, grain: 8, tooth: 0.1, gloss: 1.15, breadth: 0.44 },
      colors: ['#3dcbbe', '#295d91', '#83ece4', '#e2fffe'],
    },
    soilPores: {
      about: 'Dark water creeps slowly through coarse soil pores, leaving a rough matte damp patch.',
      params: { roundness: 1, breadth: 0.38, grain: 8, tooth: 0.098, gloss: 0.44, spreadTime: 0.82 },
      speed: 0.82,
      colors: ['#9c7448', '#5a3d22', '#c9a878', '#e8dcc0'],
      parts: {
        soak: { colors: ['#f2d9a6', '#ddb682', '#9a7248'] },
        sheen: { colors: ['#a9b89c', '#7f8f77', '#eef3e2'] },
      },
    },
    rockRing: {
      about: 'A dark wet ring widens across bare rock with a cool stony sheen.',
      params: { roundness: 1, breadth: 0.36, grain: 25, tooth: 0.042, gloss: 0.66, spreadTime: 0.7 },
      colors: ['#8f979d', '#3f4952', '#b6c1c8', '#eef4f7'],
      parts: {
        soak: { colors: ['#5d6770', '#7c8790', '#aeb9c1'] },
        sheen: { colors: ['#9fb9c6', '#c6dde6', '#f6fdff'] },
      },
    },
    sandCreep: {
      about: 'Moisture seeps slowly through fine pale sand, darkening a soft matte band along the grain.',
      params: { radius: 2.3, breadth: 0.33, roundness: 0, grain: 23, tooth: 0.05, gloss: 0.52, spreadTime: 0.83 },
      speed: 0.72,
      colors: ['#e8d3a3', '#c9ab73', '#f6e9c9', '#fff8e6'],
      parts: {
        soak: { colors: ['#fff0c8', '#f5dca8', '#d8b070'] },
        sheen: { colors: ['#dfd9c5', '#f0ead6', '#fcf8ea'] },
      },
    },
  },
  build(fx) {
    const { radius, breadth, roundness, spreadTime, tooth, grain, gloss } = fx.p as
      Record<'radius' | 'breadth' | 'roundness' | 'spreadTime' | 'tooth' | 'grain' | 'gloss', number>;
    const seed = fx.rand.range(0, 12);
    const span = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => span * Math.min(1, (1 - u) / 0.08);
    const reach = (u: number) => {
      const t = Math.min(1, u / spreadTime);
      const level = 1 - (1 - t) ** 1.65;
      return (0.045 + (breadth - 0.045) * level) * (1 + 0.84 * roundness);
    };
    const dry = (u: number) => Math.max(0, (u - 0.78) / 0.19, 1 - u / 0.065);
    const p = { seed, reach, roundness, tooth, grain, gloss, dry };
    const layer = { space: 'ground' as const, size, glow: 0 };
    fx.shape(wickingBand, { ...layer, name: 'crust', color: 'primary', color2: 'accent', color3: 'secondary', p: { ...p, pass: 0 } });
    fx.shape(wickingBand, { ...layer, name: 'soak', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, pass: 1 } });
    fx.shape(wickingBand, { ...layer, name: 'sheen', color: 'primary', color2: 'accent', color3: 'core', p: { ...p, pass: 2 } });
    fx.sound('splash', { volume: 0.24 });
  },
});
