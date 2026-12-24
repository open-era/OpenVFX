import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { walker } from '../../shapes/trail-walking-figures-light-trails.ts';

type Controls = 'count' | 'height' | 'gap' | 'distance' | 'stride' | 'length' | 'width' | 'wave';
const duration = 2.5;

function crossing(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, height, gap, distance, stride, length, width, wave } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const travel = distance * (calm ? 0.26 : 1);
    const energy = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle() / TAU;
    const flat = fx.look.solid > 0;
    const opening = (u: number) => clamp01(u / 0.115);
    const closing = (u: number) => clamp01((0.945 - u) / 0.15);
    const reveal = (u: number) => Math.sin(Math.PI * 0.5 * opening(u) * closing(u));

    // Draw the more distant pedestrians first. Their shorter legs take more
    // steps over the same distance, keeping the supporting shoe stationary.
    const figures: (() => void)[] = [];
    for (let i = 0; i < n; i++) {
      const depth = n - 1 - i;
      const h = height * 0.5 * (1 - depth * 0.115);
      const floor = depth * 0.41;
      const offset = (i - (n - 1) / 2) * gap + 0.25;
      const start = phase + i * 0.37 + 0.08 * Math.sin(fx.rand.angle());
      const period = 4 * stride * h;
      const x = (u: number) => offset + (u - 0.5) * travel;
      const cycle = (u: number) => start + travel * u / period;
      const bob = (t: number) => 0.024 - 0.03 * Math.cos(2 * TAU * t);
      const strength = h * width * energy * (fx.look.theme.pixel > 0 ? 1.22 : 1);
      const size = (u: number) => h * reveal(u);

      // Three exposures of each gait: a fine head streak, a broad shoulder
      // band and the more sinuous track of the swinging wrist.
      for (let j = 0; j < 3; j++) {
        const span = length * (j === 0 ? 0.76 : j === 1 ? 1 : 0.87) * (calm ? 0.68 : 1);
        const path = (s: number, u: number): Vec2 => {
          const lag = (1 - s) * Math.min(span, u * distance) * closing(u);
          const t = cycle(u) - lag / period;
          const sway = Math.sin(TAU * t) * wave;
          const y = j === 0 ? 0.715 : j === 1 ? 0.37 + sway * 0.38 : -0.048 + sway;
          return [x(u) - lag, floor + size(u) * (0.93 + y + bob(t))];
        };
        const w = strength * (j === 0 ? 0.65 : j === 1 ? 1.38 : 0.93);
        if (!flat && j === 1) {
          fx.ribbon({
            name: 'lightTrails', path, segments: 28,
            width: u => w * 2.45 * reveal(u), taper: s => Math.sin(s * 2.35),
            color: ['secondary', 'primary', 'accent'], glow: 1, alpha: u => 0.19 * reveal(u),
          });
        }
        fx.ribbon({
          name: j === 2 ? 'wristTrails' : 'lightTrails', path, segments: 28,
          width: u => w * reveal(u), taper: s => Math.pow(s, 0.65),
          color: j === 2 ? ['secondary', 'accent', 'core'] : ['secondary', 'primary', 'core'],
          glow: 0.86, alpha: u => (flat ? 1 : 0.82) * reveal(u),
        });
      }

      // The contact streak remains at street level as the body rises on each step.
      fx.ribbon({
        name: 'footlight', segments: 12,
        path: (s, u) => [x(u) + size(u) * 0.39 - (1 - s) * (size(u) * 0.78 + length * 0.58 * opening(u) * closing(u)), floor],
        width: u => strength * 0.63 * reveal(u), taper: s => Math.sin(Math.PI * s) * s * 1.6,
        color: ['secondary', 'accent', 'core'], glow: 0.78, alpha: reveal,
      });
      figures.push(() => fx.shape(walker, {
        name: 'figures', pos: u => [x(u), floor + 0.93 * size(u)],
        size: [u => 0.81 * size(u), u => 1.18 * size(u)], glow: 0.32,
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { cycle, reach: stride, bob: u => bob(cycle(u)) },
      }));
    }
    // Exposures can overlap a neighbour, but never obscure its silhouette.
    for (const draw of figures) draw();
    const step = stride * height / distance;
    for (let u = (1 - ((phase + (n - 1) * 0.37) * 2 % 1)) * step; u < 0.89; u += step) {
      if (u > 0.08) fx.sound('hit', { at: u * duration, volume: 0.11 });
    }
  };
}

export default defineEffect({
  id: 'trail.walking-figures-light-trails',
  title: 'Walking figures light trails',
  category: 'trail', kind: 'trail', objects: ['figures'], elemental: true,
  use: 'Place at street level in the middle of a crossing to show luminous pedestrians walking right and leaving ribbons of light.',
  find: {
    en: ['walking figures light trails', 'long exposure pedestrians', 'glowing people walking', 'side view walk cycle', 'silhouettes trailing light'],
    zh: ['行走人影光轨', '行人长曝光', '发光的人并排行走', '侧面步行动画', '行人光带拖尾'],
  },
  events: ['footstep'], timing: 'once', duration,
  center: [0, 1.1], extent: 3.15, extentMax: 4.7,
  params: {
    count: { default: 2, min: 1, max: 3, about: 'Number of pedestrians crossing together.' },
    height: { default: 2.22, min: 1.72, max: 2.52, about: 'Height of the nearest walker in street units.' },
    gap: { default: 1.48, min: 1.12, max: 1.92, about: 'Horizontal space between successive walkers.' },
    distance: { default: 3.34, min: 2.35, max: 4.2, about: 'Distance covered during the crossing.' },
    stride: { default: 0.36, min: 0.28, max: 0.44, about: 'Reach of a planted foot, trading short quick steps for long strides.' },
    length: { default: 1.84, min: 0.86, max: 2.45, about: 'Distance that shoulder light lingers behind a walker.' },
    width: { default: 0.153, min: 0.09, max: 0.225, about: 'Thickness of the light bands relative to the figure.' },
    wave: { default: 0.128, min: 0.045, max: 0.21, about: 'Vertical sweep of the wrist and shoulder trails.' },
  },
  variants: {
    loneTraveler: { about: 'One tall pedestrian leaves a long amber exposure on an empty street.', colors: ['#ffb447', '#c14b26', '#ffe082'], params: { count: 1, height: 2.48, length: 2.4 } },
    rushHour: { about: 'Three close pedestrians hurry across with short, thin streaks.', speed: 1.25, params: { count: 3, gap: 1.2, distance: 4, length: 1.05, width: 0.115 } },
    moonwalk: { about: 'A slow passage with broad blue bands and no light on the pavement.', colors: ['#64dbff', '#5141bc', '#b28bff'], speed: 0.74, params: { width: 0.22, wave: 0.2, stride: 0.43 }, parts: { footlight: { off: true } } },
    smearFocus: { about: 'A single crisp, hard-edged walker drags a long, broad smear of pale light behind it.', edge: 0.12, glow: 1.05, colors: ['#dff2ff', '#243a7a', '#ffffff', '#ffffff'], params: { count: 1, height: 2.36, distance: 4, stride: 0.42, length: 2.45, width: 0.225, wave: 0.21 }, parts: { lightTrails: { size: 1.3 }, wristTrails: { size: 1.25 } } },
  },
  build: crossing(false), reduced: crossing(true),
});
