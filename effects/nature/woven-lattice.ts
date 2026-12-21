import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { boundStake, trellis } from '../../shapes/woven-lattice.ts';

const smooth = (t: number) => ease.smooth(clamp01(t));

export default defineEffect({
  id: 'nature.woven-lattice',
  title: 'Woven wood lattice growing upward',
  category: 'nature',
  use: 'Place at the foot of a living fence when a woodland barrier weaves itself up from the soil.',
  find: {
    en: ['woven wood lattice growing upward', 'wooden trellis rising from the ground', 'interlacing willow slats', 'growing wicker fence', 'diamond weave timber barrier'],
    zh: ['向上生长的编织木格栅', '木篱笆从地面升起', '柳条交织成墙', '菱形竹木编织屏障'],
  },
  events: ['spawn'],
  timing: 'once', duration: 2.8, center: [0, 1.48], extent: 2.12, extentMax: 2.77,
  kind: 'growth', objects: ['stakes'],
  params: {
    span: { default: 1.7, min: 1.14, max: 2.22, about: 'Half the distance between the outer stakes.' },
    height: { default: 3.12, min: 2.2, max: 3.91, about: 'Full height of the bound stakes above the ground.' },
    count: { default: 4, min: 3, max: 6, about: 'Number of open diamonds across the fence.' },
    rows: { default: 4, min: 3, max: 6, about: 'Number of courses of crossing splints.' },
    band: { default: 0.31, min: 0.24, max: 0.43, about: 'Share of each gap occupied by split wood.' },
    grain: { default: 2.8, min: 1, max: 5, about: 'Fine grain ridges running along each cut face.' },
    growth: { default: 0.53, min: 0.34, max: 0.64, about: 'Fraction of the play spent weaving the fence upward.' },
    chips: { default: 22, min: 8, max: 42, about: 'Loose chips thrown up as the wood breaks ground.' },
  },
  variants: {
    garden: { about: 'A low, wide garden fence with open diamonds and thin, pale canes.',
      colors: ['#d9974c', '#8c461a', '#ffe7a4'], params: { span: 2.15, height: 2.24, band: 0.24, count: 5, rows: 3, chips: 10 } },
    barricade: { about: 'A dense red cedar barricade shoots up in a burst of splinters.',
      colors: ['#bc6031', '#622912', '#ffbf61'], params: { band: 0.42, count: 6, rows: 5, growth: 0.35, chips: 40 } },
    climbingFrame: { about: 'A tall narrow trellis weaves slowly into a ladder for climbing vines.',
      params: { span: 1.15, height: 3.84, count: 3, rows: 6, growth: 0.63, grain: 4.6 }, parts: { chips: { off: true } } },
  },
  build(fx) {
    const { span, height, count, rows, band, grain, growth, chips } = fx.p as
      Record<'span' | 'height' | 'count' | 'rows' | 'band' | 'grain' | 'growth' | 'chips', number>;
    const phase = fx.rand.angle();
    const weight = Math.pow(fx.intensity, 0.18);
    const half = span * 0.5;
    const end = (u: number) => 1 - smooth((u - 0.73) / 0.222);
    const rise = (u: number) => {
      const v = clamp01((u - 0.028) / growth);
      return (v * 0.6 + smooth(v) * 0.4) * end(u);
    };
    const bed = (u: number) => ease.outCubic(clamp01(u * 8)) * end(u);
    const staff = 0.087 + 0.16 * band;
    const wood = fx.recoloured('weave') ? 'primary' : 'gold';
    fx.shape(disc, { name: 'soil', space: 'ground', size: [u => span * 1.12 * bed(u), u => half * 0.17 * bed(u)],
      color: 'secondary', color2: 'dark', p: { radius: 0.96, hole: -0.1, bloom: 0 }, alpha: 0.68 });
    for (const side of [-1, 1]) {
      fx.mesh({ name: 'soil', geometry: 'chunks', pos: [span * side, 0, 0], count: 7, radius: staff,
        variation: 0.53, size: u => staff * bed(u), spin: 0, speed: 0, lift: 0, gravity: 0,
        color: 'secondary', color2: 'primary', color3: 'accent', fallback: 'none' });
    }
    // Scale the sampling window with the front, not the wood: finished joints never slide.
    fx.shape(trellis, { name: 'weave', pos: u => [0, height * 0.48 * rise(u)],
      size: [span / 0.94, u => height * 0.5 * rise(u)], color: wood, color2: 'secondary', color3: 'accent',
      p: { cells: Math.round(count), rows: Math.round(rows), band: band * weight, grain, phase, rise, arch: fx.rand.range(0.04, 0.18) } });
    for (const side of [-1, 1]) {
      const delay = fx.rand.range(0, 0.025);
      const length = fx.rand.range(0.97, 1.03) * height;
      const tip = (u: number) => {
        const v = clamp01((u - delay) / growth);
        return length * (0.78 * v + 0.22 * ease.outCubic(v)) * end(u);
      };
      fx.shape(boundStake, { name: 'stakes', pos: u => [side * span, tip(u) * 0.48],
        size: [u => staff * weight * smooth(tip(u) / (staff * 2)), u => tip(u) * 0.5],
        color: fx.recoloured('stakes') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
        p: { phase: fx.rand.angle(), turns: Math.round(rows) } });
    }
    fx.field({ name: 'chips', sprite: 'shard', count: Math.round(chips * fx.intensity), emit: growth * 0.76,
      from3d: { shape: 'box', at: [0, 0.1, 0], w: span * 1.78, h: 0.12, d: staff * 3.8 },
      dir: Math.PI * 0.5, spread: 1.35, tilt: 0.28, speed: fx.reduced ? [0.95, 1.9] : [1.6, 3.6],
      gravity: 8, drag: 1.7, dragZ: 1.8, life: [0.22, 0.41], size: [0.031, 0.068], aspect: [1.2, 2.8],
      spin: [-7, 7], sizeOver: u => 1 - smooth((u - 0.38) / 0.6), color: ['accent', 'primary', 'secondary'] });
    fx.sound('hit', { volume: 0.46, pitch: 0.75 });
    fx.sound('hit', { at: growth * fx.duration, volume: 0.26, pitch: 1.28 });
  },
});
