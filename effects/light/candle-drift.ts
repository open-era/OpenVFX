import { defineEffect, TAU } from '../../core/index.ts';
import { candleFacets, candleRipple, candleTongue, votiveWax } from '../../shapes/candle-drift.ts';

export default defineEffect({
  id: 'light.candle-drift', title: 'Drifting candle reflection', category: 'light',
  use: 'Place at the waterline beneath a votive to let its inverted flame drift from side to side on the current.',
  find: {
    en: ['reflected candle flame drifting', 'candlelight on rippling water', 'floating votive reflection', 'wavering candle mirror image'],
    zh: ['烛火倒影漂移', '水面烛光', '摇曳的蜡烛倒影', '烛影随波荡漾'],
  },
  kind: 'reflect', objects: ['candle'], elemental: true, events: ['fire.burn'],
  timing: 'loop', duration: 4, release: 0.62, extent: 1.85, extentMax: 2.45,
  params: {
    height: { default: 1.04, min: 0.76, max: 1.32, about: 'Flame height above the wick in units.' },
    width: { default: 0.92, min: 0.68, max: 1.14, about: 'Breadth of the flame and its image.' },
    drift: { default: 0.66, min: 0.08, max: 0.95, about: 'Sideways travel of the reflected light in units.' },
    length: { default: 1.24, min: 0.7, max: 1.43, about: 'Length of the reflection relative to the flame.' },
    chop: { default: 0.082, min: 0.01, max: 0.135, about: 'Distortion of the reflection by passing waves.' },
    count: { default: 9, min: 4, max: 15, about: 'Number of separate glints in the wake.' },
    fork: { default: 0, min: 0, max: 1, about: 'Separation of the two tips during a flare, 0 for one tongue.' },
  },
  variants: {
    splitFlame: { about: 'A single flame opens into two tongues on one wick and closes again.',
      params: { fork: 1, width: 1.12, height: 1.28, drift: 0.13, length: 0.73, chop: 0.025, count: 4 } },
    stillPool: { about: 'A small, steady flame hangs over a long and almost unbroken mirror image.',
      speed: 0.55, params: { width: 0.72, drift: 0.09, length: 1.42, count: 5, chop: 0.01 } },
    swiftCurrent: { about: 'Quick waves rake the reflection into short, widely scattered slivers of light.',
      speed: 1.35, params: { drift: 0.94, length: 0.89, width: 1.11, count: 15, chop: 0.132 } },
    invertedFlicker: { about: 'A crisp, elongated upside-down flame image flickers fast on an almost still surface.',
      speed: 1.9, params: { height: 1.22, width: 0.92, drift: 0.08, length: 1.43, chop: 0.01, count: 4 } },
  },
  build(fx) {
    const { height, width, drift, length, chop, count, fork } = fx.p as Record<
      'height' | 'width' | 'drift' | 'length' | 'chop' | 'count' | 'fork', number>;
    const motion = fx.reduced ? 0.19 : 1;
    const phase = TAU * fx.rand.next();
    const k = Math.sqrt(fx.intensity);
    const close = { size: (u: number) => Math.max(0, 1 - u * 1.65) ** 2 };
    const travel = (u: number) => motion * drift * Math.sin(TAU * u + phase);
    const flame = (u: number) => height * k * (1 + motion * (0.064 * Math.sin(5 * TAU * u + phase)
      + 0.034 * Math.cos(9 * TAU * u - phase)));
    const tongue = {
      bend: (u: number) => motion * (0.11 * Math.sin(3 * TAU * u + phase) + 0.074 * Math.sin(7 * TAU * u)),
      fork: (u: number) => fork * Math.min(1, Math.max(0, 0.58 - 0.89 * Math.cos(TAU * u))),
    };
    fx.shape(candleTongue, {
      name: 'reflection', space: 'ground', color: 'accent', color2: 'primary', color3: 'secondary',
      size: [width * k * 1.24, u => flame(u) * length * 0.66],
      pos: u => [k * travel(u), -0.14 * k - flame(u) * length * 0.5, 0.01 * k],
      p: { ...tongue, mirror: 1, phase: u => phase + TAU * u * (fx.reduced ? 1 : 3),
        shift: u => 0.46 * travel(u), wave: chop * (0.36 + 0.64 * motion), haze: 0.36 },
      glow: 0.24, close,
    });
    const marks = Math.round(count);
    const step = height * length / marks;
    const strip = step + 0.065;
    for (let i = 0; i < marks; i += 3) {
      const depth = (i + 1.3) / marks;
      const angle = phase + TAU * fx.rand.next();
      fx.shape(candleFacets, {
        name: 'glints', space: 'ground', color: i % 2 ? 'primary' : 'core', color2: 'secondary',
        pos: u => [k * travel(u) * (0.48 + 0.55 * depth),
          -k * (0.13 + depth * height * length + 0.035 * motion * Math.sin(TAU * u + angle)), 0.028 * k],
        size: [k, k * strip], glow: 0.28, close,
        p: { phase: u => angle + TAU * u * (fx.reduced ? 1 : 2), marks: Math.min(3, marks - i),
          side: i % 2 ? 1 : -1, motion, pitch: step / strip, thickness: 0.021 / strip,
          span: 0.26 - depth * 0.12 },
      });
    }
    fx.shape(candleRipple, { name: 'waterline', space: 'ground', size: [k * 1.08, k * 0.09],
      pos: [0, -0.02 * k, 0.018 * k], color: 'accent', color2: 'secondary', p: { curl: 0.73 }, close });
    fx.mesh({
      name: 'candle', size: k, pos: [0, 0, 0.26 * k], color: 'accent', fallback: 'none', close,
      geometry: {
        kind: 'lathe', segments: 20,
        profile: [[0.355, -0.24], [0.382, -0.17], [0.382, 0.12], [0.365, 0.172], [0.315, 0.179]],
      },
    });
    fx.mesh({
      name: 'candle', size: k, pos: [0, 0, 0.26 * k], color: 'core', fallback: 'none', close,
      geometry: {
        kind: 'lathe', segments: 20,
        profile: [[0.305, 0.176], [0.305, 0.182]],
      },
    });
    fx.shape(votiveWax, { name: 'candle', facing: 'upright', size: [k * 0.48, k * 0.36], pos: [0, k * 0.26, 0],
      color: 'accent', color2: 'secondary', color3: 'core', p: { skew: 0.2 * (fx.rand.next() - 0.5) }, close });
    fx.shape(candleTongue, { name: 'flame', facing: 'upright', size: [width * k, u => flame(u) * 0.66],
      pos: u => [0.012 * k, 0.485 * k + flame(u) * 0.5, 0], p: tongue,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.42, close });
    fx.sound('rain', { loop: true, volume: 0.08, pitch: 0.75 });
  },
});
