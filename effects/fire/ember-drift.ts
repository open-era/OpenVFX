import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Params = 'count' | 'travel' | 'depth' | 'size' | 'bob' | 'wake' | 'reflection' | 'flame';

function floatCoals(fx: Fx<Params>, calm: boolean) {
  const p = fx.p;
  const count = Math.max(3, Math.round(p.count * Math.sqrt(fx.intensity)));
  const phase = fx.rand.next();
  const flat = fx.look.solid > 0;
  const alive = fade(0.14, 0.22);
  const close = { size: keys([0, 1], [0.24, 0.67], [0.72, 0]), alpha: keys([0, 1], [0.55, 1], [0.79, 0]) };
  const band = { head: 1, tail: 0, close, taper: (s: number) => Math.sin(Math.PI * s) ** 0.56 };

  for (let i = 0; i < count; ++i) {
    const offset = (phase + i / count) % 1;
    const lane = ((i * 0.381966 + 0.37) % 1 - 0.5) * 2;
    const angle = TAU * fx.rand.next();
    const breadth = 0.78 + 0.22 * fx.rand.next();
    const tongue = p.flame * (0.53 + 0.59 * fx.rand.next());
    const size = p.size * (0.88 + 0.45 * fx.rand.next()) * (1 - 0.18 * lane);
    const age = (u: number) => (u + offset) % 1;
    const wave = (u: number) => angle + TAU * u * (calm ? 1 : 3);
    const burn = (u: number) => calm ? 0.92 : alive(age(u));
    const heat = (u: number) => 1 + (calm ? 0.04 : 0.18) * (Math.sin(wave(u) * 2) + 0.55 * Math.sin(wave(u) * 3 + angle));
    // Each coal crosses its lane and goes out before it wraps upstream. Its mirror and wake share the waterline.
    const x = (u: number) => p.travel * breadth * (calm ? offset - 0.5 + 0.025 * Math.sin(wave(u)) : age(u) - 0.5);
    const y = (u: number) => p.depth * lane + p.bob * (calm ? 0.22 : 1) * Math.sin(wave(u));
    const r = (u: number) => size * burn(u);

    // The far bank of the ellipse is interrupted where it passes behind the coal.
    for (const near of [false, true]) {
      fx.ribbon({
        ...band, space: 'ground', name: 'ripples', segments: 7, color: near ? ['secondary', 'accent', 'secondary'] : ['accent', 'secondary'],
        path: (s, u): Vec3 => {
          const a = Math.PI * (0.06 + 0.93 * s);
          const span = p.wake * burn(u) * breadth * (1 + 0.13 * Math.sin(wave(u) + (near ? 0 : 1)));
          return [x(u) + span * (Math.cos(a) - 0.24), y(u) + (near ? -0.21 : 0.17) * span * Math.sin(a), 0.015];
        },
        width: u => (near ? 0.085 : 0.061) * burn(u), alpha: flat ? 1 : 0.88, glow: 0.28,
      });
    }

    // Short slices of reflected fire turn in opposite directions on successive wavelets.
    for (let j = 0; j < 3; ++j) {
      const depth = (j + 1) / 3;
      fx.ribbon({
        ...band, space: 'ground', segments: 3, name: 'reflection', color: j === 0 ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
        path: (s, u): Vec3 => {
          const bend = Math.sin(wave(u) + j * 2.6);
          return [x(u) + r(u) * ((s - 0.5) * (3.6 - 1.9 * depth + bend * 0.65) + 0.6 * depth * bend),
            y(u) - p.reflection * depth * burn(u) * (1 + 0.09 * bend) + 0.024 * burn(u) * Math.sin(5 * s + wave(u)),
            0.008];
        },
        close: { size: keys([0, 1], [0.23, 0.65], [0.55, 0]), alpha: keys([0, 1], [0.4, 1], [0.58, 0]) },
        width: u => r(u) * (0.71 - 0.32 * depth) * heat(u), alpha: flat ? 1 : 0.75, glow: 0.55,
      });
    }
    fx.ribbon({
      ...band, space: 'ground', name: 'coals', segments: 4, color: ['secondary', 'primary', 'secondary'], glow: 0.38,
      path: (s, u): Vec3 => [x(u) + (s - 0.5) * 2.5 * r(u), y(u) + r(u) * (0.41 + 0.24 * s * Math.sin(angle)), 0.06 * r(u)],
      width: u => 1.16 * r(u),
    });
    for (const heart of [false, true]) {
      fx.ribbon({
        ...band, space: 'ground', name: 'flames', segments: heart ? 4 : 6, color: heart ? ['primary', 'core', 'core'] : ['primary', 'primary', 'accent'],
        close: { size: keys([0, 1], [0.2, 0.65], [0.45, 0]), alpha: keys([0, 1], [0.29, 1], [0.48, 0]) },
        glow: heart ? 0.95 : 0.66,
        path: (s, u): Vec3 => {
          const t = heart ? s * 0.57 : s;
          return [x(u) + r(u) * t * (0.49 * Math.sin(wave(u) + 4 * t) - 0.72 * t),
            y(u) + r(u) * (0.21 + tongue * t * heat(u)),
            r(u) * (0.08 + tongue * t * heat(u) * 1.45)];
        },
        width: u => r(u) * (heart ? 0.79 : 1.42), taper: s => Math.sin(Math.PI * s) ** 0.54 * (1.43 - 1.22 * s),
      });
    }
  }
  fx.sound('rain', { loop: true, pitch: 0.75, volume: 0.13 });
}

