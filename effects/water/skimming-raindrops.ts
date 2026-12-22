import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { skimBead, skimMirror, skimWake } from '../../shapes/skimming-raindrops.ts';

type Knob = 'count' | 'radius' | 'travel' | 'spread' | 'wake' | 'glide' | 'depth';

function build(fx: Fx<Knob>) {
  const { count, radius, travel, spread, wake, glide, depth } = fx.p as Record<Knob, number>;
  const calm = fx.reduced;
  const n = Math.max(2, Math.min(7, Math.round(count * Math.sqrt(fx.intensity))));
  const scale = Math.sqrt(fx.intensity);
  const offset = fx.rand.next();
  const close = { size: keys([0, 1], [0.28, 0.72], [0.78, 0]) };
  const flat = fx.look.solid > 0;
  const line = flat ? 1.25 : 1;
  for (let i = 0; i < n; ++i) {
    const lane = i / (n - 1);
    const phase = offset + i * 0.618034 + fx.rand.range(-0.04, 0.04);
    const age = (u: number) => (u + phase) % 1;
    const y = spread * (0.5 - lane) + fx.rand.range(-0.07, 0.07);
    const r = radius * scale * (0.76 + 0.32 * lane) * fx.rand.range(0.85, 1.1);
    const span = travel * fx.rand.range(0.82, 1) * (calm ? 0.23 : 1);
    const start = (calm ? 0.82 * Math.sin(phase * TAU) : fx.rand.range(-0.13, 0.13)) - span * 0.52;
    const drift = fx.rand.range(-0.12, 0.12);
    const progress = (u: number) => {
      const t = clamp01(age(u) / glide);
      return t * (1.4 - 0.4 * t);
    };
    const x = (u: number) => start + span * progress(u);
    const water = (u: number) => y + drift * Math.sin(Math.PI * progress(u));
    // The lens loses height before its footprint expands into a final ripple.
    const size = (u: number) => r * ease.out(clamp01(age(u) / 0.085)) * ease.smooth(clamp01((glide - age(u)) / 0.105));
    const height = (u: number) => size(u) * (0.96 - 0.37 * ease.smooth(clamp01((age(u) - glide + 0.17) / 0.14)));
    const wakeLength = (u: number) => Math.min(span * progress(u), wake * (1 - 0.32 * progress(u))) * (calm ? 0.45 : 1);
    const reach = (u: number) => wakeLength(u) * size(u) / r;
    const fan = (u: number) => Math.min(0.78 * spread / (n - 1), depth * (1.52 * size(u) + 0.89 * reach(u)));
    fx.shape(skimWake, {
      name: 'wake', space: 'ground', close, pos: u => [x(u) - 0.5 * reach(u), water(u), 0.01],
      size: [u => 0.61 * reach(u), fan], color: 'primary', color2: 'accent', color3: 'secondary',
      p: { width: 0.087 * line, bend: u => -drift * Math.cos(Math.PI * progress(u)) },
    });
    fx.shape(skimMirror, {
      name: 'reflection', space: 'ground', close, pos: u => [x(u), water(u) - 0.94 * depth * size(u), 0.02],
      size: [u => size(u) * 1.05, u => depth * size(u) * 1.26],
      color: 'secondary', color2: 'accent', alpha: flat ? 1 : 0.66,
      p: { shift: u => TAU * age(u) },
    });
    const release = (u: number) => clamp01((age(u) - glide + 0.09) / (1.06 - glide));
    const ringSize = (u: number) => size(u) * 1.83 + r * (calm ? 1.8 : 2.65) * ease.out(release(u));
    fx.shape(ring, {
      name: 'meniscus', space: 'ground', close, pos: u => [x(u), water(u), 0.03],
      size: [ringSize, u => depth * ringSize(u)],
      color: 'primary', color2: 'accent', glow: 0.18,
      alpha: u => 1 - ease.smooth(release(u)),
      p: { radius: 0.76, width: u => line * (0.135 - 0.09 * release(u)), bloom: 0.2 },
    });
    fx.shape(skimBead, {
      name: 'beads', space: 'ground', facing: 'camera', close, pos: u => [x(u), water(u), 0.64 * height(u)],
      size: [size, height], color: 'primary', color2: 'secondary', color3: 'core',
      p: { roll: u => (calm ? 0.025 : 0.15) * Math.sin(TAU * progress(u)) },
    });
  }
  fx.sound('rain', { loop: true, volume: 0.16 * Math.sqrt(count / 4) });
}

export default defineEffect({
  id: 'water.skimming-raindrops', title: 'Raindrops sliding on still water', category: 'water',
  use: 'Place over a quiet pool to show round raindrops sliding across the surface before merging into it.',
  find: {
    en: ['raindrops sliding on still water', 'skimming rain beads', 'water droplets gliding across a pond', 'tiny surface wakes'],
    zh: ['雨滴在静水面上滑行', '水珠掠过池面', '水面滑动的雨珠', '细小尾波'],
  },
  events: ['weather.rain'], kind: 'drops', objects: [], elemental: true,
  timing: 'loop', duration: 3, release: 0.5, extent: 2.45, extentMax: 3.15,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of staggered raindrops crossing the water.' },
    radius: { default: 0.31, min: 0.2, max: 0.39, about: 'Size of the beads and their contact ripples.' },
    travel: { default: 3.35, min: 2, max: 4, about: 'Distance a drop slides before it sinks.' },
    spread: { default: 2.2, min: 1.6, max: 2.9, about: 'Distance between the nearest and farthest tracks.' },
    wake: { default: 1.28, min: 0.48, max: 1.85, about: 'Length of the two fine crests behind each bead.' },
    glide: { default: 0.84, min: 0.68, max: 0.92, about: 'Fraction of a cycle spent gliding before merging.' },
    depth: { default: 0.34, min: 0.23, max: 0.53, about: 'Foreshortening of the ripples, wakes and reflections.' },
  },
  variants: {
    drizzle: { about: 'Scattered beads slide quickly across a broad pool with wide ripples.', speed: 1.35, params: { count: 4, spread: 2.9, radius: 0.29, wake: 1.13, depth: 0.47, glide: 0.91 } },
    pearls: { about: 'Two large, slow beads drift side by side with distinct reflections.', speed: 0.65, params: { count: 2, radius: 0.39, travel: 2.45, depth: 0.5, spread: 1.6 } },
    crosswind: { about: 'Fast beads skim toward the left with long, low wakes.', mirror: true, speed: 1.55, params: { wake: 1.85, depth: 0.24, glide: 0.72, travel: 4 } },
  },
  build, reduced: build,
});
