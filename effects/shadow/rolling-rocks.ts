import { clamp01, defineEffect, ease, type Fx } from '../../core/index.ts';
import { rockContact, rollingStone } from '../../shapes/shadow-rolling-rocks.ts';

function roll(fx: Fx, calm: boolean) {
  const { count, radius, travel, spread, length, slope, spin, bevel } = fx.p as Record<'count' | 'radius' | 'travel' | 'spread' | 'length' | 'slope' | 'spin' | 'bevel', number>;
  const n = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const run = travel * (calm ? 0.22 : 1);
  const stones = Array.from({ length: n }, (_, i) => {
    const lane = i / (n - 1);
    const r = k * radius * (i === Math.floor(n / 2) ? 1 : fx.rand.range(0.63, 0.86));
    const cut = fx.rand.angle();
    const start = fx.rand.angle();
    const offset = (i % 2 ? 0.27 : -0.26) + fx.rand.range(-0.21, 0.21) + 0.42 * (lane - 0.5);
    const y = spread * (0.5 - lane) + 0.12;
    const at = (i % 2 ? 0 : 0.09) + 0.11 * lane;
    const dur = fx.duration - at - 0.05 - 0.13 * (1 - lane);
    const size = (u: number) => r * ease.inOut(clamp01(Math.min(u / 0.14, (1 - u) / 0.19)));
    const distance = (u: number) => run * (u * (0.76 + 0.24 * u) - 0.5);
    const x = (u: number) => 0.86 + offset + distance(u);
    const turn = (u: number) => start - spin * distance(u) / (0.78 * r);
    // Lift the centre by the exact support of the turned octagon. Its corners, not a
    // separate bounce curve, determine when the weight tips onto the next face.
    const height = (u: number) => {
      let h = 0;
      const angle = turn(u);
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        const rad = 0.81 + 0.064 * Math.cos(3 * a + cut) + 0.048 * Math.sin(2 * a - cut);
        h = Math.max(h, -rad * Math.sin(a + angle));
      }
      return h * size(u);
    };
    return { at, dur, x, y, size, height, turn, cut };
  });
  for (const { at, dur, x, y, size, height, turn, cut } of stones) {
    fx.shape(rollingStone, {
      name: 'shadows', at, dur, glow: 0,
      pos: u => [x(u) - length * height(u), y - slope * height(u)],
      size: [u => size(u) * (1.46 + length), u => size(u) * slope],
      color: 'secondary', color2: 'primary', p: { cast: 1, slant: length, turn, cut },
    });
    fx.shape(rockContact, {
      name: 'contact', at, dur, glow: 0, color: 'secondary',
      pos: u => [x(u), y], size: [u => size(u) * 0.92, u => size(u) * 0.22],
    });
  }
  for (const { at, dur, x, y, size, height, turn, cut } of stones) {
    fx.shape(rollingStone, {
      name: 'rocks', at, dur, size, glow: 0, pos: u => [x(u), y + height(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { turn, cut, bevel },
    });
  }
  fx.sound('heavy', { at: 0.23, pitch: 0.69, volume: 0.42 });
  fx.sound('hit', { at: 0.69, pitch: 0.65, volume: 0.22 });
  fx.sound('heavy', { at: 1.18, pitch: 0.86, volume: 0.29 });
}

export default defineEffect({
  id: 'shadow.rolling-rocks',
  title: 'Rolling rocks casting long shadows',
  category: 'shadow',
  use: 'Place at the middle of a rockslide to send tumbling stones to the right with long shadows trailing down and left.',
  find: {
    en: ['rolling rocks casting long shadows', 'tumbling boulders', 'low sun rockslide', 'moving stone silhouettes'],
    zh: ['滚石投下长影', '巨石滚动', '落日下的岩石阴影', '山崩滚石'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 2.2,
  extent: 3.85,
  extentMax: 6.4,
  kind: 'shadow',
  objects: [],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of rocks crossing the path.' },
    radius: { default: 0.74, min: 0.51, max: 0.94, about: 'Size of the largest stone and its projected outline.' },
    travel: { default: 3.8, min: 2.4, max: 4.9, about: 'Distance rolled during the crossing, controlling ground speed.' },
    spread: { default: 3.1, min: 2.4, max: 4.2, about: 'Vertical separation of the first and last tracks.' },
    length: { default: 2.05, min: 1.1, max: 2.85, about: 'Horizontal shadow length per unit of rock height.' },
    slope: { default: 0.88, min: 0.52, max: 1.2, about: 'Downward projection of each shadow per unit of height.' },
    spin: { default: 1, min: 0.28, max: 1.35, about: 'Rolling speed relative to travel, from skidding to free spin.' },
    bevel: { default: 0.31, min: 0.18, max: 0.48, about: 'Width of the chipped planes around each face.' },
  },
  variants: {
    sliding: {
      about: 'Long rock shadows slide across the ground without the stones, for an offscreen rockfall.',
      parts: { rocks: { off: true } }, params: { length: 2.65, slope: 1.13, spin: 0.36 },
      colors: ['#b4c7ed', '#8495c8', '#d5d6ef'], speed: 0.82,
    },
    sandstone: {
      about: 'Two broad sandstone boulders roll slowly through low amber light.',
      colors: ['#d7834c', '#633634', '#ffe19a'], params: { count: 2, radius: 0.92, bevel: 0.44, spread: 2.5 }, speed: 0.74,
    },
    scree: {
      about: 'A fast scatter of small slate fragments tumbles down a wider track.',
      colors: ['#a1b5cb', '#74859f', '#deecf4'], params: { count: 4, radius: 0.65, travel: 4.8, length: 1.75, spread: 4 }, speed: 1.36,
    },
    cairnShadows: {
      about: 'Four heavy stones drift slowly in a tight row while their long shadows stretch down-left and meet between them.',
      colors: ['#d8b88c', '#3f3a64', '#ffd98f'],
      params: { count: 4, radius: 0.94, travel: 2.4, spread: 3, length: 2.85, slope: 1.2, spin: 0.3 },
      speed: 0.5,
    },
  },
  build(fx) { roll(fx, false); },
  reduced(fx) { roll(fx, true); },
});