export default defineEffect({
  id: 'fire.ember-drift',
  title: 'Burning embers drifting on water',
  category: 'fire',
  use: 'Centre on a stretch of river below a fire to float smouldering coals downstream with ripples and broken reflections.',
  find: {
    en: ['burning embers drifting on water', 'floating hot coals', 'fire reflected in ripples', 'cinders on a river', 'smouldering flotsam'],
    zh: ['水面漂浮的余烬', '随水流漂动的炭火', '河面上的火光倒影', '漂浮的火星'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 5, release: 0.85,
  extent: 3.1, extentMax: 4.1, elemental: true,
  kind: 'motes', objects: [],
  params: {
    count: { default: 8, min: 4, max: 12, about: 'Number of burning fragments crossing the water.' },
    travel: { default: 4.9, min: 2.8, max: 6.2, about: 'Distance the current carries a coal in one cycle.' },
    depth: { default: 1.72, min: 0.85, max: 2.15, about: 'Spread of the floating coals across the river.' },
    size: { default: 0.17, min: 0.12, max: 0.24, about: 'Radius of a typical glowing coal.' },
    bob: { default: 0.115, min: 0.025, max: 0.23, about: 'Height of the swell under each fragment.' },
    wake: { default: 0.64, min: 0.39, max: 0.94, about: 'Radius of the broken oval ripples.' },
    reflection: { default: 0.56, min: 0.35, max: 0.87, about: 'Length of the shimmering reflection below a coal.' },
    flame: { default: 2.5, min: 1.4, max: 3.6, about: 'Height of each flame in coal radii.' },
  },
  variants: {
    wildfire: { about: 'A fast current sweeps a dense shower of orange cinders away from a forest fire.',
      colors: ['#ff7025', '#b52d17', '#ffbc39', '#fff4b1'], speed: 1.43, params: { count: 12, size: 0.14, flame: 3.4, bob: 0.2 } },
    stillPond: { about: 'A few heavy embers cast long reflections on nearly still water.',
      speed: 0.54, params: { count: 5, travel: 3.3, size: 0.225, bob: 0.035, reflection: 0.84, wake: 0.86 } },
    ghostRiver: { about: 'Cold blue flames travel in a narrow band over a haunted stream.',
      colors: ['#38d5ff', '#4349ba', '#76ffe1', '#f2ffff'], params: { depth: 0.88, wake: 0.43, flame: 3.6, reflection: 0.38 } },
    glowingLeaf: { about: 'Green-gold glowing leaves bob gently on wide ripples in slow, still water.',
      colors: ['#7fe36b', '#1e7a3e', '#f2ff7c', '#fffde8'], speed: 0.4, glow: 2,
      params: { count: 4, travel: 2.8, depth: 1.3, size: 0.24, bob: 0.23, wake: 0.94, reflection: 0.58, flame: 1.4 },
      parts: { flames: { off: true } } },
    pebbleDrift: { about: 'Small grey pebbles ride downstream on wide travelling rings, with no flame or fire glow.',
      colors: ['#a3a29b', '#3c6a80', '#c9dde2', '#eef6f8'], speed: 0.72, glow: 0.8,
      params: { count: 6, travel: 4.5, size: 0.21, bob: 0.025, wake: 0.94, reflection: 0.35, flame: 1.4 },
      parts: { flames: { off: true }, reflection: { off: true } } },
  },
  build(fx) { floatCoals(fx, false); },
  reduced(fx) { floatCoals(fx, true); },
});
