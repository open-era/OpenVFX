import { defineEffect, type Vec3 } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];
const duration = 0.75;
const turn = 2 * Math.PI;

function draw(fx: Builder, calm: boolean) {
  const p = fx.p;
  const power = Math.sqrt(fx.intensity);
  const radius = p.radius! * power * (calm ? 0.82 : 1);
  const climb = p.climb! * power * (calm ? 0.32 : 1);
  const thick = p.width! * power;
  const phase = fx.rand.range(0, turn);
  const flat = fx.look.solid > 0;
  // Leave a full stepped frame at rest after the hoop closes.
  const end = (u: number) => Math.max(0, 1 - u / 0.88);
  const shrink = (u: number) => Math.pow(end(u), p.pull!);
  // The initial impulse lifts the hoop, then the spring gives a little before the final draw-in.
  const height = (u: number) => climb * (calm ? u : 1 - (1 - u) ** 2.4 +
    0.19 * Math.sin(3 * Math.PI * u) * (1 - u) ** 2);
  const weight = (u: number) => thick * Math.pow(shrink(u), 0.7) * (flat ? end(u) ** (0.38 * p.fade!) : 1);
  const fade = (u: number) => flat ? Math.min(1, 12 * end(u)) : Math.pow(end(u), p.fade!);
  const depthScale = Math.sqrt(Math.max(0, 1 - p.tilt! * p.tilt!));
  function point(a: number, u: number, offset = 0): Vec3 {
    const r = radius * shrink(u) + offset * weight(u);
    return [r * Math.cos(a), height(u) + r * p.tilt! * Math.sin(a), -r * depthScale * Math.sin(a)];
  }

  // A delayed lower lip peels away during the kick, not a second complete hoop.
  fx.ribbon({
    name: 'wake', dur: duration, head: 1, tail: 0,
    path: (s, u) => point(Math.PI * (0.94 + 1.12 * s), u - p.lag! * end(u) * (1 - (1 - u) ** 4), 0.48),
    width: u => weight(u) * (0.6 + 1.2 * Math.sin(Math.PI * u)),
    taper: s => Math.sin(Math.PI * s), color: ['primary', 'secondary', 'primary'],
    alpha: fade, glow: 0.38,
  });
  // Split the circumference to keep the contour smooth even when viewed face on.
  for (const half of [0, 1]) {
    fx.ribbon({
      name: 'band', dur: duration, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => point(Math.PI * (half + s), u), width: u => 1.65 * weight(u),
      color: ['secondary', 'primary', 'secondary'], alpha: fade, glow: 0.42,
    });
    fx.ribbon({
      name: 'rim', dur: duration, head: 1, tail: 0, taper: () => 1,
      path: (s, u) => point(Math.PI * (half + s), u, -0.32), width: u => weight(u) * 0.62,
      color: ['accent', 'core', 'accent'], alpha: fade, glow: 0.85,
    });
  }
  const count = Math.round(p.count!);
  for (let i = 0; i < count; i++) {
    const start = phase + turn * i / count;
    fx.ribbon({
      name: 'glints', dur: duration, head: 1, tail: 0,
      path: (s, u) => point(start + (calm ? 0 : 2.8 * (1 - end(u) ** 2)) + 3.6 * s / count, u, 0.55),
      width: u => weight(u) * (0.78 + 0.55 * Math.sin(Math.PI * u)),
      taper: s => Math.sin(Math.PI * s), color: ['accent', 'core', 'accent'], alpha: fade, glow: 0.9,
    });
  }
  fx.sound('whoosh');
  if (!calm) fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'energy.climbing-recoil-ring',
  title: 'Climbing recoil ring',
  category: 'energy',
  use: 'Place at the base of a charged blast to show a hoop of light kicking upward and shrinking to a point.',
  find: {
    en: ['shrinking recoil ring climbing', 'rising contraction ring', 'upward recoil pulse', 'ascending hoop of light'],
    zh: ['向上收缩的后坐力光环', '上升收拢的光圈', '反冲光环', '上升光圈'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration, elemental: true,
  kind: 'rings', objects: [],
  center: [0, 0.46], extent: 1.65, extentMax: 2.85,
  params: {
    radius: { default: 1.36, min: 0.85, max: 1.72, about: 'Starting radius of the hoop in world units.' },
    climb: { default: 1.82, min: 0, max: 2.32, about: 'Vertical recoil distance; 0 keeps the ring in place.' },
    tilt: { default: 0.41, min: 0.26, max: 1, about: 'Height relative to width, from a low ellipse to a full circle.' },
    width: { default: 0.115, min: 0.07, max: 0.18, about: 'Thickness of the luminous band and its highlights.' },
    pull: { default: 0.92, min: 0.6, max: 1.55, about: 'How early the hoop pulls inward during the climb.' },
    lag: { default: 0.13, min: 0.04, max: 0.22, about: 'Fraction of the kick separating the lower wake from the band.' },
    count: { default: 3, min: 2, max: 6, about: 'Number of tapered glints riding the outer lip.' },
    fade: { default: 0.52, min: 0.2, max: 1.6, about: 'How quickly the emitted light fades during contraction.' },
  },
  variants: {
    fadingLight: {
      about: 'A circular light ring shrinks and fades in place for a disappearing marker.',
      params: { climb: 0, tilt: 1, radius: 1.04, pull: 0.82, fade: 1.15 },
      parts: { wake: { off: true }, glints: { off: true } }, speed: 0.8, shake: 0,
    },
    snap: {
      about: 'A compact amber hoop snaps upward quickly for a short recoil kick.',
      params: { radius: 0.9, width: 0.15, tilt: 0.3, count: 2, pull: 1.3 },
      colors: ['#ff9d32', '#cd3e22', '#ffe767'], speed: 1.45,
    },
    slowLift: {
      about: 'A broad violet hoop with a deep trailing lip climbs slowly for a heavy discharge.',
      params: { radius: 1.56, climb: 2.22, lag: 0.21, count: 5, pull: 0.69 },
      colors: ['#bf81ff', '#653dec', '#62eaff'], speed: 0.65,
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
