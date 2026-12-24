import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { coolingPlate, coolingSurface, coolingBloom } from '../../shapes/cooling-tile.ts';

export default defineEffect({
  id: 'light.cooling-tile',
  title: 'Glowing orange tile cooling down',
  category: 'light',
  use: 'Centre on a board square as its heat retreats to the middle and the tile becomes safe.',
  find: {
    en: ['glowing orange tile cooling down', 'hot plate losing heat', 'fading molten square'],
    zh: ['橙色发光地砖冷却', '降温的铁板', '熔岩方块熄灭'],
  },
  events: ['ui.ready'],
  kind: 'creep',
  objects: ['tile'],
  timing: 'once',
  duration: 1.6,
  extent: 1.75,
  extentMax: 2.3,
  elemental: true,
  params: {
    radius: { default: 1.55, min: 1, max: 2.1, about: 'Half size of the tile and its surrounding heat.' },
    corner: { default: 0.15, min: 0.04, max: 0.36, about: 'Rounding of the four corners.' },
    bevel: { default: 0.11, min: 0.065, max: 0.21, about: 'Width of the raised metal rim.' },
    cooling: { default: 0.77, min: 0.46, max: 0.95, about: 'Fraction of the play spent losing heat.' },
    grain: { default: 0.21, min: 0.04, max: 0.4, about: 'Roughness of the cooling boundary.' },
    reach: { default: 0.17, min: 0.08, max: 0.23, about: 'How far the glow spreads beyond the rim.' },
    count: { default: 19, min: 6, max: 52, about: 'Number of hot flakes released.' },
    flakeSize: { default: 0.115, min: 0.07, max: 0.19, about: 'Half width of the largest flakes.' },
  },
  variants: {
    whiteFlakes: {
      about: 'Loose orange flakes turn white in the air as a hot coating cools.',
      parts: { tile: { off: true }, heat: { off: true }, aura: { off: true } },
      colors: { primary: '#ff5b00', secondary: '#ff8a12', core: '#ffffff' },
      params: { count: 52, flakeSize: 0.19, cooling: 0.84 },
    },
    frost: {
      about: 'A thick blue rim surrounds a quick frost blue cooldown.',
      colors: ['#199cde', '#2c3789', '#a6fffe'], params: { bevel: 0.2, cooling: 0.48, corner: 0.31 },
    },
    forge: {
      about: 'A broad slab holds a ragged patch of heat and sheds heavy sparks.',
      params: { radius: 1.95, cooling: 0.94, grain: 0.4, count: 36, flakeSize: 0.12, corner: 0.05 },
    },
    amberToBlue: {
      about: 'A warm amber light cools across its glowing surface into luminous blue.',
      colors: { primary: '#38a0ff', secondary: '#1c5ec4', accent: '#a8e4ff', core: '#fff1c2' },
      parts: {
        heat: { colors: { primary: '#ff9614', secondary: '#ffc447', accent: '#fff4cc' } },
        aura: { colors: { primary: '#ff9c1a', accent: '#52b8ff' } },
        flakes: { colors: { primary: '#ffaa24', secondary: '#5cc4ff', core: '#e6f7ff' } },
      },
      params: { corner: 0.36, bevel: 0.065, cooling: 0.85, reach: 0.23, grain: 0.12, count: 14 },
    },
    greySlurry: {
      about: 'A pale wet slurry turns grey as the grey front moves in from the basin edges.',
      parts: {
        aura: { off: true },
        tile: { colors: { primary: '#ffffff', secondary: '#e8eae9', accent: '#ffffff' } },
        heat: {
          colors: { bad: '#b9cbc4', gold: '#e0eae6', core: '#f8fbfa' },
          glow: 0.3,
        },
        flakes: {
          colors: { bad: '#9da8a4', gold: '#c8d2ce', core: '#eef3f1' },
          glow: 0.3,
        },
      },
      params: { radius: 1.62, corner: 0.22, bevel: 0.14, cooling: 0.92, grain: 0.4, count: 6, flakeSize: 0.07 },
    },
    blueAfterglow: {
      about: 'A warm plastic case cools from the rim inward and its afterglow shifts to clear blue.',
      colors: { primary: '#55c0ff', secondary: '#2570d8', accent: '#c2efff', core: '#eaf7ff' },
      parts: {
        tile: { brightness: 1.35 },
        heat: { colors: ['#ff8a1a', '#ffc24d', '#fff0c8'] },
        aura: { colors: ['#ff8a1a', '#ffb54d'] },
        flakes: { colors: ['#ffae3c', '#38a0ff', '#dff2ff'] },
      },
      params: { radius: 1.7, corner: 0.28, bevel: 0.13, cooling: 0.9, grain: 0.2, reach: 0.21, count: 24, flakeSize: 0.14 },
    },
    poolAfterglow: {
      about: 'A glazed pool tile holds a smooth turquoise afterglow that fades like a reflection on water while cool glints drift off it.',
      gravity: 0.2,
      parts: {
        tile: {
          colors: { primary: '#2ccbe0', secondary: '#0d6288', accent: '#eaffff' },
          brightness: 1.8,
        },
        heat: {
          colors: {
            bad: '#0a6f9e', gold: '#3fd8ff', core: '#ecffff',
            primary: '#0a6f9e', secondary: '#3fd8ff', accent: '#ecffff',
          },
          glow: 0.65,
        },
        aura: {
          colors: {
            bad: '#1f8fc4', gold: '#7df2ff',
            primary: '#1f8fc4', accent: '#7df2ff',
          },
          glow: 0.95,
          opacity: 0.85,
          size: 1.07,
        },
        flakes: {
          colors: {
            bad: '#35d4ff', gold: '#c4fbff', core: '#f4ffff',
            primary: '#35d4ff', secondary: '#c4fbff',
          },
          glow: 0.65,
          size: 0.85,
        },
      },
      params: { radius: 1.62, corner: 0.06, bevel: 0.07, cooling: 0.95, grain: 0.04, reach: 0.23, count: 9, flakeSize: 0.08 },
    },
    ember: {
      about: 'A dark charred coal tile glows with ragged embers that cool from the edges inward while slow sparks drift up.',
      gravity: 0.4,
      colors: { primary: '#3a2116', secondary: '#100a07', accent: '#ff8a2a', core: '#ffe799' },
      parts: {
        tile: {
          colors: { primary: '#3a2116', secondary: '#100a07', accent: '#ff8a2a' },
          brightness: 0.8,
        },
        heat: {
          colors: { bad: '#8a1a00', gold: '#ff5e0a', core: '#ffe27a' },
          glow: 0.6,
        },
        aura: {
          colors: { bad: '#a82400', gold: '#ff7a1a' },
          glow: 0.9,
          opacity: 0.82,
          size: 1.05,
        },
        flakes: {
          colors: { bad: '#a32400', gold: '#ff8420', core: '#ffe799' },
          glow: 0.72,
          size: 0.92,
        },
      },
      params: { radius: 1.66, corner: 0.12, bevel: 0.14, cooling: 0.95, grain: 0.4, reach: 0.18, count: 24, flakeSize: 0.11 },
    },
  },
  build(fx) {
    const { radius, corner, bevel, grain, cooling, reach, count, flakeSize } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const span = radius*k;
    const dur = 1.6;
    const shrink = fall(0.72, ease.inOut);
    const footprint = (u: number) => span * shrink(u);
    const warm = (part: string) => !fx.recoloured(part) && !fx.look.element;
    const heat = (u: number) => Math.max(0, 1-u/cooling);
    fx.shape(coolingBloom, {
      name: 'aura', dur, size: footprint, color: warm('aura') ? 'bad' : 'primary',
      color2: warm('aura') ? 'gold' : 'accent', glow: 0.9,
      p: { corner, reach, heat: u => 0.01 + heat(u)*0.99 },
    });
    fx.shape(coolingPlate, {
      name: 'tile', dur, size: footprint, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0, p: { corner, bevel },
    });
    fx.shape(coolingSurface, {
      name: 'heat', dur, size: footprint, color: warm('heat') ? 'bad' : 'primary',
      color2: warm('heat') ? 'gold' : 'secondary', color3: warm('heat') ? 'core' : 'accent', glow: 0.27,
      p: { corner, bevel, heat, grain },
    });
    fx.sprites({
      name: 'flakes', sprite: 'shard', count: count*fx.intensity,
      from: { shape: 'disc', r: span*0.64 }, emit: cooling*0.76, life: [0.58, 0.82],
      gravity: -1.65, speed: [0.45, 1.1], drag: 1.9, rot: [0, 6.28], spin: [-5, 5],
      size: [flakeSize*0.55, flakeSize], aspect: [1.05, 1.7],
      sizeOver: keys([0,0.25], [0.14,1], [0.78,1.1], [1,0]),
      alphaOver: fall(0.8),
      color: warm('flakes') ? ['bad', 'gold', 'core'] : ['primary', 'secondary', 'core', 'core', 'core'],
      glow: 0.52,
    });
    fx.sound('sweep', { volume: 0.32, pitch: 0.7 });
  },
});
