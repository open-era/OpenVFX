import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';

type Controls = 'span' | 'depth' | 'rows' | 'thickness' | 'swell' | 'drift' | 'sparkle';
const tau = Math.PI * 2;

function reflection(calm: boolean) {
  return (fx: Fx<Controls>) => {
    const { span, depth, rows, thickness, swell, drift, sparkle } = fx.p as Record<Controls, number>;
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(rows);
    // Keep the vertical excursion proportional to the gap between neighbouring crests.
    const excursion = swell * Math.min(1, 14 / count);
    const phase = tau * fx.rand.next();
    const close = { size: keys([0, 1], [0.36, 0.74], [0.76, 0]), alpha: keys([0, 1], [0.58, 1], [0.78, 0]) };
    const warm: Role = fx.recoloured('sunPath') ? 'primary' : 'gold';
    const tip: Role = fx.recoloured('glints', true) ? 'primary' : 'core';
    const motion = calm ? 0.08 : 1;
    const shine = fx.look.edge > 0.2;
    const taper = (s: number) => Math.sin(Math.PI * s) ** 0.64;

    // Project evenly spaced waves into a short, dense far end and a broken foreground.
    for (let i = 0; i < count; i++) {
      const f = (i + fx.rand.range(0.25, 0.75)) / count;
      const z = f * (0.55 + 0.45 * f);
      const face = 0.58 + 0.8 * z;
      const a = phase + f * 16 + fx.rand.range(-0.6, 0.6);
      const b = tau * fx.rand.next();
      const side = i % 2 === 0 ? 1 : -1;
      const bias = fx.rand.range(-0.12, 0.12) * face;
      const width = thickness * k * (0.8 + 0.58 * z) * fx.rand.range(0.86, 1.14);
      const length = (0.19 + 0.27 * z + 0.13 * Math.sin(Math.PI * f)) * fx.rand.range(0.68, 1.14);
      const time = (u: number) => a - tau * u + drift * Math.sin(b + tau * u);
      const focus = (u: number) => 0.5 + 0.5 * Math.cos(b + 2 * tau * u + 0.6 * Math.sin(time(u)));
      const centre = (u: number) => bias + swell * (0.086 * Math.cos(a) + motion * 0.09 * Math.sin(time(u)));
      const reach = (u: number) => length * (0.94 + motion * 0.28 * Math.cos(time(u) + b));
      const surface = (x: number, u: number): Vec2 => {
        const wave = Math.sin(6 * x + a + motion * drift * Math.sin(tau * u + b));
        const chop = Math.sin(17 * x + b + motion * Math.sin(time(u)));
        return [span * k * x, depth * k * (0.92 - 1.84 * z + face * excursion *
          (0.024 * wave + 0.011 * chop + 0.024 * motion * Math.cos(time(u))))];
      };
      const path = (s: number, u: number) => surface(centre(u) + (2 * s - 1) * reach(u), u);
      const ripple = (s: number) => taper(s) * (0.88 + 0.26 * Math.sin(b + 12 * s));

      // Low, cool shoulders on alternating sides catch a sliver of reflected sky.
      const shoulder = side * fx.rand.range(0.44, 0.73);
      const half = fx.rand.range(0.12, 0.26);
      fx.ribbon({ name: 'ripples', space: 'ground', close, head: 1, tail: 0, segments: 5,
        path: (s, u) => surface(shoulder + (2 * s - 1) * half + centre(u) * 0.33, u),
        width: u => width * (0.69 + motion * 0.21 * Math.sin(time(u))), taper: ripple,
        color: ['secondary', 'primary', 'secondary'], glow: 0.15 });
      fx.ribbon({ name: 'sunPath', space: 'ground', close, head: 1, tail: 0, segments: 10, path,
        width: u => width * (1.12 + motion * 0.29 * Math.sin(time(u) + b)), taper: ripple,
        color: ['secondary', warm, warm, warm, 'secondary'], glow: shine ? 0.56 : 0.1 });
      const spot = (u: number) => 0.5 + 0.19 * Math.sin(a + motion * drift * Math.cos(tau * u + b));
      const arc = (u: number) => 0.25 + motion * 0.07 * Math.cos(time(u));
      fx.ribbon({ name: 'crests', space: 'ground', close, head: 1, tail: 0, segments: 5,
        path: (s, u) => path(spot(u) + (2 * s - 1) * arc(u), u),
        width: u => width * (0.7 + motion * 0.32 * (focus(u) - 0.5)), taper,
        color: ['accent', 'accent', 'core', 'accent', 'accent'], glow: shine ? 0.95 : 0.1 });

      // A brief four-point catch stays locked to the facet as the wave flexes.
      if (i % 4 === 1) {
        const radius = (u: number) => sparkle * k * (calm ? 0.52 : 0.19 + 0.98 * focus(u) ** 3);
        const dim = { size: keys([0, 1], [0.57 - 0.23 * z, 0]), alpha: keys([0, 1], [0.4, 0]) };
        for (const vertical of [false, true]) {
          fx.ribbon({ name: 'glints', space: 'ground', close: dim, head: 1, tail: 0, segments: 4,
            path: (s, u) => {
              const [x, y] = path(spot(u), u);
              const d = (2 * s - 1) * radius(u);
              return vertical ? [x, y + d] : [x + 1.32 * d, y];
            }, width: u => 0.64 * radius(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 1.6,
            color: ['accent', tip, 'accent'], glow: 0.92 });
        }
      }
    }
    fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.065 });
  };
}

