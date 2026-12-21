import { defineEffect, keys } from '../../core/index.ts';
import { roostCloud, skyWhale, whaleShelf } from '../../shapes/sky-whale-roost.ts';

const circle = 2 * Math.PI;
// Resting stations: horizontal offset, height, relative length, direction of travel.
const stations: readonly [number, number, number, number][] = [
  [-0.25, 0.27, 1.28, 1], [1.02, -0.75, 0.88, -1], [-1.08, -0.8, 0.68, 1],
  [1.59, 0.57, 0.54, -1], [0.04, -1.39, 0.52, 1], [-1.67, 1.02, 0.45, 1],
];

export default defineEffect({
  id: 'ambient.sky-whale-roost', title: 'Sky whale roost', category: 'ambient',
  use: 'Place in the air just below a floating cliff to gather a pod of sky whales in its shelter.',
  find: {
    en: ['sky whales clustering under ledge', 'flying whales', 'airborne whale pod', 'whales sheltering beneath an overhang', 'cloud whale gathering'],
    zh: ['空鲸在岩架下聚集', '飞鲸群', '云海鲸鱼', '浮空岛下的鲸群'],
  },
  events: ['ambient.dust'], kind: 'flock', objects: ['ledge'], elemental: true,
  timing: 'loop', duration: 6, release: 0.8, extent: 3, extentMax: 3.7,
  params: {
    count: { default: 4, min: 2, max: 6, about: 'Number of whales that gather at the cliff.' },
    length: { default: 1, min: 0.78, max: 1.12, about: 'Body length relative to the resting stations.' },
    girth: { default: 1, min: 0.78, max: 1.18, about: 'Depth of the whales’ barrel-shaped chests.' },
    glide: { default: 0.84, min: 0.28, max: 1.12, about: 'Distance travelled inward from the edges of the pod.' },
    bob: { default: 0.105, min: 0.035, max: 0.16, about: 'Vertical swing of the hovering whales.' },
    ledgeWidth: { default: 2.64, min: 2.05, max: 3.18, about: 'Half span of the shelter over the pod.' },
    crag: { default: 0.88, min: 0.35, max: 1.14, about: 'Depth of the broken rock teeth beneath the shelf.' },
    mist: { default: 0.9, min: 0.5, max: 1.22, about: 'Length of the windblown clouds below the roost.' },
    dust: { default: 9, min: 3, max: 18, about: 'Sunlit specks crossing the updraft each second.' },
  },
  variants: {
    nursery: { about: 'A close pair floats lazily under a short ledge.', params: { count: 2, glide: 0.32, ledgeWidth: 2.1, length: 1.1 }, speed: 0.72 },
    migration: { about: 'Six smaller whales converge from both sides in a brisk crosswind.', params: { count: 6, length: 0.8, glide: 1.1, mist: 1.18 }, speed: 1.3 },
    moonrise: { about: 'A violet and silver pod hovers above the clouds without a rocky roof.', colors: ['#9484ef', '#453883', '#9ce6ff', '#fff8df'], parts: { ledge: { off: true } }, params: { bob: 0.15, dust: 16 } },
  },
  build(fx) {
    const { count, length, girth, glide, bob, ledgeWidth, crag, mist, dust } = fx.p as Record<
      'count' | 'length' | 'girth' | 'glide' | 'bob' | 'ledgeWidth' | 'crag' | 'mist' | 'dust', number>;
    const motion = fx.reduced ? 0.18 : 1;
    const k = Math.sqrt(fx.intensity);
    const close = { size: keys([0, 1], [0.23, 0.94], [0.86, 0]) };
    for (const side of [-1, 1]) {
      const phase = fx.rand.next() * circle;
      fx.shape(roostCloud, {
        name: 'clouds', size: [mist * k, mist * 0.32 * k], color: 'secondary', color2: 'primary',
        pos: u => [side * 1.44 + motion * 0.34 * Math.sin(circle * u + phase), -2.01 + 0.08 * side],
        close, glow: 0.05,
      });
    }
    fx.sprites({
      name: 'dust', sprite: 'mote', rate: dust * fx.intensity, life: [0.8, 1.5],
      from: { shape: 'box', w: 4.35, h: 2.2, at: [0, -0.51] }, speed: [0.04, 0.17],
      gravity: -0.42, size: [0.03, 0.069], sizeOver: keys([0, 0], [0.3, 1], [0.68, 0.76], [1, 0]),
      color: ['primary', 'core', 'accent'], glow: 0.4, close: { size: keys([0, 1], [0.32, 0]) },
    });
    fx.shape(whaleShelf, {
      name: 'ledge', size: [ledgeWidth, 0.64], pos: [0.13, 1.78], color: 'secondary', color2: 'primary',
      color3: 'accent', glow: 0, p: { crag }, close: { size: keys([0, 1], [0.42, 0.96], [0.95, 0]) },
    });
    for (let i = Math.round(count) - 1; i >= 0; i--) {
      const [x, y, span, facing] = stations[i]!;
      const phase = circle * fx.rand.next();
      const radius = span * length * (0.97 + 0.06 * fx.rand.next()) * k;
      const travel = glide * motion * (i === 3 || i === 5 ? 0.74 : 1);
      const stroke = (u: number) => 2 * circle * u + phase;
      const outward = (u: number) => (0.5 + 0.5 * Math.cos(circle * u - 0.19 * i)) ** 2;
      fx.shape(skyWhale, {
        name: i === 0 ? 'matriarch' : 'companions',
        size: [radius, radius * 0.56], color: i === 0 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        pos: u => [x - facing * travel * outward(u), y + motion * (bob * Math.sin(stroke(u)) - 0.33 * outward(u))],
        rot: u => facing * motion * (0.085 * Math.cos(stroke(u)) + 0.13 * Math.sin(circle * u)),
        p: { girth, facing, beat: u => motion * Math.sin(stroke(u) - 1.15), fin: u => motion * Math.cos(stroke(u)) },
        glow: 0.04, close,
      });
    }
    fx.sound('wind', { loop: true, volume: 0.18 });
  },
});
