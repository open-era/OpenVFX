import { defineEffect, ease } from '../../core/index.ts';

const duration = 1.8;
const tau = Math.PI * 2;
type Point = [number, number];
type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function balance(fx: Builder, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 0.55);
  const count = Math.round(p.count!);
  const open = (u: number) => ease.outCubic(Math.min(1, u / 0.14));
  const close = (u: number) => {
    const t = Math.min(1, Math.max(0, (0.96 - u) / 0.26));
    return t * t * (3 - 2 * t);
  };
  const size = (u: number) => k * open(u) * close(u);
  const rock = (u: number, i: number) => {
    const left = Math.max(0, 1 - u / p.settle!);
    return (calm ? 0.16 : 1) * p.tilt! * left * left * (3 - 2 * left)
      * Math.cos(tau * (calm ? 0.6 : p.turns!) * u + phase + i * 1.85);
  };

  // A skate edge scribes a short crescent beneath the supporting foot.
  fx.ribbon({
    name: 'edge', dur: duration, alpha: close, segments: 20, color: ['secondary', 'primary', 'core', 'accent'],
    path: (s, u) => [size(u) * (s - 0.57) * p.radius! * 1.32, size(u) * (0.28 * (s - 0.57) ** 2 - 0.008)],
    width: u => size(u) * p.width! * 0.78, taper: s => Math.sin(Math.PI * s), glow: 0.55,
  });

  function rim(front: boolean) {
    for (let i = 0; i < count; i++) {
      const radius = p.radius! * (1 - i * 0.15);
      const point = (a: number, u: number): Point => {
        const tilt = rock(u, i);
        const x = Math.cos(a) * radius;
        const y = Math.sin(a) * radius * p.depth!;
        const h = p.height! + (i - (count - 1) / 2) * 0.22;
        return [size(u) * (x * Math.cos(tilt) - y * Math.sin(tilt)),
          size(u) * (h + x * Math.sin(tilt) + y * Math.cos(tilt))];
      };
      const path = (s: number, u: number) => point((s + (front ? 1 : 0)) * Math.PI, u);
      const weight = (u: number) => size(u) * p.width! * (front ? 1 : 0.78) / Math.sqrt(count);
      fx.ribbon({
        name: 'ring', dur: duration, alpha: close, segments: 20, path, width: weight, taper: () => 1, glow: 0.45,
        color: front ? ['accent', 'primary', 'accent'] : ['accent', 'secondary', 'primary', 'accent'],
      });
      fx.ribbon({
        name: 'filament', dur: duration, alpha: close, segments: 20, path, width: u => weight(u) * 0.32,
        color: front ? ['primary', 'core', 'core', 'primary'] : ['primary', 'accent', 'primary'], glow: 0.95,
      });
      // A travelling highlight passes the rim's high point as the spin slows.
      const angle = (u: number) => phase + i * 2.1 + (calm ? 0.4 : p.spin!) * tau * u * (1 - 0.46 * u);
      fx.ribbon({
        name: 'glint', dur: duration, alpha: close, segments: 8, color: ['primary', 'core', 'core'], glow: 1,
        path: (s, u) => point(angle(u) - (1 - s) * 0.92, u),
        width: u => weight(u) * 1.35 * Math.max(0, (front ? -1 : 1) * Math.sin(angle(u))),
        taper: s => Math.sin(Math.PI * s),
      });
    }
  }
  rim(false);

  // The whole pose pivots on one blade; the shoulders counter the ring's tilt.
  function pose(x: number, y: number, u: number): Point {
    const a = -rock(u, 0) * 0.32;
    const scale = size(u) * p.figure!;
    return [scale * (x * Math.cos(a) - y * Math.sin(a)), scale * (x * Math.sin(a) + y * Math.cos(a))];
  }
  function stroke(a: Point, b: Point, c: Point, w: number, end: number, color: 'primary' | 'secondary' | 'accent' | 'core') {
    fx.ribbon({
      name: 'skater', dur: duration, alpha: close, segments: 10, color, glow: 0.08,
      path: (s, u) => {
        const t = 1 - s;
        return pose(t * t * a[0] + 2 * s * t * b[0] + s * s * c[0],
          t * t * a[1] + 2 * s * t * b[1] + s * s * c[1], u);
      },
      width: u => size(u) * p.figure! * w, taper: s => 1 + (end / w - 1) * s,
    });
  }
  // Free leg, standing leg, boots and the narrow runner on the ice.
  stroke([0.01, 0.87], [-0.49, 0.92], [-0.96, 1.19], 0.18, 0.068, 'secondary');
  stroke([-0.93, 1.17], [-1, 1.15], [-1.1, 1.1], 0.11, 0.05, 'accent');
  stroke([-0.02, 0.89], [0.1, 0.55], [-0.035, 0.12], 0.175, 0.075, 'primary');
  stroke([-0.045, 0.15], [-0.025, 0.07], [0.15, 0.075], 0.12, 0.07, 'secondary');
  stroke([-0.12, 0.01], [0.12, -0.015], [0.19, 0.036], 0.035, 0.021, 'core');
  stroke([0.31, 1.31], [-0.17, 1.5], [-0.45, 1.84], 0.108, 0.043, 'secondary');
  stroke([-0.04, 0.83], [0.21, 1.06], [0.34, 1.36], 0.22, 0.19, 'primary');
  stroke([0.12, 1.02], [-0.035, 0.88], [-0.18, 0.78], 0.16, 0.43, 'accent');
  stroke([0.31, 1.31], [0.7, 1.2], [1.04, 1.4], 0.105, 0.038, 'primary');
  stroke([0.32, 1.3], [0.39, 1.41], [0.41, 1.5], 0.1, 0.085, 'accent');
  function round(x: number, y: number, r: number, color: 'accent' | 'primary') {
    fx.ribbon({
      name: 'skater', dur: duration, alpha: close, segments: 10, color, glow: 0.1,
      path: (s, u) => pose(x + (2 * s - 1) * r, y, u),
      width: u => 2 * r * size(u) * p.figure!, taper: s => Math.sqrt(4 * s * (1 - s)),
    });
  }
  round(0.31, 1.61, 0.075, 'accent');
  round(0.44, 1.55, 0.14, 'primary');
  rim(true);
  fx.sound('sweep');
  fx.sound('sparkle', { at: duration * p.settle! });
}

