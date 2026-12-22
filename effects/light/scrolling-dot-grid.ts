import { defineEffect, keys, ramp } from '../../core/index.ts';
import { scrollingDotGrid } from '../../shapes/scrolling-dot-grid.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function grid(fx: Builder, calm: boolean) {
  const { count, radius, scroll, pulse, spread, pin, beats } = fx.p as Record<
    'count' | 'radius' | 'scroll' | 'pulse' | 'spread' | 'pin' | 'beats', number
  >;
  const size = 2.4 * Math.sqrt(fx.intensity);
  // Whole pitches and whole waves per period keep the wrap invisible.
  const travel = calm ? 0 : Math.round(scroll);
  const phase = calm ? 1 : Math.round(beats) * (travel < 0 ? -1 : 1);
  const cell = {
    pitch: 2 / Math.round(count), radius, spread, pin,
    pulse: calm ? pulse * 0.16 : pulse,
    travel: ramp(0, travel), phase: ramp(0, phase),
  };
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const close = {
    p: { power: keys([0, 1], [0.62, 0], [1, 0]) },
    size: keys([0, 1], [0.46, 1], [0.72, 0], [1, 0]),
  };
  // Stack three depth planes back-to-front so the dot matrix reads as a volumetric 3D light array.
  const planes: readonly (readonly [number, number, number])[] = [
    [-0.62, 0.32, 0.48],
    [0, 0.46, 0.74],
    [0.62, 1, 1],
  ];
  for (const [dz, haloAlpha, glowScale] of planes) {
    fx.shape(scrollingDotGrid, {
      name: 'halos', dur: 4, pos: [0, 0, dz * k], facing: 'upright', size,
      color: 'secondary', color2: 'primary', alpha: soft ? haloAlpha : 1, glow: 0.72 * glowScale,
      p: { ...cell, layer: 0 }, close,
    });
    fx.shape(scrollingDotGrid, {
      name: 'dots', dur: 4, pos: [0, 0, (dz + 0.04) * k], facing: 'upright', size,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.18 * glowScale,
      p: { ...cell, layer: 1 }, close,
    });
    fx.shape(scrollingDotGrid, {
      name: 'centres', dur: 4, pos: [0, 0, (dz + 0.08) * k], facing: 'upright', size,
      color: 'accent', color2: 'core', glow: 0.35 * glowScale,
      p: { ...cell, layer: 2 }, close,
    });
  }
  fx.sound('hum' as Parameters<typeof fx.sound>[0], { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'light.scrolling-dot-grid',
  title: 'Scrolling grid of glowing dots',
  category: 'light',
  use: 'Centre this moving field of lights behind a menu or on a luminous display.',
  find: {
    en: ['scrolling grid of glowing dots', 'moving dot matrix', 'sliding rows of lights', 'pulsing light dots on grid'],
    zh: ['滚动发光点阵', '移动光点网格', '脉冲灯阵', '发光圆点背景'],
  },
  events: [],
  kind: 'lamprow', objects: [], elemental: true,
  timing: 'loop', duration: 4, release: 0.36, extent: 2.4,
  params: {
    count: { default: 9, min: 5, max: 13, about: 'Number of dot spacings across the field, rounded to whole cells.' },
    radius: { default: 0.19, min: 0.13, max: 0.26, about: 'Radius of each lamp as a fraction of its cell.' },
    scroll: { default: 6, min: -9, max: 12, about: 'Whole cells scrolled per cycle, negative for left and zero for a still grid.' },
    pulse: { default: 0.52, min: 0, max: 1, about: 'Depth of the light wave, with 0 for steady lamps.' },
    beats: { default: 2, min: 1, max: 5, about: 'Whole light pulses passing each point per cycle.' },
    spread: { default: 2.1, min: 1.3, max: 3.1, about: 'How far each coloured halo reaches around its dot.' },
    pin: { default: 0.51, min: 0.3, max: 0.75, about: 'Radius of the bright centre relative to the lamp.' },
  },
  variants: {
    pulsing: {
      about: 'Stationary rows of lights pulse in a diagonal wave for an idle display.',
      params: { scroll: 0, pulse: 1, beats: 4, count: 7, radius: 0.24, pin: 0.65 },
    },
    marquee: {
      about: 'Large amber bulbs roll left like a scrolling theatre marquee.',
      colors: ['#ffad27', '#ed5123', '#fff397'],
      params: { scroll: -7, count: 5, radius: 0.25, pulse: 0.18, pin: 0.36 },
    },
    dataStream: {
      about: 'A dense field of mint lights moves quickly across a data display.',
      colors: ['#21dfbe', '#1267bd', '#96ffcb'],
      params: { count: 13, scroll: 12, radius: 0.16, beats: 3, spread: 2.8 },
    },
  },
  build(fx) { grid(fx, false); },
  reduced(fx) { grid(fx, true); },
});
