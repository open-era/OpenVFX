import { defineEffect } from '../../core/index.ts';
import { fireCauseway, fireMirror } from '../../shapes/fire-reflection-road.ts';

const smooth = (x: number) => {
  const u = Math.max(0, Math.min(1, x));
  return u * u * (3 - 2 * u);
};

export default defineEffect({
  id: 'fire.reflection-road',
  title: 'Road of reflected flames',
  category: 'fire',
  use: 'Place at the midpoint of a crossing as pairs of flames cast reflections that merge into a temporary road.',
  find: {
    en: ['blue fire reflections forming road', 'path of mirrored flames', 'fire bridge materializing', 'ghost fire highway'],
    zh: ['蓝色火焰倒影汇成道路', '鬼火铺路', '倒影凝成火焰桥', '水面火光之路'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.8, extent: 2.55, extentMax: 3.25,
  kind: 'reflect', objects: [], elemental: true,
  params: {
    width: { default: 1.78, min: 1.12, max: 2.24, about: 'Half the width of the near end of the crossing.' },
    length: { default: 3.28, min: 2.3, max: 4, about: 'Distance between the first and last pairs of flames.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of flame pairs along the road.' },
    height: { default: 0.94, min: 0.46, max: 1.12, about: 'Height of the nearest fire above its reflection.' },
    perspective: { default: 0.17, min: 0.1, max: 0.43, about: 'Width of the distant end relative to the near end.' },
    shimmer: { default: 0.72, min: 0.18, max: 1, about: 'How far the water breaks up the reflected silhouettes.' },
    spread: { default: 0.41, min: 0.25, max: 0.48, about: 'Fraction of the play it takes to light all pairs.' },
  },
  variants: {
    blueFire: { about: 'Deep blue fire with ice-bright mirrors spreads across a broad crossing.',
      colors: ['#087eff', '#092183', '#26deff', '#d1fbff'], params: { width: 2.08, rows: 6, shimmer: 0.88 } },
    spiritTrail: { about: 'Three tall green wisps mark a slender path through the marsh.',
      colors: ['#0bd5ad', '#103669', '#acff72'], params: { rows: 3, width: 1.15, height: 1.08, spread: 0.48 } },
    molten: { about: 'Low orange flames rapidly forge a straight causeway across lava.',
      colors: ['#ff7517', '#8f1640', '#ffc137'], params: { height: 0.5, perspective: 0.4, spread: 0.27, shimmer: 0.28 } },
  },
  build(fx) {
    const { width, length, rows, height, perspective, shimmer, spread } = fx.p as Record<
      'width' | 'length' | 'rows' | 'height' | 'perspective' | 'shimmer' | 'spread', number>;
    const count = Math.round(rows);
    const phase = fx.rand.next() * 6.28;
    const motion = fx.reduced ? 3 : 21;
    const k = Math.sqrt(fx.intensity);
    // A receding front unweaves the road in reverse order, leaving no underlying street.
    const front = (u: number) => Math.min((u - 0.065) / spread, (0.93 - u) / 0.165, 1.36);
    const finish = (u: number) => smooth((0.957 - u) / 0.074);
    const surface = {
      space: 'ground' as const,
      size: [(u: number) => width * 1.12 * finish(u), (u: number) => length * 0.56 * finish(u)] as const, dur: fx.duration,
      pos: (u: number) => [0, length * 0.5 * (1 - finish(u))] as const,
      p: { front, perspective, rows: count, shimmer, clock: (u: number) => phase + motion * u },
    };
    fx.shape(fireCauseway, { ...surface, name: 'reflections', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.18 });
    fx.shape(fireCauseway, { ...surface, name: 'laneLight', color: 'accent', color2: 'core', glow: 0.6,
      p: { ...surface.p, trim: 1, front: u => front(u) - 0.13 } });
    for (let i = 0; i < count; i++) {
      const z = i / (count - 1);
      const depth = perspective + (1 - perspective) * z;
      const y = length * (0.5 - z);
      for (const side of [-1, 1]) {
        const x = side * width * depth * 0.96;
        const seed = fx.rand.next() * 6.28;
        const h = height * (0.34 + 0.66 * depth) * (0.88 + fx.rand.next() * 0.16) * k;
        const size = (u: number) => h * smooth((front(u) - z + 0.16) / 0.17) * smooth(u / 0.065) * finish(u);
        fx.shape(fireMirror, { name: 'flames', space: 'ground', facing: 'camera', pos: [x, y], dur: fx.duration,
          size: [u => size(u) * 0.49 * 1.28, u => size(u) * 1.28], color: 'secondary', color2: 'primary', color3: 'core', glow: 0.58,
          p: { phase: seed, shimmer, clock: u => u * motion * (0.86 + seed * 0.055) } });
      }
    }
    fx.sound('whoosh', { volume: 0.34, pitch: 0.76 });
    fx.sound('sparkle', { at: fx.duration * spread, volume: 0.26, pitch: 1.15 });
  },
});
