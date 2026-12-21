import { defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { sprinklerFilm } from '../../shapes/sprinkler-film.ts';

export default defineEffect({
  id: 'liquid.sprinkler-bubble', category: 'liquid', title: 'Pulsing sprinkler bubble',
  use: 'Place at a sprinkler outlet when its jets gather into a single water bubble that swells and contracts.',
  find: {
    en: ['sprinkler spray forms pulsing bubble', 'breathing water sphere', 'sprinkler bubble', 'bubbling fountain', 'pulsating water globe'],
    zh: ['洒水器喷出脉动水泡', '喷泉水球', '忽大忽小的水泡', '喷水泡泡'],
  },
  events: ['water.splash'], kind: 'spray', objects: [], elemental: true,
  timing: 'once', duration: 3.2, center: [0, 1.38], extent: 1.88, extentMax: 2.85,
  params: {
    radius: { default: 0.96, min: 0.64, max: 1.24, about: 'Radius of the bubble at full inflation.' },
    pulse: { default: 0.36, min: 0.14, max: 0.55, about: 'Fraction of the radius squeezed out between pressure peaks.' },
    beats: { default: 3, min: 2, max: 5, about: 'Number of pressure peaks, rounded to a whole beat.' },
    height: { default: 0.92, min: 0.6, max: 1.32, about: 'Height where the jets meet the base of the bubble.' },
    rim: { default: 0.082, min: 0.048, max: 0.14, about: 'Thickness of the water film relative to the bubble.' },
    spread: { default: 0.82, min: 0.48, max: 1.18, about: 'Width of the fan of curling water jets.' },
    flow: { default: 86, min: 36, max: 165, about: 'Number of stray droplets in the spray.' },
    jetWidth: { default: 0.057, min: 0.032, max: 0.092, about: 'Width of each stream feeding the bubble.' },
  },
  variants: {
    trickle: { about: 'A small, slow bubble on a narrow trickle of water.', speed: 0.8, params: { radius: 0.67, height: 0.66, spread: 0.5, flow: 40, beats: 2 } },
    geyser: { about: 'A tall fountain surges in rapid, deep pulses.', params: { height: 1.29, spread: 1.14, flow: 155, beats: 5, pulse: 0.5, jetWidth: 0.08 } },
    pearl: { about: 'A large opalescent bubble breathes gently over lavender spray.', colors: ['#83eee3', '#8268d9', '#ffbfe0'], params: { radius: 1.21, rim: 0.12, pulse: 0.19, beats: 2 } },
  },
  build(fx) {
    const { radius, pulse, beats, height, rim, spread, flow, jetWidth } = fx.p as Record<'radius' | 'pulse' | 'beats' | 'height' | 'rim' | 'spread' | 'flow' | 'jetWidth', number>;
    const calm = fx.reduced;
    const phase = TAU * fx.rand.next();
    const k = Math.sqrt(fx.intensity);
    const grow = (u: number) => ease.outCubic(Math.min(1, Math.max(0, (u - 0.085) / 0.16)));
    const drain = fall(0.82, ease.inOut);
    const settle = fall(0.78, ease.inOut);
    const pressure = (u: number) => 0.5 + 0.5 * Math.cos(TAU * (calm ? 1 : Math.round(beats)) * (u - 0.21) / 0.72);
    const size = (u: number) => radius * grow(u) * drain(Math.min(1, u / 0.94)) * (1 - pulse * (calm ? 0.25 : 1) * (1 - pressure(u)));
    const base = (u: number) => height * (0.93 + 0.07 * pressure(u)) * settle(Math.min(1, u / 0.94));
    const sway = (u: number) => size(u) * (calm ? 0.015 : 0.07) * Math.sin(phase + 2 * TAU * u);
    const open = keys([0, 0], [0.06, 1], [0.76, 1], [0.92, 0]);

    fx.shape(ring, {
      name: 'ripple', space: 'ground', size: [u => 0.85 * spread * open(u), u => 0.21 * spread * open(u)],
      color: 'secondary', color2: 'primary', p: { radius: u => 0.64 + 0.14 * pressure(u), width: 0.18, bloom: 0.32 },
    });
    // Aim each stream at a different point on the underside, even when the sphere contracts.
    for (let i = -2; i <= 2; i++) {
      const contact = i * 0.426;
      const arc = (0.82 + 0.3 * fx.rand.next()) * spread * i * 0.5;
      const offset = fx.rand.next() * TAU;
      fx.ribbon({
        name: 'jets', segments: 24, head: u => Math.min(1, u / 0.1),
        tail: keys([0, 0], [0.79, 0], [0.91, 1]), alpha: keys([0, 1], [0.84, 1], [0.91, 0]),
        path: (s, u) => {
          const r = size(u);
          const curl = 4 * s * (1 - s);
          const x = (sway(u) + r * contact) * s + arc * curl * (0.48 + 0.17 * pressure(u)) * open(u);
          const y = base(u) + r * (1 - Math.sqrt(1 - contact * contact));
          return [x, y * s + curl * Math.abs(arc) * 0.18 * open(u)];
        },
        width: u => jetWidth * (1.5 + 0.52 * fx.look.solid) * k * open(u) * (1 + (calm ? 0 : 0.25) * Math.sin(8 * TAU * u + offset)),
        taper: s => 0.46 + 0.68 * Math.sin(Math.PI * s),
        color: i % 2 ? ['accent', 'primary', 'core'] : ['secondary', 'accent', 'primary'], glow: 0.32,
      });
    }
    fx.field({
      name: 'spray', sprite: 'mote', from3d: { shape: 'cone', r: 0.105 * spread, h: 0.18 },
      dir: Math.PI / 2, tilt: 0, spread: 1.48 * spread,
      count: flow * fx.intensity, emit: 2.44, life: [0.32, 0.49], speed: [3.4, 5.1], gravity: 7.2,
      size: [0.045, 0.092], sizeOver: fall(0.52), color: ['core', 'primary', 'accent'], glow: 0.46,
    });
    fx.shape(sprinklerFilm, {
      name: 'bubble', pos: u => [sway(u), base(u) + size(u)], size: u => size(u) / 0.86,
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.24,
      p: { rim: rim * (1.2 + 0.43 * fx.look.solid), phase: u => phase + (calm ? 1 : 3) * TAU * u, flat: fx.look.solid > 0 ? 1 : 0 },
    });
    fx.sound('rain', { volume: 0.34, pitch: 1.3 });
  },
});
