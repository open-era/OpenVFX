import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { sproutCloud } from '../../shapes/raincloud-sprouts.ts';

type Controls = 'height' | 'leaf' | 'span' | 'curl' | 'width' | 'altitude' | 'drops' | 'fallTime';
const duration = 3.2;
const shootLife = 3.13;
const rise = (t: number, start: number, span: number) => ease.smooth(clamp01((t - start) / span));

function growth(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { height, leaf, span, curl, width, altitude, drops, fallTime } = fx.p as Record<Controls, number>;
    const phase = TAU * fx.rand.next();
    const sway = (t: number) => calm ? 0 : Math.sin(phase + t * 4.5);
    const weight = Math.sqrt(fx.intensity);
    const green = fx.recoloured('shoots') ? 'primary' : 'good';
    const mist = fx.recoloured('vapour') ? 'accent' : 'good';
    const underside = altitude - 0.29 * width;

    // Each pair of leaves opens at its own joint. The blade folds out from the midrib.
    for (const side of [-1, 1, 0]) {
      const x = span * side;
      const h = height * (side === 0 ? 1 : 0.68 + fx.rand.next() * 0.13);
      const lean = side * 0.11 + (fx.rand.next() - 0.5) * 0.12;
      const at = Math.abs(side) * (0.09 + 0.08 * fx.rand.next());
      const open = (t: number) => 1 - rise(t, 2.55 + at, 0.41);
      const stem = (s: number, t: number): Vec2 => [
        x + lean * s * s + 0.042 * Math.sin(s * 5 + phase) * s + 0.034 * s * sway(t),
        h * s * open(t),
      ];
      fx.ribbon({
        name: 'shoots', dur: shootLife, segments: 14, path: (s, u) => stem(s, u * shootLife),
        head: u => ease.outCubic(clamp01((u * shootLife - at) / 0.65)),
        width: u => 0.093 * weight * open(u * shootLife), taper: s => 1.2 - 0.8 * s,
        color: ['secondary', green, green], glow: 0.11,
      });
      for (let j = 0; j < 4; j++) {
        const dir = j % 2 === 0 ? -1 : 1;
        const joint = 0.33 + j * 0.207;
        const length = leaf * (side ? 0.82 : 1) * (0.9 + 0.18 * fx.rand.next());
        const unfold = (t: number) => rise(t, at + 0.085 + 0.09 * j, 0.31) * open(t);
        const blade = (s: number, u: number): Vec2 => {
          const t = u * shootLife;
          const [ax, ay] = stem(joint, t);
          const g = unfold(t);
          const arc = 0.2 * Math.sin(Math.PI * s);
          return [ax + dir * length * g * s, ay + length * g * (arc + s * (0.97 - 0.52 * g + 0.08 * j))];
        };
        const taper = (s: number) => Math.sin(Math.PI * s) ** 0.82;
        fx.ribbon({
          name: 'shoots', dur: shootLife, path: blade, segments: 14, taper,
          width: u => 0.6 * length * unfold(u * shootLife) * weight,
          color: [green, green, fx.recoloured('shoots') ? 'accent' : 'primary'], glow: 0.08,
        });
        fx.ribbon({
          name: 'shoots', dur: shootLife, path: blade, segments: 9, head: 0.81,
          width: u => 0.072 * length * unfold(u * shootLife) * weight, taper: s => 1 - s,
          color: ['core', green], glow: 0.18,
        });
      }
      // A curl leaves each shoot, travels into the crown and is absorbed there.
      const [tx, ty] = stem(1, 0.64);
      const wave = fx.rand.next() * TAU;
      for (let j = 0; j < (calm ? 1 : 2); j++) {
        const timing = { at: 0.43 + at + j * 0.32, dur: calm ? 1.18 : 0.92 };
        const path = (s: number, u: number): Vec2 => [
          tx * (1 - 0.85 * s) + curl * Math.sin(s * TAU + wave + u * (calm ? 0 : 2)) * Math.sin(s * Math.PI),
          ty + s * (altitude - ty),
        ];
        const head = (u: number) => rise(u, 0, 0.68);
        fx.ribbon({
          name: 'vapour', ...timing, segments: 25, path, head, tail: u => rise(u, 0.34, 0.66),
          width: u => weight * (j ? 0.105 : 0.164) * Math.sin(Math.PI * u),
          taper: s => 0.25 + 0.75 * Math.sin(s * Math.PI), color: [mist, 'accent', 'core'], glow: 0.48,
        });
        fx.shape(disc, {
          name: 'vapour', ...timing, pos: u => path(head(u), u),
          size: u => weight * (j ? 0.135 : 0.19) * Math.sin(Math.PI * clamp01(u / 0.74)),
          color: mist, color2: 'core', glow: 0.29, p: { hole: -0.1, radius: 0.59, bloom: 0.22 },
        });
      }
    }

    const life = calm ? fallTime * 1.26 : fallTime;
    const thickness = (fx.look.edge > 0.2 ? 0.084 : 0.047) * weight / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'rain', sprite: fx.look.outline > 0 ? 'mote' : 'spark', at: 1.49,
      count: drops * fx.intensity, emit: 0.96, life,
      from: { shape: 'box', w: 1.26 * width, h: 0.05, at: [0, underside] },
      speed: 0, gravity: 2 * underside / (life * life), rot: 'velocity',
      size: [thickness, thickness * 1.4], aspect: [2.1, 3.7],
      sizeOver: keys([0, 0], [0.18, 1], [0.78, 0.88], [1, 0]),
      color: fx.look.solid > 0 ? ['accent', 'accent', 'primary'] : ['primary', 'core', 'accent'], glow: 0.24,
    });
    const swell = (u: number) => rise(u, 0, 0.37) * (1 - rise(u, 0.77, 0.23));
    fx.shape(sproutCloud, {
      name: 'cloud', at: 0.8, dur: 1.99,
      pos: u => [0.045 * sway(u * 1.99), altitude + 0.036 * sway(1.99 * u + 0.26)],
      size: [u => width * swell(u), u => 0.54 * width * swell(u)],
      p: { wings: u => rise(u, 0.09, 0.29), lean: u => 0.046 * sway(u * 1.99) },
      color: 'primary', color2: 'secondary', color3: fx.recoloured('cloud') ? 'accent' : 'core', glow: 0.05,
    });
    fx.sound('rain', { at: 1.48, volume: 0.26 + drops / 180 });
  };
}

