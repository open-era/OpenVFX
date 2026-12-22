import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mossCarpet } from '../../shapes/spreading-moss.ts';

type Controls = 'radius' | 'tufts' | 'spreadTime' | 'roughness' | 'channel' | 'rim' | 'spores' | 'rise';
const duration = 2.6;

function grow(fx: Fx<Controls>, calm: boolean) {
  const { radius, tufts, spreadTime, roughness, channel, rim, spores, rise } = fx.p;
  const cut = Math.round(channel);
  const size = radius * Math.sqrt(fx.intensity);
  const settle = (u: number) => 1 - ease.inOut(clamp01((u-0.75)/0.22));
  const front = (u: number) => {
    const t = clamp01(u*duration/spreadTime);
    const growth = calm ? 0.4 + 0.6*t : t;
    return (cut ? 1.12 : 0.98)*growth + (cut ? -0.08 : 0.04);
  };
  const shape = {
    dur: duration, size: (u: number) => size * settle(u),
    p: { cut, front, texture: tufts, ragged: roughness, band: rim },
  };
  const main = fx.look.element || fx.recoloured() ? 'primary' : 'good';
  fx.shape(mossCarpet, {
    ...shape, name: 'substrate', color: cut ? 'secondary' : main, color2: cut ? 'core' : 'secondary',
    alpha: keys([0,0],[0.09,1]),
  });
  fx.shape(mossCarpet, {
    ...shape, name: 'tufts', color: main, color2: 'secondary', color3: 'accent',
    p: { ...shape.p, layer: 1, palette: fx.recoloured('tufts') || fx.look.element ? 1 : 0 },
  });
  fx.shape(mossCarpet, {
    ...shape, name: 'growingEdge', color: main, color2: 'core', glow: 0.78,
    p: { ...shape.p, layer: 2, shine: calm ? 0.39 : 0.8 },
    alpha: keys([0,0],[0.045,1],[0.72,1],[0.9,0]),
  });
  for (let i = 0; i < 4; i++) {
    const t = (i+1)/5;
    fx.sprites({
      name: 'spores', at: spreadTime*t, count: Math.round(spores*fx.intensity/4),
      sprite: 'mote', emit: 0.13, life: [0.37,0.7],
      from: cut ? { shape: 'box', w: size*0.2, h: size*0.88, at: [size*(t-0.5)*1.4,0] }
        : { shape: 'ring', r: size*t*0.81 },
      speed: [0.04,0.31], gravity: -rise*(calm ? 0.22 : 1),
      size: [0.061,0.113], alphaOver: fade(0.12,0.45), color: ['core','accent',main], glow: 0.86,
    });
  }
  fx.sound('heal', { volume: 0.32, pitch: 0.74 });
  fx.sound('sparkle', { at: spreadTime*0.69, volume: 0.23, pitch: 1.18 });
}

export default defineEffect({
  id: 'nature.spreading-moss',
  title: 'Spreading moss',
  category: 'nature',
  use: 'Place at the seed of a woodland restoration spell to spread glowing green moss over a surface.',
  find: {
    en: ['glowing green moss spreading', 'creeping luminous moss', 'moss overgrowth', 'bioluminescent carpet'],
    zh: ['发光绿苔蔓延', '苔藓生长', '绿苔覆盖'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration,
  extent: 2.2,
  extentMax: 3.2,
  elemental: true,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 2.1, min: 1.3, max: 3.1, about: 'Half width of the growing patch in world units.' },
    tufts: { default: 7, min: 4, max: 12, about: 'Number of leafy cushions across one radius.' },
    spreadTime: { default: 1.67, min: 1, max: 2, about: 'Seconds for the moss to cross the surface.' },
    roughness: { default: 0.21, min: 0.06, max: 0.34, about: 'How far islands bulge beyond the advancing edge.' },
    channel: { default: 0, min: 0, max: 2, about: 'Use 0 for open ground, 1 for grooved stone or 2 for cut numbers.' },
    rim: { default: 0.074, min: 0.035, max: 0.14, about: 'Width of the brightly lit young growth.' },
    spores: { default: 36, min: 12, max: 72, about: 'How many luminous spores lift from the new tufts.' },
    rise: { default: 1.8, min: 0.5, max: 3.2, about: 'Buoyancy of the spores as the moss takes hold.' },
  },
  variants: {
    carvedGrooves: {
      about: 'Bright chartreuse moss follows the grooves of a carved stone seal.',
      params: { channel: 1, tufts: 10, rim: 0.11, spores: 20 },
      colors: ['#82ee48','#176135','#eaff90'],
      parts: { substrate: { colors: ['#756976','#cbc4ac'] } },
    },
    stoneNumbers: {
      about: 'Green moss fills the numbers on an old stone marker from left to right.',
      params: { channel: 2, tufts: 11, spreadTime: 1.95, spores: 16 },
      colors: ['#42ee6d','#165232','#c1ff71'],
      parts: { substrate: { colors: ['#778898','#dacebc'] } },
    },
    coinVerdigris: {
      about: 'Green tarnish spreads from the center of a copper coin, leaving a narrow copper rim.',
      params: { channel: 0, radius: 1.95, tufts: 12, spreadTime: 1.15, roughness: 0.06, rim: 0.045 },
      colors: ['#479878','#286758','#63a58d'],
      glow: 0,
      parts: {
        substrate: { colors: ['#d2793c','#ffd589'] },
        tufts: { size: 0.88, delay: 0.76, speed: 1.57 },
        growingEdge: { off: true },
        spores: { off: true },
      },
    },
    moonGarden: {
      about: 'Large silvery blue cushions spread quickly and scatter a cloud of pollen.',
      params: { tufts: 4.5, spreadTime: 1.13, rise: 3, spores: 68 },
      colors: ['#5fcfee','#413c95','#bffaf5'],
    },
    brickMycelium: {
      about: 'Fine pale glowing threads of fungus creep along the joints of red brick.',
      params: { channel: 1, radius: 2.2, tufts: 12, spreadTime: 2, roughness: 0.06, rim: 0.035, spores: 60, rise: 0.9 },
      colors: ['#a8fff0','#2b7f8c','#f4fffc'],
      glow: 2,
      parts: {
        substrate: { colors: ['#8b3d2c','#e4c3a4'] },
        tufts: { colors: ['#c2fff5','#38a3b0','#ffffff'], size: 0.85 },
        growingEdge: { colors: ['#d8fff9','#8bffe8'], glow: 2 },
        spores: { colors: ['#d6fff9','#86ffe6'], size: 0.75, density: 0.9 },
      },
    },
    pavementCracks: {
      about: 'Deep green moss threads spread along the cracks between grey paving slabs.',
      params: { channel: 1, radius: 2.15, tufts: 9, spreadTime: 1.85, roughness: 0.14, rim: 0.055, spores: 24, rise: 1.2 },
      colors: ['#4f8f2e','#1c3a1b','#a6cd63'],
      glow: 0.2,
      parts: {
        substrate: { colors: ['#c2c5c8','#f7f4ea'] },
        tufts: { colors: ['#5b9134','#254a1e','#b4d773'], size: 0.95 },
        growingEdge: { colors: ['#b6e07c','#4f8f2e'], glow: 0.45 },
        spores: { colors: ['#d6eaa4','#93c85c'], size: 0.8, density: 0.65 },
      },
    },
  },
  build(fx) { grow(fx,false); },
  reduced(fx) { grow(fx,true); },
});
