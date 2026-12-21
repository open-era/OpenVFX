import { defineEffect, keys } from '../../core/index.ts';
import { moonBanks, silverCrescent, snowReflection } from '../../shapes/moonlit-snow-bloom.ts';

export default defineEffect({
  id: 'light.moonlit-snow-bloom',
  title: 'Moonlit snow brightening to white',
  category: 'light',
  use: 'Place over a snowfield as the moon clears the clouds and its light turns the drifts white.',
  find: {
    en: ['moonlit snow brightening to white', 'moonlight spreading across snow', 'snowdrifts turning silver', 'winter night snow glow'],
    zh: ['月光下的雪地渐渐变白', '月光照亮积雪', '雪坡泛起银光', '冬夜雪地发亮'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.6, extent: 2.55, extentMax: 3.25,
  kind: 'lightcast', objects: ['drifts', 'moon'],
  params: {
    radius: { default: 2.45, min: 1.8, max: 3.15, about: 'Half span of the snowy clearing in units.' },
    depth: { default: 0.86, min: 0.62, max: 1, about: 'Depth of the banks toward the foreground.' },
    fold: { default: 0.06, min: 0.015, max: 0.1, about: 'Height of the wind ripples in the crests.' },
    spread: { default: 0.92, min: 0.45, max: 1.4, about: 'Width of the widening reflection across the snow.' },
    rise: { default: 0.62, min: 0.38, max: 0.77, about: 'Fraction of the play before the snow reaches full brightness.' },
    phase: { default: 0.5, min: 0.25, max: 1.05, about: 'How much of the moon is lit, from a sliver to nearly full.' },
    flakes: { default: 38, min: 10, max: 78, about: 'Number of snowflakes passing through the moonlight.' },
    fall: { default: 1.7, min: 0.65, max: 2.6, about: 'Downward acceleration of the loose snow in clearing radii per second squared.' },
  },
  variants: {
    stillNight: { about: 'A narrow silver path shines through still air under a thin crescent.',
      params: { spread: 0.49, phase: 0.29, fold: 0.025, rise: 0.75 }, parts: { flakes: { off: true } } },
    fullMoon: { about: 'A round moon floods a deep field of powder with bright ice blue.',
      colors: ['#72cdff', '#263373', '#a8baff', '#ffffff'], params: { phase: 1.05, spread: 1.38, rise: 0.43, depth: 1 } },
    roseWinter: { about: 'A pink moon lights a flurry over low violet drifts.',
      colors: ['#d685bc', '#533976', '#ffcaca', '#fff7ec'], params: { flakes: 76, fall: 2.35, depth: 0.65, fold: 0.1 } },
    slopeMoonlight: { about: 'Moonlight spills down tall wind-ridged mountain slopes and whitens the low drifts.',
      colors: ['#93b2de', '#14203d', '#d6e6ff', '#ffffff'],
      params: { radius: 3.15, depth: 1, fold: 0.1, spread: 1.24, rise: 0.77, phase: 0.84, flakes: 14, fall: 0.85 } },
  },
  build(fx) {
    const { radius, depth, fold, spread, rise, phase, flakes, fall } = fx.p as Record<
      'radius' | 'depth' | 'fold' | 'spread' | 'rise' | 'phase' | 'flakes' | 'fall', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const offset = fx.rand.range(-0.19, 0.14);
    const terrain = { depth, fold, phase: fx.rand.range(0, 6.28) };
    const envelope = keys([0, 0], [0.1, 0.92], [0.19, 1], [0.77, 1], [0.87, 0.67], [0.96, 0]);
    const reach = keys([0, -0.19], [0.14, 0.03], [rise * 0.75, 0.82], [rise, 1.34], [1, 1.34]);
    const size = (u: number) => r * envelope(u);
    fx.shape(moonBanks, {
      name: 'drifts', size, dur: 2.6, material: 'ice', glow: 0, color: 'accent', color2: 'primary', color3: 'secondary', p: terrain,
    });
    fx.shape(snowReflection, {
      name: 'moonlight', size, dur: 2.6, material: 'ice', glow: 0.14, color: 'core', color2: 'accent', color3: 'primary',
      p: { ...terrain, spread, offset, reach },
    });
    fx.shape(silverCrescent, {
      name: 'moon', pos: [offset * r, 0.51 * r], dur: 2.6, size: u => 0.47 * r * Math.sqrt(envelope(u)),
      color: 'core', color2: 'accent', color3: 'secondary', material: 'ice', glow: 0.18,
      p: { phase, radius: u => 0.83 * Math.sqrt(envelope(u)) },
    });
    fx.sprites({
      name: 'flakes', sprite: 'mote', count: flakes * fx.intensity, at: 0.04, emit: 1.42, life: [0.54, 0.98],
      from: { shape: 'box', w: 1.63 * r, h: 0.87 * r, at: [0, 0.37 * r] },
      gravity: fall * r, speed: 0, drag: 1.25, size: [0.024 * r, 0.054 * r],
      sizeOver: keys([0, 0], [0.24, 1], [0.66, 0.88], [1, 0]), color: ['secondary', 'primary', 'core'], glow: 0.6,
    });
    fx.sound('shimmer', { at: rise * 1.3, volume: 0.28 });
  },
});
