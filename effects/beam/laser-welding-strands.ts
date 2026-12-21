import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'beam.laser-welding-strands',
  title: 'Laser welding strands',
  category: 'beam',
  use: 'Place at the centre of a joint to fuse it from below to above with a bundle of laser filaments arriving from the left.',
  find: {
    en: ['purple laser welding strands', 'laser weld', 'converging laser filaments', 'welding torch sparks', 'fusion seam', 'repair beam bundle'],
    zh: ['紫色激光焊接光丝', '激光焊接', '多束激光汇聚', '焊花飞溅', '熔接焊缝', '修复光束'],
  },
  events: ['attack.shoot'],
  timing: 'once',
  duration: 1.18,
  center: [-1.65, 0],
  extent: 3.25,
  extentMax: 4.25,
  kind: 'pathpulse',
  objects: [],
  elemental: true,
  params: {
    strands: { default: 5, min: 3, max: 7, about: 'Number of separate laser filaments meeting at the weld.' },
    reach: { default: 4.6, min: 3, max: 5.65, about: 'Distance from the row of laser tips to the joint.' },
    spread: { default: 0.88, min: 0.48, max: 1.55, about: 'Half the height of the open end of the bundle.' },
    width: { default: 0.085, min: 0.055, max: 0.14, about: 'Thickness of each filament before it comes into focus.' },
    seam: { default: 1.55, min: 0.8, max: 2.5, about: 'Length of the seam left by the moving weld pool.' },
    travel: { default: 0.67, min: 0.42, max: 0.78, about: 'Seconds the hot spot takes to traverse the seam.' },
    pool: { default: 0.24, min: 0.15, max: 0.35, about: 'Radius of the molten spot and its corona.' },
    sparks: { default: 62, min: 24, max: 96, about: 'Number of hot metal streaks thrown off over the pass.' },
  },
  variants: {
    purple: { about: 'Violet strands with lilac tips and a pink arc for a plasma weld.',
      colors: ['#a343ff', '#6024d9', '#ed8bff', '#fff0ff'], params: { strands: 6, spread: 1.15, pool: 0.29 } },
    tack: { about: 'Three fine blue rays make a quick spot weld with little spatter.',
      colors: ['#39ceff', '#225cf8', '#9dfbff'], params: { strands: 3, spread: 0.5, seam: 0.8, travel: 0.43, sparks: 24, pool: 0.16 } },
    foundry: { about: 'A broad copper fan showers sparks along a long, heavy weld.',
      colors: ['#ff982c', '#cd3519', '#ffe870'], params: { strands: 7, spread: 1.45, width: 0.12, sparks: 80, pool: 0.33, seam: 2.3, travel: 0.77 } },
  },
  build(fx) {
    const { strands, reach, spread, width, seam, travel, pool, sparks } = fx.p as Record<
      'strands' | 'reach' | 'spread' | 'width' | 'seam' | 'travel' | 'pool' | 'sparks', number>;
    const k = Math.sqrt(fx.intensity);
    const soft = fx.look.edge > 0.2;
    const count = Math.round(strands);
    const radius = pool * k;
    const start = 0.075;
    const run = start + travel + 0.09;
    const along = (t: number) => Math.min(1, Math.max(0, (t - start) / travel));
    const joint = (t: number): Vec2 => [0, seam * (along(t) - 0.5)];
    const focus = (u: number) => joint(u * run);
    const power = keys([0, 0], [start / run, 1], [1 - 0.09 / run, 1], [1, 0]);

    const zSign = fx.rand.sign();
    const zTwist = fx.rand.range(-0.18, 0.18);
    const phase = fx.rand.angle();

    // A thin continuous joint remains between the beads as their edges cool.
    const linger = Math.min(0.45, travel * 0.7);
    const cool = travel + 0.28;
    fx.ribbon({
      name: 'seam', at: start, dur: cool, segments: 10,
      path: (s): Vec3 => [0, seam * (s - 0.5), 0], head: u => Math.min(1, u * cool / travel),
      tail: u => Math.max(0, (u * cool - 0.28 - linger) / (travel - linger)), taper: s => 0.6 + 0.4 * s,
      width: u => radius * 0.94 * Math.min(1, (1 - u) * cool / 0.22),
      color: ['secondary', 'primary', 'accent'], glow: 0.32,
    });
    // Scallops in the molten edge mark each deposit without a separate draw per bead.
    const steps = Math.ceil(seam / (pool * 0.9));
    fx.ribbon({
      name: 'seam', at: start, dur: cool, segments: steps * 8,
      path: (s): Vec3 => [0, seam * (s - 0.5), 0.04 * radius * (0.6 + 0.4 * Math.cos(TAU * steps * s))], head: u => Math.min(1, u * cool / travel),
      tail: u => Math.max(0, (u * cool - 0.28 - linger) / (travel - linger)),
      taper: s => (0.7 + 0.3 * s) * (0.78 + 0.22 * Math.cos(TAU * steps * s)),
      width: u => radius * 1.7 * Math.min(1, (1 - u) * cool / 0.24),
      color: ['secondary', 'primary', 'accent'], glow: 0.48,
    });

    for (let i = 0; i < count; i++) {
      const lane = 2 * i / (count - 1) - 1;
      const y = lane * spread;
      const z0 = (zSign * (i % 2 === 0 ? -1 : 1) * (0.45 + 0.45 * Math.cos(lane * Math.PI * 0.5)) + zTwist * lane) * spread;
      const path = (s: number, u: number): Vec3 => {
        const arc = Math.sin(Math.PI * s);
        const bend = arc * (0.23 * y + 0.045 * Math.sin(TAU * (s - u) + i + phase * 0.25));
        const bendZ = arc * (0.23 * z0 + 0.06 * Math.cos(TAU * (s - u) + i + phase));
        return [reach * (s - 1), y * (1 - s) + s * focus(u)[1] + bend, z0 * (1 - s) + bendZ];
      };
      const w = width * k * (soft ? 1 : 1.18);
      const taper = (s: number) => 1 - 0.38 * s;
      const head = (u: number) => Math.min(1, u * run / start);
      const tail = (u: number) => Math.max(0, 1 - (1 - u) * run / 0.09);
      fx.ribbon({
        name: 'strands', dur: run, path, head, tail, taper, segments: 24,
        width: u => w * 1.65 * power(u), color: ['secondary', 'primary', 'accent'], glow: 0.45,
      });
      fx.ribbon({
        name: 'filaments', dur: run, path, head, tail, taper, segments: 24,
        width: u => w * 0.62 * power(u), color: ['accent', 'core', 'primary'], glow: 0.95,
      });
    }

    // Short bursts sample the travelling pool at emission, then fly free of the joint.
    const packets = 9;
    for (let i = 0; i < packets; i++) {
      const at = start + travel * i / packets;
      fx.sprites({
        name: 'spatter', at, emit: travel / packets, count: sparks * fx.intensity / packets,
        from: { shape: 'point', at: joint(at) }, sprite: 'spark', life: [0.12, 0.28],
        dir: 0.33, spread: 3.4, speed: [4.5, 8.2], drag: 3.4, gravity: 13,
        size: [0.056 * k, 0.098 * k], aspect: [2.2, 4.2], sizeOver: u => 1 - u ** 3,
        depthOffset: p => (p.r[2] - 0.5) * 2 * (0.55 + 0.9 * p.r[3]) * (1 - (1 - p.u) * (1 - p.u)),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.85,
      });
    }
    const ignite = keys([0, 0], [start / run * 0.84, 0], [start / run, 1], [1, 1]);
    const heat = (u: number) => radius * ignite(u) * power(u) * (1 + 0.09 * Math.sin(TAU * u * 2));
    if (soft) fx.shape(glow, {
      name: 'pool', at: start, dur: run - start, pos: (u): Vec3 => { const p = joint(start + (run - start) * u); return [p[0], p[1], 0]; },
      size: u => 4 * heat((start + (run - start) * u) / run), color: 'primary', color2: 'accent', glow: 0.9,
    });
    fx.shape(burst, {
      name: 'arc', dur: run, pos: (u): Vec3 => { const p = focus(u); return [p[0], p[1], 0.03 * radius]; }, size: u => heat(u) * 2.55, rot: u => 0.42 * u,
      color: 'accent', color2: 'core', p: { spikes: 9, inner: 0.24, sharp: 2.8, jitter: 0.4 }, glow: 0.88,
    });
    fx.shape(disc, {
      name: 'pool', dur: run, pos: (u): Vec3 => { const p = focus(u); return [p[0], p[1], 0.015 * radius]; }, size: u => 1.55 * heat(u), color: 'primary', color2: 'core',
      p: { hole: -0.1, radius: 0.58 }, glow: 0.8,
    });
    fx.sound('zap', { at: start, volume: 0.55, pitch: 1.25 });
    fx.sound('hit', { at: start + travel, volume: 0.24, pitch: 1.45 });
  },
});
