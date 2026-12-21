import { defineEffect, keys, TAU } from '../../core/index.ts';
import { laidWire, wireFerrules } from '../../shapes/tech-turning-braided-wires.ts';

export default defineEffect({
  id: 'tech.turning-braided-wires',
  title: 'Slowly turning braided wires',
  category: 'tech',
  use: 'Center on a power coupling to show three braided conductors slowly rotating between crimped sleeves while it charges.',
  find: {
    en: ['slowly turning braided wires', 'rotating wire braid', 'twisted power cable', 'three strand wire rope', 'spinning conductors'],
    zh: ['缓慢旋转的编织电线', '旋转绞线', '三股绞合电缆', '钢丝绳转动'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: 6,
  release: 0.48,
  extent: 2.6,
  extentMax: 3.35,
  kind: 'cord',
  objects: ['sleeves'],
  params: {
    length: { default: 4.8, min: 3.6, max: 6.2, about: 'Length of the whole cable including the two terminals.' },
    radius: { default: 0.56, min: 0.38, max: 0.7, about: 'Radius of the bundle and its matching sleeves.' },
    turns: { default: 2.45, min: 1.25, max: 3.5, about: 'Number of helical turns of each wire along the exposed length.' },
    gauge: { default: 0.31, min: 0.255, max: 0.36, about: 'Thickness of each conductor relative to the bundle radius.' },
    speed: { default: 1, min: 1, max: 3, about: 'Whole revolutions per six seconds, rounded to keep the loop seamless.' },
    sleeve: { default: 0.19, min: 0.12, max: 0.29, about: 'Share of each half occupied by its metal fitting.' },
    polish: { default: 0.68, min: 0.15, max: 1, about: 'Strength of the narrow reflections on wires and sleeves.' },
    tilt: { default: 0.37, min: -0.8, max: 1.2, about: 'Angle of the cable axis from horizontal in radians.' },
  },
  variants: {
    steelHawser: { about: 'Heavy steel strands turn under tension on a winch.', colors: ['#a6bac8', '#537692', '#d9e5e5'], params: { gauge: 0.35, turns: 3.3, radius: 0.69, tilt: -0.55 } },
    patchCord: { about: 'A thin, loosely twisted set of signal wires lies across a panel.', colors: ['#f65739', '#3688d6', '#ffcd52'], params: { turns: 1.35, radius: 0.41, tilt: 0, gauge: 0.26, polish: 0.3 } },
    spindle: { about: 'A short upright copper drive cable spins faster between broad chucks.', colors: ['#e58545', '#a9482c', '#ffd485'], params: { tilt: 1.2, length: 3.8, sleeve: 0.28, speed: 2, turns: 1.8 } },
  },
  build(fx) {
    const { length, radius, turns, gauge, speed, sleeve, polish, tilt } = fx.p as Record<
      'length' | 'radius' | 'turns' | 'gauge' | 'speed' | 'sleeve' | 'polish' | 'tilt', number>;
    const start = fx.rand.angle();
    const spin = (u: number) => start + (fx.reduced ? 0.045 * Math.sin(TAU * u) : TAU * Math.round(speed) * u);
    const half = length * 0.5;
    const height = radius * Math.pow(fx.intensity, 0.22);
    const size = [half, height] as const;
    const close = { size: keys([0, 1], [0.18, 0.96], [0.68, 0], [1, 0]) };
    const span = 1 - sleeve;
    const aspectRatio = half / height;
    const wires = [['feed', 'primary'], ['returnWire', 'secondary'], ['earthWire', 'accent']] as const;
    // Keep a separate paint role and part for each conductor on both sides of the axis.
    for (const nearSide of [0, 1]) {
      for (const [i, [name, color]] of wires.entries()) {
        fx.shape(laidWire, {
          name, size, rot: tilt, color, color2: 'core', glow: 0, close,
          p: { phase: u => spin(u) + i * TAU / 3, turns, nearSide, gauge, span, aspectRatio, polish },
        });
      }
    }
    fx.shape(wireFerrules, {
      name: 'sleeves', size, rot: tilt, color: 'secondary', color2: 'primary', color3: 'core', glow: 0, close,
      p: { phase: spin, span, aspectRatio, polish },
    });
    fx.sound('hit', { volume: 0.14, pitch: 1.4 });
  },
});
