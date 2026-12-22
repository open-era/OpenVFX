import { defineEffect, TAU } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { fishingFloat } from '../../shapes/water-bobber-tug.ts';

export default defineEffect({
  id: 'water.bobber-tug',
  title: 'Bobbing buoy pulls fishing line',
  category: 'water',
  use: 'Play at the waterline when a cast lands to show a fish tugging the line, then stop when the angler reels in.',
  find: {
    en: ['bobbing buoy pulls fishing line', 'fishing bobber bite', 'float dips and line goes taut', 'fish nibble ripples'],
    zh: ['浮漂上下浮动拉紧鱼线', '鱼咬钩', '鱼漂下沉', '钓鱼水波'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 2.15, extentMax: 2.9, center: [-0.23, 0.55],
  kind: 'rings', objects: ['float', 'line'],
  params: {
    radius: { default: 0.48, min: 0.32, max: 0.62, about: 'Radius of the round float, including its painted belt.' },
    dip: { default: 0.49, min: 0.22, max: 0.68, about: 'Depth the bite pulls the float in units of its body diameter.' },
    slack: { default: 0.81, min: 0.35, max: 1.05, about: 'How low the line bows between bites.' },
    reach: { default: 2.18, min: 1.55, max: 2.8, about: 'Horizontal distance to the rod tip on the left.' },
    gauge: { default: 0.061, min: 0.04, max: 0.1, about: 'Thickness of the fishing line.' },
    pullTime: { default: 0.34, min: 0.22, max: 0.54, about: 'Fraction of a cycle before the fish pulls the line tight.' },
    spread: { default: 1.63, min: 1.17, max: 2.22, about: 'How far the surface ripples travel.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of successive ripple crests from each tug.' },
  },
  variants: {
    nibble: { about: 'A small cork barely dips on a fine line in a still pond.', speed: 0.78,
      params: { radius: 0.33, dip: 0.23, count: 2, spread: 1.22, gauge: 0.042 } },
    bigBite: { about: 'A sudden deep strike on heavy tackle sends out a broad wake.', speed: 1.25,
      params: { radius: 0.6, gauge: 0.073, dip: 0.67, pullTime: 0.23, count: 4, spread: 2.1 } },
    redCork: { about: 'A red and ivory bobber on a long, loose line for blue water.',
      params: { reach: 2.68, slack: 1.02, pullTime: 0.49 },
      parts: { float: { colors: { primary: '#ed382c', secondary: '#78132a', core: '#fff6d0' } } } },
  },
  build(fx) {
    const { radius, dip, slack, reach, gauge, pullTime, spread, count } = fx.p as
      Record<'radius' | 'dip' | 'slack' | 'reach' | 'gauge' | 'pullTime' | 'spread' | 'count', number>;
    const calm = fx.reduced ? 0.33 : 1;
    const phase = fx.rand.next() * TAU;
    const lean = 0.25 + fx.rand.next() * 0.14;
    const size = radius / 0.48;
    const weight = Math.sqrt(fx.intensity);
    const close = { size: (v: number) => Math.max(0, 1 - v / 0.78) ** 2,
      alpha: (v: number) => Math.max(0, 1 - v * v * 1.6) };
    const cycle = (u: number) => u - Math.floor(u);
    // A short pull followed by a slower rebound. The tip leans toward the rod
    // while the submerged end moves away, so the line and eye move as one.
    const tug = (u: number) => {
      const t = cycle(u);
      const d = t < pullTime ? 1 - t / pullTime : (t - pullTime) / (1 - pullTime);
      return (0.5 + 0.5 * Math.cos(Math.PI * d)) ** 2;
    };
    const angle = (u: number) => calm * (lean * tug(u - 0.036) + 0.095 * Math.sin(TAU * u + phase));
    const x = (u: number) => calm * (0.31 * tug(u) + 0.068 * Math.cos(TAU * u + phase));
    const y = (u: number) => size * (0.31 - calm * dip * tug(u) + 0.045 * calm * Math.sin(TAU * u + phase));
    const thread = (s: number, u: number): Vec3 => {
      const ex = x(u) - 0.86 * size * Math.sin(angle(u));
      const ey = y(u) + 0.86 * size * Math.cos(angle(u));
      const bow = slack * (0.96 - 0.94 * calm * tug(u));
      return [s * ex - (1 - s) * reach, 1.89 * (1 - s) + ey * s - bow * 4 * s * (1 - s), (1 - s) * 0.42];
    };
    const lineClose = { size: (v: number) => Math.max(0, 1 - v / 0.22) ** 2,
      alpha: (v: number) => Math.max(0, 1 - v / 0.22) };
    fx.ribbon({ name: 'line', path: thread, width: gauge * weight * 1.45, segments: 26,
      taper: () => 1, color: 'secondary', close: lineClose });
    fx.ribbon({ name: 'line', path: thread, width: gauge * weight * 0.74, segments: 26,
      taper: () => 1, color: ['accent', 'primary', 'core', 'accent'], close: lineClose });

    // Broken ellipses are fixed to the point of contact, not carried along by
    // the float. Draw the far lips behind the cork and the near lips in front.
    const crests = Math.max(1, Math.round(count * weight));
    for (const side of [1, -1]) {
      if (side < 0) {
        fx.shape(fishingFloat, { name: 'float', size: size * 1.18, pos: (u): Vec3 => [x(u), y(u), 0], facing: 'camera',
          color: 'primary', color2: 'secondary', color3: 'core',
          p: { lean: angle, water: u => -y(u) / size },
          close: { size: v => Math.max(0, 1 - Math.max(0, v - 0.22) / 0.61) ** 2 } });
      }
      for (let i = 0; i < crests; i++) {
        const birth = pullTime - 0.045 + i * 0.52 / crests;
        const offset = x(birth);
        const gap = 0.11 + fx.rand.next() * 0.26;
        const drift = fx.rand.next() * 0.18 - 0.09;
        const age = (u: number) => cycle(u - birth);
        fx.ribbon({ name: 'ripples', segments: 24, close,
          path: (s, u) => {
            const t = age(u);
            const r = radius * 0.83 + (spread - radius * 0.83) * t * (1.4 - 0.4 * t) * (0.52 + calm * 0.48);
            const a = gap + s * (Math.PI - gap * 2) + drift;
            return [offset + r * Math.cos(a), side * r * 0.235 * Math.sin(a), -side * r * 0.62 * Math.sin(a)];
          },
          width: u => 0.154 * Math.sin(Math.PI * age(u)) * (1 - age(u)) * weight,
          taper: s => Math.sin(s * Math.PI) ** 0.55,
          color: side > 0 ? ['accent', 'secondary', 'primary'] : ['primary', 'accent', 'core', 'accent'],
        });
      }
    }
    fx.ribbon({ name: 'waterline', segments: 18, close,
      path: (s, u) => [x(u) + (s - 0.5) * 2.95 * radius, -radius * 0.1 * Math.sin(s * Math.PI), radius * 0.08 * Math.sin(s * Math.PI)],
      width: u => weight * (0.084 + 0.076 * calm * tug(u)), taper: s => Math.sin(Math.PI * s),
      color: ['secondary', 'accent', 'core', 'primary', 'secondary'] });
    fx.sound('pop', { at: pullTime * fx.duration, volume: 0.32 });
  },
});
