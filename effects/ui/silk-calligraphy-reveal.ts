import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { eternityBrush, silkChop, silkMount, silkWings } from '../../shapes/silk-calligraphy-reveal.ts';

const duration = 2.6;

export default defineEffect({
  id: 'ui.silk-calligraphy-reveal',
  title: 'Silk folds reveal calligraphy',
  category: 'ui',
  use: 'Centre on a newly unlocked technique as silk folds part to reveal the brush character 永 and a signature seal.',
  find: {
    en: ['silk folds opening revealing calligraphy', 'pleated silk curtains part', 'ink brush character reveal', 'eternity inscription', 'silk painting unveiling'],
    zh: ['绸缎展开露出书法', '丝绸帷幕拉开', '永字八法', '水墨题字', '落款印章'],
  },
  events: ['ui.confirm', 'checkpoint'],
  timing: 'once', duration, extent: 2.35, extentMax: 2.9,
  kind: 'peel', objects: ['mount', 'calligraphy', 'seal'],
  params: {
    size: { default: 2.25, min: 1.6, max: 2.8, about: 'Half span of the silk display in game units.' },
    folds: { default: 3, min: 2, max: 5, about: 'Number of satin pleats gathered on each side.' },
    gather: { default: 0.11, min: 0.035, max: 0.18, about: 'How deeply the silk draws in at the waist.' },
    opening: { default: 0.38, min: 0.24, max: 0.54, about: 'Share of the play spent drawing the panels apart.' },
    sheen: { default: 0.83, min: 0.23, max: 1, about: 'Strength of the travelling highlights on each fold.' },
    lettering: { default: 0.57, min: 0.44, max: 0.61, about: 'Size of the written character relative to the display.' },
    pressure: { default: 1, min: 0.74, max: 1.32, about: 'Brush pressure controlling the width of the ink strokes.' },
    stamp: { default: 0.087, min: 0.063, max: 0.115, about: 'Width of the signature seal relative to the silk.' },
  },
  variants: {
    imperial: { about: 'Slow crimson brocade with warm gilt hems for a formal announcement.', colors: ['#c52837', '#430e29', '#ffce64', '#fff1cd'], params: { opening: 0.51, folds: 4, stamp: 0.112 } },
    jade: { about: 'A small jade display with broad folds and fine handwriting for a quiet reward.', colors: ['#28a993', '#103455', '#a9ead9', '#fffbe0'], params: { size: 1.78, folds: 2, pressure: 0.78, sheen: 0.48 } },
    flourish: { about: 'Tightly gathered pleats snap open on a bold inscription for a quick confirmation.', speed: 1.3, params: { opening: 0.24, pressure: 1.26, folds: 5, gather: 0.16 } },
  },
  build(fx) {
    const { size, folds, gather, opening, sheen, lettering, pressure, stamp } = fx.p as Record<
      'size' | 'folds' | 'gather' | 'opening' | 'sheen' | 'lettering' | 'pressure' | 'stamp', number>;
    const phase = fx.rand.range(0, 6.28);
    const lean = fx.rand.range(-0.055, 0.095);
    const calm = fx.reduced;
    const span = size * Math.sqrt(fx.intensity);
    const travel = (u: number) => clamp01((u - 0.095) / opening);
    const reveal = (u: number) => calm ? 0.83 + 0.17 * ease.smooth(travel(u)) : ease.smooth(travel(u));
    // All artwork shares one frame, so the silk masks the ink even as the display leaves.
    const frame = (u: number) => span * ease.outCubic(clamp01(u / 0.125)) * (1 - ease.in(clamp01((u - 0.74) / 0.21)));
    const scale = (n: number) => (u: number) => frame(u) * n;
    // Stack the mount, brush inscription, seal and parting curtains in upright 3D shadowbox depth.
    for (const zStep of [-0.14, -0.07, 0]) {
      fx.shape(silkMount, {
        name: 'mount', dur: duration, facing: 'upright', pos: u => [0, 0, zStep * frame(u)],
        size: [frame, scale(0.89)],
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0, p: { grain: phase },
      });
    }
    fx.shape(eternityBrush, {
      name: 'calligraphy', dur: duration, facing: 'upright', pos: u => [0, 0, 0.018 * frame(u)],
      size: scale(lettering), color: 'secondary', color2: 'primary', glow: 0,
      p: { weight: pressure, lean },
    });
    fx.shape(silkChop, {
      name: 'seal', dur: duration, facing: 'upright', size: scale(2 * stamp), rot: fx.rand.range(-0.12, 0.03),
      pos: u => [-0.464 * frame(u), -0.518 * frame(u), 0.036 * frame(u)], color: 'accent', color2: 'secondary', glow: 0,
    });
    for (const zStep of [0.1, 0.14, 0.18]) {
      fx.shape(silkWings, {
        name: 'silk', dur: duration, facing: 'upright', pos: u => [0, 0, zStep * frame(u)],
        size: frame, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: { gap: reveal, pleats: Math.round(folds), gather, shine: sheen, phase,
          sway: u => calm ? 0 : 0.041 * Math.sin(Math.PI * travel(u)) * Math.sin(8 * travel(u) + phase) },
      });
    }
    fx.sound('whoosh', { at: 0.095 * duration, volume: 0.33, pitch: 1.18 - opening * 0.6 });
    fx.sound('sparkle', { at: (0.095 + opening) * duration, volume: 0.21, pitch: 0.86 });
    fx.signal('revealed', (0.095 + opening) * duration);
  },
});
