import { defineEffect } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';

type Controls = 'span' | 'bend' | 'bore' | 'count' | 'grain' | 'roll' | 'cycles' | 'cuff';
const turn = Math.PI * 2;

// The two mouths are horizontal. Offset in the local normal, not vertically,
// so that the clear cross section stays round through both shoulders.
function section(s: number, span: number, bend: number, offset: number): Vec2 {
  const a = Math.PI * s;
  const dy = -Math.PI * bend * Math.sin(a);
  const normal = offset / Math.hypot(span, dy);
  return [span * (s - 0.5) - dy * normal, bend * Math.cos(a) + span * normal];
}

function build(fx: Fx<Controls>) {
  const { span, bend, bore, count, grain, roll, cycles, cuff } = fx.p as Record<Controls, number>;
  const edge = bore * 0.5;
  const close = {
    size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2,
    alpha: (u: number) => Math.max(0, Math.min(1, (0.76 - u) * 4)),
  };
  const phase = fx.rand.next();
  const ripple = (u: number) => Math.sin(turn * (phase + u * (fx.reduced ? 1 : 3))) * (fx.reduced ? 0.28 : 1);
  const band = { head: 1, tail: 0, taper: () => 1, segments: 48, close };
  const rail = (offset: number) => (s: number) => section(s, span, bend, offset * edge);
  for (const side of [-1, 1]) {
    fx.ribbon({ ...band, name: 'tube', path: rail(side * 0.86), width: u => bore * (0.22 + 0.02 * ripple(u)), color: 'secondary' });
    fx.ribbon({ ...band, name: 'tube', path: rail(side * 1.04), width: bore * 0.105, color: 'primary' });
    fx.ribbon({ ...band, name: 'glass', path: rail(side * 0.91), width: u => bore * (0.11 + 0.024 * side * ripple(u)),
      color: ['accent', 'accent', 'core', 'accent', 'accent'] });
  }

  // Stratify a circular feed into lanes, then roll each lane in depth.
  // The wall supports the load; only the cross-current can displace a lane.
  const n = Math.round(count * fx.intensity);
  const grainScale = fx.look.theme.pixel > 0 ? 0.82 : fx.look.edge > 0.2 ? 1.16 : 1;
  const kernels = Array.from({ length: n }, (_, i) => ({
    start: (i + fx.rand.range(-0.38, 0.38)) / n + phase,
    angle: i * 2.4 + fx.rand.range(-0.28, 0.28),
    radius: Math.sqrt(fx.rand.range(0.08, 1)),
    size: grain * grainScale * fx.rand.range(0.78, 1.12),
    tumble: fx.rand.angle(),
  }));
  const pace = (fx.reduced ? 1 : Math.round(cycles)) / fx.duration;
  const coat = fx.recoloured('kernels') ? 'primary' : 'gold';
  fx.sim({
    name: 'kernels',
    init: () => ({ drift: 0, load: 0 }),
    step(state, dt, _t, _rng, io) {
      const settle = 1 - Math.exp(-12 * dt);
      state.drift += (Math.tanh(io.wind / 12) - state.drift) * settle;
      state.load += (Math.tanh(io.gravity - 1) - state.load) * settle;
    },
    draw(state, pen, t, io) {
      const open = io.stopped ? Math.max(0, 1 - io.sinceStop / 0.16) : 1;
      const live = Math.round(n * io.density);
      // One gentle surge per loop, with no change to the total distance fed.
      const feed = t * pace + (fx.reduced ? 0 : 0.04 * Math.sin(turn * t / fx.duration));
      for (let i = 0; i < live; ++i) {
        // A low-density play still feeds the full length of the tube.
        const k = kernels[Math.floor(i * n / live)]!;
        const time = k.start + feed;
        const s = time - Math.floor(time);
        const angle = k.angle + s * roll * (fx.reduced ? 0.2 : 1);
        const reach = Math.max(0, edge * 0.87 - k.size * 1.22);
        const z = reach * k.radius * Math.sin(angle);
        const wall = Math.sqrt(Math.max(0, reach * reach - z * z));
        const shift = state.drift * Math.sin(Math.PI * s) - state.load;
        const lateral = reach * (k.radius * Math.cos(angle) + shift * 0.38 - 0.09);
        const [x, y] = section(s, span, bend, Math.max(-wall, Math.min(wall, lateral)));
        const size = k.size * open * Math.min(1, s * 32, (1 - s) * 32) * (1 + z / bore * 0.36);
        if (size > 0) {
          const rot = k.tumble + (fx.reduced ? 0 : s * turn * 1.5);
          const aspect = 1.18 + 0.18 * Math.cos(angle * 2);
          pen.mark({ x, y, z, size, aspect, rot, sprite: 'disc', color: coat });
          pen.mark({ x: x - size * 0.22, y: y + size * 0.32, z: z + size * 0.5,
            size: size * 0.28, aspect: 1.5, rot, sprite: 'disc', color: 'core' });
        }
      }
    },
  });

  // Front lips hide the hand-off at the ends of the pipe.
  for (const sign of [-1, 1]) {
    const lip = (inset: number) => (s: number): Vec2 => [
      sign * (span * 0.5 - inset * cuff - edge * 0.18 * Math.sin(Math.PI * s)),
      -sign * bend + (s - 0.5) * bore * 1.28,
    ];
    const rim = { ...band, name: 'couplings', segments: 12 };
    fx.ribbon({ ...rim, path: lip(0.48), width: cuff * 1.25, color: 'secondary' });
    fx.ribbon({ ...rim, path: lip(0.42), width: u => cuff * (0.84 + 0.1 * sign * ripple(u)), color: ['accent', 'primary', 'core', 'accent'] });
    fx.ribbon({ ...rim, path: lip(1.1), width: cuff * 0.22, color: 'accent' });
  }
  fx.field({ name: 'chaff', sprite: 'mote', rate: 0.75 * n, life: 0.25,
    from3d: { shape: 'sphere', at: [span / 2, -bend, 0], r: edge * 0.56 },
    dir: 0, spread: 0.64, speed: [0.65, 1.6], gravity: 4, tilt: 0.18,
    size: [grain * 0.3, grain * 0.6], sizeOver: u => 1 - u * u,
    color: [fx.recoloured('chaff') ? 'primary' : 'gold', 'accent'], close });
  fx.sound('rain', { loop: true, pitch: 0.76, volume: 0.18 });
}

