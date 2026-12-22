import { defineEffect, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ladybug, inkTrack } from '../../shapes/ladybug-ink-trail.ts';

export default defineEffect({
  id: 'nature.ladybug-ink-trail',
  title: 'Ladybugs leaving fading ink dots',
  category: 'nature',
  use: 'Place at the middle of a garden path or page to reveal a clue with crawling ladybugs and disappearing ink tracks.',
  find: {
    en: ['ladybugs leaving fading ink dots', 'ladybird dotted trail', 'spotted beetles crawling', 'disappearing ink footprints'],
    zh: ['瓢虫爬过留下渐隐的墨点', '七星瓢虫', '消失的点状墨迹', '甲虫足迹'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once', duration: 3.4,
  extent: 2.48, extentMax: 3.05,
  kind: 'trail', objects: ['ladybugs'],
  params: {
    bugs: { default: 3, min: 1, max: 4, about: 'Number of ladybugs making independent tracks.' },
    size: { default: 0.59, min: 0.44, max: 0.71, about: 'Size of each beetle including its feelers.' },
    span: { default: 3.86, min: 3.1, max: 4.7, about: 'Distance the beetles cross in effect units.' },
    bend: { default: 0.28, min: 0.07, max: 0.45, about: 'Sideways sway of the winding paths.' },
    prints: { default: 12, min: 8, max: 16, about: 'Number of ink dots stamped along each path.' },
    drop: { default: 0.17, min: 0.105, max: 0.205, about: 'Half-size of a fresh dot before it dries.' },
    drying: { default: 1.83, min: 1.42, max: 2.4, about: 'Seconds for a print to dry away before the final fade.' },
    spots: { default: 1, min: 0.68, max: 1.27, about: 'Diameter multiplier for the seven wing spots.' },
  },
  variants: {
    scarlet: { about: 'A pair of scarlet ladybirds leave deep blue ink on a page.', colors: ['#fb3224', '#35416d', '#89acde', '#ffefd7'], params: { bugs: 2, size: 0.7, prints: 10, drop: 0.18 } },
    finePrint: { about: 'Small beetles scurry along fine dotted lines to mark a quick route.', speed: 1.35, params: { bugs: 4, size: 0.44, drop: 0.105, prints: 16, bend: 0.1 } },
    wanderer: { about: 'A single large, slow beetle winds across a long trail of lingering dots.', speed: 0.82, params: { bugs: 1, span: 4.35, size: 0.71, spots: 1.24, bend: 0.45, drying: 2.2, drop: 0.185 } },
  },
  build(fx) {
    const { bugs, size, span, bend, prints, drop, drying, spots } = fx.p as Record<
      'bugs' | 'size' | 'span' | 'bend' | 'prints' | 'drop' | 'drying' | 'spots', number>;
    const calm = fx.reduced;
    const count = Math.round(bugs);
    const scale = Math.sqrt(fx.intensity);
    const length = span * (calm ? 0.54 : 1);
    const steps = Math.round(prints * (calm ? 0.65 : 1));
    const phase = fx.rand.range(-0.8, 0.8);
    const spacing = count === 4 ? 0.96 : 1.14;
    for (let i = 0; i < count; i++) {
      const lane = (i - (count - 1) / 2) * spacing;
      const dir = i % 2 === 0 ? 1 : -1;
      const at = i * 0.095;
      const dur = 2.84 - at * 0.55 + fx.rand.range(-0.07, 0.07);
      const radius = size * scale * (count === 4 ? 0.85 : 1) * fx.rand.range(0.92, 1.04);
      const wiggle = bend * (calm ? 0.38 : 1);
      const offset = phase + fx.rand.range(-0.28, 0.28) + i * 0.29;
      const gait = fx.rand.range(0, TAU);
      const bugScale = (u: number) => Math.sin(Math.PI / 2 * Math.min(1, u * 9, (1 - u) * 6));
      const path = (u: number, h: number): Vec3 => {
        const s = dir * (u - 0.5);
        return [length * s, lane + wiggle * Math.sin(TAU * s + offset) + 0.34 * s, h * bugScale(u)];
      };
      const heading = (u: number) => Math.atan((TAU * wiggle * Math.cos(TAU * dir * (u - 0.5) + offset) + 0.34) / length) + (dir < 0 ? Math.PI : 0);

      // Two batches per path let the larger impressions be recoloured separately.
      const trailTime = fx.duration - at - 0.12;
      for (const big of [0, 1]) {
        fx.shape(inkTrack, {
          name: big ? 'blots' : 'dots', space: 'ground', pos: [0, lane, big ? 0.024 : 0.014], at, dur: trailTime,
          size: [length * 0.5 + 0.2, wiggle + 0.38],
          color: big ? 'accent' : 'secondary', color2: 'secondary', color3: 'core', glow: 0,
          p: { span: dir * length, bend: wiggle, phase: offset, steps, big,
            travel: dur / trailTime, dry: drying / trailTime, drop: Math.min(drop * scale, 0.56 * length / steps) },
        });
      }
      for (const h of [0.045, 0.09] as const) {
        fx.shape(ladybug, {
          name: 'ladybugs', space: 'ground', at, dur, pos: (u) => path(u, h), rot: heading,
          size: u => radius * bugScale(u),
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { spot: spots, stride: u => Math.sin(gait + TAU * u * steps) * (calm ? 0.23 : 1) },
        });
      }
    }
    fx.sound('sweep', { at: 0.08, volume: 0.12, pitch: 1.45 });
    fx.sound('sparkle', { at: 0.36, volume: 0.09, pitch: 1.32 });
  },
});
