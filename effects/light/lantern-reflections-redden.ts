import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dollyHalos, dollyLanterns, dollyStreaks } from '../../shapes/lantern-dolly-reflections.ts';

type Param =
  | 'count'
  | 'depth'
  | 'size'
  | 'streakLength'
  | 'dolly'
  | 'redden'
  | 'waveAmp'
  | 'waveFreq'
  | 'glitter';

const DURATION = 2.6;
const EXTENT = 2.4;

function scene(fx: Fx<Param>, calm: boolean): void {
  const { count, depth, size, streakLength, dolly, redden, waveAmp, waveFreq, glitter } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const travel = dolly * (calm ? 0.35 : 1);
  const progress = keys([0, 0], [0.08, 0.06], [0.9, 0.94], [1, 1]);
  // The whole scene opens and closes cleanly; the same vis and alpha curves drive every layer so they move together.
  const vis = keys([0, 1], [0.74, 1], [0.96, 0]);
  const alpha = keys([0, 0], [0.10, 1], [0.74, 1], [0.96, 0]);
  const quad = EXTENT * k;
  const p = {
    count: n,
    depth,
    size,
    streak: streakLength,
    dolly: (u: number) => travel * progress(u),
    redden,
    waveAmp: waveAmp * (calm ? 0.55 : 1),
    waveFreq,
    vis,
  };

  fx.shape(dollyStreaks, {
    name: 'reflections', dur: DURATION, size: quad, alpha,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.65, p,
  });
  fx.shape(dollyHalos, {
    name: 'halos', dur: DURATION, size: quad, alpha,
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0.7, p,
  });
  fx.shape(dollyLanterns, {
    name: 'lanterns', dur: DURATION, size: quad, alpha,
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.15, p,
  });
  fx.sprites({
    name: 'glints',
    sprite: 'flare',
    count: Math.round(glitter * 20 * fx.intensity),
    emit: 1.6,
    life: [0.22, 0.62],
    from: { shape: 'box', w: 2.9 * k, h: 1.5 * k, at: [-0.2 * k, -0.62 * k] },
    speed: [0.01, 0.12],
    drag: 2,
    size: [0.032 * k, 0.07 * k],
    sizeOver: (u: number) => 0.75 + 0.45 * Math.sin(u * Math.PI),
    alphaOver: fade(0.18, 0.5),
    color: ['core', 'primary', 'secondary'],
    glow: 0.7,
  });
  fx.sound('chime', { pitch: 0.86, volume: 0.34 });
  fx.sound('shimmer', { at: 0.35, pitch: 0.92, volume: 0.22 });
}

export default defineEffect({
  id: 'light.lantern-reflections-redden',
  title: 'Reddening lantern reflections',
  category: 'light',
  use: 'Place over dark water at a lantern-lit quay when the camera dollies back and the reflected streaks shorten and turn red.',
  find: {
    en: [
      'lantern reflections shrink and redden',
      'reflected lantern streaks turning red on water',
      'camera dolly past lantern reflections',
      'night quay lantern reflections receding',
      'distant lanterns shrinking on water',
    ],
    zh: ['灯笼倒影收缩变红', '拉远镜头灯笼倒影', '水面灯影变红', '夜景灯笼倒影', '灯笼倒影渐远'],
  },
  events: ['victory'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  kind: 'reflect',
  objects: ['lanterns'],
  params: {
    count: { default: 4, min: 2, max: 7, about: 'Number of lanterns along the receding row.' },
    depth: { default: 2.1, min: 0.9, max: 3.2, about: 'How steeply the row recedes toward the vanishing point.' },
    size: { default: 1.1, min: 0.65, max: 1.35, about: 'Size of each lantern and its reflection.' },
    streakLength: { default: 1.1, min: 0.45, max: 1.25, about: 'Length of each broken reflection on the water.' },
    dolly: { default: 1, min: 0.25, max: 2, about: 'How far the camera pulls back, making the row recede and shrink.' },
    redden: { default: 1, min: 0, max: 1.6, about: 'How strongly shortened reflections turn red; 0 leaves them their warm colour.' },
    waveAmp: { default: 1, min: 0.15, max: 1.8, about: 'How much wavelets stagger and break the reflected streaks.' },
    waveFreq: { default: 1, min: 0.4, max: 1.8, about: 'How many broken wave bands a streak is split into.' },
    glitter: { default: 1, min: 0, max: 2, about: 'Twinkling glints scattered on the water; 0 for none.' },
  },
  variants: {
    festival: {
      about: 'A dense golden row of lanterns with long streaks and a brisk pull back.',
      colors: ['#ffb347', '#d9261c', '#ffe9a8'],
      params: { count: 7, depth: 1.4, size: 1.1, streakLength: 1.15, dolly: 1.4 },
    },
    slowDusk: {
      about: 'A few rose lanterns drift into the distance as the camera eases back slowly.',
      colors: ['#ff8a5c', '#b81d3c', '#ffd9b0'],
      params: { count: 3, depth: 2.8, dolly: 0.45, waveAmp: 0.35, waveFreq: 0.6, streakLength: 1.2, redden: 1.4 },
      speed: 0.6,
    },
    quick: {
      about: 'Small sharp lanterns rush away fast and flush deep red in one snap.',
      params: { count: 6, dolly: 2, size: 0.8, streakLength: 0.8, depth: 2.6, redden: 1.5, waveFreq: 1.5 },
      speed: 1.5,
    },
    emberClose: {
      about: 'Two large ember lanterns fill the foreground and redden right beside the viewer.',
      colors: ['#ff7a2a', '#c21c22', '#ffe0b0'],
      params: { count: 2, depth: 1.1, size: 1.3, streakLength: 1.2, dolly: 1.1, waveAmp: 0.5, glitter: 0.5 },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
