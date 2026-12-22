import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { amberFruit, fruitLeaf } from '../../shapes/amber-fruit.ts';

type Params = 'count' | 'length' | 'spread' | 'radius' | 'leafSize' | 'ripen' | 'curl';
const duration = 2.4;

function bunch(fx: Fx<Params>, calm: boolean): void {
  const { count, length, spread, radius, leafSize, ripen, curl } = fx.p;
  const scale = Math.sqrt(fx.intensity);
  const stage = (x: number) => ease.smooth(clamp01(x));
  const close = (u: number) => 1 - stage((u - 0.72) / 0.235);
  const fruitColor = fx.recoloured('fruit') ? 'primary' : 'gold';
  const leafColor = fx.recoloured('leaves') ? 'accent' : 'good';
  const timing = { dur: duration, glow: 0 };
  const top = 0.88;

  for (const side of [-1, 1, 0]) {
    const reach = length * (side === 0 ? 1 : 0.72 + 0.11 * fx.rand.next());
    const phase = fx.rand.next() * 6;
    const zFan = side === 0 ? 0.68 : side < 0 ? -0.52 : -0.24;
    const n = Math.floor((Math.round(count) + (side === 0 ? 2 : side === 1 ? 1 : 0)) / 3);
    const path = (s: number, u: number): Vec3 => {
      const wave = Math.sin(s * 5 + phase + (calm ? 0 : u * 6));
      const zWave = Math.cos(s * 5 + phase + (calm ? 0 : u * 6));
      const x = side * spread * (1 - (1 - s) ** 4) + curl * wave * s;
      const z = zFan * spread * (1 - (1 - s) ** 4) + curl * zWave * s;
      return [scale * x, scale * (top - s * reach), scale * z];
    };
    fx.ribbon({
      ...timing, name: 'stems', color: ['secondary', 'accent'], path, segments: 20,
      head: u => (calm ? 1 : ease.out(clamp01(u / (ripen * 0.75)))) * close(u),
      width: u => 0.113 * scale * close(u) * stage(u / 0.07), taper: s => 1 - 0.42 * s,
    });
    for (let i = 0; i < n; i++) {
      const s = 0.24 + 0.76 * i / (n - 1);
      const dir = (i % 2 === 0 ? 1 : -1) * (side || 1);
      const start = ripen * (0.12 + s * 0.63 + fx.rand.next() * 0.08);
      const r = radius * (0.88 + fx.rand.next() * 0.2);
      const arrival = (u: number) => clamp01((u - start) / 0.16);
      const weight = (u: number) => {
        const a = arrival(u);
        return ease.outCubic(a) * (1 + (calm ? 0 : 0.13 * Math.sin(Math.PI * a)))
          * (1 - stage((u - (0.73 - s * 0.12)) / 0.19));
      };
      fx.shape(amberFruit, {
        ...timing, name: 'fruit', facing: 'camera', color: fruitColor, color2: 'secondary', color3: 'core',
        size: u => r * scale * weight(u),
        pos: u => {
          const [x, y, z] = path(s, u);
          const slide = calm ? 0 : (1 - ease.outCubic(arrival(u))) * 0.56;
          return [
            x + scale * dir * (slide + r * 0.5 * weight(u)),
            y - scale * r * 0.48 * weight(u),
            z + scale * dir * r * 0.35 * weight(u),
          ];
        },
        rot: u => dir * (0.23 + (calm ? 0 : (1 - arrival(u)) * 0.8)),
        p: { shine: u => 1 - stage(Math.abs(u - start - 0.2) * 10) },
      });
    }
  }

  for (const side of [-1, 1]) {
    const tilt = side < 0 ? 0.4 : 0.17;
    const size = (u: number) => leafSize * scale * ease.outCubic(clamp01(u / 0.18)) * close(u);
    fx.shape(fruitLeaf, {
      ...timing, name: 'leaves', color: leafColor, color2: 'secondary', color3: 'accent',
      facing: [side * 0.36, 0.28, 0.89],
      pos: u => [side * size(u) * 0.74, scale * top + size(u) * tilt * 0.74, side * size(u) * 0.22],
      size, rot: tilt * side,
    });
  }
  fx.sound('rise', { volume: 0.26, pitch: 1.12 });
  fx.sound('pop', { at: duration * ripen * 0.47, volume: 0.28, pitch: 1.3 });
  fx.sound('sparkle', { at: duration * (ripen * 0.8 + 0.12), volume: 0.32 });
}

export default defineEffect({
  id: 'nature.amber-fruit-strands',
  title: 'Amber fruit gathering in strands',
  category: 'nature',
  use: 'Place at the middle of a ripening bunch as amber berries gather along three hanging stems.',
  find: {
    en: ['amber fruit gathering in strands', 'golden berries ripening', 'hanging fruit cluster', 'harvest bunch'],
    zh: ['琥珀色果实聚成串', '金黄浆果成熟', '下垂果串', '果实丰收'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration,
  extent: 1.48,
  extentMax: 1.95,
  kind: 'growth',
  objects: ['stems', 'leaves'],
  params: {
    count: { default: 10, min: 7, max: 11, about: 'Total fruit shared across the three hanging stems.' },
    length: { default: 1.91, min: 1.55, max: 2.28, about: 'Length of the central stem.' },
    spread: { default: 0.65, min: 0.46, max: 0.91, about: 'How far the two shorter stems fan out.' },
    radius: { default: 0.25, min: 0.18, max: 0.3, about: 'Size of the ripe berries.' },
    leafSize: { default: 0.58, min: 0.37, max: 0.81, about: 'Length of the leaves at the crown.' },
    ripen: { default: 0.44, min: 0.24, max: 0.56, about: 'Fraction of the play spent filling the bunch.' },
    curl: { default: 0.1, min: 0.02, max: 0.19, about: 'Sideways bend in each stem.' },
  },
  variants: {
    currants: {
      about: 'Long fine strings of red currants for a summer harvest.',
      colors: ['#e52b45', '#841435', '#72ba42'], params: { count: 11, radius: 0.19, length: 2.2 },
    },
    plum: {
      about: 'A few fat purple plums gather slowly on short stems.',
      colors: ['#9753cf', '#462360', '#b9cd54'], params: { count: 7, radius: 0.3, length: 1.64 }, speed: 0.8,
    },
    quickPick: {
      about: 'A small golden cluster fills quickly for an item pickup.',
      scale: 0.68, speed: 1.6, params: { spread: 0.5, ripen: 0.28, count: 8 },
    },
  },
  build(fx) { bunch(fx, false); },
  reduced(fx) { bunch(fx, true); },
});
