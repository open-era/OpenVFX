import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import { saltCask } from '../../shapes/barrel-salt-plume.ts';
import { billow } from '../../shapes/matter.ts';

export default defineEffect({
  id: 'smoke.barrel-salt-plume',
  title: 'Salt dust from a barrel',
  category: 'smoke',
  use: 'Place at the mouth of an open salt barrel when a knock sends powder up and coarse crystals over the rim.',
  find: {
    en: ['salt dust billowing from barrel', 'salt barrel puff', 'powder rising from a cask', 'cloud of salt grains', 'salt crystals spilling over rim'],
    zh: ['盐桶扬尘', '木桶冒出盐粉', '盐粒从桶口飞出', '盐雾升腾'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.95,
  center: [0, 0.34], extent: 2.05, extentMax: 2.85,
  kind: 'grains', objects: ['barrel'],
  params: {
    barrel: { default: 0.91, min: 0.68, max: 1.12, about: 'Size of the cask and its open mouth.' },
    rise: { default: 1.36, min: 0.94, max: 1.8, about: 'Height reached by the rolling head of powder.' },
    spread: { default: 0.82, min: 0.48, max: 1.14, about: 'Sideways opening of the dust and crystal fan.' },
    radius: { default: 0.76, min: 0.49, max: 1.02, about: 'Radius of the largest billows.' },
    count: { default: 76, min: 30, max: 128, about: 'Number of fine salt grains lifted in the draught.' },
    grain: { default: 0.036, min: 0.024, max: 0.054, about: 'Half-width of a typical salt crystal.' },
    speed: { default: 3.6, min: 2.9, max: 4.2, about: 'Launch speed of coarse grains before they fall back.' },
  },
  variants: {
    sift: { about: 'A slow, fine veil from a gently disturbed barrel.', speed: 0.78, params: { spread: 0.51, grain: 0.024, speed: 2.95, radius: 0.56 } },
    brine: { about: 'Heavy sea salt tumbles out in a low blue fan.', colors: ['#578891', '#24374c', '#a4deda', '#fafdf5'], params: { rise: 0.96, grain: 0.052, spread: 1.12, count: 44 } },
    pinkSalt: { about: 'A tall rose-coloured burst of freshly ground rock salt.', colors: ['#c67357', '#663643', '#ffb496', '#fff4e8'], params: { rise: 1.72, count: 118, speed: 4.1, radius: 0.94 } },
  },
  build(fx) {
    const { barrel, rise, spread, radius, count, grain, speed } = fx.p as Record<'barrel' | 'rise' | 'spread' | 'radius' | 'count' | 'grain' | 'speed', number>;
    const calm = fx.reduced ? 0.68 : 1;
    const k = Math.sqrt(fx.intensity);
    const lift = rise * calm;
    const lean = fx.rand.range(-0.18, 0.18);
    const mouth = barrel * 0.39;
    const up = Math.PI / 2;
    const hold = keys([0, 0.92], [0.045, 1], [0.73, 1], [0.84, 0.92], [0.98, 0]);
    fx.shape(saltCask, {
      name: 'barrel', dur: 1.88, size: u => barrel * hold(u), pos: u => [0, -0.70 * barrel * hold(u)],
      color: 'primary', color2: 'secondary', color3: 'core', p: { grain: fx.rand.range(0, 16) },
      alpha: fade(0.035, 0.23), glow: 0,
    });

    // The first curl splits at the lip. Smaller, later rolls fill in the throat beneath it.
    for (let i = 0; i < 7; i++) {
      const side = i === 0 ? 0 : i % 2 ? -1 : 1;
      const tier = Math.floor((i + 1) / 2);
      const reach = lift * (1.1 - tier * 0.24) * fx.rand.range(0.9, 1.06);
      const fan = spread * side * fx.rand.range(0.49, 0.81) * (1.16 - tier * 0.2);
      const width = radius * (1.16 - 0.17 * tier) * fx.rand.range(0.9, 1.12) * k;
      const turn = fx.rand.range(-0.6, 0.6);
      fx.shape(billow, {
        name: 'powder', at: 0.045 + i * 0.081, dur: 1.43 - tier * 0.095,
        pos: u => [lean * u + fan * ease.out(u), reach * ease.out(u)],
        size: u => width * (0.31 + 0.84 * ease.out(u)), rot: u => turn - side * u * calm,
        color: 'core', color2: 'accent', color3: 'primary', material: 'steam', glow: 0,
        p: { age: u => u, light: u => 0.84 * (1 - u) }, alpha: fade(0.13, 0.56),
      });
    }

    // A narrow pulse keeps the source legible even when the outer rolls split wide.
    fx.shape(billow, {
      name: 'powder', at: 0.06, dur: 1.04, color: 'core', color2: 'accent', color3: 'primary',
      material: 'steam', glow: 0, pos: u => [lean * 0.25 * u, lift * (0.06 + 0.24 * u)],
      size: [u => mouth * (0.62 + 0.6 * u), u => lift * (0.17 + 0.38 * u)],
      p: { age: u => 0.18 + 0.65 * u, light: 0.62 }, alpha: fade(0.12, 0.4),
    });
    const from = { shape: 'line', from: [-mouth, 0], to: [mouth, 0] } as const;
    fx.sprites({
      name: 'dust', sprite: 'square', at: 0.06, count: count * fx.intensity, emit: 0.57, from,
      life: [0.69, 1.19], dir: up - lean, spread: spread * 1.95, speed: [1.45 * lift, 2.47 * lift],
      drag: 1.92, gravity: -0.58 * lift, spin: [-3, 3], rot: [-1, 1],
      size: [grain * 0.71, grain * 1.35], sizeOver: keys([0, 0.5], [0.24, 1], [0.72, 0.84], [1, 0]),
      color: ['primary', 'accent', 'core', 'core'], material: 'steam', alphaOver: fade(0.06, 0.38), glow: 0.08,
    });
    fx.sprites({
      name: 'crystals', sprite: 'square', at: 0.085, count: count * 0.39 * fx.intensity, emit: 0.33, from,
      life: [0.62, 0.99], dir: up, spread: spread * 1.95, speed: [speed * 0.7 * calm, speed * calm],
      drag: 1.18, gravity: 6.6 * calm, spin: [-6 * calm, 6 * calm], rot: [-1.5, 1.5],
      size: [grain, grain * 1.72], sizeOver: keys([0, 0.65], [0.22, 1], [0.66, 0.92], [1, 0]),
      color: ['core', 'core', 'accent', 'primary'], material: 'ice', alphaOver: fade(0.035, 0.29), glow: 0,
    });
    fx.sound('hit', { volume: 0.36, pitch: 0.82 });
  },
});
