import { defineEffect, ease, fall } from '../../core/index.ts';
import { disc, burst } from '../../shapes/basic.ts';
import { clayBlank, clayFurrow } from '../../shapes/clay-rune-carving.ts';

type Controls = 'radius' | 'grain' | 'cut' | 'fan' | 'carveTime' | 'point' | 'chips';
const smooth = (v: number) => ease.smooth(Math.min(1, Math.max(0, v)));

// Lift the point between the crown, descending stroke and final fork.
function contact(t: number, fan: number, r: number): [number, number] {
  const corners = [[0, 0.62], [-0.31, 0.28], [0, -0.025], [0.31, 0.28], [0, 0.62],
    [0, -0.015], [0, -0.65], [0, -0.385], [fan, 0.015]] as const;
  const i = Math.min(7, Math.floor(t));
  const [x, y] = i === 6 ? [-fan, 0.015] : corners[i]!;
  const [a, b] = corners[i + 1]!;
  return [r * (x + (a - x) * (t - i)), r * (y + (b - y) * (t - i))];
}

export default defineEffect({
  id: 'arcane.clay-rune-carving', title: 'Glowing rune carved into clay', category: 'arcane',
  use: 'Centre on a clay tablet as an enchanted point scores a luminous ward into the soft surface.',
  find: {
    en: ['glowing rune carving into clay', 'etch a luminous sigil in wet clay', 'magic inscription on a clay tablet', 'glowing grooves in pottery'],
    zh: ['在陶泥上刻出发光符文', '泥板刻印', '发光符咒雕刻', '陶土铭文'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.5, extent: 2.1, extentMax: 2.65,
  kind: 'glyph', objects: ['clay'], elemental: true,
  params: {
    radius: { default: 2, min: 1.45, max: 2.5, about: 'Half-size of the clay blank including the rolled lip.' },
    grain: { default: 1, min: 0.3, max: 1.55, about: 'Strength of finger ridges and pits in the clay.' },
    cut: { default: 0.073, min: 0.047, max: 0.097, about: 'Half-width of the incision relative to the blank.' },
    fan: { default: 0.49, min: 0.36, max: 0.56, about: 'Reach of the two flaring arms beneath the crown.' },
    carveTime: { default: 1.35, min: 0.85, max: 1.65, about: 'Seconds the point takes to finish all three strokes.' },
    point: { default: 0.18, min: 0.11, max: 0.25, about: 'Radius of the cutting flare relative to the tablet.' },
    chips: { default: 4, min: 2, max: 8, about: 'Clay flecks thrown off at each turn of the point.' },
  },
  variants: {
    kiln: { about: 'Cut a wide fiery brand into coarse terracotta with a spray of chips.',
      colors: ['#ff752b', '#853123', '#ffc164', '#fff5bf'], params: { grain: 1.45, cut: 0.094, chips: 7, fan: 0.55 } },
    porcelain: { about: 'Inscribe a fine blue line slowly on a smooth porcelain seal.',
      colors: ['#39a5ea', '#27407a', '#b0eeef', '#faffff'], params: { cut: 0.05, grain: 0.32, carveTime: 1.63, chips: 2 } },
    quickSeal: { about: 'Mark a small narrow ward with a swift green spark.',
      colors: ['#35e5ad', '#184e50', '#c6f060', '#edffdb'], params: { radius: 1.5, carveTime: 0.86, fan: 0.37, point: 0.14 } },
  },
  build(fx) {
    const { radius, grain, cut, fan, carveTime, point, chips } = fx.p as Record<Controls, number>;
    const r = radius * Math.sqrt(fx.intensity);
    const start = 0.19;
    const end = 2.43;
    const life = end - start;
    const phase = (u: number) => Math.min(8, 8 * u * life / carveTime);
    const scale = (t: number) => r * smooth((end - t) / 0.45);
    const size = (u: number) => scale(start + u * life);
    const lump = fx.rand.range(0.1, 5.6);
    fx.shape(clayBlank, {
      name: 'clay', dur: end, size: u => scale(u * end) * ease.outCubic(Math.min(1, u * end / start)),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { grain, lump },
    });
    fx.shape(clayFurrow, {
      name: 'groove', at: start, dur: life, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { travel: phase, fan, cut, inlay: 0 },
    });
    fx.shape(clayFurrow, {
      name: 'rune', at: start, dur: life, size, color: 'accent', color2: 'core', color3: 'primary', glow: 0.63,
      p: { travel: phase, fan, cut, inlay: 1, heat: u => 1 + 0.32 * smooth((u * life - carveTime + 0.04) / 0.16)
        - 0.89 * smooth((u * life - carveTime - 0.16) / 0.52) },
    });
    const tip = (u: number) => contact(u * 8, fan, r);
    const tool = (u: number) => r * point * smooth(u * 30) * smooth((1 - u) * 19)
      * (0.18 + 0.82 * smooth(Math.abs(u * 8 - 6) * 6));
    fx.shape(disc, {
      name: 'point', at: start, dur: carveTime, pos: tip, size: u => tool(u) * 0.68,
      color: 'accent', color2: 'core', glow: 0.94, p: { radius: 0.73, hole: -0.1 },
    });
    if (!fx.reduced) {
      fx.shape(burst, {
        name: 'point', at: start, dur: carveTime, pos: tip, size: tool, rot: 0.17,
        color: 'core', color2: 'accent', glow: 0.9, p: { spikes: 4, radius: 0.96, inner: 0.24, jitter: 0.13 },
      });
    }
    for (let i = 0; i < 8; i++) {
      const t = i + fx.rand.range(0.37, 0.87);
      fx.sprites({
        name: 'chips', sprite: 'shard', at: start + carveTime * t / 8, count: Math.round(chips * fx.intensity),
        from: { shape: 'point', at: contact(t, fan, r) }, life: [0.16, 0.31],
        dir: i % 2 ? 0.47 : 2.67, spread: 1.7, speed: [1.05 * r, 2.02 * r], drag: 3.1, gravity: 4.8 * r,
        size: [0.027 * r, 0.058 * r], sizeOver: fall(0.35, ease.in), spin: [-9, 9],
        color: ['core', 'accent', 'secondary'], glow: 0.16,
      });
    }
    fx.sound('hit', { at: start, volume: 0.32, pitch: 0.76 });
    fx.sound('hit', { at: start + carveTime, volume: 0.44, pitch: 1.46 });
    fx.feel({ at: start + carveTime, shake: 0.045 });
    fx.signal('carved', start + carveTime);
  },
});
