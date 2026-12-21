import { defineEffect } from '../../core/index.ts';
import { diamondQuilt } from '../../shapes/diamond-quilt.ts';

function smooth(value: number) {
  const t = Math.min(1, Math.max(0, value));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'light.diamond-fade-sequence',
  title: 'Diamond lights dim in sequence',
  category: 'light',
  use: 'Center on a spent ward to let its diamond lights go out one by one along each diagonal.',
  find: {
    en: ['diamond pattern dims in sequence', 'diamond lights turn off one by one', 'rhombus grid powers down', 'fading lozenge pattern', 'ward lights drain'],
    zh: ['菱形图案依次变暗', '菱形灯逐个熄灭', '菱形阵列渐暗', '结界能量耗尽'],
  },
  events: ['shield.break'],
  timing: 'once', duration: 1.65, extent: 1.8, extentMax: 2.5,
  kind: 'glow', objects: [], elemental: true,
  params: {
    cells: { default: 3, min: 2, max: 5, about: 'Number of diamonds along each sloping edge.' },
    radius: { default: 1.8, min: 1.1, max: 2.5, about: 'Half span of the light pattern in units.' },
    fillRatio: { default: 0.87, min: 0.64, max: 0.96, about: 'Fraction of each tile occupied by the diamond.' },
    bevel: { default: 0.12, min: 0.07, max: 0.21, about: 'Width of the enamel rim relative to the tile radius.' },
    jewel: { default: 0.4, min: 0.22, max: 0.66, about: 'Size of the luminous center relative to its facets.' },
    fade: { default: 0.14, min: 0.065, max: 0.38, about: 'How much of the sequence each light takes to dim.' },
    reverse: { default: 0, min: 0, max: 1, about: 'Start at the far end of the path when set to 1, or the top at 0.' },
  },
  variants: {
    lastFour: { about: 'Four broad amber lights go out on a small ward.', colors: ['#ffaf34', '#962956', '#fff088'], params: { cells: 2, radius: 1.35, jewel: 0.62 } },
    iceLattice: { about: 'A dense frost lattice slowly dims from the opposite end.', colors: ['#32bcef', '#4347a3', '#baffff'], speed: 0.78, params: { cells: 5, reverse: 1, fade: 0.22, fillRatio: 0.95 } },
    quickDrain: { about: 'Widely spaced diamonds with thick rims wink out in quick succession.', speed: 1.55, params: { fillRatio: 0.69, bevel: 0.2, fade: 0.07, jewel: 0.25 } },
  },
  build(fx) {
    const { cells, radius, fillRatio, bevel, jewel, fade, reverse } = fx.p as Record<'cells' | 'radius' | 'fillRatio' | 'bevel' | 'jewel' | 'fade' | 'reverse', number>;
    const n = Math.round(cells);
    const span = radius * Math.sqrt(fx.intensity);
    const close = (u: number) => smooth((u - 0.79) / 0.16);
    const size = (u: number) => span * (1 - close(u) ** 2);
    const softness = fade + (fx.reduced ? 0.25 : 0);
    const p = {
      cells: n, pitch: 0.96 / n, fillRatio, bevel, jewel, noise: fx.rand.next(),
      reverse: Math.round(reverse), softness,
      phase: (u: number) => (u - 0.055) * (1 + softness) / 0.72,
      leaving: close,
    };
    const alpha = (u: number) => fx.look.solid > 0 ? 1 : 1 - smooth((u - 0.84) / 0.11);
    fx.shape(diamondQuilt, { name: 'rims', space: 'ground', pos: (u) => [0, 0, 0.02 * (1 - close(u) ** 2)], size, alpha, color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } });
    fx.shape(diamondQuilt, { name: 'facets', space: 'ground', pos: (u) => [0, 0, 0.075 * (1 - close(u) ** 2)], size, alpha, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, layer: 1 } });
    fx.shape(diamondQuilt, { name: 'hearts', space: 'ground', pos: (u) => [0, 0, 0.13 * (1 - close(u) ** 2)], size, alpha, color: 'core', color2: 'accent', glow: 0.68, p: { ...p, layer: 2 } });
    fx.sound('hit', { at: 0.775 * fx.duration, volume: 0.19, pitch: 0.74 });
  },
});
