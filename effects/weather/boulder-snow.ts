import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { SNOW_BOULDER_FOOT, snowBoulder, snowBoulderCrest, snowBoulderDepth, snowBoulderSolid } from '../../shapes/snow-boulder.ts';

// Height in the rock's local coordinates; the outer planes form its two steep shoulders.
function profile(x: number): number {
  return Math.min(0.77 + 0.16*x, 0.72 - 0.32*x, 1.65 + 2.12*x, 1.33 - 1.49*x);
}

type Controls = 'radius' | 'height' | 'count' | 'size' | 'sway' | 'fall' | 'spread' | 'depth';

export default defineEffect({
  id: 'weather.boulder-snow',
  title: 'Snow settling on a boulder',
  category: 'weather',
  use: 'Place at the foot of a boulder as a flurry of white particles settles into a soft cap on the stone.',
  find: {
    en: ['white particles settling on boulder', 'snow collecting on rock', 'snowflakes landing on stone', 'dusting of snow', 'snow capped boulder'],
    zh: ['白色粒子落在巨石上', '岩石积雪', '雪花飘落', '石头上的雪', '薄雪覆盖岩石'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: 3.6,
  center: [0, 1.5],
  extent: 1.74,
  extentMax: 2.18,
  kind: 'grains',
  objects: ['boulder'],
  params: {
    radius: { default: 1.29, min: 0.93, max: 1.58, about: 'Half-width of the stone and its landing surface.' },
    height: { default: 0.71, min: 0.5, max: 0.91, about: 'Half-height of the rock above its foot.' },
    count: { default: 88, min: 36, max: 135, about: 'Number of snow grains in the flurry.' },
    size: { default: 0.061, min: 0.044, max: 0.083, about: 'Radius of the larger flakes before they flatten.' },
    sway: { default: 0.12, min: 0.02, max: 0.26, about: 'Sideways drift as each flake tumbles.' },
    fall: { default: 1, min: 0.74, max: 1.45, about: 'How quickly flakes descend onto the rock.' },
    spread: { default: 0.76, min: 0.44, max: 0.91, about: 'Share of the width receiving fresh snow.' },
    depth: { default: 0.17, min: 0.055, max: 0.29, about: 'How deep the powder piles up on the crown.' },
  },
  variants: {
    powder: { about: 'Fine dry snow dusts a broad flat slab in a light breeze.', params: { count: 128, size: 0.045, height: 0.53, depth: 0.09, sway: 0.21 } },
    clumps: { about: 'Large soft clumps drop quickly onto a tall narrow stone.', params: { radius: 1, height: 0.89, count: 55, size: 0.082, fall: 1.36, depth: 0.27 } },
    firstSnow: { about: 'A handful of slow flakes settles near the middle of the rock.', speed: 0.8, params: { spread: 0.49, count: 38, fall: 0.81, sway: 0.06, depth: 0.06 } },
    redPile: {
      about: 'Many white flakes pile in deep soft layers across a wide red slab.',
      params: { radius: 1.58, height: 0.5, count: 135, size: 0.08, spread: 0.91, depth: 0.29, fall: 0.95, sway: 0.08 },
      parts: { boulder: { colors: ['#e02c2c', '#841515', '#ff6b4a'] } },
    },
  },
  build(fx) {
    const { radius, height, count, size, sway, fall, spread, depth } = fx.p as Record<Controls, number>;
    const duration = fx.duration;
    const grain = fx.rand.range(0, 7);
    const foot = height * SNOW_BOULDER_FOOT;
    const scale = (t: number) => ease.outCubic(clamp01(t / 0.26)) * ease.smooth(clamp01((duration - 0.12 - t) / 0.57));
    const rockSize = (u: number): number => scale(u * duration);
    // The boulder is a real solid rock in space: a front mass whose crown is the snow surface and a
    // rear crag of the same crown standing behind it. Both are extruded through real depth with
    // chamfered rims, so they hold up from every side; flat hosts draw their silhouettes.
    fx.mesh({
      name: 'boulder', dur: duration, geometry: snowBoulderCrest(radius, height), size: rockSize,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.06, fallback: 'none',
    });
    fx.mesh({
      name: 'boulder', dur: duration, geometry: snowBoulderSolid(radius, height), size: rockSize,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.06, fallback: 'none',
    });
    // The original faceted drawing stays the boulder's face, stood upright on the front plane of
    // the solid so its detail and colour carry into the 3D view, and flat hosts draw it exactly as
    // before (the silhouettes behind it never show through its opaque face).
    const faceZ = (u: number): number => (snowBoulderDepth(radius) / 2 + 0.004) * scale(u * duration);
    fx.shape(snowBoulder, {
      name: 'boulder', dur: duration, facing: 'upright',
      pos: (u: number): [number, number, number] => [0, foot * scale(u * duration), faceZ(u)],
      size: [(u: number): number => radius * scale(u * duration), (u: number): number => height * scale(u * duration)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { grain, tint: fx.recoloured('boulder') ? 1 : 0.36 },
    });

    // Two depths travel independently. Each landing raises a small patch of the
    // surface, so later flakes rest on the powder instead of sinking through it.
    for (const fine of [true, false]) {
      const name = fine ? 'powder' : 'flakes';
      const total = Math.round(count * fx.intensity * (fine ? 0.42 : 0.58));
      const snow = fx.recoloured(name) ? 'primary' : 'core';
      const highlight = fx.recoloured(name) ? snow : 'light';
      const shade = fine ? 'secondary' : 'accent';
      fx.sim({
        name,
        init(rng) {
          const grains = Array.from({ length: total }, (_, i) => {
            const x = rng.range(-spread, spread) * radius;
            const phase = (i * 0.618034 + rng.range(0, 0.04)) % 1;
            const y = foot + 0.77 * height + rng.range(phase < 0.3 ? 0.19 : 1.05, 1.85);
            return { x, y, vx: 0, vy: 0, phase: rng.angle(), weight: rng.range(0.8, 1.2),
              born: 0.08 + 1.62 * phase, r: size * rng.range(0.72, 1.16) * (fine ? 0.66 : 1), landed: -1 };
          });
          return { grains, cap: new Array<number>(24).fill(0) };
        },
        step({ grains, cap }, dt, t, _rng, io) {
          const n = Math.round(grains.length * io.density);
          grains.forEach((f, i) => {
            if (i >= n || t < f.born || f.landed >= 0) return;
            f.vx += dt * (io.wind + 17 * sway * Math.sin(f.phase + t * 5) - 4 * f.vx);
            f.vy -= dt * (9 * fall * f.weight * io.gravity + 3.8 * f.vy);
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            const x = f.x / radius;
            const bin = Math.floor((x + 1) * 12);
            const top = foot + height * profile(x);
            if (io.floor && f.y < io.floor.y && f.vy < 0 && (io.floor.y > top || Math.abs(x) >= 0.87)) {
              f.y = io.floor.y;
              f.vy *= -io.floor.bounce;
              f.vx *= 1 - io.floor.friction;
            } else if (Math.abs(x) < 0.87 && f.vy < 0) {
              const layer = cap[bin]!;
              const surface = top + layer + 0.19 * f.r;
              if (f.y > surface) return;
              f.y = surface;
              f.landed = t;
              const rise = Math.min(f.r, depth * (fine ? 0.16 : 0.24)) * (1 - 0.7 * Math.abs(x));
              cap[bin] = Math.min(depth, layer + rise);
            }
          });
        },
        draw({ grains }, pen, t, io) {
          const k = scale(t);
          const n = Math.round(grains.length * io.density);
          grains.forEach((f, i) => {
            const age = t - f.born;
            if (i >= n || age <= 0 || k <= 0) return;
            const settle = f.landed < 0 ? 0 : ease.outCubic(clamp01((t - f.landed) / 0.13));
            const edge = clamp01((radius + 0.21 - Math.abs(f.x)) / 0.2) * clamp01((f.y + 0.04) / 0.25);
            const r = f.r * k * edge * ease.out(clamp01(age / 0.15)) * (1 - 0.23 * settle);
            if (r <= 0) return;
            const x = f.x * k;
            const y = f.y * k;
            const aspect = 1 + 1.18 * settle;
            const sprite = fx.look.theme.pixel > 0 ? 'square' : 'disc';
            pen.mark({ x, y: y - 0.15*r, size: r, sprite, color: fx.look.backdrop === 'light' ? shade : snow, aspect, glow: 0 });
            pen.mark({ x, y: y + 0.06*r, size: 0.96*r, sprite, color: highlight, aspect, glow: 0 });
          });
        },
      });
    }
    fx.sound('wind', { volume: 0.18, pitch: 1.25 });
  },
});