export default defineEffect({
  id: 'nature.raincloud-sprouts', title: 'Sprouts summon rain clouds', category: 'nature',
  use: 'Play at soil level when new growth releases vapour that gathers into a cloud and waters the shoots.',
  find: {
    en: ['green growth forming rain clouds', 'sprouts summon rain', 'leaves making a raincloud', 'plant transpiration', 'garden rain spell'],
    zh: ['绿芽生长形成雨云', '植物蒸腾凝云降雨', '嫩芽唤雨', '花园降雨术'],
  },
  events: ['spell.cast'], timing: 'once', duration, kind: 'growth', objects: [],
  center: [0, 1.62], extent: 1.95, extentMax: 2.42,
  params: {
    height: { default: 1.1, min: 0.76, max: 1.32, about: 'Height of the tallest shoot before its leaves unfold.' },
    leaf: { default: 0.49, min: 0.34, max: 0.58, about: 'Length and breadth of each opening leaf.' },
    span: { default: 0.86, min: 0.65, max: 1.14, about: 'Distance from the centre shoot to either neighbour.' },
    curl: { default: 0.25, min: 0.08, max: 0.49, about: 'Sideways bend of the vapour rising from each tip.' },
    width: { default: 1.76, min: 1.28, max: 2.13, about: 'Half-width of the cloud frame and spread of the shower.' },
    altitude: { default: 2.56, min: 2.33, max: 2.95, about: 'Height where the rising moisture condenses.' },
    drops: { default: 42, min: 18, max: 76, about: 'Number of raindrops released over the garden.' },
    fallTime: { default: 0.42, min: 0.32, max: 0.54, about: 'Seconds for rain to reach the roots under normal gravity.' },
  },
  variants: {
    dew: { about: 'A compact seedling patch calls down a sparse slow shower.', scale: 0.78, params: { drops: 18, span: 0.67, height: 0.8, width: 1.31, fallTime: 0.53 } },
    monsoon: { about: 'A wide indigo bank pours sheets of fast rain over spreading shoots.', colors: ['#42b4cc', '#423e90', '#a4eafd'], parts: { shoots: { colors: '#59da80' } }, params: { span: 1.11, drops: 75, width: 2.1, fallTime: 0.33 } },
    orchard: { about: 'Tall golden leaves send broad curling plumes into a high peach cloud.', colors: ['#ffab78', '#bc507c', '#ffe9ac'], parts: { shoots: { colors: '#cdd846' } }, params: { altitude: 2.91, curl: 0.46, height: 1.3, leaf: 0.57 } },
  },
  build: growth(false), reduced: growth(true),
});
