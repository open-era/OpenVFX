import { clamp01, defineEffect, type Fx } from '../../core/index.ts';
import { clearingStratus } from '../../shapes/clearing-stratus.ts';

type Controls = 'radius' | 'depth' | 'rise' | 'hold' | 'folds' | 'roll' | 'fray';

function build(fx: Fx<Controls>) {
  const { radius, depth, rise, hold, folds, roll, fray } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.32 : 1;
  const lift = motion * k * (rise * fx.look.gravity + 0.04 * fx.look.lift);
  const drift = motion * k * 0.024 * fx.look.wind;
  const flat = fx.look.solid > 0;
  const shelves = [
    { name: 'highMist', width: 0.91, height: 0.82, base: 0.48, travel: 0.94, end: 0.92, opacity: 0.54 },
    { name: 'fogBank', width: 1, height: 1, base: 0.24, travel: 0.8, end: 0.98, opacity: 0.88 },
    { name: 'lowVeil', width: 0.95, height: 0.46, base: 0.03, travel: 0.42, end: 0.74, opacity: 0.72 },
  ];
  for (const shelf of shelves) {
    const phase = fx.rand.range(0.3, 18);
    const tilt = fx.rand.range(-0.028, 0.028);
    const span = (u: number) => {
      const v = clamp01((u - hold) / (1 - hold));
      return 1 - v * v * (2 - v);
    };
    const riseAt = (u: number) => u * u * (2 - u);
    const thin = (u: number) => 1 - clamp01((u - 0.66) / 0.34) ** 2;
    fx.shape(clearingStratus, {
      name: shelf.name, dur: fx.duration * shelf.end,
      pos: u => [drift * riseAt(u), k * depth * shelf.base + lift * shelf.travel * riseAt(u)],
      size: [u => k * radius * shelf.width * span(u),
        u => k * depth * shelf.height * (0.67 + 0.47 * Math.sin(Math.PI * u)) * thin(u)],
      rot: u => tilt * span(u),
      color: shelf.name === 'fogBank' ? 'accent' : 'core',
      color2: shelf.name === 'highMist' ? 'accent' : 'primary',
      color3: 'secondary',
      material: 'steam',
      alpha: flat ? 1 : u => shelf.opacity * thin(u),
      p: { phase, span, folds: folds * shelf.width, roll: roll * motion * shelf.travel, fray },
    });
  }
  fx.sound('wind', { volume: 0.18, pitch: 0.82 });
}

export default defineEffect({
  id: 'weather.inward-clearing-ground-fog',
  title: 'Ground fog clearing inward',
  category: 'weather',
  use: 'Place at ground level in the middle of a path as the fog lifts, revealing both ends before the centre.',
  find: {
    en: ['rising ground fog clearing inward', 'ground mist burning off from the edges', 'fog lifts at the sides first', 'low fog dissipating towards the centre'],
    zh: ['地雾升起从两侧向中间消散', '贴地雾向内散去', '晨雾从边缘升腾消散'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.6, extent: 3.25, extentMax: 4.4, center: [0, 0.8],
  kind: 'fog', objects: [], elemental: true,
  params: {
    radius: { default: 3.1, min: 2, max: 4.2, about: 'Half the starting width of the bank in units.' },
    depth: { default: 0.95, min: 0.56, max: 1.35, about: 'Thickness of the rolling layers in units.' },
    rise: { default: 1.95, min: 0.85, max: 2.85, about: 'How far the mist lifts from the ground.' },
    hold: { default: 0.1, min: 0.02, max: 0.37, about: 'Fraction of the lift before the two sides start to clear.' },
    folds: { default: 5, min: 2.5, max: 8, about: 'Number of turbulent folds across each half of the bank.' },
    roll: { default: 1.4, min: 0.35, max: 2.5, about: 'How quickly the billows turn over during the lift.' },
    fray: { default: 0.31, min: 0.08, max: 0.62, about: 'Fine wisps breaking up the edges of the larger folds.' },
  },
  variants: {
    dawn: { about: 'Thin rose mist burns away slowly over a wide meadow.', colors: ['#efc2ab', '#807794', '#ffead2'], params: { radius: 4, depth: 0.62, rise: 1.2, roll: 0.6 }, speed: 0.75 },
    seaFog: { about: 'Thick sea fog rolls up in broad blue-grey folds before it clears.', colors: ['#95bac9', '#456077', '#d6f4fa'], params: { depth: 1.35, folds: 3, hold: 0.32, fray: 0.12 } },
    vent: { about: 'A narrow bank of vapour rises quickly and shreds into fine wisps.', params: { radius: 2, rise: 2.7, roll: 2.4, folds: 7, fray: 0.5 }, speed: 1.4 },
  },
  build, reduced: build,
});
