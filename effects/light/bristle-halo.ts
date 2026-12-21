import { defineEffect, keys } from '../../core/index.ts';
import { bristleHalo } from '../../shapes/bristle-halo.ts';

export default defineEffect({
  id: 'light.bristle-halo',
  title: 'Flickering backlit bristle halos',
  category: 'light', kind: 'rim', objects: [],
  use: 'Centre the open rim on a furry creature or a charged brush to catch stray hairs in flickering backlight.',
  find: {
    en: ['flickering backlit bristle halos', 'rim lit fur', 'shimmering hair fringe', 'glowing whisker tips', 'bristling aura'],
    zh: ['逆光闪烁的鬃毛光环', '绒毛轮廓光', '毛发边缘闪光', '发光毛尖'],
  },
  events: ['buff.defense', 'invincible'],
  timing: 'loop', duration: 3, release: 0.46, elemental: true,
  extent: 1.7, extentMax: 2.45,
  params: {
    radius: { default: 0.85, min: 0.56, max: 1.25, about: 'Radius of the open rim at the roots of the bristles.' },
    length: { default: 0.7, min: 0.34, max: 1, about: 'Reach of the longest stray hairs beyond the rim.' },
    count: { default: 64, min: 36, max: 108, about: 'Number of fibres spaced around the rim.' },
    weight: { default: 0.66, min: 0.36, max: 0.88, about: 'How much of each gap is filled by the root of a hair.' },
    lean: { default: 0.24, min: -0.4, max: 0.48, about: 'Sweep the tips clockwise or counterclockwise along the rim.' },
    width: { default: 0.082, min: 0.04, max: 0.14, about: 'Half-width of the backlight behind the roots.' },
    flutter: { default: 0.94, min: 0.26, max: 1, about: 'Contrast of the flickering light and movement of the tips.' },
    cadence: { default: 2, min: 1, max: 3, about: 'Number of light sweeps per three-second cycle, rounded to whole sweeps.' },
  },
  variants: {
    velvet: { about: 'Short dense velvet catches a slow light on a soft coat.', params: { count: 106, length: 0.36, lean: -0.16, cadence: 1, width: 0.05 }, hue: 52 },
    quills: { about: 'Long stiff quills stand up around a threatened creature.', params: { count: 44, weight: 0.84, length: 0.99, lean: 0.02, radius: 0.68 }, colors: ['#ffad45', '#a53d34', '#ffe893'] },
    frostComb: { about: 'Icy tips sweep sharply backwards around a broad frozen rim.', params: { radius: 1.14, lean: -0.4, width: 0.12, cadence: 3 }, colors: ['#67d7f8', '#4956c9', '#baffff'] },
    windMane: {
      about: 'Long golden backlit hair fans out from the head in a slow windblown mane.',
      params: { radius: 0.56, length: 1, count: 86, weight: 0.5, lean: 0.48, width: 0.048, flutter: 0.38, cadence: 1 },
      colors: ['#ff9a2e', '#6e2a10', '#ffd27a', '#fff7dd'],
      stretch: [1.22, 0.88], speed: 0.72,
      parts: { backlight: { off: true }, tips: { glow: 1.55 } },
    },
  },
  build(fx) {
    const { radius, length, count, weight, lean, width, flutter, cadence } = fx.p as Record<
      'radius' | 'length' | 'count' | 'weight' | 'lean' | 'width' | 'flutter' | 'cadence', number>;
    const seed = fx.rand.next();
    const box = radius + length + 0.15;
    const size = box * Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.22, 0.9], [0.78, 0], [1, 0]) };
    const cycles = fx.reduced ? 1 : Math.round(cadence);
    const p = {
      seed, radius: radius / box, reach: length / box, width: width / box, lean, weight,
      count: Math.round(count), flutter: fx.reduced ? 0.14 : flutter,
      phase: (u: number) => 2 * Math.PI * (cycles * u + seed),
    };
    fx.shape(bristleHalo, { name: 'backlight', size, close, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.7, p: { ...p, pass: 0 } });
    fx.shape(bristleHalo, { name: 'bristles', size, close, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.18, p: { ...p, pass: 1 } });
    fx.shape(bristleHalo, { name: 'tips', size, close, color: 'accent', color2: 'core', glow: 0.95, p: { ...p, pass: 2 } });
    fx.sound('shield', { volume: 0.22 });
  },
});
