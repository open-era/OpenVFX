import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { cairnGlaze } from '../../shapes/cairn-glaze.ts';

type Drop = { x: number; y: number; vx: number; vy: number; size: number; hit: number };

export default defineEffect({
  id: 'weather.cairn-glaze',
  title: 'Freezing rain on stacked rocks',
  category: 'weather',
  use: 'Place at the centre of a trail cairn as freezing rain seals each exposed ledge under glossy ice.',
  find: {
    en: ['freezing rain coating stacked rocks', 'glaze ice on stones', 'icy cairn', 'rain freezing on contact', 'icicles on a rock pile'],
    zh: ['冻雨覆盖石堆', '石头结冰', '雨凇', '岩石挂冰', '冻雨落地成冰'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.4, extent: 2.5, extentMax: 3.3,
  kind: 'sweep', objects: ['rocks'], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.7, max: 3.3, about: 'Half-width of the shower and stack in world units.' },
    height: { default: 1, min: 0.74, max: 1.16, about: 'Height of the stones above the foot of the pile.' },
    rain: { default: 66, min: 24, max: 125, about: 'Drops per second arriving above the cairn.' },
    streak: { default: 1, min: 0.6, max: 1.6, about: 'Length of each airborne streak.' },
    freeze: { default: 0.52, min: 0.27, max: 0.67, about: 'Fraction of the play it takes to build the coat.' },
    thickness: { default: 1, min: 0.48, max: 1.36, about: 'Depth of the ice on the shoulders of each rock.' },
    drips: { default: 0.94, min: 0.15, max: 1.48, about: 'Length of the hanging frozen rivulets.' },
  },
  variants: {
    rime: { about: 'A light drizzle leaves thin silver rims on low stones.',
      params: { rain: 29, height: 0.78, drips: 0.18, thickness: 0.52, streak: 0.7 }, colors: ['#b6e8ee', '#40567e', '#79b9d8'] },
    iceStorm: { about: 'Hard driving rain rapidly encases a tall stack in thick blue ice.',
      params: { height: 1.14, rain: 118, freeze: 0.3, thickness: 1.33, drips: 1.42, streak: 1.4 }, colors: ['#60dfff', '#254199', '#79b1ff'] },
    blackIce: { about: 'A slow shower grows long glassy teeth over a small stack of dark slate.',
      colors: ['#4667a8', '#1e2d59', '#9faafb'], speed: 0.8, params: { radius: 1.85, freeze: 0.62, rain: 38, drips: 1.4 } },
  },
  build(fx) {
    const { radius, height, rain, streak, freeze, thickness, drips } = fx.p as Record<
      'radius' | 'height' | 'rain' | 'streak' | 'freeze' | 'thickness' | 'drips', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const envelope = keys([0, 0], [0.04, 0.86], [0.08, 1], [0.81, 1], [0.89, 0.73], [0.97, 0]);
    const size = (u: number) => span * envelope(u);
    const flatIce = fx.look.solid > 0 && !fx.recoloured('glaze');
    const stones = [
      [0, -0.60, 0.78, 0.215], [-0.073, -0.278, 0.605, 0.182],
      [0.058, -0.014, 0.43, 0.14], [-0.026, 0.19, 0.26, 0.105],
    ].map((stone, i) => {
      const [cx, cy, w, h] = stone as [number, number, number, number];
      const x = cx + fx.rand.range(-0.035, 0.035);
      const y = (cy + 0.80) * height - 0.80;
      const lean = fx.rand.range(-0.17, 0.17);
      const grain = fx.rand.range(1, 27);
      const start = 0.095 + (3 - i) * 0.034;
      const cover = (u: number) => thickness * ease.out(clamp01((u - start) / freeze));
      // Each stone stands as a turned plate in space: yawed and leaning back a little, with the ice sheet
      // riding just proud of its face, so the pile reads in depth from any camera angle. Flat hosts ignore
      // the third coordinate and the facing and keep the original drawn pile unchanged.
      const yaw = -0.20 + 0.07 * ((i - 1.5) / 1.5) + 0.14 * Math.sin(grain);
      const pitch = 0.14 + 0.07 * Math.cos(grain * 1.7) + 0.03 * ((i - 1.5) / 1.5);
      const cosP = Math.cos(pitch);
      const facing: Vec3 = [Math.sin(yaw) * cosP, Math.sin(pitch), Math.cos(yaw) * cosP];
      const depth = 0.15 * Math.sin(grain * 2.3) + 0.08 * ((i - 1.5) / 1.5);
      const iceDepth = depth + 0.032;
      const geometry = {
        dur: fx.duration,
        size: [(u: number) => w * size(u) / 0.8, (u: number) => h * height * size(u) / 0.44] as const,
      };
      fx.shape(cairnGlaze, { ...geometry, name: 'rocks', facing,
        pos: (u: number): Vec3 => [x * size(u), y * size(u), depth * size(u)],
        color: 'secondary', color2: 'primary', color3: 'accent',
        glow: 0, p: { lean, grain, tint: fx.recoloured('rocks') ? 1 : 0.36 } });
      fx.shape(cairnGlaze, { ...geometry, name: 'glaze', facing,
        pos: (u: number): Vec3 => [x * size(u), y * size(u), iceDepth * size(u)],
        color: flatIce ? 'accent' : 'primary', color2: flatIce ? 'primary' : 'accent', color3: 'core',
        glow: 0, p: { ice: 1, lean, grain, cover, drip: drips, tint: fx.recoloured('glaze') ? 1 : 0.28,
          sweep: u => fx.reduced ? -0.4 : -1.52 + 3.5 * u + 0.09 * i } });
      return { x, y, w, h: h * height, lean, grain, cover };
    });

    // Collide with the highest ledge under each drop. The wet bead freezes in place there.
    fx.sim({
      name: 'rain',
      init: () => ({ drops: [] as Drop[], credit: 0 }),
      step(state, dt, t, rng, io) {
        const u = t / fx.duration;
        if (u < 0.67 && !io.stopped) state.credit += dt * rain * io.density * io.intensity;
        while (state.credit >= 1) {
          state.credit--;
          state.drops.push({ x: rng.range(-0.92, 0.78) * span, y: rng.range(0.72, 0.94) * span,
            vx: rng.range(0.27, 0.51) * span, vy: -1.7 * span * io.gravity, size: rng.range(0.012, 0.021) * span * (1 + 0.42 * fx.look.edge), hit: -1 });
        }
        for (let i = state.drops.length - 1; i >= 0; i--) {
          const d = state.drops[i]!;
          if (d.hit >= 0) {
            if (t - d.hit > 0.18) state.drops.splice(i, 1);
          } else {
            d.vx += io.wind * dt;
            d.vy -= 13 * span * io.gravity * dt;
            d.x += d.vx * dt;
            d.y += d.vy * dt;
            if (io.floor && d.y < io.floor.y && d.vy < 0) {
              d.y = io.floor.y;
              d.vy *= -io.floor.bounce;
              d.vx *= 1 - io.floor.friction;
            }
            const scale = size(u);
            if (scale > 0 && d.vy < 0) {
              for (let j = stones.length - 1; j >= 0 && d.hit < 0; j--) {
                const s = stones[j]!;
                const x = (d.x / scale - s.x) / s.w;
                if (Math.abs(x) <= 1) {
                  const arch = (1 - Math.abs(x) ** 2.6) ** 0.4;
                  const ledge = (s.y + s.h * (arch * (0.94 + 0.08 * Math.sin(x * 5 + s.grain)) + s.lean * x + 0.18 * s.cover(u))) * scale;
                  if (d.y <= ledge && d.y >= ledge + d.vy * dt - 0.04 * span) {
                    d.y = ledge;
                    d.hit = t;
                  }
                }
              }
            }
            if (Math.abs(d.x) > span || Math.abs(d.y) > span || u > 0.87) state.drops.splice(i, 1);
          }
        }
      },
      draw(state, pen, t) {
        for (const d of state.drops) {
          const k = clamp01((0.87 - t / fx.duration) * 12);
          if (d.hit < 0) {
            const trim = clamp01((span - Math.max(Math.abs(d.x), Math.abs(d.y))) / (0.15 * span));
            pen.mark({ sprite: 'spark', x: d.x, y: d.y, size: d.size * trim * k, aspect: 6.4 * streak,
              rot: Math.atan2(d.vy, d.vx), color: fx.look.solid > 0 && !fx.recoloured('rain') ? 'accent' : 'primary', glow: 0.25 });
          } else {
            const age = clamp01((t - d.hit) / 0.18);
            pen.mark({ sprite: 'diamond', x: d.x, y: d.y, size: d.size * 2.6 * (1 - age) * k,
              aspect: 1 + 2 * age, color: 'core', glow: 0.22 });
          }
        }
      },
    });
    fx.sound('rain', { volume: 0.22 + rain / 260 });
  },
});
