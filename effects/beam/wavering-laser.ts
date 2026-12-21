import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

type Param = 'range' | 'width' | 'bend' | 'waves' | 'flutter' | 'split' | 'focus';

function laser(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { range, width, bend, waves, flutter, split, focus } = fx.p as Record<Param, number>;
    const phase = fx.rand.angle();
    const ripple = fx.rand.angle();
    const soft = fx.look.edge > 0.2;
    const weight = Math.sqrt(fx.intensity) * (soft ? 1 : 1.32);
    const gauge = width * weight;
    const tip = (): Vec2 => fx.target ?? [range, 0];
    // Withdraw the light with the narrowing geometry, including the last
    // subpixel of the centre line in hosts that retain zero-width vertices.
    const dim = keys([0, 1], [0.32, 1], [0.62, 0]);
    const shut = { alpha: dim, size: soft ? keys([0, 1], [0.22, 0.82], [0.63, 0])
      : keys([0, 1], [0.38, 0.57], [0.51, 0]) };
    const quench = { alpha: keys([0, 1], [0.4, 0]), size: keys([0, 1], [0.4, 0]) };
    const full = () => 1;

    // Two travelling waves refract the ray sideways and a third swings it through
    // depth, so the beam snakes through space rather than lying in one plane. The
    // envelope pins both ends even when a game moves the aim point mid-shot, and
    // x/y stay identical for hosts that draw the planar projection.
    const ray = (side: number) => (s: number, u: number): Vec3 => {
      const [x, y] = tip();
      const length = Math.max(0.001, Math.hypot(x, y));
      const t = calm ? 0 : TAU * u;
      const a = TAU * waves * s + phase - 2 * t;
      const b = TAU * (waves * 1.81 * s) + ripple - 3 * t;
      const beam = bend * (Math.sin(a + 0.32 * Math.sin(b)) + flutter * Math.sin(b));
      const fringe = side * split * (0.65 + 0.55 * Math.cos(a + side * 0.8));
      const pin = Math.sin(Math.PI * s) * Math.min(1, length / range) * (calm ? 0.55 : 1);
      const d = (beam + fringe) * pin;
      const c = TAU * (waves * 0.62 * s) + phase * 1.7 + ripple * 0.6 - 2.6 * t;
      const deep = bend * (0.92 * Math.sin(c + 0.35 * Math.sin(b + 1.3)) + 0.5 * flutter * Math.sin(2.1 * c + ripple))
        + side * split * 0.95 * Math.sin(a + side * 1.2 + 0.35);
      return [s * x - d * y / length, s * y + d * x / length, deep * pin];
    };
    const path = ray(0);
    const pulse = (u: number) => calm ? 1 : 1 + 0.09 * Math.cos(2 * TAU * u + phase);
    const band = { path, segments: 80, taper: full, close: shut };

    if (soft) {
      fx.ribbon({ ...band, name: 'sheath', width: gauge * 2.8, color: 'primary', alpha: 0.2, glow: 0.9, close: quench });
    }
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'fringes', path: ray(side), segments: 80, width: gauge * 0.53,
        taper: s => Math.sin(Math.PI * s), color: side < 0 ? 'secondary' : 'accent', glow: 0.32, close: quench });
    }
    fx.ribbon({ ...band, name: 'sheath', width: u => gauge * 1.4 * pulse(u),
      color: ['secondary', 'primary', 'secondary'], glow: 0.22 });
    fx.ribbon({ ...band, name: 'beam', width: gauge * 0.86, color: ['primary', 'accent', 'primary'], glow: 0.32 });
    fx.ribbon({ ...band, name: 'filament', width: gauge * 0.33, color: 'core', glow: 0.68,
      close: soft ? { alpha: dim, size: keys([0, 1], [0.32, 0.87], [0.65, 0]) } : shut });

    for (const end of [false, true]) {
      const pos = end ? tip : (): Vec2 => [0, 0];
      const radius = focus * weight * (end ? 0.84 : 1);
      if (soft) {
        fx.shape(glow, { name: 'foci', pos, size: 2 * radius, color: 'primary', color2: 'accent', glow: 1, close: quench });
      }
      const spot = { radius: 0.55, hole: -0.1, bloom: 0 };
      fx.shape(disc, { name: 'foci', pos, size: u => 1.45 * radius * pulse(u), color: 'primary', color2: 'core',
        p: spot, glow: 0.7, close: shut });
      fx.shape(disc, { name: 'foci', pos, size: radius * 0.7, color: 'core', p: spot, glow: 1, close: shut });
    }
    fx.sound('zap', { volume: 0.52, pitch: 1.14 });
  };
}

export default defineEffect({
  id: 'beam.wavering-laser',
  title: 'Wavering laser beam',
  category: 'beam',
  use: 'Place the emitter at the muzzle and aim at a target to show a laser bending through turbulent air.',
  find: {
    en: ['wavering laser beam distortion', 'wavy laser', 'refracted energy beam', 'unstable laser ray', 'heat warped laser'],
    zh: ['激光束波动扭曲', '波浪激光', '折射光束', '不稳定激光', '热扰动光束'],
  },
  events: ['charge.gather'],
  timing: 'sustained', duration: 2, attack: 0.07, release: 0.32,
  center: [3, 0], extent: 3.65, extentMax: 5,
  kind: 'lightcast', objects: [], elemental: true,
  params: {
    range: { default: 6, min: 4.5, max: 7, about: 'Distance to the far focus when no aim point is supplied.' },
    width: { default: 0.18, min: 0.12, max: 0.25, about: 'Thickness of the luminous beam in units.' },
    bend: { default: 0.42, min: 0.14, max: 0.65, about: 'Sideways displacement at the middle of the ray.' },
    waves: { default: 2.35, min: 1.1, max: 3.4, about: 'Number of broad waves between the two fixed ends.' },
    flutter: { default: 0.26, min: 0.06, max: 0.46, about: 'Strength of the faster ripple riding the large bends.' },
    split: { default: 0.26, min: 0.09, max: 0.46, about: 'How far the coloured fringes separate from the filament.' },
    focus: { default: 0.3, min: 0.2, max: 0.45, about: 'Size of the two bright spots at the ends.' },
  },
  variants: {
    mirage: { about: 'A slender amber ray with a gentle slow drift through hot air.', colors: ['#ff9a39', '#df4319', '#ffdb73'],
      speed: 0.64, params: { bend: 0.19, waves: 1.45, width: 0.12, focus: 0.21 } },
    overload: { about: 'A thick violet discharge buckles into deep bends under excess power.', colors: ['#a062ff', '#5030d9', '#ff68cf'],
      params: { width: 0.24, focus: 0.43, bend: 0.63, waves: 1.78, flutter: 0.4 } },
    prism: { about: 'Widely split bands of spectral colour surround a tight series of ripples.', colors: ['#23e6eb', '#3752ff', '#ff458f'],
      params: { split: 0.46, waves: 3.2, bend: 0.29, flutter: 0.12, width: 0.14 } },
  },
  build: laser(false),
  reduced: laser(true),
});
