import { defineEffect, keys, type Fx, type Particle } from '../../core/index.ts';
import { gritOutlet } from '../../shapes/grit-outlet.ts';

type Param = 'count' | 'grainSize' | 'bore' | 'spread' | 'gravity' | 'pourTime' | 'rim' | 'chips';

function pour(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const plate = keys([0, 0], [0.075, 1], [0.79, 1], [1, 0]);
  const span = 1.48;
  fx.shape(gritOutlet, {
    name: 'plate', dur: 2.15, size: [u => span * plate(u), u => 0.48 * span * plate(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { rim: p.rim, bore: p.bore },
  });

  const pull = p.gravity * (calm ? 0.52 : 1);
  const fan = p.spread * (calm ? 0.45 : 1);
  const grain = p.grainSize * Math.pow(fx.intensity, 0.16) * (fx.look.solid > 0 ? 1 : 1.45);
  const opening = span * p.bore;
  function mineral(part: string) {
    if (fx.recoloured(part)) return undefined;
    return (mark: Particle) => {
      const grey = (mark.rgb[0] + mark.rgb[1] + mark.rgb[2]) / 3;
      for (let i = 0; i < 3; i++) mark.rgb[i] = grey * 0.65 + mark.rgb[i]! * 0.35;
    };
  }
  const sizeOver = keys([0, 0.52], [0.1, 1], [0.8, 1], [1, 0]);
  // A full stream followed by a narrower pulse as the last pocket empties.
  for (const last of [false, true]) {
    const w = opening * (last ? 0.32 : 0.74);
    const from = { shape: 'line' as const, from: [-w, -0.08] as const, to: [w, -0.08] as const };
    const at = 0.13 + (last ? p.pourTime * 0.76 : 0);
    const emit = p.pourTime * (last ? 0.24 : 0.67);
    const amount = fx.intensity * (last ? 0.2 : 0.8);
    fx.sprites({
      name: 'grains', sprite: 'diamond', from, at, emit, count: p.count * amount,
      gravity: pull, dir: -Math.PI / 2, speed: [0.15, 1.15], spread: fan,
      size: [grain * 0.55, grain], sizeOver, aspect: [0.8, 1.35], spin: [-6, 6],
      life: [0.56, 0.72], color: ['secondary', 'primary', 'accent'], glow: 0, each: mineral('grains'),
    });
    fx.sprites({
      name: 'fines', sprite: 'mote', from, at: at + 0.04, emit, count: p.count * amount * 0.76,
      gravity: pull * 0.84, dir: -Math.PI / 2, speed: [0.4, 1.55], spread: fan * 1.4,
      size: [grain * 0.37, grain * 0.68], sizeOver, life: [0.4, 0.71],
      color: ['primary', 'core', 'accent'], glow: 0.08, each: mineral('fines'),
    });
    fx.sprites({
      name: 'chips', sprite: 'square', from, at: at + 0.02, emit, count: p.chips * amount,
      gravity: pull, dir: -Math.PI / 2, speed: [0.32, 1.1], spread: fan * 1.25,
      size: [grain, grain * 1.46], sizeOver, aspect: [0.75, 1.25], rot: [-2, 2],
      spin: calm ? [-1, 1] : [-8, 8], life: [0.59, 0.7], color: ['accent', 'secondary'], glow: 0, each: mineral('chips'),
    });
  }
  fx.sound('rain', { at: 0.13, volume: 0.43, pitch: 1.35 });
  fx.sound('hit', { at: 0.13 + p.pourTime * 0.76, volume: 0.12, pitch: 1.7 });
}

export default defineEffect({
  id: 'ambient.grit-spill',
  title: 'Grit spilling from a metal hole',
  category: 'ambient',
  use: 'Place the origin at a hopper outlet when loose grit breaks free and spills down.',
  find: {
    en: ['grit spilling from metal hole', 'gravel pouring out', 'granular leak', 'hopper discharge', 'falling sand'],
    zh: ['砂砾从金属孔洒落', '漏沙', '料斗下料', '碎石倾泻'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: 2.25,
  center: [0, -1.45],
  extent: 2.45,
  extentMax: 3.5,
  kind: 'grains',
  objects: ['plate'],
  params: {
    count: { default: 164, min: 58, max: 255, about: 'Number of grains in the two pours.' },
    chips: { default: 26, min: 10, max: 58, about: 'Large angular stones in the stream.' },
    grainSize: { default: 0.088, min: 0.064, max: 0.114, about: 'Radius of a typical grain.' },
    bore: { default: 0.34, min: 0.18, max: 0.43, about: 'Width of the mouth relative to the plate.' },
    rim: { default: 1, min: 0, max: 1.12, about: 'Height of the metal around the hole, with 0 for a plain ledge.' },
    gravity: { default: 12.4, min: 7, max: 16, about: 'Downward acceleration of the gravel.' },
    spread: { default: 1.12, min: 0.24, max: 2.4, about: 'Angle that the flow fans out through.' },
    pourTime: { default: 1.06, min: 0.58, max: 1.24, about: 'Seconds until the last grains slip free.' },
  },
  variants: {
    greyEdge: {
      about: 'Grey grit tumbles over a wide metal ledge.',
      colors: ['#b1bac1', '#343c45', '#d6dee0', '#f6fbfb'],
      params: { rim: 0, bore: 0.43, spread: 1.8, chips: 36 },
    },
    sand: {
      about: 'A thin stream of fine gold sand drains from a small opening.',
      colors: ['#e8b057', '#9a5b39', '#fff2af'], params: { bore: 0.19, grainSize: 0.064, spread: 0.42, count: 245, chips: 10 },
    },
    rubble: {
      about: 'A short rush of coarse rusty rubble falls in a broad fan.',
      colors: ['#ec7140', '#723242', '#f9be74'], params: { count: 82, grainSize: 0.1, spread: 2.3, chips: 54, pourTime: 0.66 },
    },
    glassShards: {
      about: 'Pale blue glass shards glint as they rain through the outlet, with no powder or fine dust.',
      colors: ['#a6e4ff', '#1d5d85', '#f2fdff', '#ffffff'],
      intensity: 1.1,
      params: { bore: 0.43, rim: 1.12, chips: 32, grainSize: 0.114, spread: 1.85, gravity: 14, pourTime: 1.1 },
      parts: {
        plate: { colors: ['#33434f', '#1b232a', '#6e8492'] },
        fines: { off: true },
        grains: { off: true },
        chips: { size: 1.7, colors: ['#c9f1ff', '#1d6fa3', '#ffffff'] },
      },
    },
    rockCavity: {
      about: 'Fine pale sand trickles in a narrow stream from a small hole in weathered rock.',
      colors: ['#e3c18a', '#9a7748', '#f7e6bd', '#fffaf0'],
      intensity: 1.08,
      speed: 0.92,
      params: { bore: 0.18, rim: 1.05, grainSize: 0.064, spread: 0.32, count: 252, chips: 10, gravity: 11.2, pourTime: 1.16 },
      parts: { plate: { colors: ['#848a8a', '#33393b', '#c3c8c5'], saturation: 0.5 } },
    },
    emberCrack: {
      about: 'Glowing ember grit spills in a narrow stream from a crack in dark rock, cooling from hot yellow to deep red as it falls.',
      colors: ['#ff9a2e', '#6e1a0b', '#ffd76a', '#fffbe0'],
      intensity: 1.12,
      glow: 2.2,
      params: { bore: 0.2, rim: 1.05, grainSize: 0.078, spread: 0.36, count: 228, chips: 18, gravity: 11.6, pourTime: 1.12 },
      parts: {
        plate: { colors: ['#6a6259', '#2c2723', '#958b7f'], saturation: 0.4 },
        grains: {
          colors: [
            { at: 0, color: '#fff2b0' }, { at: 0.3, color: '#ffb02e' },
            { at: 0.65, color: '#ff6a1a' }, { at: 0.9, color: '#b02a0e' }, { at: 1, color: '#4a1208' },
          ],
          size: 1.12,
        },
        fines: {
          colors: [
            { at: 0, color: '#fffbe0' }, { at: 0.4, color: '#ffd15c' },
            { at: 0.85, color: '#ff6a1a' }, { at: 1, color: '#8a2410' },
          ],
          blend: 'add',
          size: 1.15,
        },
        chips: {
          colors: [
            { at: 0, color: '#ffe58a' }, { at: 0.5, color: '#ff8a2a' }, { at: 1, color: '#7a2410' },
          ],
          size: 1.1,
        },
      },
    },
  },
  build: fx => pour(fx, false),
  reduced: fx => pour(fx, true),
});
