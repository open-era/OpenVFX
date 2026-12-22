import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { ShapeSpec } from '../../core/types.ts';
import { commuter } from '../../shapes/pedestrian-weave.ts';

const duration = 7;
const close = { size: keys([0, 1], [0.72, 0], [1, 0]) };
const entrance = (t: number) => ease.smooth(Math.min(1, 14 * Math.min(t, 1 - t)));

export default defineEffect({
  id: 'ambient.pedestrian-weave', category: 'ambient', title: 'Pedestrians weaving past each other',
  use: 'Centre on a busy crossing or station concourse where two streams of walkers thread past one another in opposite directions.',
  find: {
    en: ['opposing pedestrian streams weave together', 'two-way foot traffic', 'commuters weaving past each other', 'bidirectional crowd flow', 'busy crossing', 'pedestrians dodging oncoming walkers'],
    zh: ['迎面行人交错穿行', '双向人流', '人群交织', '通勤人潮', '繁忙的人行横道', '行人互相避让'],
  },
  timing: 'loop', duration, release: 0.55, extent: 5.15, extentMax: 6.3,
  events: ['footstep'], kind: 'figure', objects: ['eastbound', 'westbound'],
  params: {
    count: { default: 6, min: 4, max: 7, about: 'Walkers in each direction, split between the near and far groups.' },
    span: { default: 4.5, min: 3.8, max: 5.5, about: 'Distance from the middle of the crossing to either entrance.' },
    height: { default: 0.81, min: 0.62, max: 0.94, about: 'Half height of a walking figure.' },
    depth: { default: 2.7, min: 2.2, max: 3.6, about: 'Separation of the near and far groups.' },
    weave: { default: 0.81, min: 0.59, max: 1.08, about: 'Distance a walker steps aside to clear oncoming traffic.' },
    pace: { default: 6.7, min: 4.5, max: 9, about: 'Full strides taken while crossing the street.' },
    stride: { default: 0.39, min: 0.24, max: 0.49, about: 'Forward reach of the swinging arm and shoe.' },
    trace: { default: 0.91, min: 0.46, max: 1.6, about: 'Length of each fading footpath behind its walker.' },
  },
  variants: {
    rushHour: { about: 'Small, hurried commuters interlace along a wide concourse.', speed: 1.24, params: { count: 7, height: 0.66, span: 5.3, pace: 8.5, weave: 0.65 } },
    promenade: { about: 'A handful of tall strollers take long easy steps past one another.', speed: 0.7, params: { count: 4, stride: 0.47, height: 0.93, pace: 5, depth: 3.25 } },
    nightCrossing: { about: 'Contrasting coats leave long luminous paths across a night crossing.', colors: ['#ff9845', '#7765ba', '#36e7dc', '#fff2cc'], params: { trace: 1.6, weave: 1.05, depth: 3.2 } },
  },
  build(fx) {
    const { count, span, height, depth, weave, pace, stride, trace } = fx.p as Record<'count' | 'span' | 'height' | 'depth' | 'weave' | 'pace' | 'stride' | 'trace', number>;
    const calm = fx.reduced;
    const total = Math.min(7, Math.max(4, Math.round(count * Math.sqrt(fx.intensity))));
    const profiles: ShapeSpec[] = [];
    const phase = fx.rand.next();
    for (const row of [1, -1]) {
      const n = row === 1 ? Math.ceil(total / 2) : Math.floor(total / 2);
      const offset = (phase + (row === 1 ? 0 : 0.29)) / n;
      const mid = row * depth * 0.5;
      const amplitude = Math.min(weave, depth * 0.31);
      const trailTime = trace / Math.hypot(2 * span, 0.68 * TAU * n * amplitude);
      const radius = Math.min(height, 0.74 * span / n, 0.36 * depth) * (row > 0 ? 0.91 : 1);
      // Half a pitch of stagger puts each meeting at a crest, never a path crossing.
      // Between meetings the two files exchange sides through the empty gaps.
      for (const face of [1, -1]) {
        const coat = face === 1 ? 'primary' : 'accent';
        for (let i = 0; i < n; i++) {
          const start = offset + (i + (face < 0 ? 0.5 : 0) + fx.rand.range(-0.095, 0.095)) / n;
          const size = radius * fx.rand.range(0.91, 1.06);
          const shift = fx.rand.range(-0.052, 0.052);
          const gait = fx.rand.angle();
          const time = (u: number) => (1 + start + (calm ? 0.005 * Math.sin(TAU * u) : u)) % 1;
          const x = (t: number) => face * span * (2 * t - 1);
          const y = (t: number) => mid + shift + amplitude * Math.sin(TAU * n * (t - 0.5));
          const scale = (u: number) => size * entrance(time(u));
          fx.ribbon({
            name: 'footpaths', space: 'ground', dur: duration, close: { size: close.size, alpha: close.size }, segments: 10, color: ['secondary', coat], glow: 0.17,
            width: u => 0.196 * scale(u), taper: s => Math.sqrt(s),
            path: (s, u) => {
              const t = Math.max(0, time(u) - trailTime * (1 - s));
              return [x(t), y(t) - 0.79 * size, 0.02];
            },
          });
          profiles.push({
            name: face === 1 ? 'eastbound' : 'westbound', space: 'ground', facing: 'upright', dur: duration, close,
            pos: u => [x(time(u)), y(time(u)) - 0.79 * size, 0.01], size: [scale, u => 2 * scale(u)],
            color: coat, color2: 'secondary', color3: 'core', glow: 0,
            p: { face, phase: u => gait + time(u) * TAU * pace, swing: stride,
              coat: fx.rand.range(0, 0.14), pack: fx.rand.range(0.066, 0.145), brim: fx.rand.range(0, 0.13) },
          });
        }
      }
    }
    for (const profile of profiles) fx.shape(commuter, profile);
    fx.sound('click', { loop: true, pitch: 0.63, volume: 0.08 });
  },
});
