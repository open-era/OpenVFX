import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { waterLock } from '../../shapes/water-lock.ts';

type Controls = 'count' | 'length' | 'width' | 'spread' | 'bend' | 'drift' | 'split' | 'bubbles';

function current(motion: number) {
  return function build(fx: Fx<Controls>) {
    const { count, length, width, spread, bend, drift, split, bubbles } = fx.p;
    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    const close = { size: keys([0, 1], [0.23, 0.69], [0.47, 0]), alpha: keys([0, 1], [0.35, 1], [0.47, 0]) };
    const phase = TAU * fx.rand.next();
    // A broad tide moves the whole shoal; the finer fibres lag behind the nearer locks.
    for (let i = 0; i < n; i++) {
      const lane = ((i * 0.618034 + 0.5) % 1 - 0.5) * 2;
      const near = i % 2 === 0;
      const name = near ? 'locks' : 'wisps';
      const offset = TAU * fx.rand.next();
      const half = length * (i === 0 ? 0.5 : 0.28 + 0.19 * fx.rand.next());
      const tilt = 0.35 + 0.56 * (fx.rand.next() - 0.5);
      const level = (fx.rand.next() - 0.5) * 1.28;
      const sway = (u: number) => motion * Math.sin(TAU * u + phase + lane * 0.92);
      fx.shape(waterLock, {
        name, size: [0.78, half], close,
        pos: u => [spread * lane + drift * sway(u), level + 0.26 * motion * Math.cos(TAU * u + offset)],
        rot: u => tilt + 0.26 * sway(u) + 0.1 * motion * Math.sin(TAU * u + offset),
        color: near ? 'primary' : 'secondary', color2: near ? 'secondary' : 'accent',
        color3: near ? 'accent' : 'primary', glow: 0,
        p: {
          width: width * (near ? 1.24 : 0.88), bend, phase: offset, turns: 2.8 + 1.65 * fx.rand.next(),
          motion, shade: fx.recoloured(name) ? 1 : near ? 0.13 : 0.24, split,
        },
      });
    }
    fx.sprites({
      name: 'bubbles', sprite: 'ring', from: { shape: 'box', w: spread * 1.85, h: 1.9 },
      rate: bubbles * fx.intensity, life: [1.3, 2], gravity: -0.53 * motion,
      size: [0.074, 0.148], alphaOver: fade(0.28, 0.4), color: ['secondary', 'primary', 'accent'],
      glow: 0.18, close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.sound('rain', { loop: true, volume: 0.1, pitch: 0.54 });
  };
}

export default defineEffect({
  id: 'water.dark-strands',
  title: 'Drifting underwater dark strands',
  category: 'water',
  use: 'Place in open water to show loose, dark strands separating and swaying together in the tide.',
  find: {
    en: ['drifting underwater dark strands', 'black hair floating in water', 'submerged dark fibres', 'wisps of drifting kelp'],
    zh: ['水下漂浮的黑色丝缕', '随水流摆动的黑发', '水中飘荡的暗色纤维'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 6, release: 0.8,
  extent: 2.85, extentMax: 3.65,
  kind: 'strips', objects: [],
  params: {
    count: { default: 7, min: 4, max: 11, about: 'Number of separate locks in the current.' },
    length: { default: 3.7, min: 2.5, max: 4.5, about: 'Tip to tip length of the longest lock.' },
    width: { default: 0.12, min: 0.075, max: 0.17, about: 'Thickness of the strands at their widest point.' },
    spread: { default: 1.46, min: 0.65, max: 1.97, about: 'Half the width of the suspended group.' },
    bend: { default: 0.43, min: 0.14, max: 0.59, about: 'Depth of the ripples passing down each lock.' },
    drift: { default: 0.47, min: 0.12, max: 0.73, about: 'Distance swept to either side by the tide each cycle.' },
    split: { default: 0.24, min: 0.12, max: 0.34, about: 'How far the loose fibres peel away from the locks.' },
    bubbles: { default: 6, min: 2, max: 13, about: 'Number of small trapped air bubbles escaping per second.' },
  },
  variants: {
    stillPool: { about: 'A few slender strands hang almost still in sheltered water.', speed: 0.6,
      params: { count: 4, bend: 0.17, drift: 0.14, bubbles: 2, width: 0.09, spread: 1.8 } },
    undertow: { about: 'A fast tide knots a dense tuft of short fibres among streams of air.', speed: 1.5,
      params: { count: 10, length: 2.7, spread: 0.83, bend: 0.56, bubbles: 13, drift: 0.7 } },
    kelp: { about: 'Wide olive green ribbons undulate in the shallows.', colors: ['#184338', '#387456', '#a0c578'],
      params: { length: 4.45, width: 0.17, count: 6, split: 0.14, bend: 0.32 } },
    woolLoops: {
      about: 'Thick cream wool strands drift slowly among loose loops of fleece floating in the current.',
      colors: ['#f4e7d0', '#d9c2a0', '#b08a62'],
      speed: 0.55,
      glow: 0.3,
      outline: 0.06,
      params: { count: 6, length: 2.7, width: 0.17, spread: 1.8, bend: 0.5, drift: 0.4, split: 0.26, bubbles: 8 },
      parts: {
        wisps: { sprite: 'ring', size: 0.85 },
        bubbles: { size: 1.5 },
      },
    },
    microscopeTags: {
      about: 'Fluorescent dyed filaments glow under a microscope while bright bead markers tag the loose strands as they peel apart.',
      colors: ['#2fe0ff', '#1b52d8', '#ffe94a'],
      speed: 0.78,
      glow: 1.4,
      saturation: 1.3,
      brightness: 1.15,
      params: { count: 10, length: 3.3, width: 0.092, spread: 1.6, bend: 0.4, drift: 0.52, split: 0.34, bubbles: 10 },
      parts: {
        locks: { brightness: 0.9 },
        wisps: { colors: ['#ffe94a', '#ff8a3d', '#fff7b0'], brightness: 1.2, glow: 1.2 },
        bubbles: { sprite: 'disc', size: 1.1, density: 1.6, glow: 2.5, colors: ['#7dff6b', '#ff5ad1', '#ffe94a'] },
      },
    },
  },
  build: current(1),
  reduced: current(0.14),
});
