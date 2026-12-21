import { defineEffect, ease } from '../../core/index.ts';
import { gravelCourse, soilCut, tampFoot } from '../../shapes/gravel-compaction.ts';

function smooth(t: number) {
  return ease.smooth(Math.min(1, Math.max(0, t)));
}

export default defineEffect({
  id: 'earth.gravel-compaction',
  title: 'Gravel compressing into soil',
  category: 'earth',
  use: 'Place at ground level when a tamper packs loose gravel into a roadbed or foundation.',
  find: {
    en: ['gravel compressing into soil', 'tamp a gravel road', 'crushed stone settling into dirt', 'compact aggregate', 'pebbles pressed into earth'],
    zh: ['碎石压入泥土', '夯实碎石路面', '砂石压实', '石子嵌入土层'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 1.86, extentMax: 2.42, center: [0, 0.35],
  kind: 'grains', objects: ['soil', 'tamper'], elemental: true,
  params: {
    width: { default: 1.6, min: 1.12, max: 2.04, about: 'Half width of the roadbed in units.' },
    count: { default: 9, min: 6, max: 14, about: 'Number of stones across the lowest course.' },
    height: { default: 0.43, min: 0.33, max: 0.54, about: 'Loose gravel thickness relative to the bed half width.' },
    depth: { default: 0.4, min: 0.33, max: 0.54, about: 'Thickness of the exposed soil under the stones.' },
    sink: { default: 0.1, min: 0.04, max: 0.15, about: 'Depth of the packed seam centre below the original soil line.' },
    stroke: { default: 0.36, min: 0.26, max: 0.48, about: 'Seconds until the first stroke begins to compress the gravel.' },
    grit: { default: 12, min: 4, max: 23, about: 'Chips thrown from each side on the first strike.' },
  },
  variants: {
    ballast: { about: 'Large slate ballast beds deep into dark clay under a slow ram.', colors: ['#9cabb8', '#553626', '#d9cb99'], params: { count: 6, height: 0.53, depth: 0.53, sink: 0.14, stroke: 0.47 } },
    gardenPath: { about: 'A quick narrow pass presses fine pale gravel into garden soil.', colors: ['#c59162', '#634531', '#fce2b2'], speed: 1.28, params: { width: 1.18, count: 14, height: 0.34, grit: 5, stroke: 0.27 } },
    wheelLoad: { about: 'A broad layer beds down under a passing vehicle without a visible ram.', parts: { tamper: { off: true } }, params: { width: 2, sink: 0.065, grit: 21, depth: 0.35 } },
  },
  build(fx) {
    const { width, count, height, depth, sink, stroke, grit } = fx.p as Record<
      'width' | 'count' | 'height' | 'depth' | 'sink' | 'stroke' | 'grit', number>;
    const r = width * Math.sqrt(fx.intensity);
    const salt = fx.rand.range(1, 58);
    const second = stroke + 0.45;
    const travel = fx.reduced ? 0.065 : 0.29;
    const seconds = fx.duration;
    const envelope = (u: number) => smooth(u / 0.085) * (1 - smooth((u - 0.77) / 0.2));
    const radius = (u: number) => r * envelope(u);
    const squeeze = (t: number) => 0.56 * smooth((t - stroke) / 0.18) + 0.44 * smooth((t - second) / 0.16);
    const pressure = (u: number) => squeeze(u * seconds);
    const bed = { dur: seconds, size: [radius, (u: number) => 0.58 * radius(u)] as const, glow: 0 };
    fx.shape(soilCut, { ...bed, name: 'soil', color: 'primary', color2: 'secondary', color3: 'accent', p: { depth, pressure, salt } });
    fx.shape(gravelCourse, { ...bed, name: 'gravel', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { pressure, salt, count: Math.round(count), height, sink } });

    // The foot follows the moving top course except while lifting clear between strikes.
    const footScale = (u: number) => 0.83 * radius(u) * (1 - smooth((u * seconds - second - 0.22) / 0.32));
    fx.shape(tampFoot, {
      name: 'tamper', dur: seconds, size: [footScale, u => 0.31 * footScale(u)], glow: 0,
      pos(u) {
        const t = u * seconds;
        const gap = 1 - smooth((t - 0.1) / (stroke - 0.1))
          + 0.65 * smooth((t - stroke - 0.18) / 0.13) * (1 - smooth((t - stroke - 0.31) / 0.14))
          + smooth((t - second - 0.19) / 0.3);
        const top = height * 0.94 + (0.132 - sink - height * 0.94) * ease.smooth(pressure(u));
        return [0, radius(u) * (top + gap * travel) + 0.275 * footScale(u)];
      },
      color: 'primary', color2: 'secondary', color3: 'accent',
    });
    for (const first of [true, false]) {
      const at = (first ? stroke : second) + 0.1;
      fx.sound('hit', { at, pitch: first ? 0.68 : 0.52, volume: first ? 0.62 : 0.49 });
      fx.feel({ at, shake: first ? 0.14 : 0.08 });
      for (const side of [-1, 1]) {
        const speed = r * (fx.reduced ? 0.4 : 1) * (first ? 1 : 0.76);
        const x = side * r * 0.69;
        fx.sprites({
          name: 'grit', at, emit: 0.07, count: grit * fx.intensity * (first ? 1 : 0.65), sprite: 'shard',
          from: { shape: 'point', at: [x, r * (first ? 0.12 : 0.035)] },
          dir: side > 0 ? 0.95 : Math.PI - 0.95, spread: 1.12, speed: [0.55 * speed, 1.52 * speed],
          life: [0.21, 0.44], drag: 1.7, gravity: 5.6 * r, spin: [-10, 10],
          size: [0.013 * r, 0.041 * r], sizeOver: u => 1 - u * u, color: ['accent', 'primary', 'secondary'], glow: 0,
        });
        fx.sprites({
          name: 'dust', at: at + 0.025, emit: 0.09, count: 0.56 * grit * fx.intensity, sprite: 'puff',
          from: { shape: 'point', at: [x, r * 0.045] }, dir: side > 0 ? 0.3 : Math.PI - 0.3,
          spread: 0.7, speed: [0.38 * speed, speed], gravity: -0.54 * r, drag: 2.3, life: [0.31, 0.53],
          size: [0.048 * r, 0.11 * r], sizeOver: u => smooth(u * 5) * (1 - u * u), alphaOver: u => 0.62 * (1 - u),
          color: ['primary', 'secondary'], glow: 0,
        });
      }
    }
  },
});
