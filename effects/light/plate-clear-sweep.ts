import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { glazedPlate, plateResidue, plateSweep, polishStar } from '../../shapes/plate-clear-sweep.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function polish(fx: Builder, calm: boolean) {
  const { radius, tilt, rim, slope, breadth, travel, spots, glints } = fx.p as Record<'radius' | 'tilt' | 'rim' | 'slope' | 'breadth' | 'travel' | 'spots' | 'glints', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const life = 1.4;
  const enter = 0.14;
  const finish = enter + travel;
  const body = keys([0, calm ? 0.86 : 0.5], [0.09, 1], [0.76, 1], [0.84, 0.86], [0.95, 0]);
  const span = (u: number) => size * body(u);
  const yCenter = 0.91 * tilt * size;
  const phase = (u: number) => Math.max(0, Math.min(1, (u * life - enter) / travel));
  const front = (u: number) => {
    const t = phase(u);
    return -1.1 + (2.12 + 1.5 * breadth) * (0.6 * t + 0.4 * t * t * (3 - 2 * t));
  };
  // Stepped ceramic backing slabs give the upright plate real rim thickness and a tapered rear foot in 3D.
  fx.shape(glazedPlate, {
    name: 'plate', dur: life, facing: 'upright', pos: [0, yCenter, -0.14 * size],
    size: (u) => span(u) * 0.95, color: 'secondary', color2: 'secondary', color3: 'primary',
    glow: 0, p: { tilt, rim },
  });
  fx.shape(glazedPlate, {
    name: 'plate', dur: life, facing: 'upright', pos: [0, yCenter, -0.07 * size],
    size: (u) => span(u) * 0.99, color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0, p: { tilt, rim },
  });
  fx.shape(glazedPlate, {
    name: 'plate', dur: life, facing: 'upright', pos: [0, yCenter, 0], size: span, color: 'primary', color2: 'secondary', color3: 'core',
    glow: 0, p: { tilt, rim },
  });
  fx.shape(plateResidue, {
    name: 'spots', dur: life, facing: 'upright', pos: [0, yCenter, 0.018 * size], size: span, color: 'secondary', color2: 'accent', color3: 'accent',
    glow: 0, p: { tilt, rim, slope, spots, front: calm ? -1.1 : front, clear: calm ? phase : 0 },
  });
  fx.shape(plateSweep, {
    name: 'band', dur: life, facing: 'upright', pos: [0, yCenter, 0.036 * size], size: span, color: 'primary', color2: 'accent', color3: 'core',
    glow: calm ? 0 : 0.34,
    alpha: calm ? keys([0, 0], [0.16, 0], [0.36, 0.8], [0.59, 0]) : 1,
    p: { tilt, slope, front: calm ? 0.15 : front, breadth },
  });
  const count = Math.max(1, Math.round(glints * fx.intensity));
  for (let i = 0; i < count; i++) {
    const f = (i + 0.5) / count;
    const x = 1.46 * f - 0.73;
    const y = (i % 2 ? -1 : 1) * (0.44 + 0.37 * fx.rand.range(0, 1)) * Math.sqrt(1 - x * x);
    const start = calm ? finish - 0.12 : enter + travel * (0.51 + 0.4 * (x - slope * y)) + 0.09;
    const reach = calm ? 0.15 : fx.rand.range(0.18, 0.27);
    const glintZ = 0.06 * size + (i % 2 ? 0.015 : 0.035) * size;
    fx.shape(polishStar, {
      name: 'glints', at: start, dur: 0.31, facing: 'upright', pos: [0, yCenter, glintZ] as Vec3,
      size: u => span((start + u * 0.31) / life),
      p: { cx: x, cy: y * tilt, reach: keys([0, 0], [0.32, reach], [0.55, reach * 0.78], [1, 0]) },
      color: 'accent', color2: 'core', glow: 0.42,
    });
  }
  fx.sound('whoosh', { at: enter });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: finish });
}

export default defineEffect({
  id: 'light.plate-clear-sweep',
  title: 'Plate cleaning sweep',
  category: 'light',
  use: 'Play at the centre of a dirty plate when a cleaning action wipes it spotless.',
  find: {
    en: ['bright band sweeping plate clear', 'polish dish', 'wipe away stains', 'clean plate shine', 'dishwashing sparkle'],
    zh: ['亮光扫过盘子', '擦净餐盘', '洗碗闪光', '去除污渍'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.4, center: [0, 1.13], extent: 1.75, extentMax: 2.35,
  kind: 'sweep', objects: ['plate'],
  params: {
    radius: { default: 1.55, min: 0.92, max: 2.08, about: 'Size of the dish and the sweep across it.' },
    tilt: { default: 0.8, min: 0.5, max: 1, about: 'Height of the plate relative to its width.' },
    rim: { default: 0.18, min: 0.1, max: 0.31, about: 'Width of the glazed rim around the well.' },
    slope: { default: 0.32, min: -0.65, max: 0.7, about: 'Lean of the bright stripe as it passes.' },
    breadth: { default: 0.19, min: 0.11, max: 0.32, about: 'Width of the cleaning band and its reflection.' },
    travel: { default: 0.72, min: 0.46, max: 0.88, about: 'Seconds for the wipe to cross the plate.' },
    spots: { default: 3.6, min: 2, max: 6, about: 'Density of the speckles in the dirty film.' },
    glints: { default: 5, min: 2, max: 9, about: 'Number of reflections left by the pass.' },
  },
  variants: {
    quickRinse: { about: 'A small dish clears quickly with just two points of light.', scale: 0.76, speed: 1.3, params: { glints: 2, travel: 0.48, breadth: 0.13 } },
    goldTrim: { about: 'A broad golden rim catches a slow polish for a prized dish.', colors: ['#f6be55', '#89401e', '#ffe497'], params: { rim: 0.29, travel: 0.86, glints: 8 } },
    overhead: { about: 'A straight white reflection crosses a round plate seen from above.', params: { tilt: 1, slope: 0, breadth: 0.29, spots: 5.5 } },
  },
  build(fx) { polish(fx, false); },
  reduced(fx) { polish(fx, true); },
});
