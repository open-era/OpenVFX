import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { partingPlume } from '../../shapes/nature-parting-feathers.ts';

const duration = 2;
const smooth = (u: number) => ease.smooth(clamp01(u));

export default defineEffect({
  id: 'nature.parting-feathers',
  title: 'Parting feathers',
  category: 'nature',
  kind: 'strips',
  objects: [],
  use: 'Place over a hidden reward so two fans of feathers part to reveal it and then close again.',
  find: {
    en: ['feathers parting then closing', 'feather curtain', 'plumes spread apart', 'wing feathers fold shut', 'feather fan reveal'],
    zh: ['羽毛分开再合拢', '羽扇开合', '羽毛帘幕', '飞羽展开', '翅膀收拢'],
  },
  events: ['pickup.item', 'ui.ready'],
  timing: 'once',
  duration,
  extent: 3.25,
  extentMax: 4.6,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of overlapping feathers on each side.' },
    length: { default: 1, min: 0.78, max: 1.24, about: 'Length of each fan relative to its resting size.' },
    breadth: { default: 1, min: 0.78, max: 1.32, about: 'Width of the vanes across the quills.' },
    spread: { default: 0.8, min: 0.45, max: 1, about: 'Outward swing of the innermost quills in radians.' },
    hold: { default: 0.32, min: 0.1, max: 0.54, about: 'Seconds spent showing the gap before the feathers return.' },
    bow: { default: 0.21, min: 0.04, max: 0.31, about: 'Curvature of each shaft toward its neighbour.' },
    tips: { default: 0.21, min: 0.12, max: 0.36, about: 'Share of each vane dipped in the tip colour.' },
  },
  variants: {
    kingfisher: {
      about: 'Three narrow blue flight feathers flick apart on each side for a quick reveal.',
      colors: ['#13bdbb', '#163a75', '#ffac45'], speed: 1.35,
      params: { count: 3, hold: 0.14, breadth: 0.86, spread: 0.95 },
    },
    swan: {
      about: 'Broad pearl feathers open slowly and linger around a prize.',
      colors: ['#eee5da', '#9489ab', '#fffbe8'], speed: 0.84,
      params: { count: 6, hold: 0.54, breadth: 1.26, bow: 0.29, tips: 0.14 },
    },
    emberCrest: {
      about: 'A short, dense crest of fire-tipped plumes parts just enough for a glimpse.',
      colors: ['#df4627', '#6c1831', '#ffc248'],
      params: { count: 7, spread: 0.5, length: 0.8, tips: 0.35 },
    },
  },
  build(fx) {
    const { count, length, breadth, spread, hold, bow, tips } = fx.p as Record<
      'count' | 'length' | 'breadth' | 'spread' | 'hold' | 'bow' | 'tips', number>;
    const n = Math.round(count);
    const size = length * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const closeAt = 0.41 + hold / duration;
    // Keep a closed pose even for the longest reveal, before the whole fan recedes.
    const returnTime = 0.25 - 0.2 * hold;
    const visibility = (u: number) => smooth(u / 0.115) * smooth((0.98 - u) / 0.135);
    // Soft edges dissolve while the barbs are still wide enough to resolve. Flat styles fold to a point.
    const soft = fx.look.solid === 0;
    const scale = (u: number) => size * (soft ? 0.55 + 0.45 * visibility(u) : visibility(u));

    // Overlap the tips across the seam. The outside feathers trail the opening but lead the return.
    for (let i = n - 1; i >= 0; i--) {
      const rank = i / (n - 1);
      const name = i === 0 ? 'innerPlumes' : rank > 0.65 ? 'outerPlumes' : 'flightFeathers';
      for (const side of [-1, 1]) {
        const salt = fx.rand.next();
        const half = (1.39 - 0.38 * rank ** 1.65) * (0.97 + 0.06 * salt);
        const width = breadth * (0.47 - 0.11 * rank) * Math.sqrt(5 / n);
        const delay = rank * (calm ? 0.015 : 0.062);
        const opening = (u: number) => smooth((u - 0.145 - delay) / 0.21)
          * (1 - smooth((u - closeAt + delay * 0.64) / returnTime));
        const angle = (u: number) => -0.19 + rank * 0.84 + 0.035 * (salt - 0.5)
          + opening(u) * spread * (1 - 0.23 * rank) * (calm ? 0.54 : 1);
        fx.shape(partingPlume, {
          name, dur: duration, alpha: soft ? visibility : 1, facing: 'upright',
          // Inner feathers lie in front, outer ones behind; each pair swings back as it parts. 2D is unchanged.
          pos: u => {
            const theta = angle(u);
            const root = 0.23 + 0.18 * rank + opening(u) * spread * (calm ? 0.38 : 0.76);
            return [side * (root + half * Math.sin(theta)) * scale(u),
              (-1.19 + rank * 0.22 + half * Math.cos(theta)) * scale(u),
              (0.3 - 0.62 * rank - 0.45 * opening(u) * (1 - 0.5 * rank)) * scale(u)];
          },
          rot: u => Math.PI / 2 - side * angle(u),
          // Reserve a transparent margin for the soft edge of the plume.
          size: [u => 1.28 * half * scale(u), u => 1.28 * width * scale(u)],
          color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
          p: { salt, side, cap: tips, bow: u => bow * (1 - 0.55 * opening(u)) },
        });
      }
    }
    fx.sound('hit', { at: (closeAt + returnTime) * duration, volume: 0.11, pitch: 1.65 });
  },
});
