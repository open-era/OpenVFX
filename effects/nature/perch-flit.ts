import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { flitBird, flitTwig, flitWing } from '../../shapes/perch-flit.ts';

type Knob = 'gap' | 'rise' | 'arc' | 'size' | 'beats' | 'wings' | 'tail' | 'leaves' | 'flight';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function flightPlan(calm: boolean) {
  return function build(fx: Fx<Knob>) {
    const { gap, rise, arc, size, beats, wings, tail, leaves, flight } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const half = gap * k * (calm ? 0.34 : 0.5);
    const high = rise * k * (calm ? 0.5 : 1);
    const loft = arc * k * fx.rand.range(0.91, 1.04) * (calm ? 0.36 : 1);
    const phase = fx.rand.range(-0.23, 0.23);
    const spring = fx.rand.range(0.078, 0.119) * k * (calm ? 0.26 : 1);
    const bird = size * k;
    // The two perches stand at different depths, so the bird crosses real space between them.
    const depth = 0.34 * k;
    const wingGap = 0.24 * bird;
    const out = 0.2;
    const land = out + flight;
    const t = (u: number) => Math.max(0, Math.min(1, (u - out) / flight));
    const scale = (u: number) => smooth(u / 0.085) * smooth((0.958 - u) / 0.138);
    const flex = (age: number) => age <= 0 ? 0 : spring * Math.sin(56 * age) * Math.exp(-19 * age);
    const left = (u: number) => -high / 2 + flex(u - out);
    const right = (u: number) => high / 2 - flex(u - land);
    const spread = (u: number) => smooth((u - out + 0.038) / 0.091) * smooth((land + 0.072 - u) / 0.11);
    const tuck = (u: number) => smooth(t(u) / 0.23) * smooth((1 - t(u)) / 0.26);
    const dip = (u: number) => (calm ? 0.038 : 0.103) * (
      Math.exp(-(((u - out + 0.031) / 0.031) ** 2)) + Math.exp(-(((u - land - 0.025) / 0.038) ** 2)));
    const cycle = (u: number) => Math.PI * 2 * (calm ? 1 : Math.round(beats)) * t(u) + phase;
    const pos = (u: number): [number, number, number] => {
      const f = t(u);
      const s = smooth(f);
      const lift = Math.sin(Math.PI * f) * (loft - (calm ? 0 : 0.054 * bird * Math.cos(cycle(u))));
      const y = f === 0 ? left(u) : f === 1 ? right(u) : high * (s - 0.5) + lift;
      // Depth runs from the left perch (-depth) to the right one (+depth), with a gentle bow toward the viewer.
      const z = depth * (2 * s - 1) + depth * (calm ? 0.12 : 0.28) * Math.sin(Math.PI * f);
      return [half * (2 * s - 1), y + bird * 0.41 * scale(u), z];
    };
    const radius = (u: number) => bird * scale(u);
    const nod = (u: number) => 0.23 * spread(u) * (1 - 2 * t(u)) + 0.55 * dip(u);
    const sweep = (u: number) => {
      const stroke = (calm ? 0.3 : 1.02) * Math.cos(cycle(u));
      const brake = smooth((t(u) - 0.81) / 0.17);
      return -0.32 + spread(u) * (0.61 + stroke * (1 - brake) + 0.85 * brake);
    };

    for (const side of [1, -1]) {
      const curl = fx.rand.range(-0.065, 0.09) - (side < 0 ? 0.24 : 0);
      fx.shape(flitTwig, {
        name: 'perches', dur: fx.duration,
        pos: u => [-side * half, side > 0 ? left(u) : right(u), side > 0 ? -depth : depth],
        facing: 'upright',
        size: u => k * scale(u), color: 'secondary', color2: 'primary', color3: 'accent',
        p: { side, leaf: leaves, curl: u => curl + (side > 0 ? 1 : -1) * flex(u - (side > 0 ? out : land)) / k },
      });
    }
    fx.shape(flitWing, {
      name: 'farWing', dur: fx.duration,
      pos: u => { const p = pos(u); return [p[0], p[1], p[2] - wingGap * (0.4 + 0.85 * spread(u))]; },
      facing: [-0.28, 0, 1], size: radius,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { angle: u => sweep(u) + 0.58 * spread(u), spread, reach: wings * 0.88, dip },
    });
    fx.shape(flitBird, {
      name: 'bird', dur: fx.duration, pos, facing: 'upright', size: radius,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: { tuck, tail, dip, nod,
        flick: u => (calm ? 0.04 : 0.19) * Math.exp(-(((u - land - 0.088) / 0.036) ** 2)) },
    });
    fx.shape(flitWing, {
      name: 'nearWing', dur: fx.duration,
      pos: u => { const p = pos(u); return [p[0], p[1], p[2] + wingGap * (0.4 + 0.85 * spread(u))]; },
      facing: [0.28, 0, 1], size: radius,
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { angle: sweep, spread, reach: wings, dip },
    });
    fx.sound('whoosh', { at: out * fx.duration, volume: 0.15, pitch: 1.78 });
    fx.sound('hit', { at: land * fx.duration, volume: 0.075, pitch: 1.93 });
    fx.signal('land', land * fx.duration);
  };
}

