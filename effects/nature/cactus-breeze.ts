import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { pearFlower, pearPad } from '../../shapes/cactus-breeze.ts';

type Controls = 'bend' | 'lag' | 'spread' | 'plumpness' | 'needles' | 'bloom' | 'streaks' | 'curl';
type Point3 = [number, number, number];
const turn = 2 * Math.PI;

function build(fx: Fx<Controls>) {
  const { bend, lag, spread, plumpness, needles, bloom, streaks, curl } = fx.p as Record<Controls, number>;
  const phase = fx.rand.angle();
  const push = Math.tanh(fx.look.wind / 24);
  const calm = fx.reduced ? 0.18 : 1;
  const swing = bend * calm * Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.round(streaks * fx.intensity));
  const recede = (u: number) => Math.max(0, 1 - u / 0.6) ** 2;
  const close = { size: recede, alpha: recede };

  // Short gusts lengthen, curl upwards, then unravel at both ends before wrapping.
  for (let i = 0; i < count; i++) {
    const level = 0.32 + 2.65 * (i + fx.rand.range(0.24, 0.76)) / count;
    const offset = (i * 0.618 + phase / turn) % 1;
    const sign = push < -0.1 ? -1 : 1;
    const age = (u: number) => (u + offset) % 1;
    const wave = fx.rand.angle();
    const lane = i % 2 === 0 ? -1 : 1;
    fx.ribbon({ name: 'breeze', segments: 18, close, color: ['secondary', 'primary', 'core'],
      width: u => 0.066 * Math.sin(Math.PI * age(u)) ** 2,
      taper: s => Math.sin(Math.PI * s) ** 0.62,
      path: (s, u) => {
        const x = lane * 1.19 + (age(u) - 0.5) * (fx.reduced ? 0.2 : 1.44) + (s - 0.5) * 1.12;
        const y = level + curl * Math.sin(3.4 * x + wave) + 0.14 * s * s;
        const z = -0.82 - 0.3 * offset - 0.1 * lane + 0.14 * Math.sin(2.3 * x + wave);
        return [sign * x, y, z];
      },
    });
  }

  // The angle belongs to the pad, not its parent. Only the hinge position is inherited.
  // A delayed second harmonic lets the crown catch up after the foot has started back.
  function pad(base: (u: number) => Point3, length: number, lean: number, depth: number, width: number,
    dz: number, yaw: number, pitch = 0) {
    const bias = lean + fx.rand.range(-0.047, 0.047);
    const delay = lag * depth + fx.rand.range(-0.08, 0.08);
    const angle = (u: number) => {
      const t = turn * u + phase - delay;
      return bias + (0.25 + 0.36 * depth) * (0.19 * push + swing * (0.26 + 0.74 * Math.sin(t) + 0.25 * Math.sin(2 * t - 0.65)));
    };
    const along = (at: number, across = 0) => (u: number): Point3 => {
      const [x, y, z] = base(u);
      const a = angle(u);
      const t = turn * u + phase - delay;
      return [x + length * at * Math.sin(a) + across * Math.cos(a),
        y + length * at * Math.cos(a) - across * Math.sin(a),
        z + dz + 0.075 * depth * Math.sin(t)];
    };
    // On release cut each paddle back towards its hinge, tips first.
    const start = 0.08 + 0.26 * (2 - Math.round(depth));
    const trim = (u: number) => Math.min(1, Math.max(0, 1 - (u - start) / 0.26));
    const facing: Point3 = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    fx.shape(pearPad, { name: 'pads', pos: along(0.5), facing, size: [width * plumpness, length / 1.76],
      rot: u => -angle(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { needles, trim: 1 }, close: { p: { trim }, size: u => Math.max(0, Math.min(1, (start + 0.31 - u) * 20)) },
    });
    return { along, angle };
  }
  const origin: Point3 = [0, 0, 0];
  const foot = pad(() => origin, 1.26, -0.055, 0, 0.52, 0, 0.03, -0.02);
  const left = pad(foot.along(0.72, -0.18 * plumpness), 1.02, -1.04 * spread, 1.1, 0.42, -0.4, -0.28, 0.05);
  const ear = pad(left.along(0.91), 0.8, -0.34 * spread, 2.1, 0.33, -0.28, -0.44, 0.08);
  const right = pad(foot.along(0.83, 0.16 * plumpness), 1.18, 0.92 * spread, 1, 0.47, 0.4, 0.26, -0.03);
  const bud = pad(right.along(0.92), 0.97, 0.18 * spread, 2, 0.38, 0.28, 0.42, 0.05);
  const stem = pad(foot.along(0.94), 1.23, -0.14, 0.95, 0.49, -0.12, -0.05, 0.03);
  const crown = pad(stem.along(0.93), 1.02, 0.27, 2.2, 0.43, 0.34, 0.1, -0.06);

  for (const [tip, scale, tilt, yaw] of [[crown, 1, -0.12, -0.08], [ear, 0.72, 0.3, -0.34], [bud, 0.84, -0.38, 0.32]] as const) {
    const at = tip.along(0.987 + bloom * scale * 0.18);
    fx.shape(pearFlower, { name: 'blossoms', pos: (u: number): Point3 => {
        const [x, y, z] = at(u);
        return [x, y, z + 0.13];
      }, facing: [Math.sin(yaw), 0.12, Math.cos(yaw)], size: bloom * scale,
      rot: u => tilt - tip.angle(u) + 0.1 * calm * Math.sin(turn * 3 * u + phase),
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.1,
      close: { size: u => Math.max(0, 1 - u * 5) },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.06, pitch: 0.74 });
}

export default defineEffect({
  id: 'nature.cactus-breeze', title: 'Jointed cactus bending in a breeze', category: 'nature',
  use: 'Place the base of a flowering prickly pear on the desert floor to show the wind moving through its joints.',
  find: {
    en: ['jointed cactus bending in breeze', 'prickly pear swaying', 'windblown cactus pads', 'desert plant idle', 'flowering opuntia'],
    zh: ['随风摇摆的仙人掌', '微风吹弯仙人掌', '沙漠植物摆动', '开花的仙人掌'],
  },
  events: ['ambient.dust'], timing: 'loop', duration: 4, release: 0.68, attack: 0,
  center: [0, 1.72], extent: 2.1, extentMax: 2.85, kind: 'figure', objects: ['pads', 'blossoms'],
  params: {
    bend: { default: 0.32, min: 0.08, max: 0.54, about: 'Swing of the upper pads in radians.' },
    lag: { default: 0.58, min: 0.14, max: 1.15, about: 'Delay in radians between successive joints.' },
    spread: { default: 1, min: 0.79, max: 1.28, about: 'How far the two arms open away from the stem.' },
    plumpness: { default: 1, min: 0.74, max: 1.21, about: 'Width of each fleshy paddle relative to its length.' },
    needles: { default: 0.17, min: 0.06, max: 0.25, about: 'Length of the paired spines on each pad.' },
    bloom: { default: 0.22, min: 0.11, max: 0.34, about: 'Radius of the largest crown flower.' },
    streaks: { default: 5, min: 2, max: 9, about: 'Number of wind strokes passing behind the plant.' },
    curl: { default: 0.095, min: 0.03, max: 0.23, about: 'Height of the ripples in the breeze.' },
  },
  variants: {
    spring: { about: 'Wide jade pads carry large pink flowers in a light spring wind.', colors: ['#52ba84', '#156260', '#ff647d', '#ffda79'], params: { bloom: 0.34, plumpness: 1.16, bend: 0.16 } },
    squall: { about: 'A fast desert gust sweeps through narrow, widely spread arms.', speed: 1.45, params: { bend: 0.53, spread: 1.22, plumpness: 0.79, streaks: 9, curl: 0.19 } },
    young: { about: 'A small upright cactus rocks slowly before its first bloom.', scale: 0.68, speed: 0.72, parts: { blossoms: { off: true } }, params: { spread: 0.8, needles: 0.09, streaks: 3 } },
    parched: { about: 'A dry, shrivelled cactus sags with narrow pads, long spines and tiny faded blooms.', colors: ['#a89a54', '#6b5426', '#c47a45', '#f0dfae'], speed: 0.62, scale: 0.9, stretch: [1.06, 0.84], parts: { pads: { rotation: 0.14 }, blossoms: { rotation: 0.14 } }, params: { plumpness: 0.74, spread: 0.79, needles: 0.25, bloom: 0.11, bend: 0.14, lag: 0.95, streaks: 3, curl: 0.03 } },
  },
  build, reduced: build,
});
