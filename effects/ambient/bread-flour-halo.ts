import { defineEffect, ease } from '../../core/index.ts';
import { scoredLoaf } from '../../shapes/bread-flour-halo.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));
const duration = 2.4;
type Knob = 'radius' | 'height' | 'ring' | 'count' | 'grain' | 'scatter' | 'fallTime' | 'scoring' | 'toast';

export default defineEffect({
  id: 'ambient.bread-flour-halo',
  title: 'Flour halo settling on bread',
  category: 'ambient',
  use: 'Play at the centre of a loaf when a baker sifts a ring of flour onto the scored crust.',
  find: {
    en: ['flour halo settles onto bread', 'dusting a loaf with flour', 'sifted flour falling in a ring', 'powder coating a sourdough crust', 'bread flour stencil'],
    zh: ['环形面粉落在面包上', '面包撒粉', '面粉轻落在面包表皮', '酸面包筛粉', '面包上撒一圈面粉'],
  },
  events: ['land'],
  timing: 'once', duration, extent: 1.88, extentMax: 2.6, center: [0, 0.62],
  kind: 'grains', objects: ['loaf'],
  params: {
    radius: { default: 1.8, min: 1.35, max: 2.2, about: 'Half-size of the loaf and its dusting area in units.' },
    height: { default: 1.48, min: 1.08, max: 1.88, about: 'Distance the flour falls from the sieve to the crown.' },
    ring: { default: 0.62, min: 0.43, max: 0.7, about: 'Radius of the flour stencil relative to the loaf size.' },
    count: { default: 210, min: 110, max: 310, about: 'Number of grains in the main ring of flour.' },
    grain: { default: 0.046, min: 0.033, max: 0.065, about: 'Typical radius of a flour clump before it settles.' },
    scatter: { default: 0.09, min: 0.045, max: 0.14, about: 'Radial spread of the sifted powder relative to the loaf size.' },
    fallTime: { default: 0.94, min: 0.64, max: 1.18, about: 'Seconds for the main band to reach the crust in normal gravity.' },
    scoring: { default: 1, min: 0.62, max: 1.36, about: 'Width of the three slashes opening up the crust.' },
    toast: { default: 1, min: 0.55, max: 1.45, about: 'Depth of browning around the shoulders and base.' },
  },
  variants: {
    rustic: {
      about: 'A broad white dusting settles over a dark, deeply scored country loaf.',
      colors: { gold: '#c3722d', secondary: '#582510', accent: '#ffdc98', core: '#fff9e8' },
      params: { scoring: 1.34, toast: 1.34, scatter: 0.14, count: 295, grain: 0.057 },
    },
    sugar: {
      about: 'A tight ring of fine icing sugar floats down onto a small sweet bun.',
      colors: { gold: '#eea067', secondary: '#a23f21', accent: '#ffeed5', core: '#fffdfa' },
      params: { ring: 0.44, fallTime: 1.17, height: 1.26, grain: 0.036, scatter: 0.05 }, scale: 0.75,
    },
    cocoa: {
      about: 'A quick sift of cocoa leaves a dark wreath around a pale milk loaf.',
      colors: { gold: '#ffcf86', secondary: '#b16631', accent: '#9c562c', core: '#50200e' },
      params: { ring: 0.69, height: 1.13, fallTime: 0.67, count: 255, toast: 0.65 }, speed: 1.14,
    },
    icing: {
      about: 'Large, slow flakes of white icing drift down in a wide scatter over a golden loaf.',
      colors: { gold: '#e6b475', secondary: '#9a6138', accent: '#cfe2ff', core: '#fbfdff' },
      params: { count: 125, grain: 0.065, ring: 0.58, scatter: 0.14, fallTime: 1.18, height: 1.82, toast: 0.72, scoring: 1.06 },
      speed: 0.8, glow: 1.25, particleSize: 1.2,
    },
  },
  build(fx) {
    const { radius, height, ring, count, grain, scatter, fallTime, scoring, toast } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const r = radius * k;
    const h = height * k * (fx.reduced ? 0.48 : 1);
    const phase = fx.rand.angle();
    const grainSize = grain * k / Math.sqrt(fx.look.chunk);
    const leave = (t: number) => 1 - smooth((t - 1.88) / 0.43);
    const grainSeed = fx.rand.range(1, 12);
    // Sculpt the loaf back across 7 tight upright slices with the crisp scored face at z=0.
    for (let slice = -6; slice <= 0; slice += 1) {
      const t = slice / 6;
      const sx = Math.sqrt(1 - 0.34 * t * t);
      const sy = Math.sqrt(1 - 0.44 * t * t);
      const z = slice * 0.07 * r;
      fx.shape(scoredLoaf, {
        name: 'loaf', facing: 'upright', dur: duration,
        pos: u => [0, 0, z * leave(u * duration)],
        size: [
          u => r * sx * ease.outCubic(Math.min(1, u / 0.09)) * leave(u * duration),
          u => r * sy * ease.outCubic(Math.min(1, u / 0.09)) * leave(u * duration),
        ],
        color: fx.recoloured('loaf') ? 'primary' : 'gold', color2: 'secondary', color3: fx.recoloured('loaf') ? 'accent' : 'core', glow: 0,
        p: { scoring: slice === 0 ? scoring : scoring * (1 - 0.14 * Math.abs(slice)), toast, grain: grainSeed },
      });
    }

    // Keep the depth of each sifted grain: the far edge stops higher on the dome than the near edge.
    for (const fine of [false, true]) {
      const n = Math.round(count * fx.intensity * (fine ? 0.6 : 1));
      const fall = fallTime * (fine ? 1.13 : 1);
      const accel = 2 * h / (fall * fall);
      const name = fine ? 'dust' : 'halo';
      const ownColor = fx.recoloured(name, true);
      const tinted = fx.recoloured(name);
      const shadeShare = tinted ? 0.32 : fine ? 0.16 : 0.055;
      fx.sim({
        name,
        init(rng) {
          return Array.from({ length: n }, (_, i) => {
            const angle = phase + i * 2.39996 + rng.range(-0.028, 0.028);
            const radial = ring + scatter * (rng.next() + rng.next() - 1) * (fine ? 1.65 : 0.87);
            const depth = radial * Math.sin(angle);
            const x = r * radial * Math.cos(angle);
            const start = h + r * (0.17 + depth * 0.34 + rng.range(-0.03, 0.03));
            return {
              x, y: start, depth, vx: rng.range(-1, 1) * scatter * r * (fine ? 0.64 : 0.19), vy: 0,
              size: grainSize * rng.range(0.66, 1.34) * (fine ? 0.58 : 1),
              delay: rng.range(0.03, fine ? 0.29 : 0.14), weight: rng.range(0.91, 1.13),
              shade: rng.next(), landed: -1,
            };
          });
        },
        step(grains, dt, t, rng, io) {
          const limit = Math.min(n, Math.round(n * io.density));
          for (let i = 0; i < limit; i++) {
            const g = grains[i]!;
            if (g.landed < 0 && t >= g.delay) {
              const prev = g.y;
              g.vx += io.wind * dt;
              g.vy -= accel * io.gravity * g.weight * dt;
              g.x += g.vx * dt;
              g.y += g.vy * dt;
              const x = g.x / r;
              const surface = r * (0.245 + 0.36 * g.depth - 0.37 * x * x - 0.12 * g.depth * g.depth);
              const overCrust = x * x + g.depth * g.depth < 0.76;
              if (io.floor && prev >= io.floor.y && g.y < io.floor.y && (!overCrust || io.floor.y >= surface)) {
                g.y = io.floor.y;
                g.vy *= -io.floor.bounce;
                g.vx *= 1 - io.floor.friction;
              } else if (g.y <= surface && prev >= surface && overCrust) {
                g.y = surface;
                g.landed = t;
              }
            }
          }
        },
        draw(grains, pen, t, io) {
          const limit = Math.min(n, Math.round(n * io.density));
          for (let i = 0; i < limit; i++) {
            const g = grains[i]!;
            const down = g.landed >= 0;
            const settle = down ? smooth((t - g.landed) / 0.14) : 0;
            const exit = down ? leave(t) : 1 - smooth((t - 1.53) / 0.3);
            // Strays disperse as they clear the lower crust instead of falling indefinitely.
            const stray = down ? 1 : smooth((g.y / r + 0.52) / 0.42);
            const size = g.size * exit * stray * smooth((t - g.delay) / 0.15) * (1 + 0.28 * settle);
            if (size > 0) {
              const body = ownColor ? 'primary' : tinted ? 'secondary' : 'core';
              pen.mark({
                x: g.x * (down ? exit : 1), y: g.y * (down ? exit : 1), size,
                sprite: fine ? 'mote' : 'disc', aspect: 1 + 0.45 * settle, rot: 0,
                color: g.shade < shadeShare ? 'accent' : body, glow: 0,
              });
            }
          }
        },
      });
    }
    fx.sound('whoosh', { at: 0.08, volume: 0.16 });
    fx.sound('hit', { at: fallTime + 0.09, volume: 0.065 });
  },
});
