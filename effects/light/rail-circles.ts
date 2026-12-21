import { defineEffect, ease, fade, keys, TAU, type Fx, type Vec3 } from '../../core/index.ts';
import { guideRail, railLight } from '../../shapes/light-rail-circles.ts';

type Param = 'span' | 'gap' | 'bend' | 'gauge' | 'count' | 'radius' | 'rim' | 'wake' | 'pace' | 'hub';

function build(fx: Fx<Param>) {
  const { span, gap, bend, gauge, count, radius, rim, wake, pace, hub } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const power = Math.sqrt(fx.intensity);
  const n = Math.round(count);
  const phase = fx.rand.next();
  const shut = keys([0, 1], [0.15, 1.06], [0.73, 0]);
  const retract = keys([0, 1], [0.27, 1], [0.63, 0]);
  const enter = fade(0.105, 0.105);
  const weight = gauge * power;
  const r = Math.min(radius * power, 0.39 * span / n, 0.43 * gap);
  const box = span / 2 + 0.52;
  const height = bend + 0.54;
  // Separate the two opposing tracks deeply in z so they read cleanly in parallax while keeping 2D exact.
  for (const side of [1, -1]) {
    const center = side * gap / 2;
    const railZ = side * 0.56 * gap;
    const facing: Vec3 = [0, 0, 1];
    const track = { pos: [0, center, railZ] as Vec3, facing, size: [box, height] as const, rot: side > 0 ? 0 : Math.PI };
    const profile = { span: span / (2 * box), height: height / box, bend: bend / box };
    const along = (s: number): Vec3 => {
      const lx = side * span * (s - 0.5);
      const ly = center + side * bend * Math.sin(TAU * (s - 0.5));
      return [lx, ly, railZ];
    };
    const time = (i: number, u: number) => calm
      ? (i + 0.48 + 0.09 * Math.sin(TAU * (u + phase))) / n
      : (u + (i + phase + (side < 0 ? 0.36 : 0)) / n) % 1;
    const progress = (i: number, u: number) => {
      const v = time(i, u);
      return v - pace * Math.sin(TAU * v) / TAU;
    };
    fx.ribbon({
      name: 'rails',
      path: (s) => {
        const p = along(s);
        return [p[0], p[1], p[2] - side * 0.08 - side * 0.14 * bend * Math.cos(TAU * (s - 0.5))];
      },
      width: 0.42 * weight,
      taper: () => 1,
      segments: 28,
      color: ['secondary', 'primary', 'accent'],
      alpha: 1,
      glow: 0.04,
      close: { size: retract, alpha: retract },
    });
    fx.shape(guideRail, {
      ...track, name: 'rails', color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.08,
      p: { ...profile, gauge: weight / box }, close: { p: { amount: retract }, alpha: retract },
    });
    // Send all four contact positions to one strip rather than overdrawing whole rails per wake.
    fx.shape(guideRail, {
      ...track, name: 'wake', color: 'secondary', color2: 'core', glow: 0.78,
      p: { ...profile, trail: 1, gauge: 0.31 * r / box, tail: Math.min(wake, 0.85 / n) * (calm ? 0.45 : 1),
        a: u => progress(0, u), b: u => progress(1, u), c: u => n > 2 ? progress(2, u) : -1,
        d: u => n > 3 ? progress(3, u) : -1 },
      close: { p: { amount: shut }, alpha: shut },
    });
    for (let i = 0; i < n; i++) {
      const size = 1.78 * r * (0.94 + 0.1 * fx.rand.next());
      fx.shape(railLight, {
        name: 'circles', pos: u => along(progress(i, u)), facing, size: u => size * ease.smooth(enter(time(i, u))),
        color: 'primary', color2: 'core', color3: 'accent', glow: 0.78, close: { size: shut },
        p: { rim: rim * (0.68 + 0.26 * fx.look.solid), hub },
      });
    }
  }
  fx.sound('sweep', { volume: 0.32, pitch: 1.2 });
}

export default defineEffect({
  id: 'light.rail-circles', category: 'light', title: 'Glowing circles on rails',
  use: 'Place at the midpoint of a powered track to send luminous circles in opposite directions along two rails.',
  find: {
    en: ['glowing circles travel along rails', 'moving light rings on parallel tracks', 'luminous rail runners', 'counterflow energy signals'],
    zh: ['发光圆环沿轨道移动', '双轨光圈', '沿导轨滑动的光环', '双向流动的能量信号'],
  },
  events: ['charge.gather'], kind: 'pathpulse', objects: ['rails'], elemental: true,
  timing: 'loop', duration: 3, attack: 0.18, release: 0.4, extent: 3.65, extentMax: 4.7,
  params: {
    span: { default: 6.2, min: 4.5, max: 8, about: 'Distance between the rail terminals.' },
    gap: { default: 1.8, min: 1.35, max: 2.7, about: 'Vertical distance between the tracks.' },
    bend: { default: 0.47, min: 0, max: 0.83, about: 'Height of each curve, or 0 for straight rails.' },
    gauge: { default: 0.19, min: 0.115, max: 0.26, about: 'Thickness of the rails and their end caps.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of circles moving on each rail.' },
    radius: { default: 0.46, min: 0.29, max: 0.6, about: 'Circle radius, limited by the space between neighbours.' },
    rim: { default: 0.21, min: 0.14, max: 0.32, about: 'Thickness of the luminous rim relative to the circle.' },
    hub: { default: 0.21, min: 0.09, max: 0.29, about: 'Size of the bright contact inside each circle.' },
    wake: { default: 0.24, min: 0.1, max: 0.39, about: 'Fraction of the track lit behind a circle, up to the next circle.' },
    pace: { default: 0.13, min: -0.24, max: 0.32, about: 'Speed bias toward the middle of the track rather than the ends.' },
  },
  variants: {
    express: { about: 'Quick amber lights run along two straight rails.', speed: 1.55, colors: ['#ffac27', '#c74615', '#ffe977'], params: { bend: 0, count: 4, radius: 0.33, gap: 1.4 } },
    tide: { about: 'Two large blue rings drift along each broad wave.', speed: 0.65, colors: ['#24c2ed', '#435dd6', '#76ffe4'], params: { bend: 0.81, count: 2, gap: 2.4, radius: 0.58, wake: 0.36 } },
    hollow: { about: 'Thin rings with tiny contacts trace a route over existing track art.', parts: { rails: { off: true } }, params: { hub: 0.09, rim: 0.15, wake: 0.12, span: 7.4 } },
  },
  build, reduced: build,
});
