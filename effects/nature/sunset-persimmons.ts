import { defineEffect, keys } from '../../core/index.ts';
import { harvestSun, kakiLeaf, ripeKaki } from '../../shapes/sunset-persimmons.ts';

type Controls = 'count' | 'radius' | 'drop' | 'swing' | 'cycles' | 'rim' | 'sun' | 'leaves' | 'pollen';
type Point = readonly [number, number, number];

export default defineEffect({
  id: 'nature.sunset-persimmons', category: 'nature', title: 'Swaying persimmons at sunset',
  use: 'Place at the centre of a fruiting bough to catch the low sun through persimmons moving in a breeze.',
  find: {
    en: ['swaying persimmons backlit at sunset', 'hanging kaki fruit', 'autumn orchard in golden light', 'sunset through a persimmon branch'],
    zh: ['夕阳逆光下摇曳的柿子', '树枝上晃动的柿子', '秋日果园', '落日余晖中的柿子树'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.68,
  kind: 'glow', objects: ['branch', 'leaves', 'persimmons'], extent: 2.72, extentMax: 3.25,
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of ripe persimmons hanging from the bough.' },
    radius: { default: 0.79, min: 0.58, max: 0.94, about: 'Half size of the fruit including its leafy cap.' },
    drop: { default: 1, min: 0.75, max: 1.24, about: 'Length of the fruit stalks relative to their natural hang.' },
    swing: { default: 0.19, min: 0.05, max: 0.31, about: 'Peak angle of the pendulum swing in radians.' },
    cycles: { default: 2, min: 1, max: 3, about: 'Whole swings of the bough in four seconds.' },
    rim: { default: 0.14, min: 0.05, max: 0.28, about: 'Thickness of the luminous skin on the sunward side.' },
    sun: { default: 1.94, min: 1.25, max: 2.23, about: 'Half size of the setting sun and its halo.' },
    leaves: { default: 0.48, min: 0.29, max: 0.61, about: 'Length of the fluttering leaves from centre to tip.' },
    pollen: { default: 11, min: 5, max: 24, about: 'Sunlit grains drifting into view each second.' },
  },
  variants: {
    lastFruit: { about: 'One heavy persimmon rocks slowly across a copper sunset.',
      params: { count: 1, cycles: 1, radius: 0.94, drop: 1.16, sun: 1.53 }, colors: ['#ff7629', '#502038', '#ffc353', '#fff1ad'] },
    harvest: { about: 'Four ripe fruits swing low on a leafy branch in a gust of autumn wind.',
      params: { count: 4, radius: 0.68, swing: 0.29, drop: 1.17, leaves: 0.58, pollen: 20 }, speed: 1.18 },
    blueHour: { about: 'Two stilling fruits catch a narrow silver edge as the sky cools.',
      colors: ['#c46963', '#273055', '#9ccfea', '#f1ebff'], params: { count: 2, swing: 0.06, rim: 0.075, sun: 2.2, pollen: 5 }, speed: 0.7 },
  },
  build(fx) {
    const { count, radius, drop, swing, cycles, rim, sun, leaves, pollen } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const calm = fx.reduced ? 0.16 : 1;
    const phase = fx.rand.angle();
    const wave = (u: number) => phase + Math.PI * 2 * Math.round(cycles) * u;
    const close = { size: keys([0, 1], [0.15, 0.92], [0.34, 0.5], [0.45, 0], [1, 0]) };
    const twigs = { ...close, alpha: keys([0, 1], [0.24, 1], [0.44, 0], [1, 0]) };
    const project = ([x, y, z]: Point): [number, number] => {
      const zoom = k * 9 / (9 - z);
      return [x * zoom, (y - 0.17 * z) * zoom];
    };
    const bough = (x: number, u: number): Point => [x,
      1.19 + 0.13 * x + 0.09 * Math.sin(2.3 * x) + calm * 0.059 * Math.sin(wave(u) - x * 0.5),
      0.25 * Math.sin(x * 1.6) - 0.12];
    fx.shape(harvestSun, {
      name: 'sun', pos: [0.29 * k, -0.41 * k], size: sun * k, glow: 0.17,
      color: fx.recoloured('sun') ? 'primary' : 'gold', color2: fx.recoloured('sun') ? 'accent' : 'bad', color3: 'core',
      p: { drift: u => 0.17 * calm * Math.sin(2 * Math.PI * u), haze: 1 },
      close: { size: keys([0, 1], [0.32, 0.85], [0.84, 0], [1, 0]) },
    });
    fx.field({ name: 'pollen', sprite: 'mote', rate: pollen * fx.intensity, life: [1.25, 2],
      from3d: { shape: 'box', at: [-0.22, -0.23, 0], w: 3.86, h: 2.38, d: 1.8 },
      dir: 0, spread: 0.77, tilt: 0.25, speed: [0.08 * calm, 0.36 * calm], gravity: 0.13 * calm, drag: 0.44,
      size: [0.025, 0.062], sizeOver: u => Math.sin(Math.PI * u), color: ['accent', 'core', 'primary'], glow: 0.54,
      close: { size: keys([0, 1], [0.32, 0]) } });
    fx.ribbon({ name: 'branch', path: (s, u) => project(bough(4.78 * s - 2.39, u)),
      taper: s => (1.34 - s) * Math.min(1, 15 * s, 13 * (1 - s)), width: 0.155 * k,
      color: ['secondary', 'secondary', 'primary'], glow: 0, segments: 36, close: twigs });
    for (const [root, dir, pitch] of [[-1.96, 1, -0.78], [-1.51, 1, 0.64], [-0.62, 1, -0.46],
      [0.17, 1, 0.78], [1.52, 1, -0.96]] as const) {
      const len = leaves * fx.rand.range(0.78, 1.08);
      const tilt = (u: number) => pitch + calm * 0.17 * Math.sin(wave(u) - root + 0.55);
      fx.shape(kakiLeaf, { name: 'leaves', size: [len * k * 1.2, len * 0.65 * k],
        pos: u => {
          const [x, y] = project(bough(root, u));
          return [x + dir * len * k * Math.cos(tilt(u)), y + dir * len * k * Math.sin(tilt(u))];
        }, rot: u => tilt(u) + (dir < 0 ? Math.PI : 0), color: 'secondary', color2: 'primary', color3: 'accent',
        p: { curl: u => 0.26 * Math.sin(wave(u) - root) * calm }, close });
    }
    // A depth swing foreshortens each pendulum. Sample the same rod for its stalk and the fruit centre.
    for (let i = 0; i < n; i++) {
      const root = (i - (n - 1) / 2) * (n === 4 ? 1.08 : 1.38);
      const lag = root * 0.51 + fx.rand.range(-0.18, 0.18);
      const length = drop * ((i % 2 === 1 || n === 1 ? 1.8 : 1.09) + fx.rand.range(-0.08, 0.08));
      const r = radius * fx.rand.range(0.93, 1.05) * (n === 4 ? 0.86 : 1);
      const angle = (u: number) => swing * calm * Math.sin(wave(u) - lag);
      const rod = (s: number, u: number): Point => {
        const [x, y, z] = bough(root, u);
        const tilt = 0.19 * Math.cos(lag * 3) + 0.69 * swing * calm * Math.cos(wave(u) - lag);
        const span = length * s * Math.cos(tilt);
        return [x + Math.sin(angle(u)) * span, y - Math.cos(angle(u)) * span, z + length * s * Math.sin(tilt)];
      };
      fx.ribbon({ name: 'branch', path: (s, u) => project(rod(s, u)), width: 0.066 * k,
        taper: s => 1.16 - 0.49 * s, color: 'secondary', segments: 4, close: twigs });
      fx.shape(ripeKaki, { name: 'persimmons', pos: u => project(rod(1, u)),
        size: u => r * k * 9 / (9 - rod(1, u)[2]), rot: angle,
        glow: 0, color: fx.recoloured('persimmons') ? 'primary' : 'bad', color2: 'secondary',
        color3: fx.recoloured('persimmons') ? 'accent' : 'gold',
        p: { side: u => Math.tanh(0.29 - rod(1, u)[0]), rim, turn: u => 0.15 * Math.sin(wave(u) - lag) * calm,
          plump: fx.rand.range(0.96, 1.09) }, close });
    }
    fx.sound('wind', { loop: true, volume: 0.12 });
  },
});
