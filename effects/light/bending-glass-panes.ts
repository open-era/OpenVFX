import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { turningPane } from '../../shapes/turning-pane.ts';

function smooth(t: number) {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

function turn(calm: boolean) {
  return (fx: Fx) => {
    const { count, height, spacing, bend, travel, stagger, bevel, gleam } = fx.p as
      Record<'count' | 'height' | 'spacing' | 'bend' | 'travel' | 'stagger' | 'bevel' | 'gleam', number>;
    const n = Math.round(count);
    const radius = height * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.15, 0.15);
    const delay = calm ? stagger * 0.25 : stagger;
    const dur = 2.2 - delay * (n - 1);
    for (let i = 0; i < n; i++) {
      const index = i - (n - 1) / 2;
      const lean = fx.rand.range(-0.065, 0.065) - 0.065 * index;
      const cosL = Math.cos(lean);
      const sinL = Math.sin(lean);
      const offset = phase + (calm ? 0.28 : -0.095) * index;
      const yaw = (u: number) => calm ? 0.73 + offset + 0.15 * u
        : offset + 0.12 + travel * smooth((u - 0.06) / 0.86);
      const bow = (u: number) => bend * (calm ? 0.71 : 0.2 + 0.8 * Math.sin(Math.PI * u));
      const size = (u: number) => radius * smooth(u / 0.16) * smooth((0.94 - u) / 0.19);
      const px = index * spacing * radius;
      const py = index * 0.075 * radius;
      const pz = index * 0.34 * radius;
      const fanAngle = n === 1 ? 0.2 : index * 0.14;
      const facing: Vec3 = [Math.sin(fanAngle), 0, Math.cos(fanAngle)];
      const nX = facing[0];
      const nZ = facing[2];
      const paneAt = (d: number): Vec3 => [px + d * nX, py, pz + d * nZ];
      const panel = {
        at: i * delay, dur, size, rot: lean, facing,
      };
      const surface = { yaw, bow, bevel, gleam };
      fx.ribbon({
        name: 'glass',
        at: i * delay, dur, segments: 19,
        color: ['primary', 'accent'], glow: 0.16,
        width: (u) => {
          const y = yaw(u);
          const span = 0.51 * Math.abs(Math.cos(y)) + (0.032 + bevel) * Math.abs(Math.sin(y));
          return Math.max(0.01, 2 * span * 0.26 * 0.5 * size(u));
        },
        alpha: (u) => 0.38 * smooth(u / 0.16) * smooth((0.91 - u) / 0.18),
        path: (s, u): Vec3 => {
          const t = s * 2 - 1;
          const arc = 1 - t * t;
          const half = 0.5 * size(u);
          const yAng = yaw(u);
          const bendAmt = bow(u) * (arc - 0.42);
          const lx = bendAmt * Math.sin(yAng) * half;
          const ly = t * 0.82 * half;
          const lz = bendAmt * Math.cos(yAng) * half * 1.15;
          const rx = lx * cosL - ly * sinL;
          const ry = lx * sinL + ly * cosL;
          return [px + rx * nZ + lz * nX, py + ry, pz - rx * nX + lz * nZ];
        },
      });
      fx.shape(turningPane, { ...panel, pos: paneAt(0), name: 'glass', color: 'primary', color2: 'secondary', color3: 'accent',
        p: { ...surface, pass: 0 }, glow: 0 });
      fx.shape(turningPane, { ...panel, pos: paneAt(0.008), name: 'cutEdges', color: 'accent', color2: 'secondary', color3: 'core',
        p: { ...surface, pass: 1 }, glow: 0.24 });
      fx.shape(turningPane, { ...panel, pos: paneAt(0.016), name: 'reflections', color: 'accent', color2: 'core',
        p: { ...surface, pass: 2 }, glow: 0.32 });
    }
    fx.sound('shield', { volume: 0.26, pitch: 1.3 });
  };
}

export default defineEffect({
  id: 'light.bending-glass-panes',
  title: 'Bending glass panes',
  category: 'light',
  use: 'Place at the center of a glass barrier as its panels turn, flex and straighten on the far side.',
  find: {
    en: ['bending glass panes while turning', 'rotating curved glass panels', 'flexing transparent sheets', 'glass barrier twisting'],
    zh: ['转动时弯曲的玻璃窗格', '旋转玻璃板', '弯曲透明薄片', '玻璃屏障扭转'],
  },
  events: ['shield.hit'],
  timing: 'once', duration: 2.2, extent: 2.25, extentMax: 3.9,
  kind: 'deform', objects: ['glass', 'cutEdges'],
  params: {
    count: { default: 3, min: 1, max: 4, about: 'Number of panes turning in sequence.' },
    height: { default: 1.18, min: 0.85, max: 1.4, about: 'Half-height of each pane including room for its tilt.' },
    spacing: { default: 1.01, min: 0.76, max: 1.19, about: 'Distance between pivot axes in pane half-heights.' },
    bend: { default: 0.46, min: 0.2, max: 0.68, about: 'Depth of the bow at the center of a turning sheet.' },
    travel: { default: 3.35, min: 2.65, max: 5.4, about: 'Angle in radians swept by each pane.' },
    stagger: { default: 0.13, min: 0.04, max: 0.21, about: 'Seconds between neighboring panes starting to turn.' },
    bevel: { default: 0.046, min: 0.025, max: 0.084, about: 'Thickness of the polished cut edges.' },
    gleam: { default: 0.16, min: 0.085, max: 0.28, about: 'Width of the paired reflections relative to the pane.' },
  },
  variants: {
    lookingGlass: { about: 'A single thick mirror bends deeply in a slow turn.', speed: 0.78, params: { count: 1, bend: 0.66, height: 1.4, bevel: 0.08 } },
    shutters: { about: 'Four narrow-spaced shutters flip in rapid succession.', speed: 1.27, params: { count: 4, height: 0.94, spacing: 0.83, stagger: 0.2, travel: 5.2 } },
    tintedPair: { about: 'Two tinted doors turn together with broad sweeps of light.', colors: ['#23dab9', '#1752ae', '#8afaff'], params: { count: 2, spacing: 1.15, gleam: 0.27, stagger: 0.05, bend: 0.33 } },
  },
  build: turn(false), reduced: turn(true),
});
