import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type Controls = 'threads' | 'thickness' | 'curl' | 'depth' | 'grains' | 'grainSize' | 'dispersion' | 'ripple';

function dissolve(fx: Fx<Controls>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const count = Math.round(p.threads);
  const surface = 1.12;
  const reach = p.depth * (calm ? 0.56 : 1) * fx.look.gravity;
  const swirl = p.curl * (calm ? 0.3 : 1);

  for (let i = 0; i < 2; ++i) {
    const radius = p.ripple * (i ? 0.74 : 1);
    fx.shape(ring, {
      name: 'ripples', at: i * 0.23, dur: 1.2, pos: [0, surface, 0], facing: 'floor',
      size: [ramp(0.34, radius, ease.outCubic), ramp(0.12, radius * 0.23, ease.outCubic)],
      color: 'accent', color2: 'core', glow: 0.12,
      p: { radius: 0.75, width: keys([0, 0.42], [0.42, 0.28], [0.94, 0]), bloom: 0 },
      alpha: fall(0.63),
    });
  }

  for (let i = 0; i < count; ++i) {
    const lane = (i / (count - 1)) * 2 - 1;
    const phase = fx.rand.next() * TAU;
    const at = 0.24 * Math.abs(lane) + 0.08 * fx.rand.next();
    const dur = 2.14 - at - 0.14 * fx.rand.next();
    const depth = reach * (1 - 0.22 * Math.abs(lane) - 0.09 * fx.rand.next());
    const width = p.thickness * k * (1 - 0.27 * Math.abs(lane));
    const full = keys([0, 0], [0.13, 1], [0.41, 0.93], [0.72, 0.56], [0.97, 0]);
    const head = (u: number) => u * (1.7 - 0.7 * u);
    const tail = (u: number) => ease.smooth(clamp01((u - 0.21) / 0.79));
    // A widening fan catches two countercurrents before the dense tips diffuse.
    const point = (s: number, u: number): Vec3 => [
      lane * (0.41 + 0.65 * s) + swirl * Math.sin(8 * s + phase - 2.5 * u) * s
        + fx.look.wind * s * s * 0.09,
      surface - depth * s,
      lane * 0.36 * s + swirl * Math.cos(8 * s + phase - 2.5 * u) * s * 0.85,
    ];
    const taper = (s: number) => 0.46 + 0.66 * Math.sqrt(s) + 0.16 * Math.sin(14 * s + phase);
    fx.ribbon({
      name: 'syrup', at, dur, path: point, head, tail, taper, segments: 30,
      width: u => width * full(u), color: ['primary', 'secondary', 'secondary'], glow: 0.08,
    });
    fx.ribbon({
      name: 'sheen', at, dur, head, tail, taper, segments: 30,
      path(s, u) {
        const [x, y, z] = point(s, u);
        return [x - 0.18 * width * full(u) * taper(s), y, z + 0.02];
      },
      width: u => width * 0.32 * full(u), color: ['primary', 'core', 'accent'], glow: 0.22,
    });
    const bead = (u: number) => width * full(u) * 1.14;
    fx.shape(disc, {
      name: 'pearls', at, dur, pos: u => point(head(u), u),
      size: [bead, u => bead(u) * 1.18],
      color: 'secondary', color2: 'primary', p: { hole: -0.1, radius: 0.68, bloom: 0 }, glow: 0.07,
    });
    fx.shape(disc, {
      name: 'sheen', at, dur,
      pos(u) {
        const [x, y, z] = point(head(u), u);
        return [x - 0.3 * bead(u), y + 0.31 * bead(u), z + 0.02];
      },
      size: u => 0.27 * bead(u), color: 'core', color2: 'core', p: { hole: -0.1, radius: 0.63, bloom: 0 },
    });
  }

  fx.sprites({
    name: 'crystals', sprite: 'square', count: p.grains * fx.intensity,
    from: { shape: 'box', w: 0.86, h: 0.36, at: [0, surface] },
    depthOffset: (pt) => (((pt.i * 0.61803398875) % 1) * 2 - 1) * 0.45,
    emit: 0.46, life: [0.78, 1.48], gravity: p.depth * (calm ? 0.38 : 0.96),
    spread: 0.15, speed: [0.08, p.dispersion * (calm ? 0.38 : 1)], drag: 1.3,
    rot: [0, 1.57], spin: [-1.6, 1.6], size: [0.52 * p.grainSize, p.grainSize],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.4, 0.87], [0.96, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.15,
  });
  fx.sound('pop', { volume: 0.28, pitch: 0.87 });
  fx.sound('sparkle', { at: 0.27, volume: 0.2, pitch: 1.23 });
}

export default defineEffect({
  id: 'liquid.sugar-syrup-trails',
  title: 'Dissolving sugar syrup trails',
  category: 'liquid',
  use: 'Place just below the surface of a drink to show syrup sinking in glossy threads and dissolving into the liquid.',
  find: {
    en: ['dissolving sugar syrup trails', 'sugar dissolving in liquid', 'syrup in water', 'sugar crystals', 'sweeten a drink', 'viscous tendrils'],
    zh: ['糖浆溶解拖尾', '糖在水中溶解', '糖浆入水', '砂糖颗粒', '饮料加糖'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.25,
  extent: 1.86,
  extentMax: 2.6,
  kind: 'liquid',
  objects: [],
  params: {
    threads: { default: 3, min: 2, max: 4, about: 'Number of distinct syrup threads.' },
    thickness: { default: 0.21, min: 0.13, max: 0.32, about: 'Width of the syrup and its rounded tips.' },
    curl: { default: 0.28, min: 0.06, max: 0.48, about: 'Sideways curl as the syrup mixes.' },
    depth: { default: 2.64, min: 1.6, max: 3.3, about: 'Distance the syrup can sink before dissolving.' },
    grains: { default: 24, min: 6, max: 65, about: 'Count of loose sugar crystals.' },
    grainSize: { default: 0.102, min: 0.045, max: 0.14, about: 'Half width of a fresh sugar crystal.' },
    dispersion: { default: 0.94, min: 0.25, max: 1.6, about: 'Speed at which the grains scatter through the drink.' },
    ripple: { default: 1.45, min: 0.78, max: 2.1, about: 'Reach of the surface ripples.' },
  },
  variants: {
    sugarCrystals: {
      about: 'A shower of pale sugar grains dissolves in clear water with thin wisps behind it.',
      colors: ['#91d9eb', '#5286bd', '#fff4d3', '#ffffff'],
      params: { threads: 3, thickness: 0.13, grains: 54, grainSize: 0.097, dispersion: 1.42 },
      parts: { pearls: { off: true } },
    },
    caramel: {
      about: 'Two slow ropes of dark caramel fold into a warm drink.',
      colors: ['#ed912c', '#953d16', '#ffc563', '#fff0bc'], speed: 0.74,
      params: { threads: 2, thickness: 0.32, grains: 7, curl: 0.4 },
    },
    berry: {
      about: 'A quick fan of raspberry syrup colours a shallow glass.',
      colors: ['#ef397f', '#962370', '#ff9486', '#ffefd8'], speed: 1.4,
      params: { depth: 1.72, threads: 4, thickness: 0.15, ripple: 1.95, curl: 0.12 },
    },
  },
  build(fx) { dissolve(fx, false); },
  reduced(fx) { dissolve(fx, true); },
});
