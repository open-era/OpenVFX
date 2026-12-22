import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';
import { glazedPlate, slidingDrop } from '../../shapes/plate-droplets.ts';

type Controls = 'radius' | 'depth' | 'rim' | 'count' | 'bead' | 'travel' | 'trail' | 'shine';
const smooth = (x: number) => ease.smooth(clamp01(x));

function slide(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { radius, depth, rim, count, bead, travel, trail, shine } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const span = radius * k;
    const n = Math.max(2, Math.min(9, Math.round(count * k * (calm ? 0.65 : 1))));
    const plate = (u: number) => span * smooth(u / 0.115) * smooth((0.97 - u) / 0.2);
    fx.shape(glazedPlate, {
      name: 'plate', dur: 2.4, space: 'ground', pos: [0, 0, 0.02],
      size: [plate, u => plate(u) * depth], glow: 0,
      color: 'core', color2: 'secondary', color3: 'accent',
      p: { rim, glaze: fx.recoloured('plate') ? 0 : 0.65 },
    });

    for (let i = 0; i < n; ++i) {
      const lane = ((i + fx.rand.range(0.38, 0.62)) / n - 0.5) * 1.21;
      const spacing = Math.min(1, 5.7 / n);
      const r = span * bead * spacing * fx.rand.range(0.84, 1.12) * (i % 3 === 1 ? 0.65 : 1);
      const reach = Math.sqrt((0.92 - rim) ** 2 - lane ** 2);
      const start = -reach * fx.rand.range(0.14, 0.95);
      const end = reach * fx.rand.range(0.69, 0.97);
      const curl = fx.rand.range(-0.048, 0.048);
      const at = 0.23 + 0.42 * ((i * 0.61 + fx.rand.range(0, 0.22)) % 1);
      const run = travel * fx.rand.range(0.72, 1);
      const life = 1.93 - at - fx.rand.range(0, 0.1);
      const pin = fx.rand.range(0.21, 0.46);
      // The contact line catches once, then releases the bead for a longer glide.
      const advance = (t: number) => calm ? smooth(t / run) :
        pin * smooth((t / run - 0.055) / 0.35) + (1 - pin) * smooth((t / run - 0.42) / 0.58);
      const line = (s: number, z: number): Vec3 => {
        const v = calm ? 0.34 + 0.35 * s : s;
        const along = start + (end - start) * v;
        const across = lane + curl * Math.sin(2 * Math.PI * v);
        return [span * (0.78 * across + 0.626 * along), span * depth * (0.626 * across - 0.78 * along), z];
      };
      const size = (u: number) => r * smooth(u * life / 0.14) * smooth((1 - u) * life / 0.24);
      if (i % 3 !== 1) fx.ribbon({
        name: 'tracks', at, dur: life, space: 'ground', segments: 20, path: s => line(s, 0.035),
        head: u => advance(u * life), tail: u => advance(u * life - 0.31 * run),
        width: u => size(u) * trail, taper: s => 0.38 + 0.62 * s,
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
      fx.shape(slidingDrop, {
        name: 'drops', at, dur: life, space: 'ground', pos: u => line(advance(u * life), 0.05), size,
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: { shine, roll: u => Math.sin(9 * advance(u * life) + lane),
          stretch: u => 3.2 * (advance(u * life + 0.055) - advance(u * life - 0.055)) },
      });
      if (i % 2 === 0) fx.sound('pop', { at: at + run, volume: 0.18 / Math.sqrt(n), pitch: 1.25 + lane * 0.45 });
    }
  };
}

export default defineEffect({
  id: 'liquid.plate-droplets', category: 'liquid', title: 'Liquid droplets sliding on a plate',
  use: 'Play at the centre of a tilted dish as beads of liquid slip across the glaze and collect near the rim.',
  find: {
    en: ['liquid droplets sliding on plate', 'water beads running across a dish', 'wet streaks on a tilted saucer', 'drops on glazed ceramic'],
    zh: ['盘子上的液滴滑动', '水珠滑过瓷盘', '倾斜碟子上的水滴', '盘面水痕'],
  },
  kind: 'creep', objects: ['plate'], events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2, extentMax: 2.6,
  params: {
    radius: { default: 1.95, min: 1.3, max: 2.55, about: 'Outer size of the plate and its wet surface.' },
    depth: { default: 0.68, min: 0.49, max: 0.94, about: 'Apparent depth of the dish seen from above.' },
    rim: { default: 0.19, min: 0.13, max: 0.27, about: 'Width of the raised border around the well.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of sliding beads.' },
    bead: { default: 0.145, min: 0.09, max: 0.19, about: 'Size of a drop relative to the dish.' },
    travel: { default: 1.03, min: 0.72, max: 1.2, about: 'Seconds for a bead to reach the lower rim.' },
    trail: { default: 0.43, min: 0.19, max: 0.84, about: 'Width of the wet streak behind a bead.' },
    shine: { default: 0.94, min: 0.28, max: 1, about: 'Strength of the reflection on each drop.' },
  },
  variants: {
    syrup: { about: 'Three broad drops of amber syrup leave thick trails.', colors: ['#ffb135', '#873513', '#f67712'], params: { count: 3, bead: 0.19, trail: 0.83, travel: 1.2 } },
    rinse: { about: 'A quick rinse sends many tiny beads across a shallow dish.', params: { count: 9, bead: 0.094, travel: 0.73, depth: 0.52 } },
    condensation: { about: 'Beads of dew creep over an existing surface without drawing the dish.', objects: false, params: { depth: 0.89, count: 7, trail: 0.21 } },
  },
  build: slide(false), reduced: slide(true),
});
