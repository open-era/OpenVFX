import { clamp01, defineEffect, fall } from '../../core/index.ts';
import { chalkThumb, rubbedChalk } from '../../shapes/trail-thumb-chalk-smear.ts';

function smooth(t: number) {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'trail.thumb-chalk-smear',
  title: 'Thumb smearing chalk into grey',
  category: 'trail',
  use: 'Centre on the patch to be shaded when a thumb presses into loose chalk and rubs it to the right.',
  find: {
    en: ['thumb smearing chalk into grey', 'smudge chalk with a finger', 'rubbed powder streak', 'blend a grey pastel mark', 'chalky thumbprint'],
    zh: ['拇指抹开粉笔灰', '手指涂抹粉笔', '灰色粉痕', '指腹擦出灰色拖痕'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.55, extent: 2.24, extentMax: 3.04,
  kind: 'sweep', objects: ['thumb'],
  params: {
    reach: { default: 2.6, min: 1.65, max: 3.55, about: 'Distance the thumb travels along the surface.' },
    pad: { default: 0.48, min: 0.33, max: 0.64, about: 'Radius of the thumb pad and its chalk mark.' },
    bend: { default: 0.21, min: -0.42, max: 0.54, about: 'Signed bow of the stroke at its midpoint.' },
    dragTime: { default: 0.62, min: 0.38, max: 0.81, about: 'Seconds spent dragging the chalk before lifting.' },
    grit: { default: 0.54, min: 0.1, max: 1, about: 'How much dry paper shows through the rubbed powder.' },
    grains: { default: 84, min: 24, max: 168, about: 'Loose grains kicked off the edges of the thumb.' },
  },
  variants: {
    charcoal: { about: 'A short, broad charcoal rub leaves a dense dark patch.', colors: ['#717079', '#292833', '#bcb9b4'], params: { reach: 1.8, pad: 0.63, grit: 0.16, bend: -0.22 } },
    dryChalk: { about: 'A fast dry swipe drops skips and loose crumbs along a narrow line.', params: { reach: 3.42, dragTime: 0.39, pad: 0.35, grit: 0.95, grains: 160 } },
    pastel: { about: 'A slow curved stroke blends soft rose pastel with very little dust.', colors: ['#ed987d', '#974b6b', '#ffe2b8'], params: { bend: 0.51, dragTime: 0.8, grains: 28, grit: 0.28 } },
  },
  build(fx) {
    const { reach, pad, bend, dragTime, grit, grains } = fx.p as Record<'reach' | 'pad' | 'bend' | 'dragTime' | 'grit' | 'grains', number>;
    const k = Math.sqrt(fx.intensity);
    const span = reach * k * (fx.reduced ? 0.67 : 1);
    const r = pad * k;
    const arc = (bend + fx.rand.range(-0.055, 0.055)) * k;
    const seed = fx.rand.range(1, 19);
    const stroke = (t: number) => smooth((t - 0.12) / dragTime);
    const x = (s: number) => span * (s - 0.5);
    const y = (s: number) => 4 * arc * s * (1 - s);
    const paperTime = 1.49;
    const lift = 0.12 + dragTime;
    const touch = lift + 0.21;
    const tilt = fx.rand.range(0.23, 0.43);

    fx.shape(rubbedChalk, {
      name: 'smear', space: 'ground', dur: paperTime,
      size: [span * 0.5 + r * 1.62, Math.abs(arc) + r * 1.65],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { reach: span, pad: r, bend: arc, grit, seed, muted: fx.recoloured('smear') ? 0 : 0.94,
        head: u => stroke(u * paperTime), clear: u => smooth((u - 0.69) / 0.3) },
    });

    // Let the powder fly above the board, leaving the imprint itself anchored under wind.
    for (let i = 0; i < 6; i++) {
      const phase = (i + 0.35) / 6;
      const s = smooth(phase);
      const side = i % 2 === 0 ? 1 : -1;
      fx.field({
        name: 'crumbs', space: 'ground', sprite: 'mote', count: Math.round(grains * fx.intensity / 6),
        at: 0.12 + phase * dragTime, emit: dragTime / 8, life: [0.14, 0.36],
        from3d: { shape: 'sphere', at: [x(s), y(s) + side * r * 0.73, 0.06 * r], r: 0.32 * r },
        dir: side * 1.19, spread: 1.42, tilt: 0.49, speed: [1.3 * r, 3.4 * r], drag: 3.7, gravityZ: -2.8 * r,
        size: [0.037 * r, 0.106 * r], sizeOver: fall(0.3), color: ['core', 'accent', 'secondary'], glow: 0,
      });
    }

    const thumbSize = (u: number) => 2.22 * r * (0.74 + 0.26 * smooth(u * touch / 0.12)) * (1 - smooth((u * touch - lift) / 0.21));
    fx.shape(chalkThumb, {
      name: 'thumb', space: 'ground', dur: touch, size: thumbSize, rot: tilt,
      pos: u => {
        const s = stroke(u * touch);
        return [x(s) + Math.sin(tilt) * r * 0.64, y(s) - Math.cos(tilt) * r * 0.64];
      },
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { press: u => smooth(u * touch / 0.13) * (1 - smooth((u * touch - lift) / 0.12)) },
    });
    fx.sound('hit', { at: 0.08, volume: 0.16, pitch: 0.83 });
    fx.sound('sweep', { at: 0.13, volume: 0.25, pitch: 0.74 / dragTime });
  },
});
