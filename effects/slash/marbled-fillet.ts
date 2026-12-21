import { defineEffect } from '../../core/index.ts';
import { butterflyFillet, filletKnife } from '../../shapes/marbled-fillet.ts';

const duration = 1.68;
function smooth(x: number) {
  const t = Math.max(0, Math.min(x, 1));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'slash.marbled-fillet', category: 'slash', title: 'Butterfly cut on marbled fish',
  use: 'Play at the centre of a cutting board as a cook draws a knife down a fish fillet to expose its marbling.',
  find: {
    en: ['slicing exposes marbled fish flesh', 'butterfly a fish fillet', 'knife cutting salmon', 'sashimi preparation', 'fat streaks in fish'],
    zh: ['切开鱼肉露出脂肪纹理', '蝴蝶切鱼片', '三文鱼切片', '刺身刀工'],
  },
  events: ['hit.light'], timing: 'once', duration, extent: 2.35, extentMax: 2.85,
  kind: 'peel', objects: ['skin', 'knife'],
  params: {
    length: { default: 2.05, min: 1.6, max: 2.45, about: 'Scale of the fillet and matching knife in board units.' },
    breadth: { default: 0.45, min: 0.32, max: 0.56, about: 'Width of each loin as a fraction of the fillet scale.' },
    gap: { default: 0.072, min: 0.035, max: 0.15, about: 'How far the two cut sides spread apart.' },
    ribs: { default: 8, min: 4, max: 12, about: 'Number of curved muscle segments from collar to tail.' },
    fat: { default: 0.095, min: 0.046, max: 0.16, about: 'Thickness of the fat seams between muscle segments.' },
    stroke: { default: 0.71, min: 0.48, max: 0.92, about: 'Seconds for the knife to pass along the backbone.' },
    beads: { default: 14, min: 6, max: 26, about: 'Number of moisture beads flicked up by the blade.' },
  },
  variants: {
    salmon: { about: 'A broad coral salmon side with thick cream bands of fat.', colors: ['#f86b45', '#933344', '#ffab73', '#fff1cd'],
      params: { breadth: 0.54, ribs: 10, fat: 0.14, stroke: 0.86 }, parts: { knife: { colors: ['#5a6174', '#afc6cc', '#ffffff'] } } },
    tuna: { about: 'A lean ruby tuna loin trimmed with a fast, close cut.', colors: ['#c02a48', '#571838', '#f56876', '#ffdebb'],
      params: { breadth: 0.34, ribs: 6, fat: 0.055, stroke: 0.49, gap: 0.039 } },
    belly: { about: 'A short pale belly cut opens wide into a few rich, glossy folds.', colors: ['#ffa583', '#795876', '#ffdbaf', '#fffbee'],
      params: { length: 1.65, breadth: 0.56, ribs: 5, fat: 0.16, gap: 0.14, beads: 22 } },
  },
  build(fx) {
    const { length, breadth, gap, ribs, fat, stroke, beads } = fx.p as Record<'length' | 'breadth' | 'gap' | 'ribs' | 'fat' | 'stroke' | 'beads', number>;
    const grain = fx.rand.range(-1.4, 1.4);
    const scale = length * Math.sqrt(fx.intensity);
    const travel = (u: number) => (u * duration - 0.19) / stroke;
    const cut = (u: number) => -0.81 + 1.69 * smooth(travel(u)) + 0.53 * smooth((travel(u) - 0.88) / 0.32);
    const size = (u: number) => scale * (0.68 + 0.32 * smooth(u / 0.1)) * smooth((0.96 - u) / 0.21);
    const p = { tip: cut, breadth, gap, ribs, fat, grain, shine: (u: number) => -1.4 + 2.9 * smooth((u - 0.25) / 0.55) };
    fx.shape(butterflyFillet, { name: 'skin', space: 'ground', size, dur: duration,
      color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, face: 0 } });
    fx.shape(butterflyFillet, { name: 'flesh', space: 'ground', size, dur: duration,
      color: 'primary', color2: 'accent', color3: 'core', p: { ...p, face: 1 } });

    // Pivot at the point so the bevel stays on the curved centreline during the draw.
    const angle = (u: number) => -1.53 + 0.75 * smooth(travel(u) * 1.28);
    const knife = (u: number) => size(u) * (fx.reduced ? 0.32 : 0.44) * smooth((u * duration - 0.07) / 0.21) * smooth((1.11 - travel(u)) / 0.23);
    fx.shape(filletKnife, { name: 'knife', space: 'ground', size: knife, dur: duration, rot: angle,
      pos: u => {
        const tip = Math.min(cut(u), 0.88);
        const t = (tip + 0.83) / 1.66;
        const y = 0.045 * Math.sin(3.7 * t + grain) - 0.022 * t;
        const c = Math.cos(angle(u)), s = Math.sin(angle(u));
        return [size(u) * tip - knife(u) * (0.93*c - 0.15*s), size(u) * y - knife(u) * (0.93*s + 0.15*c)];
      },
      color: 'secondary', color2: 'accent', color3: 'core', p: { gleam: u => 1.1 - 1.6 * smooth(travel(u)) } });
    for (let i = 0; i < 3; i++) {
      const phase = 0.3 + 0.2 * i;
      fx.field({ name: 'moisture', space: 'ground', sprite: 'drop', count: Math.ceil(beads * fx.intensity / 3),
        at: 0.19 + stroke * phase, emit: 0.065, life: [0.16, 0.32],
        from3d: { shape: 'box', at: [scale * (1.69 * smooth(phase) - 0.81), 0, 0.05], w: 0.16, h: 0.08, d: 0.065 },
        dir: Math.PI / 2, spread: 6.28, tilt: 0.67, speed: [1.2, 2.5], gravityZ: -8.5, drag: 1.1,
        color: ['core', 'accent', 'primary'], size: [0.038, 0.071], sizeOver: u => 1 - u * u, glow: 0.18 });
    }
    fx.sound('hit', { at: 0.19 + stroke * 0.13, volume: 0.32, pitch: 1.42 });
    fx.signal('sliced', 0.19 + stroke);
  },
});
