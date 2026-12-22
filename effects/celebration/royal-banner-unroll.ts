import { defineEffect } from '../../core/index.ts';
import { royalBanner } from '../../shapes/royal-banner.ts';

const duration = 2.4;

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

// The same banner for both builds: with reduced motion it starts nearly open, barely sways and does not roll back up.
function unroll(fx: Builder, calm: boolean) {
  const { span, drop, point, crest, folds, sway, unfurl } = fx.p as Record<'span' | 'drop' | 'point' | 'crest' | 'folds' | 'sway' | 'unfurl', number>;
  const size = (u: number) => 2 * Math.sqrt(fx.intensity) * (0.76 + 0.24 * smooth(u / 0.075)) * (1 - smooth((u - 0.82) / 0.118));
  const open = (u: number) => {
    const fraction = smooth((u - 0.035) / unfurl);
    const reveal = calm ? 0.77 + 0.23 * fraction : 0.105 + 0.895 * fraction;
    return reveal * (1 - (calm ? 0 : 0.9) * smooth((u - 0.72) / 0.205));
  };
  const phase = fx.rand.range(0, 6.28);
  const effSway = calm ? sway * 0.08 : sway;
  const p = { span, drop, point, crest, folds, open, sway: effSway, seed: phase };
  const run = drop - point;
  const rollThick = (u: number) => 1 - smooth((open(u) * drop - (run - 0.1)) / 0.145);
  // Extruded crossbar slices give the mounting rod and finials solid depth in 3D.
  for (const bz of [-0.036, 0, 0.036] as const) {
    fx.shape(royalBanner, { name: 'crossbar', facing: 'upright', pos: u => [0, 0, bz * size(u)], dur: duration, size, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, piece: 0 } });
  }
  // Layered silk planes and proud embossed crown crest read cleanly from every angle.
  for (const sz of [-0.028, 0, 0.028] as const) {
    fx.shape(royalBanner, { name: 'silk', facing: 'upright', pos: u => [0, 0, sz * size(u)], dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, piece: 1 } });
  }
  fx.shape(royalBanner, { name: 'crown', facing: 'upright', pos: u => [0, 0, 0.056 * size(u)], dur: duration, size, color: 'accent', color2: 'secondary', color3: 'core', p: { ...p, piece: 2 } });
  // Stacked bottom roll slices shrink in depth automatically as the scroll unwinds.
  for (const rz of [-0.072, -0.036, 0, 0.036, 0.072] as const) {
    fx.shape(royalBanner, { name: 'roll', facing: 'upright', pos: u => [0, 0, rz * size(u) * rollThick(u)], dur: duration, size, color: 'primary', color2: 'secondary', color3: 'accent', p: { ...p, piece: 3 } });
  }
  // Synced 3D golden edge trim ribbons billow forward and back with the silk wave.
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'silk', dur: duration, segments: 18, glow: 0,
      color: ['accent', 'core', 'accent'],
      path: (s, u) => {
        const sc = size(u);
        const edgeY = Math.min(run, open(u) * drop);
        const yFromTop = edgeY * s;
        const t = Math.min(1, yFromTop / drop);
        const wave = 5.4 * t - 11.0 * u + phase;
        const drift = effSway * t * (Math.sin(wave) + 0.32 * Math.sin(1.7 * wave));
        const x = side * span + drift;
        const y = 0.76 - yFromTop;
        const z = 0.030 + 0.022 * t * Math.sin(wave);
        return [x * sc, y * sc, z * sc];
      },
      width: (u) => 0.020 * size(u) * (open(u) > 0.12 && size(u) > 0.1 ? 1 : 0),
      alpha: (u) => (open(u) > 0.12 && size(u) > 0.1 ? 1 : 0),
    });
  }
  fx.sound('hit', { at: duration * (unfurl + 0.035), volume: 0.28, pitch: 0.8 });
}

export default defineEffect({
  id: 'celebration.royal-banner-unroll',
  title: 'Royal banner unroll',
  category: 'celebration',
  use: 'Hang a royal standard at the centre of a victory panel or above a captured keep as the king takes possession.',
  find: {
    en: ['king cloth flag unrolling', 'royal banner unfurl', 'crown pennant', 'kingdom victory flag', 'heraldic standard rolls down'],
    zh: ['国王旗帜展开', '王室布旗垂落', '皇冠旗帜', '王国胜利挂旗', '卷起的旌旗展开'],
  },
  events: ['victory'],
  timing: 'once',
  duration,
  extent: 2,
  extentMax: 2,
  kind: 'peel',
  objects: ['crossbar'],
  params: {
    span: { default: 0.49, min: 0.34, max: 0.64, about: 'Half-width of the cloth relative to the frame radius.' },
    drop: { default: 1.51, min: 1.27, max: 1.63, about: 'Hanging length from the crossbar to the tip.' },
    point: { default: 0.24, min: 0.09, max: 0.36, about: 'Depth of the pointed tail below the side seams.' },
    crest: { default: 0.56, min: 0.36, max: 0.62, about: 'Width of the embroidered crown as a fraction of the flag.' },
    folds: { default: 4, min: 2, max: 7, about: 'Number of flutes across the silk.' },
    sway: { default: 0.062, min: 0.012, max: 0.14, about: 'Sideways travel of the free end as the silk settles.' },
    unfurl: { default: 0.42, min: 0.26, max: 0.59, about: 'Fraction of the play spent unwinding the roll.' },
  },
  variants: {
    coronation: { about: 'A broad crimson and gold standard opens slowly for a coronation.', colors: ['#cd2443', '#520e32', '#ffcd55', '#fff4b2'], params: { span: 0.62, unfurl: 0.58, folds: 6, point: 0.14 } },
    watchtower: { about: 'A narrow blue pennant catches a brisk wind over a newly claimed tower.', colors: ['#2675c5', '#132053', '#b9edf9', '#ffffff'], params: { span: 0.35, point: 0.35, sway: 0.135, folds: 3 }, speed: 1.18 },
    guild: { about: 'A short green guild flag snaps open without a mounting bar.', colors: ['#178a74', '#103449', '#ffc77a', '#ffeed5'], params: { drop: 1.28, unfurl: 0.27, point: 0.1, crest: 0.44 }, parts: { crossbar: { off: true } } },
  },
  build(fx) { unroll(fx, false); },
  reduced(fx) { unroll(fx, true); },
});
