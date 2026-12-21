import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { crossingProfile, stoppedDial } from '../../shapes/ambient-frozen-crowd-crossing.ts';

const duration = 3.6;
type Controls = 'count' | 'span' | 'height' | 'stride' | 'hold' | 'scarf' | 'dial' | 'depth';
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));

function build(fx: Fx<Controls>) {
  const { count, span, height, stride, hold, scarf, dial, depth } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const stop = (1 - hold) / 2;
  const start = 1 - stop;
  // All pedestrians and both hands share one clock, stationary throughout the crossing.
  const street = (u: number) => (Math.min(0, u - stop) + Math.max(0, u - start)) * (calm ? 0.28 : 1);
  const appear = (u: number) => smooth(u / 0.115) * smooth((0.965 - u) / 0.115);
  const strength = Math.sqrt(fx.intensity);
  const n = Math.min(7, Math.max(4, Math.round(count * Math.pow(strength, 0.45))));
  const pitch = 2 * span / n;
  // Depth in space: the two rows of pedestrians stand at different distances from the viewer, each figure
  // staggered in z and turned partway toward the side it faces. The hanging clock is a fixed upright plate
  // slightly angled above the crossing. The 2D view projects the same x/y design.
  const rowDepth = depth / 1.04;
  fx.shape(stoppedDial, {
    name: 'clock', dur: duration, pos: [0, depth * 0.5 + 1.07 + dial, -0.28], facing: [0.16, 0.05, 1],
    size: u => dial * appear(u),
    color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.08,
    p: { hand: u => 0.71 + 8.8 * street(u), weight: Math.min(1.38, 0.7 + 0.3 * strength) },
  });
  for (const back of [true, false]) {
    const total = back ? n - 1 : n;
    for (let i = 0; i < total; i++) {
      const direction = (i + (back ? 1 : 0)) % 3 === 0 ? -1 : 1;
      const x = (i - (total - 1) / 2 + fx.rand.range(-0.055, 0.055)) * pitch;
      const h = (back ? 0.91 : 1.13) * fx.rand.range(0.91, 1.08) * Math.min(1.05, Math.sqrt(pitch / 1.09));
      const y = (back ? 0.5 : -0.5) * depth + fx.rand.range(-0.08, 0.08);
      const pose = fx.rand.range(0.64, 2.54) + (i % 2 ? Math.PI : 0);
      const pace = fx.rand.range(1.32, 1.96);
      const scale = (u: number) => h * appear(u - 0.024 * Math.abs(x) / span);
      // Derived from the figure's own pose and pace, so the 2D layout keeps the exact same random draws.
      const rank = ((pose % Math.PI) - 0.64) / 1.9;
      const quick = (pace - 1.32) / 0.64;
      const z = (back ? -1.12 : 0.12) * rowDepth
        + (back ? 0.62 : 1) * (0.56 * (rank - 0.5) + 0.24 * (quick - 0.5));
      const facing: [number, number, number] = [direction * (0.10 + 0.14 * quick), 0.05 * (rank - 0.5), 1];
      fx.shape(crossingProfile, {
        name: back ? 'rearCrowd' : 'nearCrowd', dur: duration, size: u => 1.24 * scale(u),
        pos: u => [x + direction * street(u) * pace, y + 0.88 * (scale(u) - h), z],
        facing,
        color: back ? 'secondary' : 'primary', color2: back ? 'primary' : 'secondary',
        color3: back ? 'primary' : 'accent', glow: 0,
        p: { facing: direction, phase: u => pose + street(u) * pace * 5.4,
          swing: fx.rand.range(0.29, 0.433), coat: fx.rand.range(0, 0.18), build: fx.rand.range(0.91, 1.14) },
      });
    }
  }

  const travel = span * (calm ? 0.38 : 0.91);
  const progress = (u: number) => Math.max(0, Math.min(1, (u - stop + 0.055) / (hold + 0.11)));
  const size = (u: number) => height * smooth((u - stop + 0.065) / 0.084) * smooth((start + 0.065 - u) / 0.084);
  const cycles = travel / (2 * stride * height);
  fx.shape(crossingProfile, {
    name: 'walker', dur: duration, size: u => 1.24 * size(u),
    pos: u => [travel * (2 * progress(u) - 1), -2.17 - 0.5 * depth + 0.88 * size(u), 0.95],
    facing: [0.34, 0.02, 1],
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { phase: u => TAU * cycles * progress(u) + 0.65, swing: stride, scarf, coat: 0.11, build: 1.04 },
  });
  fx.signal('freeze', stop * duration);
  fx.signal('resume', start * duration);
  fx.sound('click', { at: stop * duration, pitch: 0.77, volume: 0.45 });
  fx.sound('whoosh', { at: start * duration, pitch: 1.15, volume: 0.26 });
}

export default defineEffect({
  id: 'ambient.frozen-crowd-crossing', title: 'Walker passing a frozen crowd', category: 'ambient',
  use: 'Place at the centre of a street when one traveller walks past pedestrians trapped in stopped time.',
  find: {
    en: ['frozen crowd while walker passes', 'time stop street crossing', 'walking through a motionless crowd', 'pedestrians frozen mid stride', 'one person moves while time stands still'],
    zh: ['人群静止一人走过', '时间暂停穿过人群', '路人定格', '时停街道', '行人停在半步'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 5.1, extentMax: 6.3,
  kind: 'figure', objects: ['rearCrowd', 'nearCrowd', 'walker'],
  params: {
    count: { default: 6, min: 4, max: 7, about: 'People in the nearer row, with one fewer in the distance.' },
    span: { default: 3.6, min: 3.1, max: 4.5, about: 'Half the width of the occupied street.' },
    height: { default: 1.53, min: 1.29, max: 1.83, about: 'Half the height of the passing figure.' },
    stride: { default: 0.42, min: 0.29, max: 0.53, about: 'How far each foot swings per step, relative to the walker.' },
    hold: { default: 0.62, min: 0.46, max: 0.72, about: 'Fraction of the scene spent in stopped time.' },
    scarf: { default: 0.91, min: 0.42, max: 0.98, about: 'Length of the moving scarf behind the walker.' },
    dial: { default: 1.16, min: 0.78, max: 1.5, about: 'Radius of the clock suspended above the street.' },
    depth: { default: 1.04, min: 0.7, max: 1.42, about: 'Vertical separation of the two rows of pedestrians.' },
  },
  variants: {
    rushHour: { about: 'A packed commuter crossing freezes for a brisk passage.', params: { count: 7, depth: 0.82, span: 4.3, hold: 0.49 }, speed: 1.18 },
    quietLane: { about: 'A small group stands far apart as a traveller takes leisurely steps.', params: { count: 4, stride: 0.32, hold: 0.71, dial: 0.84 }, speed: 0.8 },
    midnight: { about: 'A large luminous clock marks a lone golden figure crossing a violet street.', colors: ['#775bd4', '#392e83', '#ffb139', '#fff3bf'], params: { dial: 1.5, height: 1.78, depth: 1.33 } },
  },
  build, reduced: build,
});