export default defineEffect({
  id: 'tech.kernel-pipe', title: 'Yellow kernels in a curved pipe', category: 'tech',
  use: 'Place at the middle of a grain conveyor bend to show corn feeding from the upper left to the lower right.',
  find: {
    en: ['yellow kernels flowing curved pipe', 'corn grain moving through a transparent tube', 'pneumatic seed conveyor', 'maize in a curved chute'],
    zh: ['黄色玉米粒流过弯管', '透明管道输送谷物', '种子气力输送', '玉米粒沿弯管流动'],
  },
  events: ['ambient.dust'], kind: 'grains', objects: ['tube', 'glass', 'couplings'],
  timing: 'loop', duration: 4, attack: 0, release: 0.45, extent: 2.85, extentMax: 3.5,
  params: {
    span: { default: 4.8, min: 3.8, max: 5.9, about: 'Horizontal distance between the pipe mouths.' },
    bend: { default: 1.05, min: 0.45, max: 1.55, about: 'Height of the inlet above the middle of the bend.' },
    bore: { default: 0.86, min: 0.7, max: 1.14, about: 'Inside diameter of the grain pipe.' },
    count: { default: 112, min: 48, max: 160, about: 'Number of kernels carried by a full feed.' },
    grain: { default: 0.126, min: 0.083, max: 0.15, about: 'Typical radius of a kernel.' },
    roll: { default: 4.8, min: 1, max: 9, about: 'Radians the stream rolls around the bore during transit.' },
    cycles: { default: 3, min: 1, max: 5, about: 'Whole pipe lengths travelled in one four-second loop.' },
    cuff: { default: 0.2, min: 0.12, max: 0.36, about: 'Width of the flanged end collars.' },
  },
  variants: {
    trickle: { about: 'A few large kernels roll slowly down a steep narrow feeder.', params: { count: 48, grain: 0.14, bend: 1.52, bore: 0.71, cycles: 1 } },
    harvest: { about: 'A wide, shallow transfer pipe runs at full capacity.', params: { span: 5.6, bend: 0.5, count: 160, bore: 1.12, cycles: 5, cuff: 0.32 } },
    rice: { about: 'Pale rice grains twist through a compact green mill pipe.', params: { grain: 0.085, span: 3.9, count: 135, roll: 8 }, colors: ['#ffedb8', '#164244', '#5fcbb0'] },
  },
  build, reduced: build,
});
