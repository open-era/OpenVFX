import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mirageDust, mirageEcho, mirageLand, mirageLens, mirageSun } from '../../shapes/dust-mirage.ts';

type Params = 'bend' | 'relief' | 'sunSize' | 'height' | 'grit' | 'speed' | 'veil';

function build(fx: Fx<Params>): void {
  const { bend, relief, sunSize, height, grit, speed, veil } = fx.p as Record<Params, number>;
  const calm = fx.reduced;
  const start = fx.rand.angle();
  const azimuth = fx.rand.range(-0.37, -0.16);
  const phase = (u: number) => start + (calm ? 0.18 * Math.sin(TAU * u) : TAU * u);
  const air = { phase, bend: bend * Math.sqrt(fx.intensity), motion: calm ? 0.12 : 1 };
  const close = { size: keys([0, 1], [0.2, 0.92], [0.74, 0]), p: { bend: keys([0, 1], [0.48, 0]) } };
  const size = 4;

  // Keep the land and sun optional so the same storm can play over game scenery.
  fx.post(mirageLens, { name: 'refraction', anchored: true, p: air, fallback: 'none',
    close: { alpha: keys([0, 1], [0.54, 0]) } });
  fx.shape(mirageSun, { name: 'sun', size, color: 'accent', color2: 'core',
    p: { ...air, radius: sunSize, azimuth }, glow: 0.23, close });
  fx.shape(mirageLand, { name: 'horizon', size, color: 'secondary', color2: 'primary', color3: 'core',
    p: { ...air, relief }, glow: 0, close });
  fx.shape(mirageEcho, { name: 'refraction', size, color: 'primary', color2: 'core', p: air, glow: 0.12, close });
  fx.shape(mirageDust, { name: 'dustBank', size, color: 'primary', color2: 'accent', color3: 'core',
    p: { ...air, height, veil }, glow: 0, close });

  // Wind skims across the fold faster than the distant billows travel.
  const wind = speed * (calm ? 0.24 : 1);
  const pixel = fx.look.theme.pixel > 0;
  fx.sprites({ name: 'sand', sprite: 'spark', rate: grit * fx.intensity * (pixel ? 0.38 : 1),
    from: { shape: 'box', at: [-0.37 * wind, 0.38 + 0.55 * height], w: 5.1, h: 1.2 + 2.9 * height },
    life: [0.52, 1], speed: [0.65 * wind, wind], dir: 0, spread: 0.22, gravity: 0.66,
    size: [0.036, 0.072], aspect: [1.8, 4.4], sizeOver: keys([0, 0], [0.2, 1], [0.65, 0.86], [1, 0]),
    color: ['secondary', 'accent', 'primary'], glow: 0.1,
    each(p) { p.size *= Math.max(0, Math.min(1, (3.82 - Math.abs(p.x)) * 1.8, (p.y + 0.93) * 1.7)); },
    close: { size: keys([0, 1], [0.36, 0]) } });
  fx.sound('whoosh', { loop: true, volume: 0.31 * veil, pitch: 0.5 + 0.06 * speed });
}

export default defineEffect({
  id: 'weather.dust-mirage', category: 'weather', title: 'Dust storm bending the horizon',
  use: 'Place on the desert skyline as a dust storm rolls through, or hide the scenery to bend the game’s own horizon.',
  find: {
    en: ['horizon bending in dust storm', 'sandstorm mirage', 'warped desert skyline', 'dust front heat refraction', 'rippling mesas'],
    zh: ['沙尘暴中弯曲的地平线', '沙漠海市蜃楼', '风沙热浪折射', '沙暴中扭曲的远山'],
  },
  events: ['weather.storm'], kind: 'shimmer', objects: ['sun', 'horizon'], needs: ['scene-image'],
  timing: 'loop', duration: 4, release: 0.8, extent: 4.1, elemental: true,
  params: {
    bend: { default: 0.16, min: 0.065, max: 0.25, about: 'Vertical deflection of the distant skyline as a share of the half span.' },
    relief: { default: 1, min: 0.42, max: 1.65, about: 'Height of the sandstone towers above the refracted shelf.' },
    sunSize: { default: 0.165, min: 0.09, max: 0.23, about: 'Radius of the distorted sun relative to the half span.' },
    height: { default: 0.46, min: 0.28, max: 0.72, about: 'Height of the rolling wall of sand and its flying grit.' },
    grit: { default: 94, min: 32, max: 190, about: 'Number of grains blown across the foreground per second.' },
    speed: { default: 3.4, min: 1.7, max: 5.8, about: 'Horizontal speed of the foreground sand in units per second.' },
    veil: { default: 0.8, min: 0.42, max: 1, about: 'Density of the dust veil and strength of the wind sound.' },
  },
  variants: {
    copperGale: { about: 'A thick ochre gale nearly swallows the sinking sun.', colors: ['#d77734', '#713321', '#ffbc62', '#ffebac'],
      params: { height: 0.7, grit: 172, speed: 5.5, veil: 1, sunSize: 0.21 } },
    saltFlat: { about: 'A low silver mirage crosses a pale salt pan in a thin breeze.', colors: ['#82b9cd', '#395171', '#ffdfa2'],
      params: { relief: 0.45, height: 0.31, bend: 0.08, grit: 43, speed: 2 }, speed: 0.68 },
    foldedCliffs: { about: 'A steep heat lens bows tall cliffs beneath a tiny sun.',
      params: { bend: 0.245, relief: 1.6, sunSize: 0.095, veil: 0.51 }, speed: 1.32 },
  },
  build, reduced: build,
});
