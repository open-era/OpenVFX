import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { billow } from '../../shapes/matter.ts';

export default defineEffect({
  id: 'smoke.mist-shadow',
  title: 'Swelling white mist and its shadow',
  category: 'smoke',
  use: 'Place at ground level where a bank of white mist should swell up, shade the floor and break apart.',
  find: {
    en: ['white mist swelling casting shadow', 'billowing white fog', 'mist bank with a moving ground shadow', 'pale vapour cloud'],
    zh: ['白雾膨胀投下阴影', '翻涌的白雾', '雾团地面投影', '白色水汽散开'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.4, center: [0, 0.63], extent: 2.15, extentMax: 4.4,
  kind: 'vapour', objects: [],
  params: {
    radius: { default: 1, min: 0.72, max: 1.28, about: 'Scale of the bank and the shadow it casts.' },
    spread: { default: 1.06, min: 0.68, max: 1.38, about: 'Distance the outer folds roll to either side.' },
    rise: { default: 0.78, min: 0.36, max: 1.18, about: 'Height the crown gains above the low curls.' },
    swell: { default: 0.55, min: 0.3, max: 0.83, about: 'Fraction of each fold’s life spent inflating.' },
    cast: { default: 0.56, min: 0.16, max: 0.92, about: 'Shadow offset per unit of cloud height.' },
    shade: { default: 0.68, min: 0.32, max: 0.94, about: 'Density of the overlapping shadows on the floor.' },
    count: { default: 18, min: 7, max: 36, about: 'Number of small tufts separating from the bank.' },
  },
  variants: {
    lowFog: { about: 'A slow sheet of fog rolls out close to the ground.', speed: 0.72, params: { rise: 0.36, spread: 1.38, swell: 0.8, cast: 0.24 } },
    sunlit: { about: 'A high puff in low sunlight throws a long, deep shadow.', params: { rise: 1.18, cast: 0.92, shade: 0.94, spread: 0.72 } },
    breath: { about: 'A small quick exhalation leaves only a faint patch of shade.', scale: 0.68, speed: 1.48, params: { swell: 0.32, shade: 0.32, count: 8 } },
  },
  build(fx) {
    const { radius, spread, rise, swell, cast, shade, count } = fx.p as Record<'radius' | 'spread' | 'rise' | 'swell' | 'cast' | 'shade' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const grow = (u: number) => 0.13 + 0.87 * ease.out(Math.min(1, u / swell));
    const clear = keys([0, 0], [0.13, 1], [0.49, 1], [0.72, 0.67], [0.94, 0], [1, 0]);
    // Each fold and its footprint share the same expansion, drift and release clock.
    const folds = [
      [0, 1, 1.06, 0], [-0.58, 0.56, 0.85, 0.09], [0.61, 0.49, 0.88, 0.14],
      [0.93, 0.17, 0.58, 0.31], [-0.96, 0.12, 0.55, 0.25], [-0.14, 0.24, 0.8, 0.2],
    ].map(([side, height, width, delay]) => {
      const dx = (side! + fx.rand.range(-0.09, 0.09)) * spread;
      const dy = height! * rise * fx.rand.range(0.9, 1.1);
      const size = width! * r * fx.rand.range(0.94, 1.06);
      const at = delay! * swell * 1.8;
      const x = (u: number) => r * dx * (grow(u) * 0.8 + u * 0.39);
      const y = (u: number) => r * (0.12 + grow(u) * (0.26 + dy * 0.76) + u * (dy * 0.42 + 0.23));
      return { at, dur: 2.32 - at - (1 - height!) * 0.18, x, y, size };
    });
    for (const { at, dur, x, y, size } of folds) {
      fx.shape(billow, {
        name: 'shadow', space: 'ground', volumetric: false, at, dur,
        pos: u => [x(u) + cast * y(u), -0.09 * y(u)],
        size: [u => 1.28 * size * grow(u), u => 0.45 * size * grow(u)],
        p: { age: u => 0.1 + 0.91 * u, relief: 0.3 }, color: 'dark', color2: 'dark', color3: 'ink',
        alpha: u => shade * clear(u) * (1 - u * u), glow: 0,
      });
    }
    fx.field({
      name: 'tufts', sprite: 'puff', count: Math.round(count * fx.intensity), at: 0.17, emit: 0.61,
      from3d: { shape: 'box', at: [0, 0.48 * r, 0], w: 1.68 * spread * r, h: 0.38 * r, d: 0.78 * r },
      life: [0.78, 1.45], speed: [0.14 * r, 0.56 * r], gravity: -0.78 * rise * r, drag: 0.9,
      size: [0.07 * r, 0.18 * r], sizeOver: keys([0, 0.3], [0.42, 1.25], [0.74, 1], [1, 0]),
      flow: { strength: 0.18 * r, scale: 0.62, z: 0.16 * r },
      color: ['primary', 'accent', 'core'], material: 'steam', alpha: flat ? 0.58 : 0.48, alphaOver: fade(0.25, 0.5), glow: 0,
    });
    for (const [i, { at, dur, x, y, size }] of folds.entries()) {
      const crown = i < 3;
      const light = fx.rand.range(1.93, 2.34);
      fx.volume({
        name: crown ? 'crown' : 'skirt', material: 'steam', fallback: billow, at, dur,
        pos: u => [x(u), y(u)], thickness: crown ? 0.85 : 0.54, density: 1.15,
        size: [u => size * 1.19 * grow(u), u => size * (crown ? 1.1 : 0.72) * grow(u)],
        turbulence: 0.76, flow: 0.43,
        color: 'primary', color2: 'accent', color3: 'core',
        p: { light: light + Math.PI, age: u => 0.08 + 0.87 * u, relief: 0.58 },
        alpha: u => clear(u) * (flat ? 1 : 0.83), glow: 0,
      });
    }
    fx.sound('whoosh', { pitch: 0.6, volume: 0.23 });
  },
});
