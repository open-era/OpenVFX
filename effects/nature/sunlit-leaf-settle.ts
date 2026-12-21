import { defineEffect, fade } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { clearingRays } from '../../shapes/sunlit-leaf-settle.ts';

const duration = 3.4;
function smooth(x: number) {
  const a = Math.min(1, Math.max(0, x));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'nature.sunlit-leaf-settle', category: 'nature', title: 'Sunlight returns over settling leaves',
  use: 'Place at ground level where a gust dies away and sunshine breaks through the canopy onto the fallen leaves.',
  find: {
    en: ['sunlight returns over settling leaves', 'sunbeams after a gust', 'windblown leaves flutter to rest', 'sun breaks through the canopy', 'forest clearing after a storm'],
    zh: ['阳光重照飘落的树叶', '风停叶落', '阳光穿透树冠', '雨后林间光束'],
  },
  events: ['spawn'], timing: 'once', duration, center: [0, 1.35], extent: 2.25, extentMax: 2.85,
  kind: 'lightcast', objects: [],
  params: {
    count: { default: 15, min: 7, max: 24, about: 'Number of leaves in the last gust.' },
    leafSize: { default: 0.17, min: 0.115, max: 0.215, about: 'Half-width of an open leaf.' },
    spread: { default: 1.36, min: 0.8, max: 1.8, about: 'Half-width of the scattering of leaves.' },
    gust: { default: 1.3, min: 0.35, max: 2.1, about: 'Initial sideways speed and strength of the rolling air.' },
    fall: { default: 4.6, min: 3.5, max: 7, about: 'Downward acceleration before air resistance.' },
    lean: { default: 0.48, min: 0.16, max: 0.72, about: 'Slant of the shafts from the canopy to the ground.' },
    clearing: { default: 0.42, min: 0.3, max: 0.56, about: 'Fraction of the play when the sunlight is halfway back.' },
    pool: { default: 1.48, min: 0.9, max: 1.95, about: 'Radius of the patch of sunlight on the ground.' },
  },
  variants: {
    lastLight: { about: 'A few large copper leaves drift through long sunset rays.', colors: ['#e3762f', '#aa3923', '#ffc154', '#ffefbe'], params: { count: 8, leafSize: 0.18, lean: 0.71, clearing: 0.55 } },
    spring: { about: 'A quick shower of little green leaves lands in a broad clearing.', colors: ['#90dc52', '#32864e', '#ffe567', '#fffae1'], params: { count: 23, leafSize: 0.12, pool: 1.88, fall: 6.6, clearing: 0.38 } },
    stillAir: { about: 'Leaves float almost straight down in a narrow shaft of light.', speed: 0.78, params: { gust: 0.36, spread: 0.84, pool: 0.94, lean: 0.18, fall: 3.7 } },
  },
  build(fx) {
    const { count, leafSize, spread, gust, fall, lean, clearing, pool } = fx.p as Record<'count' | 'leafSize' | 'spread' | 'gust' | 'fall' | 'lean' | 'clearing' | 'pool', number>;
    const k = Math.sqrt(fx.intensity), calm = fx.reduced, flat = fx.look.solid > 0;
    const phase = fx.rand.angle(), breeze = gust * (calm ? 0.18 : 1);
    const open = (u: number) => smooth((u - clearing + 0.235) / 0.47) * smooth((0.97 - u) / 0.18);
    const sun = fx.recoloured('rays') ? 'accent' : 'gold';
    fx.shape(clearingRays, {
      name: 'rays', pos: [0, 1.54], size: [1.93, 1.64], dur: duration,
      color: sun, color2: 'core', color3: 'core', glow: 0.87,
      alpha: u => open(u) > 0 ? 1 : 0,
      p: { lean, open, drift: u => (calm ? 0 : 0.03) * Math.sin(phase + 4 * u) },
    });
    const ground = fx.recoloured('sunspots') ? 'accent' : 'gold';
    for (let i = 0; i < 8; i++) {
      const x = i === 0 ? 0.1 : fx.rand.range(-0.88, 0.88);
      const z = i === 0 ? 0 : fx.rand.range(-0.48, 0.48);
      const r = pool * (i ? fx.rand.range(0.1, 0.31) : 0.83);
      const grow = (u: number) => r * smooth((open(u) - 0.035 * i) / (1 - 0.035 * i));
      fx.shape(disc, {
        name: 'sunspots', space: 'ground', dur: duration, pos: [x * pool, z * pool * 0.55],
        size: [grow, u => grow(u) * (i ? 0.47 : 0.32)], rot: 0.08,
        color: i ? ground : 'secondary', color2: i ? 'core' : ground, glow: 0.8,
        alpha: flat ? 1 : i ? 0.54 : 0.48, p: { hole: -0.1, radius: 0.68, bloom: 0.32 },
      });
    }
    fx.light({ name: 'sunspots', pos: [0, 0.54], radius: pool * 1.35, color: ground, dur: duration, intensity: u => 1.4 * open(u) * k });

    // Each leaf slips back and forth across the current. Its roll stops at contact, not on a timer.
    const total = Math.max(1, Math.round(count * k));
    const seeds = Array.from({ length: total }, (_, i) => {
      const depth = fx.rand.range(-0.42, 0.42);
      return {
        x: spread * (2 * ((0.618 * i + 0.27) % 1) - 1) - 0.37 * breeze,
        y: fx.rand.range(0.85, 2.92) * (calm ? 0.38 : 1), z: depth,
        vx: breeze * fx.rand.range(0.65, 1.32), vy: fx.rand.range(-0.25, 0.4), vz: fx.rand.range(-0.28, 0.28),
        phase: fx.rand.angle(), rate: fx.rand.range(4.5, 7.6), drag: fx.rand.range(1.6, 2.4),
        tilt: fx.rand.range(-0.29, 0.29) + (i % 2 ? Math.PI : 0), size: leafSize * fx.rand.range(0.72, 1.23),
        rest: 0, color: (['secondary', 'primary', 'accent', 'primary'] as const)[i % 4]!,
      };
    });
    fx.sim({
      name: 'leaves', init: () => seeds.map(seed => ({ ...seed })),
      step(leaves, dt, t, _rng, io) {
        const floor = io.floor?.y ?? 0;
        for (const leaf of leaves) {
          const wave = Math.sin(leaf.phase + leaf.rate * t);
          const loose = 1 - leaf.rest;
          leaf.vx += dt * (io.wind + 3.4 * breeze * loose * wave - (leaf.drag + 10 * leaf.rest) * leaf.vx);
          leaf.vy += dt * (-fall * io.gravity - leaf.drag * leaf.vy);
          leaf.vz += dt * (0.82 * breeze * Math.cos(leaf.phase + leaf.rate * t) * loose - (2 + 8 * leaf.rest) * leaf.vz);
          leaf.x += leaf.vx * dt;
          leaf.y += leaf.vy * dt;
          leaf.z += leaf.vz * dt;
          if (leaf.y <= floor && leaf.vy < 0) {
            leaf.y = floor;
            leaf.vy *= -(io.floor?.bounce ?? 0.12);
            leaf.vx *= 1 - (io.floor?.friction ?? 0.38);
            leaf.rest = Math.min(1, leaf.rest + 0.24);
          }
        }
      },
      draw(leaves, pen, t, io) {
        const u = t / duration, lit = open(u);
        for (let i = 0; i < Math.round(total * io.density); i++) {
          const leaf = leaves[i]!;
          const flutter = (1 - leaf.rest) * (calm ? 0.2 : 1);
          const wave = leaf.phase + t * leaf.rate;
          const angle = leaf.tilt + flutter * (0.77 * Math.sin(wave) + 0.32 * Math.cos(wave * 0.57));
          const size = leaf.size * smooth(u / 0.09) * smooth((0.95 - u - 0.018 * Math.sin(leaf.phase)) / 0.15);
          if (size >= 0.004) {
            const fold = (flat ? 1.12 : 1.34) * (1 - 0.35 * flutter * Math.abs(Math.cos(wave)));
            const mark = { x: leaf.x, y: leaf.y + size * (0.57 + 0.55 * leaf.z), z: 0.05 * leaf.z, rot: angle, alpha: 1, glow: 0, rand: i / total };
            pen.mark({ ...mark, sprite: 'petal', size: size * fold, aspect: 1.71 / fold, color: leaf.color });
            const stem = size * 1.63;
            pen.mark({ ...mark, x: mark.x - stem * Math.cos(angle), y: mark.y - stem * Math.sin(angle),
              sprite: 'streak', size: 0.082 * size, aspect: 5, color: 'secondary' });
            const ridge = size * fold * 0.29;
            pen.mark({ ...mark, x: mark.x - ridge * Math.sin(angle), y: mark.y + ridge * Math.cos(angle),
              sprite: 'petal', size: size * fold * 0.64, aspect: 2.42 / fold, color: i % 3 ? 'secondary' : 'primary' });
            pen.mark({ ...mark, sprite: 'streak', size: size * 0.09, aspect: 17, color: 'core', alpha: 0.6 + 0.4 * lit, glow: lit * 0.58 });
          }
        }
      },
    });
    fx.field({
      name: 'pollen', sprite: 'mote', from3d: { shape: 'box', at: [0, 1.26, 0], w: 1.88, h: 2.24, d: 0.055 },
      at: duration * (clearing - 0.16), emit: 0.46, count: 24 * fx.intensity, life: [0.56, 1.13],
      size: [0.024, 0.055], speed: [0.04, 0.16], gravity: -0.14, drag: 1.3, flow: { strength: 0.13, z: 0.12 },
      color: ['accent', 'core', 'primary'], alphaOver: fade(0.32, 0.44), glow: 0.85,
    });
    fx.sound('whoosh', { volume: 0.24, pitch: 0.77 });
    fx.sound('shimmer', { at: duration * (clearing - 0.09), volume: 0.2 });
  },
});
