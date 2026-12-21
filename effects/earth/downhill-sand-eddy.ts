import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Params = 'run' | 'drop' | 'radius' | 'turns' | 'depth' | 'count' | 'grain' | 'wake';
const duration = 2.4;
const crossing = 2.23; // Leave the last fraction of a second for flying grains to settle.

function build(fx: Fx<Params>): void {
  const { run, drop, radius, turns, depth, count, grain, wake } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const phase = fx.rand.angle();
  const scale = Math.sqrt(fx.intensity);
  const R = radius * scale;
  const spin = turns * TAU * (calm ? 0.17 : 1);
  const travel = calm ? 0.46 : 1;
  const angle = -Math.atan2(drop, run);
  const c = Math.cos(angle), s = Math.sin(angle);
  const swell = keys([0, 0], [0.13, 0.88], [0.36, 1], [0.68, 0.94], [0.82, 0.68], [0.96, 0], [1, 0]);
  // The patch gathers speed on the slope. Its long axis lies along the fall line.
  const centre = (u: number): Vec2 => {
    const t = clamp01(u / 0.94);
    const d = (0.65 * t + 0.35 * t * t - 0.5) * travel;
    const slip = 0.08 * R * Math.sin(TAU * t + phase) * Math.sin(Math.PI * t) * travel;
    return [run * d - s * slip, -drop * d + c * slip];
  };
  const ridge = (v: number, u: number, offset: number, reach: number): Vec2 => {
    const [x, y] = centre(u);
    const a = phase + offset - spin * (1.25 * u - 0.25 * u * u) - v * 5.5;
    const r = R * (0.28 + 0.72 * swell(u)) * reach * (1 - 0.86 * v) * (1 + 0.052 * Math.sin(3 * a + phase));
    const across = r * Math.cos(a), back = r * depth * Math.sin(a);
    return [x + across * c - back * s, y + across * s + back * c];
  };

  // Two scuffs linger where the outside edge lifted loose sand off the slope.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'scuffs', dur: crossing, segments: 24,
      path: (v, u) => {
        const t = Math.max(0, u - wake * (1 - v));
        const [x, y] = centre(t);
        const edge = side * R * depth * (0.47 + 0.17 * Math.sin(11 * t + side + phase)) * swell(t);
        return [x - s * edge, y + c * edge];
      },
      width: u => R * (side < 0 ? 0.135 : 0.085) * swell(u),
      taper: v => Math.sin(Math.PI * v) * (0.73 + 0.26 * Math.sin(23 * v + phase)),
      color: ['secondary', 'accent', 'primary'], glow: 0,
    });
  }

  // An uneven pair of banks winds inward, with a broken lip on the leading bank.
  for (let i = 0; i < 3; i++) {
    const offset = i === 1 ? 3.05 : i === 2 ? -0.15 : 0;
    const reach = i === 1 ? 0.82 : i === 2 ? 1.12 : 1;
    fx.ribbon({
      name: i === 2 ? 'lip' : 'banks', dur: crossing, segments: 48,
      path: (v, u) => ridge(i === 2 ? 0.05 + 0.54 * v : v, u, offset, reach),
      width: u => R * swell(u) * (i === 2 ? 0.096 : i === 1 ? 0.19 : 0.28),
      taper: v => Math.pow(Math.sin(Math.PI * v), 0.55) * (0.8 + 0.23 * Math.sin(31 * v + offset) + 0.17 * Math.sin(72 * v + phase)),
      color: i === 2 ? ['accent', 'core', 'primary'] : i === 1 ? ['secondary', 'accent', 'secondary'] : ['secondary', 'primary', 'accent', 'primary'],
      glow: 0.025,
    });
  }

  // Short cohorts peel off the turning banks. Once airborne they are free to drift and settle.
  const size = grain * scale * (fx.look.edge > 0.2 ? 1.45 : 1) / Math.sqrt(fx.look.chunk);
  // Low grains skip under the curl, filling the gap between successive scuffs.
  for (let i = 0; i < 10; i++) {
    const u = 0.07 + i * 0.078;
    const r = R * swell(u);
    fx.sprites({
      name: 'sand', at: u * crossing, emit: 0.16, count: count * fx.intensity * 0.13,
      sprite: 'mote', from: { shape: 'disc', at: centre(u), r: r * 0.58 },
      dir: angle, spread: 1.1, speed: [0.45 * r * travel, 1.5 * r * travel], gravity: 1.5 * r, drag: 1.5,
      life: [0.18, 0.33], size: [0.37 * size, 0.98 * size], sizeOver: fade(0.18, 0.48),
      color: ['secondary', 'primary', 'accent'], glow: 0,
    });
  }
  for (let i = 0; i < 16; i++) {
    const u = 0.035 + i * 0.049;
    const v = fx.rand.range(0.04, 0.24);
    const offset = (i % 2) * 3.05;
    const a = phase - spin * (1.25 * u - 0.25 * u * u) + offset - v * 5.5;
    const start = ridge(v, u, offset, i % 2 ? 0.82 : 1);
    const kick = R * (calm ? 0.32 : 1);
    fx.sprites({
      name: 'grit', at: u * crossing, emit: 0.09, count: count * fx.intensity / 16,
      sprite: 'mote', from: { shape: 'disc', at: start, r: 0.19 * R },
      life: [0.23, 0.42], dir: angle + Math.atan2(-depth * Math.cos(a), Math.sin(a)), spread: 1.3,
      speed: [0.48 * kick, 1.7 * kick], gravity: 2.2 * kick, drag: 2.4,
      size: [size * 0.55, size * 1.22], sizeOver: keys([0, 0.3], [0.14, 1], [0.65, 0.83], [1, 0]),
      alphaOver: fade(0.1, 0.25), color: ['accent', 'primary', 'secondary'], glow: 0.04,
    });
  }
  fx.sound('whoosh', { at: 0.12, volume: 0.32, pitch: 0.66 });
  fx.sound('sweep', { at: 1.34, volume: 0.18, pitch: 0.78 });
}

