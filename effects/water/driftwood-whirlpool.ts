import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import { snappedBoard, undertow } from '../../shapes/driftwood-whirlpool.ts';

export default defineEffect({
  id: 'water.driftwood-whirlpool',
  title: 'Broken wood spinning in a whirlpool',
  category: 'water',
  use: 'Place at the centre of a river hazard to draw broken planks from a wreck into the current.',
  find: {
    en: ['broken wood spinning in whirlpool', 'driftwood vortex', 'splintered planks circling a drain', 'shipwreck debris in swirling water', 'maelstrom'],
    zh: ['漩涡中的碎木', '漂流木打转', '木板卷入水涡', '沉船残骸'],
  },
  events: ['absorb'],
  timing: 'loop', duration: 4, release: 0.64,
  extent: 2.6, extentMax: 3.65,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.45, max: 3.4, about: 'Outer radius of the current and its foam in units.' },
    count: { default: 7, min: 3, max: 10, about: 'Number of broken boards carried by the whirlpool.' },
    length: { default: 0.265, min: 0.19, max: 0.32, about: 'Half length of the longest plank relative to the current radius.' },
    spin: { default: 1.55, min: 0.75, max: 2.4, about: 'Turns a plank makes from the rim to the eye.' },
    curl: { default: 5.2, min: 3.3, max: 7, about: 'Twist of the foaming arms in radians.' },
    eye: { default: 0.16, min: 0.08, max: 0.26, about: 'Radius of the dark throat as a fraction of the pool.' },
    foam: { default: 0.037, min: 0.018, max: 0.066, about: 'Thickness of the breaking crests relative to the current radius.' },
  },
  variants: {
    shipwreck: { about: 'Heavy beams churn in deep water around a wide eye.', params: { count: 5, length: 0.275, eye: 0.24, foam: 0.06 },
      colors: ['#27899c', '#123858', '#80dcd9', '#e6fcff'], parts: { timber: { colors: ['#cc7739', '#542918', '#ffcf83'] } } },
    millrace: { about: 'A narrow, fast mill race takes a scattering of small wood chips.', speed: 1.35, params: { radius: 1.7, length: 0.19, count: 10, spin: 2.2, curl: 6.6 } },
    backwater: { about: 'A slow eddy carries a few boards through thin streaks of foam.', speed: 0.68, params: { count: 3, curl: 3.5, foam: 0.021, spin: 0.9, eye: 0.1 } },
    sinkhole: { about: 'Small pale wood chips circle a wide dark throat and drop into its hole.', speed: 0.9,
      params: { radius: 2.1, count: 10, length: 0.21, spin: 0.95, curl: 4.4, eye: 0.26, foam: 0.022 },
      colors: ['#155272', '#04182a', '#71b6d2', '#e2f8ff'], parts: { timber: { colors: ['#e8b87c', '#8a5527', '#fff0c8'] } } },
  },
  build(fx) {
    const { radius, count, length, spin, curl, eye, foam } = fx.p as Record<'radius' | 'count' | 'length' | 'spin' | 'curl' | 'eye' | 'foam', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const seed = fx.rand.angle();
    const calm = fx.reduced;
    const phase = (u: number) => seed + (calm ? 0.06 * Math.sin(TAU*u) : TAU*u);
    const close = { size: keys([0, 1], [0.22, 0.93], [0.84, 0]) };
    fx.shape(undertow, {
      name: 'current', space: 'ground', size: R, close,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { phase, curl, eye },
    });

    // Each crest runs part of the way along a spiral, leaving gaps of exposed deep water.
    for (let i = 0; i < 12; i++) {
      const outer = i % 2 === 0;
      const start = (outer ? 0.94 : 0.57) - 0.12 * fx.rand.next();
      const span = (outer ? 0.35 : 0.24) * (0.6 + fx.rand.next());
      const offset = TAU * (i % 3) / 3 + 0.48 * Math.floor(i / 3) + fx.rand.next() * 0.24;
      const weight = foam * R * (0.85 + 0.96 * fx.rand.next());
      fx.ribbon({
        name: 'foam', space: 'ground', segments: 24,
        close: { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.16, 0.95], [0.36, 0]) },
        color: ['primary', 'core', 'core', 'accent'], width: weight, glow: 0.16,
        taper: s => Math.sin(Math.PI*s) * (1.05 + 0.23 * Math.sin(19*s + offset)),
        path(s, u) {
          const r = start - span*s + 0.012*Math.sin(12*s + offset + phase(u));
          const a = curl*r + offset - phase(u);
          return [R*r*Math.cos(a), R*r*Math.sin(a)];
        },
      });
    }

    const boards = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const surface = fade(0.09, 0.23);
    const spacing = Math.min(1, Math.sqrt(7 / boards));
    for (let i = 0; i < boards; i++) {
      const entry = (i + 0.35) / boards;
      const initial = seed + TAU * (i * 0.618 + entry * spin) + fx.rand.next() * 0.35;
      const reach = 0.64 + 0.12 * fx.rand.next();
      const half = R * length * spacing * (0.77 + 0.23 * fx.rand.next());
      const thickness = 0.32 + 0.14 * fx.rand.next();
      const tumble = 0.5 + 1.3 * fx.rand.next();
      const age = (u: number) => calm ? 0.1 + 0.68*entry : (u + entry) % 1;
      const angle = (v: number) => initial - TAU * spin * (0.62*v + 0.38*v*v);
      const size = (u: number) => half * ease.out(surface(age(u))) * (1 - 0.32 * age(u));
      fx.shape(snappedBoard, {
        name: 'timber', space: 'ground', close: { size: keys([0, 1], [0.43, 0]) },
        pos(u) {
          const v = age(u);
          const r = R * (reach * (1-v*v) + eye*0.32*v*v);
          return [r*Math.cos(angle(v)), r*Math.sin(angle(v))];
        },
        size: [size, u => thickness*size(u)],
        rot: u => angle(age(u)) + Math.PI*0.5 - TAU*tumble*age(u),
        color: fx.recoloured('timber') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
        p: { knot: fx.rand.next()*0.7 - 0.35, split: 0.26 + 0.19*fx.rand.next() },
      });
    }
    fx.sound('water', { loop: true, volume: 0.54, pitch: 0.82 });
    fx.sound('bubble', { when: 'stop', volume: 0.35, pitch: 0.78 });
  },
});
