import { defineEffect, clamp01 } from '../../core/index.ts';
import { pancake } from '../../shapes/batter-rise.ts';

const smooth = (t: number) => {
  const s = clamp01(t);
  return s * s * (3 - 2 * s);
};

export default defineEffect({
  id: 'liquid.batter-rise',
  title: 'Batter puffing up and browning',
  category: 'liquid',
  use: 'Play at the centre of a hot griddle as a puddle of pancake batter swells and turns golden brown.',
  find: {
    en: ['batter puffing up and browning', 'pancake cooking', 'batter bubbles popping', 'cake rising', 'toasted crust'],
    zh: ['面糊膨胀上色', '煎松饼', '面糊冒泡', '蛋糕膨起', '烤成金黄色'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: 2.4,
  extent: 1.75,
  extentMax: 2.55,
  kind: 'deform',
  objects: [],
  params: {
    radius: { default: 1.5, min: 1, max: 2, about: 'Radius of the puddle after it spreads.' },
    height: { default: 0.34, min: 0.13, max: 0.51, about: 'How far the crown rises relative to the width.' },
    riseTime: { default: 0.46, min: 0.25, max: 0.63, about: 'Fraction of the play spent rising.' },
    toast: { default: 0.87, min: 0.25, max: 1.45, about: 'How deeply the crust browns.' },
    bubbles: { default: 5, min: 3, max: 8, about: 'Number of bubble clusters across each half of the pancake.' },
    steam: { default: 3, min: 1, max: 5, about: 'How many curls of steam escape from the top.' },
  },
  variants: {
    souffle: { about: 'A tall, lightly set cake rises slowly.', params: { height: 0.51, riseTime: 0.62, toast: 0.3 }, speed: 0.8 },
    crepe: { about: 'A thin crepe spreads wide and toasts quickly.', params: { radius: 1.95, height: 0.13, riseTime: 0.26, toast: 1.25 }, speed: 1.3 },
    cocoa: { about: 'A small chocolate hotcake bubbles vigorously.', colors: ['#d8804d', '#672633', '#ffe2ac'], params: { radius: 1.08, bubbles: 7, steam: 5 } },
    chalkSlurry: {
      about: 'A chalky white puddle swells slowly as tiny bubbles break the surface.',
      colors: ['#eef0ed', '#d8dfe1', '#ffffff'],
      params: { radius: 1.68, height: 0.32, riseTime: 0.63, toast: 0.25, bubbles: 8 },
      parts: { steam: { off: true } },
    },
  },
  build(fx) {
    const { radius, height, riseTime, toast, bubbles, steam } = fx.p;
    const r = radius * Math.sqrt(fx.intensity) / 0.87;
    const puff = (u: number) => height * smooth((u - 0.1) / riseTime);
    const size = (u: number) => r * (0.24 + 0.76 * smooth(u / 0.24)) * (1 - smooth((u - 0.81) / 0.17));
    const layer = {
      size, dur: fx.duration, glow: 0,
      p: { puff, bake: (u: number) => smooth((u - 0.19) / 0.53), toast, cells: bubbles },
    };
    const tinted = fx.recoloured('batter');
    // Lie the pancake flat on the griddle in 3D and stack slices upward as it puffs; 2D ignores space/z.
    const riseZ = (u: number) => (0.04 + puff(u)) * 0.62 * size(u);
    for (const [zf, rScale] of [
      [0, 0.95],
      [0.17, 0.985],
      [0.34, 1],
      [0.5, 1],
      [0.67, 1],
      [0.84, 0.985],
      [1, 1],
    ] as const) {
      fx.shape(pancake, {
        ...layer,
        space: 'ground',
        pos: (u) => [0, 0, zf * riseZ(u)],
        size: (u) => size(u) * rScale,
        name: 'batter',
        color: tinted ? 'primary' : 'gold',
        color2: tinted ? 'accent' : 'core',
        color3: tinted ? 'secondary' : 'gold',
      });
    }
    fx.shape(pancake, {
      ...layer,
      space: 'ground',
      pos: (u) => [0, 0, riseZ(u) + 0.015],
      name: 'bubbles',
      color: fx.recoloured('bubbles') ? 'primary' : 'gold',
      color2: 'core',
      color3: 'secondary',
      p: { ...layer.p, pores: 1 },
    });
    const count = Math.round(steam);
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 1.12 / count;
      const phase = fx.rand.angle();
      const zBase = 0.16 * Math.sin(phase + i * 1.7);
      fx.ribbon({
        name: 'steam', at: fx.duration * (0.36 + 0.12 * (0.5 + 0.5 * Math.sin(phase))),
        dur: 0.36 * fx.duration, color: ['accent', 'core'], glow: 0.18,
        width: u => r * 0.086 * Math.sin(Math.PI * u),
        taper: s => Math.sin(Math.PI * s),
        path: (s, u) => [
          r * (x + 0.049 * Math.sin(phase + 7 * s - u * 6)),
          r * (height * 1.17 - 0.03 + 0.42 * s + u * 0.14),
          r * (zBase + 0.05 * Math.cos(phase + 6 * s - u * 6)),
        ],
      });
    }
    fx.sound('pop', { at: 0.54, volume: 0.36, pitch: 1.24 });
    fx.sound('pop', { at: 0.81, volume: 0.28, pitch: 1.6 });
  },
});