export default defineEffect({
  id: 'water.warm-surface-reflection',
  title: 'Warm water surface reflection',
  category: 'water',
  use: 'Place on the water below a sunset or a lamp to cast a broken path of gold toward the viewer.',
  find: {
    en: ['warm water surface reflection', 'sun glitter on water', 'golden path on waves', 'sunset lake shimmer', 'reflected lamplight on ripples'],
    zh: ['水面暖光倒影', '夕阳映在水面上', '波光粼粼', '湖面金色光带', '水波灯影'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop', duration: 4, attack: 0.32, release: 0.6,
  extent: 2.05, extentMax: 2.85,
  kind: 'reflect', objects: [], elemental: true,
  params: {
    span: { default: 1.9, min: 1.25, max: 2.55, about: 'Half width of the patch of rippled water.' },
    depth: { default: 1.65, min: 1.1, max: 2.35, about: 'Distance from the centre to the near end of the reflection.' },
    rows: { default: 15, min: 9, max: 20, about: 'Number of wave faces that break up the light.' },
    thickness: { default: 0.135, min: 0.085, max: 0.19, about: 'Width of the lit lip of each wave.' },
    swell: { default: 1, min: 0.32, max: 1.55, about: 'Bend and lateral displacement of the wave faces.' },
    drift: { default: 1.1, min: 0.35, max: 1.85, about: 'How far the highlight travels along a crest each cycle.' },
    sparkle: { default: 0.18, min: 0.1, max: 0.29, about: 'Reach of the glints at the brightest points.' },
  },
  variants: {
    lantern: { about: 'A narrow copper reflection for a single light beside a dock.',
      colors: ['#ff9a37', '#953c38', '#ffde8c', '#fff4cb'], params: { span: 1.25, rows: 11, depth: 1.9, swell: 0.55 }, speed: 0.7 },
    roseDusk: { about: 'Wide peach and rose streaks drift slowly on a sheltered bay.',
      colors: ['#ff9062', '#9e4970', '#ffcb92', '#fff5dd'], params: { span: 2.45, depth: 1.15, thickness: 0.1, swell: 0.42 }, speed: 0.55 },
    sunChop: { about: 'Quick bright flecks break over closely spaced waves in a breeze.',
      params: { rows: 20, thickness: 0.105, sparkle: 0.27, swell: 1.48, drift: 1.6 }, speed: 1.45 },
    wetGrass: { about: 'Small green-tinted glints hug a narrow waterline where wet grass meets the water.',
      colors: ['#6db83e', '#27502f', '#cfea86', '#fffbe2'], glow: 1.25,
      params: { span: 2.0, depth: 1.15, rows: 11, thickness: 0.12, swell: 0.36, drift: 0.85, sparkle: 0.29 },
      parts: { sunPath: { off: true } }, speed: 0.85 },
  },
  build: reflection(false), reduced: reflection(true),
});
