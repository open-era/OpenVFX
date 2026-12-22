import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { foxNap } from '../../shapes/nature-fox-fur-breath.ts';

type Controls = 'radius' | 'lift' | 'inhale' | 'locks' | 'length' | 'sweep' | 'ruff';

function build(fx: Fx<Controls>) {
  const { radius, lift, inhale, locks, length, sweep, ruff } = fx.p as Record<Controls, number>;
  const motion = (fx.reduced ? 0.16 : 1) * Math.min(1.18, Math.sqrt(fx.intensity));
  const breath = (u: number) => {
    const t = u < inhale ? u / inhale : (1 - u) / (1 - inhale);
    return t * t * (3 - 2 * t);
  };
  const fur = {
    rise: (u: number) => motion * lift * breath(u),
    fan: (u: number) => motion * breath((u + 0.946) % 1),
    locks, length, sweep, ruff, seed: fx.rand.next() * 12,
  };
  const close = { size: keys([0, 1], [0.18, 0.94], [0.63, 0.19], [0.86, 0]) };
  const base = { size: radius, dur: fx.duration, close, glow: 0, facing: 'upright' as const };
  // Sculpt the curled sleeping fox back-to-front in z while 2D keeps the exact front slice silhouette and order.
  for (const [zf, sf, shade] of [[-0.20, 0.88, 0.68], [-0.14, 0.95, 0.82], [-0.08, 1, 0.92], [-0.02, 1, 1]] as const) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius], size: sf * radius,
      name: 'fox', color: 'primary', color2: 'secondary', color3: 'core', p: { ...fur, layer: 0, shade } });
  }
  for (const zf of [-0.13, 0.01]) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius],
      name: 'undercoat', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...fur, layer: 1 } });
  }
  for (const zf of [-0.08, 0.05]) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius],
      name: 'guardHairs', color: 'primary', color2: 'accent', color3: 'core', p: { ...fur, layer: 2 } });
  }
  for (const zf of [-0.03, 0.08]) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius],
      name: 'flecks', color: 'accent', color2: 'core', color3: 'primary', p: { ...fur, layer: 3 } });
  }
  for (const [zf, shade] of [[0.11, 0.84], [0.145, 1]] as const) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius],
      name: 'fox', color: 'primary', color2: 'secondary', color3: 'core', p: { ...fur, layer: 4, piece: 1, shade } });
  }
  for (const [zf, shade] of [[0.18, 0.82], [0.198, 0.92], [0.215, 1]] as const) {
    fx.shape(foxNap, { ...base, pos: [0, 0, zf * radius],
      name: 'fox', color: 'primary', color2: 'secondary', color3: 'core', p: { ...fur, layer: 4, piece: 2, shade } });
  }
  fx.sound('whoosh', { loop: true, pitch: 0.53, volume: 0.065 });
}

export default defineEffect({
  id: 'nature.fox-fur-breath',
  title: 'Sleeping fox fur rising with breaths',
  category: 'nature',
  use: 'Center on a curled sleeping fox to lift its coat with each breath, switching objects off to lay the moving fur over your own animal.',
  find: {
    en: ['fox fur rising with breaths', 'sleeping fox breathing', 'animal flank rising and falling', 'ruff lifting on inhale', 'breathing pelt', 'curled fox idle'],
    zh: ['狐狸的毛随呼吸起伏', '熟睡的狐狸', '呼吸时背毛竖起', '蜷睡的狐狸', '动物皮毛起伏'],
  },
  events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.8,
  kind: 'deform', objects: ['fox'],
  extent: 1.85, extentMax: 2.5,
  params: {
    radius: { default: 1.85, min: 1.15, max: 2.5, about: 'Half width of the resting pose in scene units.' },
    lift: { default: 0.20, min: 0.08, max: 0.26, about: 'Height gained by the back on inhalation as a fraction of the radius.' },
    inhale: { default: 0.39, min: 0.24, max: 0.64, about: 'Fraction of each breath spent filling the chest before it settles.' },
    locks: { default: 15, min: 9, max: 23, about: 'Number of distinct tufts along the arch of the back.' },
    length: { default: 0.14, min: 0.07, max: 0.19, about: 'Length of the pointed guard hairs relative to the depth of the coat.' },
    sweep: { default: 0.32, min: 0.12, max: 0.53, about: 'Bend of the resting hairs toward the tail in radians.' },
    ruff: { default: 0.54, min: 0.38, max: 0.72, about: 'Depth of the layered ruff down the visible side of the fox.' },
  },
  variants: {
    russet: { about: 'A red fox draws long sleepy breaths under a thick autumn coat.', colors: ['#e5722a', '#662338', '#ffb54e', '#ffebcf'], speed: 0.74, params: { ruff: 0.7, locks: 12, length: 0.18 } },
    arctic: { about: 'A silver winter pelt rises in deep breaths with upright frosted tips.', colors: ['#a1c6e5', '#395376', '#daf8ff', '#fffaf1'], params: { sweep: 0.14, lift: 0.25, locks: 21, length: 0.18 } },
    kit: { about: 'A small cub takes quick shallow breaths beneath short silky fur.', scale: 0.72, speed: 1.5, colors: ['#cf864c', '#49304b', '#ffd47a', '#fff4dc'], params: { lift: 0.12, inhale: 0.29, locks: 10, length: 0.08, sweep: 0.47 } },
    hedgehog: { about: 'A curled hedgehog bristles its stiff upright quills with each slow breath.', scale: 0.84, speed: 0.8, colors: ['#6d4424', '#1f140c', '#e8c07c', '#fff3dd'], params: { sweep: 0.12, length: 0.19, locks: 23, ruff: 0.72, lift: 0.26, inhale: 0.28 } },
  },
  build, reduced: build,
});
