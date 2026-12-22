import { defineEffect, keys, TAU } from '../../core/index.ts';
import { sieveBack, sieveCurds, sieveMesh } from '../../shapes/curd-sieve.ts';

export default defineEffect({
  id: 'water.curd-sieve',
  title: 'Curds draining in a fine sieve',
  category: 'water',
  use: 'Place at the straining station as fresh curds settle into a fine sieve and the whey drips through.',
  find: {
    en: ['fine sieve holding curd pile', 'draining cheese curds', 'whey dripping through mesh', 'ricotta in a strainer', 'cheesemaking'],
    zh: ['细筛盛着凝乳堆', '滤网沥乳清', '奶酪凝乳', '制作奶酪'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.2, extent: 2.1, extentMax: 2.55,
  kind: 'drops', objects: ['frame', 'mesh'],
  params: {
    radius: { default: 1.92, min: 1.42, max: 2.32, about: 'Overall size of the loaded strainer in units.' },
    handle: { default: 0.4, min: 0.23, max: 0.46, about: 'Length of the grip relative to the frame.' },
    depth: { default: 0.46, min: 0.35, max: 0.54, about: 'How deep the net hangs below the rim.' },
    weave: { default: 13, min: 7, max: 18, about: 'Number of wire crossings per unit of the basket pattern.' },
    height: { default: 0.38, min: 0.24, max: 0.51, about: 'Height of the fresh curd heap above the rim.' },
    grains: { default: 8, min: 6, max: 12, about: 'Number of curd lumps across a full row.' },
    drops: { default: 10, min: 4, max: 18, about: 'How many beads of whey leave the net.' },
    drain: { default: 1.1, min: 0.63, max: 1.24, about: 'Seconds from the first drop to the end of draining.' },
  },
  variants: {
    ricotta: {
      about: 'A high heap of soft, fine ricotta in a steel sieve with a warm wooden grip.',
      colors: ['#afd2d9', '#405569', '#b86537', '#fffae3'], params: { grains: 12, height: 0.49, weave: 17, drops: 14 },
    },
    pressed: {
      about: 'A low, coarse pile of firm curds with just a few last drops.',
      params: { height: 0.24, depth: 0.36, grains: 6, weave: 9, drops: 4, drain: 0.84 },
    },
    deepBasket: {
      about: 'A deep short-handled basket draining a large wet batch.',
      params: { depth: 0.54, handle: 0.24, radius: 2.22, drops: 18, drain: 1.24, weave: 10 },
    },
  },
  build(fx) {
    const { radius, handle, depth, weave, height, grains, drops, drain } = fx.p as Record<
      'radius' | 'handle' | 'depth' | 'weave' | 'height' | 'grains' | 'drops' | 'drain', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.08, r], [0.12, r * 1.025], [0.17, r], [0.81, r], [0.87, 0.87 * r], [0.96, 0]);
    const load = keys([0, 0.45], [0.08, 0.7], [0.17, 1.12], [0.25, 0.97], [0.34, 1], [0.8, 0.89], [1, 0.86]);
    const soft = fx.look.edge > 0.2;
    const cx = -0.14;
    const cy = 0.12;
    const rx = 0.60;
    const rz = 0.54;
    fx.shape(sieveBack, { name: 'frame', pos: [0, 0, -0.02], facing: 'upright', size, color: 'primary', color2: 'secondary', color3: 'accent', p: { handle } });
    // Circular 3D rolled metal strainer rim matching sieveBack's exact oval lip projection in 2D.
    fx.ribbon({
      name: 'frame', segments: 24,
      path: (s, u) => {
        const sc = size(u);
        const ang = s * TAU;
        return [(cx + Math.cos(ang) * rx) * sc, (cy + Math.sin(ang) * 0.162) * sc, Math.sin(ang) * rz * sc];
      },
      width: u => 0.044 * size(u),
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      alpha: u => size(u) > 0.04 ? (soft ? 0.78 : 1) : 0,
      glow: soft ? 0.18 : 0,
    });
    fx.shape(sieveCurds, {
      name: 'curds', pos: [0, 0, 0], facing: 'upright', size, color: 'core', color2: 'primary', color3: 'accent',
      p: { height: u => height * load(u), grains, seed: fx.rand.angle() },
    });
    fx.shape(sieveMesh, {
      name: 'mesh', pos: [0, 0, 0.02], facing: 'upright', size, color: 'accent', color2: 'secondary', color3: 'core', p: { depth, weave },
    });
    // Hemispherical 3D wire basket meridian ribs rounding the strainer bowl in Z.
    for (const az of [Math.PI / 3, Math.PI / 2, (2 * Math.PI) / 3]) {
      const cosA = Math.cos(az);
      const sinA = Math.sin(az);
      fx.ribbon({
        name: 'mesh', segments: 14,
        path: (s, u) => {
          const sc = size(u);
          const phi = s * Math.PI;
          const h = Math.cos(phi);
          const v = Math.sin(phi);
          const rimY = cy + h * 0.162 * sinA;
          const y = rimY * (1 - v) + (cy - depth) * v;
          return [(cx + h * rx * cosA) * sc, y * sc, h * rz * sinA * sc];
        },
        width: u => 0.026 * size(u),
        taper: s => 0.7 + 0.3 * Math.sin(s * Math.PI),
        color: ['secondary', 'accent', 'secondary'],
        alpha: u => size(u) > 0.04 ? (soft ? 0.7 : 1) : 0,
        glow: soft ? 0.14 : 0,
      });
    }
    // Three outlets follow the lower arc, with the first drops leaving the lowest point.
    for (const offset of [0, -0.185, 0.155]) {
      const x = offset + 0.028 * Math.cos(fx.rand.angle());
      const y = 0.12 - depth * Math.sqrt(1 - (x / 0.6) ** 2);
      const zBias = offset === 0 ? 0 : offset * 0.65 * r;
      fx.sprites({
        name: 'whey', sprite: 'drop', from: { shape: 'point', at: [(x - 0.14) * r, y * r] },
        depthOffset: p => zBias + (p.r[3] - 0.5) * 0.38 * r,
        count: drops * fx.intensity * (offset === 0 ? 0.5 : 0.25), at: 0.36 + Math.abs(offset), emit: drain - Math.abs(offset),
        life: [0.32, 0.43], speed: 0, gravity: 6.1 * r, size: [0.041 * r, 0.059 * r],
        aspect: [1.2, 1.7], rot: 'velocity', color: ['accent', 'primary', 'core'],
        sizeOver: keys([0, 0.1], [0.22, 1], [0.58, 0.82], [1, 0]),
      });
    }
    fx.sound('hit', { at: 0.19, volume: 0.16 });
  },
});