export default defineEffect({
  id: 'nature.perch-flit', category: 'nature', title: 'Small bird flitting between perches',
  use: 'Place midway between two twigs when a songbird darts from one to the other and settles on its feet.',
  find: {
    en: ['small bird flitting between perches', 'songbird flying from branch to branch', 'sparrow takes off and lands', 'finch wingbeats'],
    zh: ['小鸟在树枝间飞跃', '麻雀从一根树枝飞到另一根', '小鸟振翅起飞落枝'],
  },
  kind: 'figure', objects: ['perches'], events: ['level.complete'],
  timing: 'once', duration: 1.85, extent: 2.48, extentMax: 3.15, center: [0, 0.57],
  params: {
    gap: { default: 2.94, min: 2.24, max: 3.85, about: 'Horizontal distance between the two footholds.' },
    rise: { default: 0.36, min: -0.7, max: 0.86, about: 'Height of the destination relative to the first twig.' },
    arc: { default: 1.04, min: 0.55, max: 1.55, about: 'Extra height gained above the line between the twigs.' },
    size: { default: 0.95, min: 0.68, max: 1.18, about: 'Size of the bird relative to the twigs.' },
    beats: { default: 3, min: 2, max: 5, about: 'Number of wingbeats before the landing flare.' },
    wings: { default: 0.8, min: 0.58, max: 0.88, about: 'Reach of the extended flight feathers.' },
    tail: { default: 0.71, min: 0.55, max: 0.86, about: 'Length of the two trailing tail feathers.' },
    leaves: { default: 0.95, min: 0.58, max: 1.15, about: 'Size of the leaf pairs at each fork.' },
    flight: { default: 0.48, min: 0.36, max: 0.56, about: 'Fraction of the play spent in the air.' },
  },
  variants: {
    wren: { about: 'A tiny wren darts across a narrow gap with quick shallow strokes.', speed: 1.24,
      params: { size: 0.71, gap: 2.38, arc: 0.61, beats: 4, tail: 0.56, wings: 0.64 } },
    bluebird: { about: 'A blue bird with a warm breast sweeps up to a higher branch.', colors: ['#4cacdf', '#253b70', '#ff9948', '#fcf0d0'],
      params: { rise: 0.83, arc: 1.36, gap: 3.46, wings: 0.86, flight: 0.54 } },
    glide: { about: 'A long-tailed bird glides down to a lower, sparsely leafed twig.', speed: 0.84,
      params: { rise: -0.68, tail: 0.85, beats: 2, leaves: 0.62, wings: 0.88, flight: 0.56, arc: 0.7 } },
  },
  build: flightPlan(false), reduced: flightPlan(true),
});