export default defineEffect({
  id: 'earth.downhill-sand-eddy', title: 'Downhill sand eddy', category: 'earth',
  use: 'Place midway down a dune where a small spiral of sand skims from upper left to lower right and scatters.',
  find: {
    en: ['sand eddy drifting downhill', 'sand swirl down a slope', 'sliding dune vortex', 'grit curling downhill'],
    zh: ['沿坡下滑的沙旋', '沙丘上的小旋风', '沙粒打旋滑落', '下坡沙涡'],
  },
  events: ['land'], elemental: true, timing: 'once', duration, extent: 2.3, extentMax: 3.2,
  kind: 'vortex', objects: [],
  params: {
    run: { default: 2.75, min: 1.5, max: 3.6, about: 'Horizontal distance across the slope.' },
    drop: { default: 1.75, min: 0.85, max: 2.8, about: 'Vertical descent over the crossing.' },
    radius: { default: 0.89, min: 0.56, max: 1.18, about: 'Outer radius of the turning patch.' },
    turns: { default: 1.68, min: 0.75, max: 2.45, about: 'Revolutions as the sand slips downhill.' },
    depth: { default: 0.63, min: 0.38, max: 0.92, about: 'Width across the incline relative to the long axis.' },
    count: { default: 176, min: 80, max: 288, about: 'Number of loose grains thrown off the banks.' },
    grain: { default: 0.054, min: 0.035, max: 0.08, about: 'Size of the individual airborne grains.' },
    wake: { default: 0.35, min: 0.18, max: 0.55, about: 'Fraction of the descent still marked by twin scuffs.' },
  },
  variants: {
    scree: { about: 'Coarse rust-coloured grit takes a short, steep plunge.', colors: ['#d67e46', '#814738', '#ffce8a'], params: { run: 1.6, drop: 2.65, grain: 0.078, turns: 1.1 } },
    dune: { about: 'Fine golden sand traces a wide, shallow arc across a dune.', colors: ['#e8b568', '#996135', '#ffe5a1'], params: { radius: 1.1, drop: 1, count: 264, grain: 0.04, wake: 0.52 } },
    skitter: { about: 'A fast round whirl skips over hard ground, flinging coarse grains from its rim.', speed: 1.32, params: { radius: 0.94, depth: 0.86, turns: 2.3, grain: 0.072, wake: 0.21 } },
    sandslide: { about: 'Loose pale sand slides straight down the slope in long twin tracks behind wheels.', colors: ['#e2a94f', '#9a6229', '#ffe9b8'], params: { run: 2.2, drop: 2.3, radius: 0.9, depth: 0.62, count: 288, grain: 0.08, wake: 0.55 }, parts: { banks: { off: true }, lip: { off: true }, scuffs: { size: 1.7, glow: 0.4 }, sand: { size: 1.5 }, grit: { size: 1.35 } } },
  },
  build, reduced: build,
});
