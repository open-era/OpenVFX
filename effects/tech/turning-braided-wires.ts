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
    const ribbonClose = {
      size: keys([0, 1], [0.14, 0.85], [0.28, 0], [1, 0]),
      alpha: keys([0, 1], [0.14, 0.85], [0.28, 0], [1, 0]),
    };
    const span = 1 - sleeve;
    const aspectRatio = half / height;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);
    const toWorld = (xl: number, yl: number, zl: number): [number, number, number] => [
      xl * cosT - yl * sinT,
      xl * sinT + yl * cosT,
      zl,
    ];
    const smoothstep = (e0: number, e1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
      return t * t * (3 - 2 * t);
    };
    const wires = [['feed', 'primary'], ['returnWire', 'secondary'], ['earthWire', 'accent']] as const;
    // Far-side painted strands sit behind the 3D helical ribbons; near-side painted strands sit in front.
    for (const [i, [name, color]] of wires.entries()) {
      fx.shape(laidWire, {
        name, pos: [0, 0, -0.3 * height], facing: 'upright', size, rot: tilt, color, color2: 'core', glow: 0, close,
        p: { phase: u => spin(u) + i * TAU / 3, turns, nearSide: 0, gauge, span, aspectRatio, polish },
      });
    }
    for (const [i, [name, color]] of wires.entries()) {
      const wirePhase = i * TAU / 3;
      fx.ribbon({
        name, segments: 36, close: ribbonClose,
        path: (s, u) => {
          const t = 2 * s - 1;
          const a = t * Math.PI * turns + spin(u) + wirePhase;
          const orbit = height * (0.405 - 0.12 * smoothstep(0.82, 1.0, Math.abs(t)));
          return toWorld(t * half * span, orbit * Math.sin(a), orbit * Math.cos(a));
        },
        width: gauge * 1.95 * height, taper: () => 1,
        color: [color, color, color], glow: 0,
      });
    }
    for (const [i, [name, color]] of wires.entries()) {
      fx.shape(laidWire, {
        name, pos: [0, 0, 0.3 * height], facing: 'upright', size, rot: tilt, color, color2: 'core', glow: 0, close,
        p: { phase: u => spin(u) + i * TAU / 3, turns, nearSide: 1, gauge, span, aspectRatio, polish },
      });
    }
    // 3D circular ferrule rings join the front and back painted crimp sleeves around both cable ends.
    const sleeveStart = span - 0.055;
    const sleeveLen = (0.97 - sleeveStart) * half;
    const sleeveMid = (sleeveStart + 0.97) * 0.5 * half;
    const sleeveR = 0.62 * height;
    fx.shape(wireFerrules, {
      name: 'sleeves', pos: [0, 0, -0.32 * height], facing: 'upright', size, rot: tilt,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, close,
      p: { phase: spin, span, aspectRatio, polish },
    });
    for (const end of [-1, 1]) {
      fx.ribbon({
        name: 'sleeves', segments: 24, close: ribbonClose,
        path: (s) => {
          const a = s * TAU;
          return toWorld(end * sleeveMid, sleeveR * Math.sin(a), sleeveR * Math.cos(a));
        },
        width: sleeveLen * 0.56, taper: () => 1,
        color: ['secondary', 'primary', 'secondary'], glow: 0,
      });
    }
    fx.shape(wireFerrules, {
      name: 'sleeves', pos: [0, 0, 0.32 * height], facing: 'upright', size, rot: tilt,
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0, close,
      p: { phase: spin, span, aspectRatio, polish },
    });
    fx.sound('hit', { volume: 0.14, pitch: 1.4 });
  },
});
