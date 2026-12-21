import { defineEffect, ease } from '../../core/index.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'impact.cloth-stripe-snap',
  title: 'White cloth stripes snapping taut',
  category: 'impact',
  use: 'Play at the centre of a course boundary as loose strips of white cloth snap into parallel lane markings.',
  find: {
    en: ['snapped white cloth marking stripes', 'fabric lane markers', 'parallel linen tapes snapping taut', 'cloth boundary stripes', 'race course marking bands'],
    zh: ['白布条绷直划线', '布带标记赛道', '平行白布条', '布条拉紧', '赛场边界标线'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.18,
  kind: 'strips', objects: [], extent: 2.62, extentMax: 3.7,
  params: {
    count: { default: 3, min: 2, max: 5, about: 'Number of parallel cloth markings.' },
    length: { default: 3.86, min: 2.6, max: 4.8, about: 'Length of each strip when pulled flat.' },
    width: { default: 0.39, min: 0.23, max: 0.52, about: 'Full breadth of the tape including its hems.' },
    gap: { default: 0.34, min: 0.2, max: 0.53, about: 'Clear space between adjacent markings.' },
    fold: { default: 0.43, min: 0.15, max: 0.64, about: 'Depth of the slack folds before the pull.' },
    pull: { default: 0.3, min: 0.19, max: 0.44, about: 'Seconds before the first strip snaps taut.' },
    angle: { default: 0.32, min: -0.52, max: 0.68, about: 'Inclination of the stripe pattern in radians.' },
    fray: { default: 0.23, min: 0.09, max: 0.34, about: 'Length of the loose yarns at the cut ends.' },
  },
  variants: {
    finishLine: { about: 'Two broad horizontal tapes crack into place together at the finish.',
      params: { count: 2, width: 0.5, gap: 0.22, angle: 0, pull: 0.2, length: 4.6 } },
    warning: { about: 'Five narrow slanting bands mark a hazard with a quick snap.',
      params: { count: 5, length: 2.85, width: 0.26, gap: 0.25, angle: 0.64, pull: 0.23 },
      colors: ['#cb481f', '#641934', '#ffd96b'] },
    ragged: { about: 'Long threads trail from slowly unfurling strips of weathered linen.',
      params: { fray: 0.31, gap: 0.5, fold: 0.61, pull: 0.43, angle: -0.38, length: 3.26 },
      colors: ['#b78550', '#5f4051', '#fff4da'] },
  },
  build(fx) {
    const { count, length, width, gap, fold, pull, angle, fray } = fx.p as Record<
      'count' | 'length' | 'width' | 'gap' | 'fold' | 'pull' | 'angle' | 'fray', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const turn = (x: number, y: number): [number, number] => [k * (x * cos - y * sin), k * (x * sin + y * cos)];
    const motion = fx.reduced ? 0.21 : 1;
    const life = 0.96;
    const face = fx.recoloured('linen', true) ? 'primary' : 'core';

    for (let i = 0; i < n; i++) {
      const at = 0.16 * i / (n - 1);
      const row = ((n - 1) / 2 - i) * (width + gap);
      const phase = fx.rand.range(-0.48, 0.48);
      const skew = fx.rand.range(-0.14, 0.14) * width;
      const span = length * fx.rand.range(0.945, 1.02);
      const bulk = width * fx.rand.range(0.94, 1.04);
      const open = (u: number) => smooth(u / 0.12) * (1 - smooth((u - 0.69) / 0.31));
      const slack = (t: number) => 1 - smooth((t / pull - 0.54) / 0.46);
      const thick = (u: number) => bulk * open(u) * (1 - motion * 0.25 * slack(u * life));

      // The ends pull apart first. The last pleat crosses the centre and recoils once under tension.
      const cloth = (s: number, u: number, edge: number, yarn = 0): [number, number] => {
        const t = u * life, loose = slack(t), after = Math.max(0, t - pull);
        const arch = Math.sin(Math.PI * s);
        const ripple = Math.sin(8.5 * s + phase - 3.2 * t / pull);
        const kick = Math.sin(31 * after) * Math.exp(-12 * after);
        const bend = fold * motion * arch * (loose * (0.8 * ripple + 0.32) - 0.54 * kick);
        const reach = 1 - motion * (0.27 * loose - 0.048 * kick);
        const w = thick(u);
        const x = (s - 0.5) * span * reach + skew + edge * w * 0.24 + yarn;
        const y = bend + w * edge + arch * 0.032 * Math.sin(s * 10 + phase);
        const gather = u < 0.5 ? 0.42 + 0.58 * open(u) : Math.sqrt(open(u));
        return turn(x * gather, row + y * gather);
      };
      const band = { at, dur: life, segments: 18, taper: () => 1 };
      fx.ribbon({ ...band, name: 'hems', path: (s, u) => cloth(s, u, 0),
        width: u => k * thick(u), color: 'secondary' });
      fx.ribbon({ ...band, name: 'weft', path: (s, u) => cloth(s, u, 0.055),
        width: u => k * thick(u) * 0.86, color: 'primary' });
      fx.ribbon({ ...band, name: 'linen', path: (s, u) => cloth(s, u, 0.09),
        width: u => k * thick(u) * 0.68, color: face,
        taper: s => 0.98 - 0.22 * Math.sin(7.5 * s + phase) ** 8 });

      // Diagonal compression creases straighten with the warp but leave a small tuck in the hem.
      for (let j = 0; j < 3; j++) {
        const pos = (j + fx.rand.range(0.28, 0.73)) / 3;
        const side = j === 1 ? 1 : -1;
        const slope = fx.rand.range(0.36, 0.78) * bulk / span;
        fx.ribbon({ name: 'pleats', at, dur: life, segments: 2,
          path: (s, u) => cloth(pos + slope * s * open(u), u,
            side * (0.41 - s * (0.53 + 0.24 * slack(u * life)))),
          width: u => k * thick(u) * (0.16 + 0.11 * slack(u * life)),
          taper: s => 1 - s * s, color: ['secondary', 'primary', 'core'] });
      }
      for (const side of [-1, 1]) {
        const end = side > 0 ? 1 : 0;
        fx.ribbon({ name: 'hems', at, dur: life, segments: 2,
          path: (s, u) => cloth(end - side * bulk * 0.3 * open(u) / span, u, s * 0.88 - 0.44),
          width: u => k * thick(u) * 0.11, taper: () => 1, color: 'secondary' });
        for (let j = 0; j < 4; j++) {
          const edge = (j - 1.5) * 0.22;
          const yarn = side * fray * fx.rand.range(0.45, 1.12);
          const kink = fx.rand.range(-0.14, 0.14);
          fx.ribbon({ name: 'fringe', at, dur: life, segments: 2,
            path: (s, u) => cloth(end, u, edge + s * (kink + motion * 0.12 * Math.sin(14 * u + j)),
              (s * yarn - side * 0.04) * open(u)),
            width: u => k * thick(u) * 0.19, taper: s => 1 - 0.64 * s,
            color: j % 2 ? 'core' : 'primary' });
        }
        // Short strokes follow the pull beyond each torn end, then break away.
        for (let j = -1; j <= 1; j++) {
          const distance = fx.rand.range(0.24, 0.48) * motion;
          fx.ribbon({ name: 'snap', at: at + pull - 0.025, dur: 0.21, segments: 2,
            path: (s, u) => turn(side * (span / 2 + fray * 0.46 + distance * (ease.outCubic(u) + s * (1 - u))),
              row + j * bulk * (0.39 + motion * (0.62 * u + 0.25 * s))),
            width: u => k * bulk * 0.19 * (1 - u * u), taper: s => Math.sin(Math.PI * s),
            color: j === 0 ? 'core' : 'primary' });
        }
      }
    }
    fx.sound('hit', { at: pull, volume: 0.36, pitch: 1.42 });
    fx.sound('hit', { at: pull + 0.16, volume: 0.24, pitch: 1.65 });
  },
});
