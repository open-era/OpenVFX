import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { gaugeCells } from '../../shapes/gauge-cells.ts';

export default defineEffect({
  id: 'ui.gauge-split', title: 'Gauge splitting into blocks', category: 'ui',
  use: 'Center on the HUD meter when a continuous reserve converts into individually spendable charges.',
  find: {
    en: ['splitting gauge into blocks', 'divide energy bar into segments', 'meter breaks into rectangular cells', 'split a continuous health bar', 'convert charge to pips'],
    zh: ['能量条分成方块', '连续血条分段', '进度条拆成矩形格', '充能槽分格'],
  },
  events: ['pickup.powerup'], timing: 'once', duration: 1.5, extent: 2.85, extentMax: 3.8,
  kind: 'hud', objects: ['rail'],
  params: {
    span: { default: 2, min: 1.55, max: 2.4, about: 'Half-length of the solid bar before division.' },
    height: { default: 0.32, min: 0.22, max: 0.44, about: 'Half-height of the gauge and its blocks.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of intact rectangular blocks after the cut.' },
    level: { default: 0.76, min: 0.42, max: 0.96, about: 'Fraction of the gauge filled when it divides.' },
    gap: { default: 0.33, min: 0.19, max: 0.52, about: 'Separation as a fraction of one block width.' },
    splitAt: { default: 0.48, min: 0.32, max: 0.72, about: 'Seconds before the seams open.' },
    kick: { default: 0.45, min: 0.1, max: 0.8, about: 'How far alternating cells step apart in half-heights before settling.' },
    trim: { default: 0.22, min: 0.12, max: 0.36, about: 'Thickness of the coloured rim around each cell.' },
  },
  variants: {
    triple: { about: 'Three heavy amber charges snap apart for a limited-use ability.',
      params: { count: 3, height: 0.43, gap: 0.49, span: 1.65, level: 0.68 }, colors: ['#ffbc30', '#a34617', '#ffeb82'] },
    fineScale: { about: 'Nine slim blue units divide with a slight lift for a precision readout.',
      params: { count: 9, height: 0.23, gap: 0.22, kick: 0.14, splitAt: 0.65 }, colors: ['#38caff', '#224187', '#61ffd7'] },
    quickSpend: { about: 'A short ruby meter springs into four half-spent cells.',
      params: { count: 4, level: 0.51, kick: 0.75, splitAt: 0.34, span: 1.56 }, speed: 1.25, colors: ['#ff526c', '#802952', '#ffa060'] },
  },
  build(fx) {
    const { span, height, count, level, gap, splitAt, kick, trim } = fx.p as Record<
      'span' | 'height' | 'count' | 'level' | 'gap' | 'splitAt' | 'kick' | 'trim', number>;
    const cells = Math.round(count);
    const calm = fx.reduced;
    const h = height * fx.intensity ** 0.2;
    const reach = span * (1 + gap * (1 - 1 / cells)) + 0.09;
    const start = splitAt / fx.duration;
    const glint = fx.rand.range(-0.74, -0.28);
    const travel = (u: number) => clamp01((u - start) / 0.29);
    const open = (u: number) => ease.outCubic(clamp01(u / 0.09)) * ease.smooth(clamp01((0.96 - u) / 0.21));
    const size = [reach, (u: number) => 2.65 * h * open(u)] as const;
    const shared = {
      span, height: h, reach, count: cells, gap: calm ? gap * 0.72 : gap, trim,
      split: (u: number) => calm ? ease.smooth(travel(u)) : ease.outCubic(travel(u)),
      kick: (u: number) => calm ? 0 : kick * Math.sin(Math.PI * travel(u)) ** 2,
      level: (u: number) => level - (calm ? 0 : 0.16) * (1 - ease.smooth(clamp01(u / start))),
      gleam: (u: number) => glint + (calm ? 0 : 1.9 * ease.smooth(clamp01(u / (start + 0.15)))),
      score: (u: number) => clamp01(1 - Math.abs(u - start) / 0.1),
    };
    fx.shape(gaugeCells, { name: 'rail', size, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { ...shared, layer: 0 } });
    fx.shape(gaugeCells, { name: 'charge', size, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.07, p: { ...shared, layer: 1 } });
    fx.shape(gaugeCells, { name: 'pointer', size, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.08,
      p: { ...shared, layer: 2 } });

    // Sparks leave the score lines in depth; the HUD itself stays registered to the view.
    for (let i = 1; i < cells; i++) {
      const x = span * (2 * i / cells - 1);
      fx.field({ name: 'sparks', at: splitAt, count: Math.round(9 * fx.intensity), sprite: 'spark',
        from3d: { shape: 'box', at: [x, 0, 0], w: 0.035, h: 2 * h, d: 0.12 },
        speed: calm ? 0.36 : [1.2, 3.5], drag: 3, dragZ: 2, life: [0.16, 0.34],
        size: [0.043, 0.079], sizeOver: u => (1 - u) ** 0.7, color: ['core', 'accent', 'primary'], glow: 0.6 });
    }
    fx.sound('sweep', { at: splitAt * 0.18, volume: 0.22, pitch: 1.35 });
    fx.sound('hit', { at: splitAt, volume: 0.28, pitch: 1.6 });
    fx.signal('split', splitAt);
  },
});