export default defineEffect({
  id: 'aura.skater-balance',
  title: 'Skater wobbling light ring',
  category: 'aura',
  use: 'Play at the supporting skate as a skater wavers on one blade and steadies a tilted ring of light.',
  find: {
    en: ['skater wobbling light ring', 'ice skating balance', 'figure skating spiral', 'rocking halo', 'unsteady landing'],
    zh: ['滑冰者摇晃光环', '花样滑冰', '单脚平衡', '光圈逐渐平稳'],
  },
  events: ['land'],
  timing: 'once', duration, elemental: true,
  extent: 1.72, extentMax: 2.32, center: [0, 0.84],
  kind: 'jolt', objects: ['skater'],
  params: {
    radius: { default: 1.45, min: 1.08, max: 1.95, about: 'Outer radius of the hoop in character widths.' },
    count: { default: 1, min: 1, max: 3, about: 'Number of independently rocking rings.' },
    height: { default: 0.84, min: 0.56, max: 1.18, about: 'Height of the ring centre above the blade.' },
    depth: { default: 0.27, min: 0.16, max: 0.48, about: 'How much of the open ellipse is visible.' },
    tilt: { default: 0.59, min: 0.2, max: 0.82, about: 'Largest bank angle of the wobble in radians.' },
    turns: { default: 3.6, min: 1.9, max: 5.2, about: 'Rate of the side to side rocking before balance returns.' },
    settle: { default: 0.72, min: 0.43, max: 0.88, about: 'Fraction of the motion before the ring levels out.' },
    width: { default: 0.123, min: 0.074, max: 0.18, about: 'Thickness of the luminous rim.' },
    spin: { default: 2.8, min: 1, max: 4.8, about: 'Initial pace of the highlight running along the rim.' },
    figure: { default: 1, min: 0.72, max: 1.18, about: 'Size of the skater relative to the halo.' },
  },
  variants: {
    settlingRings: { about: 'Three bare rings wobble out of phase and settle into a level stack.', objects: false,
      parts: { edge: { off: true } }, params: { count: 3, tilt: 0.7, settle: 0.8, depth: 0.35, width: 0.105 }, speed: 0.82 },
    iceDance: { about: 'A wide blue double halo rocks gently around a gliding skater.', colors: ['#54daff', '#5153ca', '#96fff3'],
      params: { radius: 1.76, count: 2, tilt: 0.3, turns: 2.2, height: 0.68 }, speed: 0.88 },
    nearMiss: { about: 'A tight amber hoop tips sharply before a quick recovery on one skate.', colors: ['#ff8833', '#bf3670', '#ffd34f'],
      params: { radius: 1.15, width: 0.16, tilt: 0.82, turns: 4.4, settle: 0.55 }, speed: 1.28 },
    stoneRing: { about: 'A thick bare ring of pale stone light floats alone and rocks in a long shaky wobble before levelling out.', objects: false,
      parts: { edge: { off: true } }, colors: ['#43484b', '#8d9595', '#e9efe7'],
      params: { count: 1, radius: 1.32, height: 0.86, depth: 0.44, tilt: 0.78, turns: 4.8, settle: 0.86, width: 0.18, spin: 1.8 }, speed: 0.88 },
  },
  build(fx) { balance(fx, false); },
  reduced(fx) { balance(fx, true); },
});
