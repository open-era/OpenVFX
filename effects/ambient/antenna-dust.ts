import { defineEffect, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.antenna-dust',
  title: 'Sunlit dust lifting off an antenna',
  category: 'ambient',
  use: 'Place at the middle of a rooftop aerial when a warm updraft lifts dust off its boom.',
  find: {
    en: ['sunlit dust lifting off antenna', 'dust rising from a rooftop aerial', 'backlit motes on a TV antenna', 'sunshine on a dusty radio mast'],
    zh: ['阳光下天线上扬起的灰尘', '屋顶天线浮尘', '逆光飞尘', '天线上的尘埃飘起'],
  },
  events: ['dash'],
  timing: 'once', duration: 2.2, center: [0.22, 0.35], extent: 1.95, extentMax: 2.65,
  kind: 'grains', objects: ['antenna'],
  params: {
    span: { default: 1.32, min: 0.94, max: 1.66, about: 'Half length of the antenna boom and its line of dust.' },
    rods: { default: 6, min: 4, max: 8, about: 'Number of transverse rods along the aerial.' },
    gauge: { default: 0.085, min: 0.055, max: 0.128, about: 'Thickness of the central boom.' },
    count: { default: 96, min: 48, max: 156, about: 'Number of loose grains spread along the boom.' },
    grain: { default: 0.058, min: 0.04, max: 0.078, about: 'Radius of the larger specks caught in the light.' },
    lift: { default: 1.75, min: 0.95, max: 2.35, about: 'Upward acceleration of the fine dust.' },
    drift: { default: 0.56, min: 0.19, max: 0.86, about: 'Speed of the breeze across the aerial.' },
    glint: { default: 0.25, min: 0.14, max: 0.39, about: 'Reach of the sunlight reflected by the rods.' },
  },
  variants: {
    lateSun: { about: 'Low amber light catches a slow, sparse drift above a long aerial.', colors: ['#f5a841', '#7c4440', '#ffe89b'], speed: 0.78, params: { span: 1.58, count: 60, glint: 0.37, lift: 1.12 } },
    crosswind: { about: 'A brisk crosswind strips a dense layer of fine powder off a short antenna.', speed: 1.26, params: { drift: 0.86, span: 1, rods: 4, grain: 0.044, count: 151 } },
    silverFlecks: { about: 'Broad silver flakes float almost straight up from a closely spaced array.', colors: ['#abe3ff', '#4262a0', '#edfaff'], params: { rods: 8, drift: 0.22, grain: 0.076, count: 54, lift: 2.17 } },
  },
  build(fx) {
    const { span, rods, gauge, count, grain, lift, drift, glint } = fx.p as Record<
      'span' | 'rods' | 'gauge' | 'count' | 'grain' | 'lift' | 'drift' | 'glint', number>;
    const n = Math.round(rods);
    const motion = fx.reduced ? 0.52 : 1;
    const size = grain * (0.9 + 0.95 * fx.look.edge) * Math.sqrt(fx.intensity);
    const light = fx.recoloured('sunlight') ? 'primary' : 'gold';
    const sunDust = fx.recoloured('dust') ? 'accent' : 'gold';
    const sunFlecks = fx.recoloured('flecks') ? 'primary' : 'gold';
    const show = keys([0, 0.55], [0.08, 1], [0.72, 1], [0.905, 0.62], [0.94, 0]);
    const retract = keys([0, 0], [0.71, 0], [0.82, 0.15], [0.92, 0.5]);
    const slope = 0.14;
    const mount = -0.37 * span;
    // The supporting mast stops at the clamp, leaving the top edge clear for the dust.
    const bar = (x: number, y: number, dx: number, dy: number, w: number, bright: boolean) => {
      fx.ribbon({
        name: 'antenna', dur: 2.06, segments: 6,
        path: (s, u) => {
          const scale = 1 - 2 * retract(u);
          return [mount + (x + dx * s - mount) * scale, mount * slope + (y + dy * s - mount * slope) * scale];
        },
        width: u => w * show(u) * (1 - 2 * retract(u)) ** 0.35, taper: () => 1, glow: 0,
        color: bright ? ['primary', 'accent', 'core'] : ['secondary', 'secondary', 'primary'],
      });
    };
    bar(mount, -1.23, 0, 1.23 + slope * mount, gauge * 1.52, false);
    bar(mount + gauge * 0.43, -1.23, 0, 1.23 + slope * mount, gauge * 0.32, true);
    bar(mount - 0.12, slope * mount - 0.13, 0.24, 0, gauge * 1.24, false);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1);
      const x = (s - 0.5) * span * 1.8;
      const y = x * slope;
      const reach = span * (0.42 - 0.23 * s);
      bar(x - 0.58 * reach, y + reach * 0.66, 1.16 * reach, -1.32 * reach, gauge * 0.73, false);
      bar(x - 0.58 * reach, y + reach * 0.66, 0.58 * reach, -0.66 * reach, gauge * 0.36, true);
    }
    bar(-span, -slope * span, 2 * span, 2 * slope * span, gauge, false);
    bar(-span, -slope * span + 0.31 * gauge, 2 * span, 2 * slope * span, 0.33 * gauge, true);

    // The sun catches successive joints as the breeze peels the coating from left to right.
    const joints = Array.from({ length: n }, (_, i) => {
      const s = i / (n - 1);
      const x = (s - 0.5) * span * 1.8;
      const y = slope * x + gauge * 0.52;
      const at = 0.06 + 0.52 * s + fx.rand.next() * 0.085;
      const gust = (0.77 + 0.42 * fx.rand.next()) * motion;
      const radius = glint * (0.65 + 0.52 * fx.rand.next());
      return { x, y, s, at, gust, radius };
    });
    // Keep the glints together, then light the left, middle and right thirds of the array.
    for (const { x, y, at, radius } of joints) {
      for (const angle of [1.11, -0.46]) {
        const reach = angle > 0 ? radius : radius * 0.49;
        fx.ribbon({ name: 'sunlight', at, dur: fx.reduced ? 0.72 : 0.43, segments: 8,
          path: s => [x + (2 * s - 1) * reach * Math.cos(angle), y + (2 * s - 1) * reach * Math.sin(angle)],
          width: u => radius * (0.34 + 0.17 * fx.look.solid) * fade(0.23, 0.77)(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.6,
          color: [light, 'core', light], glow: 0.76 });
      }
    }
    if (fx.look.edge > 0.2) {
      const shine = fade(0.24, 0.7);
      for (const i of [0, Math.floor(n / 2), n - 1]) {
        const { x, y, at, radius } = joints[i]!;
        fx.shape(glow, { name: 'sunlight', at, dur: 0.86, pos: [x + radius * 0.56, y + radius * 1.14],
          size: [radius * 1.12, radius * 3.15], rot: -0.48, color: light, alpha: u => 0.48 * shine(u), glow: 0.78 });
      }
    }
    for (const { x, y, s, at, gust } of joints) {
      fx.field({
        name: 'dust', at, emit: 0.36, count: count * fx.intensity / n,
        from3d: { shape: 'box', at: [x, y, 0], w: span * 1.86 / n, h: gauge * 0.6, d: gauge * 1.3 },
        sprite: 'mote', life: [0.78, 1.16], dir: 0.64, spread: 0.96, tilt: (s - 0.5) * 0.66,
        speed: [drift * 0.42 * gust, drift * 1.43 * gust], gravity: -lift * gust, drag: 0.55,
        flow: { strength: 0.19 * motion, z: 0.24 * motion, scale: 0.37, scroll: 1.9 },
        size: [size * 0.48, size * 1.14], sizeOver: keys([0, 0.4], [0.24, 1], [0.62, 0.84], [1, 0]),
        color: ['secondary', sunDust, sunDust, 'core'], alphaOver: fade(0.1, 0.34), glow: 0.26,
      });
    }
    for (const { x, y, s, at, gust } of joints) {
      fx.sprites({
        name: 'flecks', at: at + 0.08, count: count * 0.27 * fx.intensity / n, emit: 0.28,
        from: { shape: 'point', at: [x, y] }, flight: { from3d: { shape: 'sphere', at: [x, y, 0], r: gauge * 0.55 }, tilt: 0.3 - 0.6 * s, flowZ: 0.17 * motion },
        sprite: 'shard', life: [0.72, 1.14], dir: 0.94, spread: 1.12, speed: [0.48 * drift * gust, 1.46 * drift * gust],
        gravity: -lift * 0.68 * gust, drag: 0.47, wobble: { amp: 0.09 * motion, freq: 1.35 },
        size: [size * 0.69, size * 1.12], aspect: [1, 1.38], rot: [0, 3.14], spin: [-4 * motion, 4 * motion],
        sizeOver: keys([0, 0.26], [0.29, 0.81], [0.52, 1], [1, 0]),
        color: ['secondary', 'primary', sunFlecks, 'accent'], alphaOver: fade(0.12, 0.38), glow: 0.18,
      });
    }
    fx.sound('whoosh', { at: 0.06, volume: 0.15, pitch: 1.24 });
  },
});
