import { defineEffect, fall } from '../../core/index.ts';
import { carvedValve, stairVault, thresholdLight } from '../../shapes/carved-shell-passage.ts';

function sweep(t: number) {
  const a = Math.min(1, Math.max(0, t));
  return a * a * (3 - 2 * a);
}

export default defineEffect({
  id: 'portal.carved-shell-passage',
  title: 'Carved shell passage',
  category: 'portal',
  use: 'Play at the centre of a hidden stairway when its carved scallop door slides aside.',
  find: {
    en: ['carved shell slides revealing passage', 'sliding scallop door', 'seashell secret entrance', 'hidden grotto stairs'],
    zh: ['雕花贝壳滑开露出通道', '扇贝暗门', '海底密道入口', '贝壳机关开启'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4, elemental: true,
  center: [1.05, 0], extent: 2.68, extentMax: 3.52,
  kind: 'lightcast', objects: ['vault', 'shell'],
  params: {
    radius: { default: 1.42, min: 1.1, max: 1.62, about: 'Size of the shell and its stone surround.' },
    travel: { default: 1.56, min: 1.42, max: 1.76, about: 'Slide distance in shell radii.' },
    slide: { default: 0.96, min: 0.68, max: 1.24, about: 'Seconds from unlocking to the far stop.' },
    ribs: { default: 9, min: 6, max: 13, about: 'Number of rounded flutes in the carved fan.' },
    cut: { default: 0.65, min: 0.12, max: 0.95, about: 'Depth of the shadows cut between the ribs.' },
    pearl: { default: 0.16, min: 0.1, max: 0.23, about: 'Radius of the pearl set in the hinge.' },
    depth: { default: 0.145, min: 0.09, max: 0.22, about: 'Width of the distant doorway at the end of the steps.' },
    steps: { default: 4, min: 2, max: 6, about: 'Number of treads leading into the passage.' },
    count: { default: 16, min: 7, max: 32, about: 'Loose grains stirred up along the sill.' },
  },
  variants: {
    coral: { about: 'A pink, broad-ribbed conch with a large pearl opens quickly.', colors: ['#ff9875', '#80254b', '#fff1c2'], params: { ribs: 6, pearl: 0.22, slide: 0.7 } },
    abyss: { about: 'A deeply grooved blue shell guards a long flight of steps.', colors: ['#32bad6', '#232768', '#a2fff0'], params: { ribs: 12, cut: 0.94, depth: 0.095, steps: 6 } },
    sandstone: { about: 'A large weathered ochre gate grinds slowly through loose sand.', colors: ['#e7ad53', '#683342', '#ffe6a8'], params: { radius: 1.59, slide: 1.23, count: 32, cut: 0.28 } },
    pastSeasons: { about: 'A burnt-amber shell parts unhurriedly onto a deep vaulted stairway of remembered seasons.', colors: ['#c9683a', '#4a2b3a', '#ffd98a'], params: { ribs: 13, cut: 0.84, depth: 0.21, steps: 6, slide: 1.12, pearl: 0.11, count: 22 } },
  },
  build(fx) {
    const { radius, travel, slide, ribs, cut, pearl, depth, steps, count } = fx.p as Record<
      'radius' | 'travel' | 'slide' | 'ribs' | 'cut' | 'pearl' | 'depth' | 'steps' | 'count', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const start = 0.35;
    const end = start + slide;
    const grain = fx.rand.range(0, 6.28);
    const size = (u: number) => R * sweep(u / 0.09) * sweep((0.98 - u) / 0.19);
    const open = (u: number) => sweep((u * 2.4 - start) / slide);
    const offset = (u: number) => R * travel * open(u);

    const spill = (u: number) => sweep((open(u) - 0.45) / 0.53);
    fx.shape(thresholdLight, {
      name: 'light', size: u => size(u) * 0.69 * spill(u), pos: u => [0, -size(u) * (0.71 + 0.359 * spill(u))],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.36,
      p: { length: u => 0.58 + 0.34 * sweep((u * 2.4 - end + 0.14) / 0.45) },
    });
    fx.shape(stairVault, {
      name: 'vault', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { open, depth, steps: Math.round(steps) },
    });
    fx.shape(carvedValve, {
      name: 'shell', size, pos: u => [offset(u), 0], color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ribs: Math.round(ribs), cut, pearl, grain, gleam: u => -1.35 + 2.7 * sweep((u - 0.04) / 0.29) },
    });
    fx.sprites({
      name: 'grit', at: start + slide * 0.27, emit: 0.54 * slide, count: Math.round(count * fx.intensity),
      from: { shape: 'box', at: [R * travel * 0.49, -0.72 * R], w: R * travel * 0.86, h: 0.055 * R },
      life: [0.26, 0.51], speed: [0.25 * R, 0.86 * R], gravity: 2.8 * R, drag: 1.6,
      sprite: 'mote', size: [0.031 * R, 0.062 * R], sizeOver: fall(0.25), color: ['core', 'accent', 'secondary'], glow: 0.22,
    });
    fx.feel({ at: end, shake: 0.09 });
    fx.sound('hit', { at: start, pitch: 0.76, volume: 0.32 });
    fx.sound('hit', { at: end, pitch: 0.56, volume: 0.47 });
    fx.signal('opened', end);
  },
});
