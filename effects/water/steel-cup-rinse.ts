import { defineEffect, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { rinseTumbler } from '../../shapes/rinse-tumbler.ts';

export default defineEffect({
  id: 'water.steel-cup-rinse', category: 'water', title: 'Steel cup rinse',
  use: 'Play between the mouths of two steel cups when the rinse station opens its water jets.',
  find: {
    en: ['water jets flushing steel cups', 'rinse stainless steel tumblers', 'cup washer spray', 'twin water streams splashing into metal cups'],
    zh: ['水柱冲洗不锈钢杯', '洗杯机喷水', '双水流冲刷金属杯', '杯口溅水'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.1, elemental: true,
  extent: 2.05, extentMax: 2.65, kind: 'liquid', objects: ['cups', 'nozzles'],
  params: {
    radius: { default: 0.65, min: 0.46, max: 0.78, about: 'Radius of each cup at the rim.' },
    height: { default: 1.42, min: 1, max: 1.78, about: 'Depth of the tapered steel cups.' },
    reach: { default: 1.55, min: 0.92, max: 2.06, about: 'Distance between the outlets and the cups.' },
    width: { default: 0.18, min: 0.1, max: 0.3, about: 'Thickness of each pressurized stream.' },
    count: { default: 66, min: 24, max: 110, about: 'Number of splash beads per cup.' },
    speed: { default: 3.3, min: 2.2, max: 4.1, about: 'Launch speed of the rebound spray.' },
    stagger: { default: 0.1, min: 0, max: 0.23, about: 'Seconds between the two valves opening.' },
  },
  variants: {
    pressureWash: { about: 'Broad, hard jets throw a dense spray over the lips.', params: { width: 0.29, speed: 4.1, count: 105, reach: 1.95, stagger: 0 } },
    shotCups: { about: 'A short pulse washes two small shallow cups.', params: { radius: 0.48, height: 1, reach: 1.1, width: 0.12 }, speed: 1.32 },
    gentle: { about: 'Thin streams rinse tall cups one valve at a time.', params: { height: 1.74, speed: 2.2, count: 26, width: 0.1, stagger: 0.23 }, speed: 0.82 },
    cupToCup: {
      about: 'The overhead jets are shut off and the splash leaps from one close cup into the other in turn.',
      params: { radius: 0.46, height: 1, speed: 4.1, count: 110, width: 0.24, stagger: 0.23 },
      parts: { nozzles: { off: true }, jets: { off: true }, overflow: { off: true }, spray: { size: 1.12 } },
    },
  },
  build(fx) {
    const { radius, height, reach, width, count, speed, stagger } = fx.p as Record<
      'radius' | 'height' | 'reach' | 'width' | 'count' | 'speed' | 'stagger', number>;
    const steady = fx.reduced;
    const open = keys([0, 0], [0.065, 1], [0.81, 1], [0.97, 0]);
    for (const side of [-1, 1]) {
      const x = side * (radius + 0.18);
      const phase = fx.rand.range(0, Math.PI * 2);
      const at = 0.14 + (side === 1 ? stagger : 0);
      const hit = at + 0.14;
      const h = height / 1.49;
      const nozzle = x + side * radius * 0.36;
      fx.shape(rinseTumbler, {
        name: 'cups', dur: 2.1, pos: [x, -0.62 * h], size: [u => radius * open(u) / 0.86, u => h * open(u)],
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0,
        p: { polish: fx.recoloured('cups') ? 0 : 1, gleam: u => (steady ? 0.015 : 0.085) * Math.sin(phase + 9 * u) },
      });
      for (const collar of [false, true]) {
        const r = width * (collar ? 1.14 : 0.86);
        fx.ribbon({
          name: 'nozzles', dur: 1.96, segments: 8, color: ['secondary', 'core', 'secondary', 'secondary'], glow: 0,
          path: (s, u) => [nozzle + (2*s - 1) * r * open(u), reach + (collar ? 0.025 : 0.14)],
          width: u => (collar ? 0.09 : 0.19) * open(u), taper: () => 1,
        });
      }
      // Both edges follow the same valve-to-mouth centreline. The last slug
      // clears the outlet first and travels all the way down to the moving pool.
      for (const stripe of [false, true]) {
        fx.ribbon({
          name: 'jets', at, dur: 1.12, segments: 24, color: stripe ? ['core', 'accent', 'core'] : ['secondary', 'secondary', 'primary', 'primary'],
          path: (s, u) => [nozzle + (x - nozzle) * s + width * ((stripe ? -0.19 : 0) +
            (steady ? 0.02 : 0.09) * s * Math.sin(phase + 21*s - 40*u)), reach * (1 - s) - 0.035 * s],
          head: u => Math.min(1, u * 8), tail: u => Math.max(0, 8*u - 7),
          width: u => width * (stripe ? 0.29 : 1) * (1 + (steady ? 0 : 0.09) * Math.sin(29*u + phase)),
          taper: s => 0.96 - 0.18*s + 0.4*s**6, glow: 0.12,
        });
      }
      const fill = keys([0, 0], [0.17, 1], [0.78, 1], [1, 0]);
      fx.shape(disc, {
        name: 'swirl', at: hit, dur: 1.23, pos: [x, -0.02], size: [u => radius * fill(u), u => h * 0.21 * fill(u)],
        color: 'secondary', color2: 'primary', glow: 0.05, p: { radius: 0.89, hole: -0.1, bloom: 0 },
      });
      for (let i = 0; i < 3; i++) {
        fx.shape(ring, {
          name: 'swirl', at: hit + i*0.35, dur: 0.34, pos: [x, 0], size: [radius, 0.22*h],
          color: 'core', color2: 'accent', glow: 0.1,
          p: { radius: u => 0.16 + 0.75*(1 - (1-u)**2), width: u => 0.28*(1-u), bloom: 0 },
        });
      }
      for (const bank of [-1, 1]) {
        const rise = fx.rand.range(0.078, 0.11) * speed * (steady ? 0.64 : 1);
        fx.ribbon({
          name: 'swirl', at: hit, dur: 1.08, segments: 14, color: ['primary', 'accent', 'core', 'primary'],
          path: (s, u) => [x + bank * s * radius * (0.92 + 0.1*Math.sin(phase + bank + 15*u)),
            4*s*(1-s) * rise * (1 + (steady ? 0 : 0.24) * Math.sin(phase + 4*s + 22*u + bank)) - 0.04*s],
          head: u => Math.min(1, u * 7), tail: u => Math.max(0, 7*u - 6),
          width: u => width * 0.71 * (1 - u**8), taper: s => 1 - 0.72*s,
        });
      }
      for (const bank of [-1, 1]) {
        fx.sprites({
          name: 'spray', at: hit, emit: 0.95, count: Math.round(count * fx.intensity / 2),
          from: { shape: 'disc', at: [x + bank * width * 0.45, 0.03], r: width * 0.42 },
          flight: { from3d: { shape: 'sphere', at: [x + bank * width * 0.45, 0.03, 0], r: width * 0.42 }, tilt: bank * 0.28 },
          dir: Math.PI/2 - bank * 0.82, spread: 1.18, depth: radius * 0.38,
          sprite: 'spark', speed: [speed * 0.68, speed * (steady ? 0.75 : 1.21)], drag: 0.95, gravity: 11,
          life: [0.26, 0.49], size: [0.041, 0.096], sizeOver: u => (1.45 - 0.65*fx.look.solid) * (1-u**3), aspect: [1, 1.65], rot: 'velocity',
          color: ['core', 'primary', 'accent'], glow: 0.22,
        });
        fx.sprites({
          name: 'overflow', at: hit + 0.17, count: Math.round(count * fx.intensity * 0.26), emit: 0.66,
          from: { shape: 'disc', at: [x + bank * radius * 0.93, -0.04], r: 0.055 },
          flight: { from3d: { shape: 'sphere', at: [x + bank * radius * 0.93, -0.04, 0.16], r: 0.055 }, tilt: 0.33 },
          dir: bank === 1 ? 0 : Math.PI, spread: 0.65, speed: [0.1, 0.58], gravity: 14,
          life: [0.26, 0.49], sprite: 'spark', size: [0.03, 0.065], sizeOver: u => 1-u**3,
          aspect: [1.5, 3.4], rot: 'velocity', color: ['accent', 'primary', 'secondary'], glow: 0.1,
        });
      }
      fx.sound('hit', { at: hit, pitch: side === 1 ? 1.55 : 1.3, volume: 0.18 });
    }
  },
});
