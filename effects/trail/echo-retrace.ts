import { defineEffect, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

const duration = 2.16;
const trip = 1.64;
const join = (t: number) => Math.max(0, Math.min(1, t));

export default defineEffect({
  id: 'trail.echo-retrace', category: 'trail', title: 'Retracing echo trail',
  use: 'Place at the start of a recall dash facing down the route to show the runner doubling back through its own afterimages.',
  find: {
    en: ['route doubles back leaving echoes', 'retrace the same path', 'backtrack trail', 'return dash', 'rewind afterimages', 'out and back', 'echoing arrows'],
    zh: ['原路折返', '沿原路返回', '回溯轨迹', '折返残影', '冲刺回声', '箭头拖尾'],
  },
  events: ['dash'], timing: 'once', duration, extent: 3.4, extentMax: 4.65, center: [2.6, 0],
  kind: 'echo', objects: [], elemental: true,
  params: {
    reach: { default: 5.2, min: 3.8, max: 6.3, about: 'Distance from the starting point to the reversal in units.' },
    bend: { default: 0.79, min: 0.18, max: 1.35, about: 'Height of each bend in the route in units.' },
    width: { default: 0.14, min: 0.07, max: 0.24, about: 'Width of the painted track in units.' },
    arrow: { default: 0.37, min: 0.23, max: 0.46, about: 'Half span of the leading chevron in units.' },
    echoes: { default: 4, min: 2, max: 6, about: 'Number of smaller arrows that repeat the trip.' },
    lag: { default: 0.32, min: 0.19, max: 0.4, about: 'Seconds between the leader and its last echo.' },
    turn: { default: 0.47, min: 0.36, max: 0.62, about: 'Fraction of travel time spent on the outward leg.' },
    pulse: { default: 0.54, min: 0.32, max: 0.7, about: 'Radius of the ripples at the turn and homecoming.' },
  },
  variants: {
    quickRecall: { about: 'A short, almost straight feint snaps home with two bold copies.', speed: 1.35, params: { reach: 3.9, bend: 0.22, echoes: 2, turn: 0.61, arrow: 0.36 } },
    longMemory: { about: 'Six closely spaced violet echoes follow a long winding scouting run.', colors: ['#9472ff', '#5545c5', '#f888ff', '#fff6ff'], params: { reach: 6.2, bend: 1.2, lag: 0.4, echoes: 6, width: 0.09 }, speed: 0.82 },
    heavyReturn: { about: 'A broad amber stroke with a large turning beacon marks a slow retreat.', colors: ['#ff9c28', '#be4726', '#ffe761'], params: { width: 0.23, arrow: 0.4, turn: 0.36, pulse: 0.7, echoes: 3 } },
  },
  build(fx) {
    const { reach, bend, width, arrow, echoes, lag, turn, pulse } = fx.p as Record<'reach' | 'bend' | 'width' | 'arrow' | 'echoes' | 'lag' | 'turn' | 'pulse', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const span = reach * (calm ? 0.64 : 1);
    const height = bend * (calm ? 0.38 : 1) * (0.88 + 0.24 * fx.rand.next());
    const bias = (fx.rand.next() - 0.5) * 0.48;
    const count = calm ? 2 : Math.max(1, Math.min(8, Math.round(echoes * k)));
    const wait = calm ? lag * 0.6 : lag;
    // The route bows through depth as well as height, so the track and every echo stand in space.
    const depth = span * 0.26 * (calm ? 0.5 : 1) * (0.88 + 0.24 * fx.rand.next());
    const routeZ = (s: number) => -depth * Math.sin(2 * Math.PI * s);
    const path = (s: number): Vec3 => [span * s, height * (Math.sin(2 * Math.PI * s) + bias * Math.sin(Math.PI * s)), routeZ(s)];
    // The turn changes the clock, never the route. Every copy samples this same curve.
    const progress = (t: number) => {
      const q = join(t < turn ? t / turn : (1 - t) / (1 - turn));
      return q + 0.021 * Math.sin(2 * Math.PI * (q - 0.5));
    };
    const stroke = width * k * (calm ? 1.65 : 1);
    const hold = keys([0, 0], [0.065, 1], [0.72, 1], [0.94, 0], [1, 0]);
    fx.ribbon({ name: 'track', dur: duration, path, segments: 56, taper: () => 1,
      head: u => {
        const t = u * duration / trip;
        return progress(t < turn ? t : Math.max(turn, t - wait / trip));
      },
      width: u => stroke * hold(u), color: ['secondary', 'primary', 'secondary'], glow: 0.24 });
    fx.ribbon({ name: 'returnStroke', at: trip * turn, dur: trip * (1 - turn) + wait, path, segments: 56,
      tail: u => progress(turn + u * (1 - turn + wait / trip)),
      head: u => progress(Math.max(turn, turn + u * (1 - turn + wait / trip) - wait / trip)),
      width: u => stroke * 1.36 * Math.min(1, (1 - u) * 5), taper: s => 1 - 0.92 * s,
      color: ['core', 'accent', 'core'], glow: 0.55 });

    for (const end of [1, 0]) {
      const at = end ? turn * trip : trip;
      fx.shape(ring, { name: 'beacons', pos: path(end), facing: 'upright', at: at - 0.08, dur: 0.48,
        size: u => pulse * 1.32 * k * (calm ? 0.56 : 1) * (1 - 0.74 * (1 - u) ** 3) * (flat ? join((0.85 - u) / 0.34) : 1),
        color: end ? 'accent' : 'primary', color2: 'core', glow: 0.42,
        alpha: flat ? 1 : u => 1 - u * u,
        p: { radius: 0.575, width: keys([0, 0.24], [0.4, 0.175], [0.84, 0], [1, 0]), bloom: flat ? 0 : 0.5 } });
    }
    for (let i = count; i >= 0; i--) {
      const age = i / count;
      const delay = wait * age;
      const size = arrow * k * (calm ? 1.24 : 1) * (i ? 0.94 - age * 0.28 : 1.1);
      const envelope = keys([0, 0], [0.05, 1], [turn - 0.035, 1], [turn, 0.42], [turn + 0.035, 1], [0.92, 1], [1, 0]);
      const chevron = (s: number, u: number): Vec3 => {
        const t = progress(u);
        const [x, y] = path(t);
        const slope = height * Math.PI * (2 * Math.cos(2 * Math.PI * t) + bias * Math.cos(Math.PI * t)) / span;
        const dzdx = -depth * 2 * Math.PI * Math.cos(2 * Math.PI * t) / span;
        const unit = size * envelope(u) / Math.hypot(1, slope);
        const side = 2 * s - 1;
        const along = (u < turn ? 1 : -1) * (0.62 - Math.abs(side));
        return [x + unit * (along - side * slope), y + unit * (side + along * slope), routeZ(t) + dzdx * unit * along];
      };
      fx.ribbon({ name: i ? 'echoes' : 'leader', at: delay, dur: trip, segments: 8, path: chevron,
        width: u => size * (i ? 0.65 : 0.78) * envelope(u), taper: s => 1 - 0.38 * Math.abs(2 * s - 1),
        color: i ? (age > 0.55 ? ['secondary', 'accent', 'secondary'] : 'accent') : ['primary', 'core', 'primary'],
        alpha: flat ? 1 : 1 - 0.24 * age, glow: i ? 0.34 : 0.76 });
    }
    fx.sound('whoosh', { volume: 0.62 });
    fx.sound('whoosh', { at: trip * turn, volume: 0.5, pitch: 1.22 });
  },
});
