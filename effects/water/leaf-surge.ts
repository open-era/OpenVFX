import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { surgeLeaf } from '../../shapes/leaf-surge.ts';

export default defineEffect({
  id: 'water.leaf-surge', title: 'Water surge bursting through leaves', category: 'water',
  use: 'Place at the waterline when a hidden spring breaks through a mat of fallen leaves.',
  find: {
    en: ['water surge bursting through leaves', 'water jet scattering foliage', 'spring erupting under leaf litter', 'splash parting leaves'],
    zh: ['水流冲破树叶', '泉水喷起掀飞落叶', '水花冲散叶丛', '落叶下涌出泉水'],
  },
  events: ['water.splash'], timing: 'once', duration: 1.3, elemental: true,
  kind: 'liquid', objects: ['leaves'], center: [0, 0.84], extent: 2.5, extentMax: 3.35,
  params: {
    height: { default: 2.4, min: 1.55, max: 3.05, about: 'Height of the tallest tongue of water.' },
    spread: { default: 1.56, min: 0.82, max: 2.12, about: 'Reach of the curling side streams.' },
    width: { default: 0.46, min: 0.28, max: 0.67, about: 'Thickness of the central jet.' },
    rush: { default: 0.75, min: 0.56, max: 0.91, about: 'Seconds the upwelling lasts before breaking apart.' },
    count: { default: 8, min: 5, max: 9, about: 'Number of leaves covering the spring.' },
    length: { default: 0.47, min: 0.32, max: 0.58, about: 'Half length of a broad leaf.' },
    throw: { default: 1.67, min: 1.08, max: 2.24, about: 'How far the current carries leaves to either side.' },
    drops: { default: 85, min: 32, max: 155, about: 'Droplets thrown from the mouth of the spring.' },
  },
  variants: {
    forestSpring: { about: 'A slender clear fountain lifts a few broad green leaves.',
      colors: ['#36cbea', '#1461a1', '#84ded9', '#eaffff'], parts: { leaves: { colors: ['#94cf46', '#287746', '#ffed93'] } },
      params: { width: 0.32, height: 3, spread: 0.88, count: 7, length: 0.56 } },
    autumnFlood: { about: 'A wide blue surge flings a dense raft of copper leaves to the banks.',
      colors: ['#3ba2cb', '#24406b', '#a0dbed', '#f2ffff'], parts: { leaves: { colors: ['#ffac32', '#b73319', '#fff797'] } },
      params: { count: 9, spread: 2.1, throw: 2.2, width: 0.63, height: 1.72, drops: 138 } },
    trickle: { about: 'A brief low spout brushes aside small leaves in a shallow pool.',
      scale: 0.72, speed: 0.8, params: { rush: 0.56, drops: 34, width: 0.3, height: 1.57, length: 0.33, throw: 1.11 } },
  },
  build(fx) {
    const { height, spread, width, rush, count, length, throw: reach, drops } = fx.p as Record<
      'height' | 'spread' | 'width' | 'rush' | 'count' | 'length' | 'throw' | 'drops', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced ? 0.62 : 1;
    const h = height * k * calm;
    const phase = fx.rand.angle();
    const start = 0.115;

    // The first swell buckles the mat; the second ripple follows the returning spray.
    for (const echo of [false, true]) {
      const r = k * (echo ? 0.85 : 1.14) * spread;
      fx.shape(ring, { name: 'ripples', space: 'ground', at: echo ? 0.47 : 0, dur: 0.72,
        size: [r, 0.26 * r], color: echo ? 'primary' : 'secondary', color2: 'primary', glow: 0.08,
        p: { radius: ramp(0.08, 0.94, ease.outCubic), width: ramp(0.18, 0, ease.out), bloom: 0.15 },
        alpha: keys([0, 0.1], [0.14, 1], [0.6, 0.86], [1, 0]) });
    }

    // The pressure front fans around the vertical. Each lip follows the same bend as its stream.
    for (const i of [-2, 2, -1, 1, 0]) {
      const side = Math.abs(i) / 2;
      const shift = fx.rand.next() * 0.24 - 0.12;
      const x = (i / 2 + shift) * spread * k * calm;
      const y = h * (1 - 0.42 * side + shift);
      const w = k * width * (1 - 0.38 * side);
      const at = start + side * 0.036 + 0.029 * (i + 2) / 4;
      const dur = rush * (1 - 0.18 * side + shift);
      // The tallest tongue breaks into a knot of foam above the two sprays.
      if (i === 0) {
        const crest = 0.37;
        const tipX = x + 0.21 * w * Math.sin(9 - crest * 6 + phase) + 0.14 * h * Math.sin(phase + 4 * crest);
        const tipY = y * (1 - 0.88 * crest ** 3);
        fx.field({ name: 'foam', at: at + dur * crest, sprite: 'mote', count: 0.28 * drops * fx.intensity,
          from3d: { shape: 'sphere', r: 0.38 * w, at: [tipX, tipY, 0] }, life: [0.16, 0.39], emit: 0.058,
          speed: [0.34 * k, 1.8 * k], gravity: 7, drag: 0.68, size: [w * 0.12, w * 0.32],
          color: ['core', 'primary', 'accent'], glow: 0.16, sizeOver: keys([0, 0.46], [0.2, 1], [1, 0]) });
      }
      for (const foam of [false, true]) {
        fx.ribbon({ name: foam ? 'foam' : 'surge', at, dur, segments: 25,
          head: u => ease.out(Math.min(1, u * 2.5)), tail: u => ease.in(Math.max(0, (u - 0.4) / 0.6)),
          width: u => w * (foam ? 0.22 : 1) * (1 - u ** 3),
          taper: s => (1.06 + 0.16 * Math.cos(12 * s + i) + 0.36 * s ** 4) * Math.sqrt(Math.max(0, 1 - s ** 13)),
          color: foam ? ['primary', 'core', 'core'] : ['secondary', 'primary', 'primary', 'accent'], glow: foam ? 0.2 : 0,
          path(s, u) {
            const curl = Math.sin(9 * s - u * 6 + phase + i) * w * s * 0.21;
            const edge = foam ? w * 0.23 * Math.cos(5 * s + i) : 0;
            return [x * s * (0.56 + 0.44 * s) + curl + edge + 0.14 * h * s ** 3 * Math.sin(phase + 4 * u),
              y * s * (1.94 - 0.94 * s) * (1 - 0.88 * u ** 3) - y * side * 0.27 * s ** 5];
          },
        });
      }
    }

    // Two fans cross above and behind the waterline.
    for (const lane of [-1, 1]) {
      const speed = Math.sqrt(2 * h * 11);
      fx.field({ name: 'spray', at: start + (lane + 1) * 0.025, sprite: 'mote',
        count: drops * fx.intensity * 0.5, emit: rush * 0.29, life: [0.42, 0.69],
        from3d: { shape: 'box', w: width * k, h: 0.17 * k, d: 0.4 * k, at: [0, 0.12 * k, 0] },
        dir: Math.PI / 2 + lane * 0.24, spread: 0.56, tilt: lane * 0.21,
        speed: [speed * 0.78, speed * 1.09], gravity: 11, drag: 0.54, dragZ: 0.8,
        size: [0.032 * k, 0.086 * k], sizeOver: keys([0, 0.48], [0.22, 1], [0.68, 0.86], [1, 0]),
        color: lane < 0 ? ['primary', 'core', 'primary'] : ['core', 'accent', 'primary'], glow: 0.24 });
    }

    // Opposing leaves start interlocked. The fold turns edge-on as the moving water rolls them away.
    const n = Math.max(4, Math.min(20, Math.round(count * k)));
    for (let i = 0; i < n; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      const lane = i / n;
      const base = 0.12 + lane * 0.85;
      const size = 1.26 * length * k * (0.8 + 0.29 * fx.rand.next());
      const lift = (0.26 + 0.68 * fx.rand.next()) * (1 - 0.82 * lane);
      const delay = start + 0.09 * lane;
      const dur = 1.03 + 0.2 * fx.rand.next();
      const turn = fx.rand.next() * TAU;
      const angle = (sign < 0 ? Math.PI : 0) + 0.9 * Math.sin(turn);
      const age = (u: number) => Math.max(0, (u * dur - delay) / (dur - delay));
      const shrink = keys([0, 0], [0.075, 1], [0.62, 1], [0.82, 0.74], [1, 0]);
      fx.shape(surgeLeaf, { name: 'leaves', dur, glow: 0,
        color: i % 3 ? 'accent' : 'primary', color2: 'secondary', color3: 'core', p: { bow: 0.21 * Math.cos(turn) },
        size: [u => size * shrink(u), u => size * shrink(u) * (0.41 + 0.21 * Math.cos(turn + 8 * age(u) * calm))],
        rot: u => angle + sign * calm * (1.4 + lift * 3) * ease.out(age(u)),
        pos(u) {
          const t = age(u);
          const drift = ease.outCubic(t * 0.92) * calm;
          const x = base + (reach * (0.7 + 0.5 * lane) - base) * drift;
          const y = 0.16 * Math.sin(turn) + lift * 0.74 * height * calm * 4 * t * (1 - t);
          return [sign * k * x, k * y];
        },
      });
    }
    fx.feel({ at: start, shake: 0.14 });
    fx.sound('splash', { at: start });
    fx.sound('drip', { at: 0.82, volume: 0.35 });
  },
});
