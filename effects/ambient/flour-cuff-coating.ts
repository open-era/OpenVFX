import { defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.flour-cuff-coating',
  title: 'Flour dust coating a cuff',
  category: 'ambient',
  use: 'Play at the middle of a sleeve cuff or trouser hem as a cloud of flour drifts down and settles into a white coat on the fabric.',
  find: {
    en: ['flour dust coating cuffs', 'flour settling on a sleeve cuff', 'powder coating the hem of a sleeve', 'baker cuffs dusted white', 'fine dust dusting a cuff'],
    zh: ['面粉落在袖口上', '袖口沾满面粉', '粉尘覆盖袖口', '面粉扑在袖边'],
  },
  events: ['land'],
  timing: 'once',
  duration: 2,
  center: [0, 0.2],
  extent: 1.5,
  extentMax: 2,
  kind: 'grains',
  objects: ['cuff'],
  params: {
    count: { default: 46, min: 20, max: 80, about: 'Number of flour grains that rain onto the cuff.' },
    grain: { default: 0.05, min: 0.03, max: 0.08, about: 'Radius of a typical flour grain.' },
    cloud: { default: 0.26, min: 0.14, max: 0.42, about: 'Size of the soft flour puffs hanging above the cuff.' },
    coverage: { default: 0.2, min: 0.08, max: 0.32, about: 'Thickness of the white coat laid over the cuff.' },
    reach: { default: 1, min: 0.6, max: 1.4, about: 'Half-length of the cuff in units.' },
    weight: { default: 1.6, min: 0.6, max: 3, about: 'How fast the flour sinks onto the cuff.' },
    sway: { default: 0.18, min: 0, max: 0.4, about: 'Sideways drift of the flour as it falls; 0 falls straight.' },
    settle: { default: 0.9, min: 0.5, max: 1.3, about: 'Seconds the white coat takes to creep over the cuff.' },
  },
  variants: {
    cocoa: {
      about: 'Dark cocoa powder dusts a pale cream cuff in a thin coat.',
      colors: { primary: '#f0dcc0', secondary: '#c9a27c', accent: '#8a5a3c', core: '#4a2a1c' },
      params: { coverage: 0.1, count: 36, grain: 0.04 },
    },
    heavyBatch: {
      about: 'A big bakery batch buries a navy cuff in a thick white coat.',
      colors: { primary: '#3d5a8c', secondary: '#1d2b4d', accent: '#d9d4c4', core: '#fffdf2' },
      params: { coverage: 0.3, count: 78, cloud: 0.4, settle: 0.6, weight: 2.4 },
    },
    drifting: {
      about: 'A slow floating haze of fine flour sways down onto a long cuff.',
      colors: { primary: '#9a6f8c', secondary: '#4c3050', accent: '#cfe3e8', core: '#fffef0' },
      params: { sway: 0.4, weight: 0.7, settle: 1.3, reach: 1.4, cloud: 0.36 },
    },
  },
  build(fx) {
    const { count, grain, cloud, coverage, reach, weight, sway, settle } = fx.p as Record<
      'count' | 'grain' | 'cloud' | 'coverage' | 'reach' | 'weight' | 'sway' | 'settle', number
    >;
    const k = Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.08, 0.08);
    const phase = fx.rand.angle();
    const half = reach;
    const top = 0.95;
    const run = settle / 2;
    const from = { shape: 'line' as const, from: [-half, top] as [number, number], to: [half, top] as [number, number] };

    // the cuff: a solid band of cloth stacked in depth so it reads with real thickness in 3D
    const cuffBands: readonly [number, number][] = [
      [-0.3, 0.76],
      [-0.2, 0.84],
      [-0.1, 0.92],
      [0, 1],
    ];
    for (const [z, widthScale] of cuffBands) {
      fx.ribbon({
        name: 'cuff', dur: 2, segments: 12, head: 1, tail: 0, taper: () => 1,
        path: (s) => [(s * 2 - 1) * half, tilt * (s * 2 - 1) - 0.02, z],
        width: keys([0, 0.3 * widthScale], [0.05, 0.38 * widthScale], [0.82, 0.38 * widthScale], [0.97, 0]),
        color: ['secondary', 'primary', 'primary'], alpha: keys([0, 1], [0.82, 1], [0.97, 0]), glow: 0,
      });
    }

    // flour hanging in the air above and around the cuff
    fx.sprites({
      name: 'haze', sprite: 'puff', from, count: 14 * k, emit: 0.5, life: [0.9, 1.3],
      dir: -Math.PI / 2, spread: 0.3, speed: [0.2, 0.5], gravity: weight * 1.1, drag: 1,
      size: [cloud * 0.6, cloud], sizeOver: keys([0, 0.2], [0.3, 1], [0.75, 1.1], [1, 0]),
      depthOffset: pt => (pt.r[3] - 0.5) * 1.1,
      alpha: 0.5, color: ['accent', 'accent', 'core'], glow: 0,
    });
    // grains that rain down across the depth of the cuff
    fx.sprites({
      name: 'grains', sprite: 'mote', from, count: count * k, emit: 0.7, life: [0.4, 0.6],
      dir: -Math.PI / 2, spread: 0.2 + sway, speed: [0.5, 1.3], gravity: weight * 2.5, drag: 0.4,
      size: [grain * 0.6, grain * 1.5], sizeOver: keys([0, 0.6], [0.2, 1], [0.8, 0.9], [1, 0]),
      depthOffset: pt => (pt.r[3] - 0.5) * 1.05,
      color: ['core', 'accent', 'accent'], glow: 0,
    });

    // the coat creeping across the depth of the cuff, laid on with a little wobble
    for (const [z, widthScale, peak] of [[-0.24, 0.68, 0.58], [-0.12, 0.84, 0.72], [0, 1, 0.92]] as const) {
      fx.ribbon({
        name: 'coat', at: 0.35, dur: 1.65, segments: 16, tail: 0, taper: () => 1,
        head: ramp(0.02, 1, ease.out),
        path: (s) => {
          const x = (s * 2 - 1) * half;
          return [x, tilt * (s * 2 - 1) + 0.06 + 0.02 * Math.sin(s * 9 + phase), z];
        },
        width: keys([0, coverage * 0.5 * widthScale], [0.3, coverage * widthScale], [0.8, coverage * 1.1 * widthScale], [0.96, 0]),
        color: 'core', alpha: keys([0, 0], [0.12, peak], [0.8, peak], [1, 0]), glow: 0,
      });
    }

    // a few fine grains lift off the curved coat as it takes
    fx.sprites({
      name: 'lift', sprite: 'mote', from: { shape: 'line', from: [-half, 0.1], to: [half, 0.1] },
      count: 18 * k, emit: run + 0.3, life: [0.5, 1], dir: Math.PI / 2, spread: 1,
      speed: [0.1, 0.4], gravity: -0.2 * weight, drag: 1, size: [grain * 0.5, grain * 1.1],
      depthOffset: pt => (pt.r[3] - 0.5) * 0.95,
      sizeOver: fall(0.2), color: ['accent', 'core'], glow: 0,
    });
    fx.sound('whoosh', { volume: 0.2 });
  },
});
