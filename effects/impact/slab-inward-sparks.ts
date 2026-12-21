import { bump, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { sparkSlab } from '../../shapes/spark-slab.ts';

export default defineEffect({
  id: 'impact.slab-inward-sparks',
  title: 'Red slab sending inward sparks',
  category: 'impact',
  use: 'Place at the centre of a struck power slab as both contacts feed sparks into its socket.',
  find: {
    en: ['red slab sending inward sparks', 'sparks converging on a plate', 'crimson power slab', 'inward spark impact', 'charged block'],
    zh: ['红色石板向内迸发火花', '火花向中心汇聚', '充能板', '红色能量块'],
  },
  events: ['hit.heavy', 'bullet.impact'],
  timing: 'once', duration: 1, extent: 2, extentMax: 2.6,
  kind: 'spray', objects: ['slab'],
  params: {
    span: { default: 1.85, min: 1.3, max: 2.45, about: 'Half length of the slab in units.' },
    thickness: { default: 0.55, min: 0.34, max: 0.75, about: 'Half height of the slab and its contacts.' },
    count: { default: 18, min: 8, max: 30, about: 'Number of guided spark streaks from the contacts.' },
    arch: { default: 1.04, min: 0.42, max: 1.52, about: 'Height of the outermost spark paths in units.' },
    flight: { default: 0.34, min: 0.22, max: 0.45, about: 'Time in seconds for a spark to reach the socket.' },
    width: { default: 0.124, min: 0.07, max: 0.18, about: 'Width of the leading spark tips in units.' },
    flare: { default: 0.68, min: 0.36, max: 1.05, about: 'Radius of the final star at the socket.' },
  },
  variants: {
    overload: { about: 'A thick warning plate floods its socket with long gold sparks.', colors: ['#e31b30', '#74062b', '#ffb126', '#fffacc'], params: { count: 30, thickness: 0.72, arch: 1.4, flare: 1 } },
    relay: { about: 'A narrow blue relay catches a few quick, low discharges.', colors: ['#3165ef', '#1d2361', '#47f7ff'], params: { thickness: 0.34, count: 10, arch: 0.5, flight: 0.23 }, speed: 1.3 },
    seal: { about: 'A squat purple seal takes a slow charge from wide bowed arcs.', colors: ['#972dc2', '#442461', '#f792fe'], params: { span: 1.32, arch: 1.48, flight: 0.45, width: 0.13 }, speed: 0.8 },
  },
  build(fx) {
    const { span, thickness, count, arch, flight, width, flare } = fx.p as Record<'span' | 'thickness' | 'count' | 'arch' | 'flight' | 'width' | 'flare', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const focus = 0.29 + flight * 0.89;
    const body = keys([0, 0.65], [0.1, 1], [focus + 0.065, 1], [0.94, 0]);
    fx.shape(sparkSlab, {
      name: 'slab', dur: 1, size: [u => span * k * body(u), u => thickness * k * body(u)],
      color: fx.recoloured('slab') ? 'primary' : 'bad', color2: 'secondary', color3: 'accent',
      p: { cut: 0.105 + 0.05 * fx.rand.next(), charge: u => ease.inOut(Math.min(1, u / focus)) },
    });

    // A small spray skims along the groove while the longer streaks bow over the edges.
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'flecks', sprite: 'spark', count: count * 0.58 * fx.intensity,
        from: { shape: 'point', at: [side * span * k * 0.72, thickness * k * 0.06] },
        at: 0.1, emit: 0.22, life: flight, speed: [0.57 * span * k / flight, 0.74 * span * k / flight],
        dir: side < 0 ? 0 : Math.PI, spread: calm ? 0.3 : 0.88, gravity: 0.85 * k,
        size: [0.038 * k, 0.072 * k], sizeOver: fade(0.09, 0.37), aspect: [1.5, 3.2],
        color: ['accent', 'core', 'primary'], glow: 0.76,
      });
    }
    const n = Math.ceil(count * k * (calm ? 0.45 : 1));
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const sign = i % 4 < 2 ? 1 : -1;
      const x = side * span * k * (0.68 + fx.rand.next() * 0.1);
      const y = sign * thickness * k * (0.08 + 0.24 * fx.rand.next());
      const arc = sign * arch * k * (0.24 + 0.76 * fx.rand.next()) * (calm ? 0.38 : 1);
      const start = 0.085 + 0.245 * (i + fx.rand.next()) / n;
      const weight = width * k * (0.7 + 0.6 * fx.rand.next());
      const length = 0.24 + 0.18 * fx.rand.next();
      const envelope = fade(0.12, 0.11);
      fx.ribbon({
        name: 'sparks', at: start, dur: flight * (0.83 + 0.17 * fx.rand.next()), segments: 9,
        path: (s, u) => {
          const head = Math.min(1, 0.85 * u + 0.41 * u * u);
          const t = head - Math.min(length, head * 0.92, 2.3 * (1 - u)) * (1 - s);
          return [x * (1 - t), y * (1 - t) + arc * 4 * t * (1 - t)];
        },
        width: u => weight * envelope(u), taper: s => s < 0.75 ? Math.sqrt(s / 0.75) : (1 - s) * 4,
        color: ['primary', 'accent', 'core', 'core'], glow: 0.85,
      });
    }
    fx.shape(disc, {
      name: 'socket', at: 0.13, dur: focus + 0.13, size: u => k * flare * 0.6 * bump(0.76)(u),
      color: 'secondary', color2: 'accent', p: { hole: -0.1, radius: 0.6 }, glow: 0.48,
    });
    fx.shape(burst, {
      name: 'catch', at: focus - 0.095, dur: 0.29, rot: fx.rand.next() * 0.3,
      size: u => flare * k * (calm ? 0.52 : 1) * bump(0.32)(u) * fall(0.36)(u),
      color: 'accent', color2: 'core', glow: 0.75, p: { spikes: 6, inner: 0.2, sharp: 2.5, jitter: 0.28 },
    });
    fx.sound('hit', { at: focus, volume: 0.68 });
    fx.feel({ at: focus, shake: 0.085 });
  },
});
