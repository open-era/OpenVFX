import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';

type Param = 'span' | 'sag' | 'gauge' | 'count' | 'radius' | 'turns' | 'width' | 'drift';
const period = 8;
const release = 0.65;

function build(fx: Fx<Param>) {
  const { span, sag, gauge, count, radius, turns, width, drift } = fx.p as Record<Param, number>;
  const phase = fx.rand.angle();
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const weight = Math.sqrt(fx.intensity);
  const strands = Math.round(count);
  const loops = Math.round(drift);
  const close = {
    size: (u: number) => 1 - ease.smooth(clamp01(u / 0.68)),
    alpha: (u: number) => 1 - ease.smooth(clamp01((u - 0.42) / 0.26)),
  };
  const hair = Array.from({ length: strands }, (_, i) => ({
    offset: phase + TAU * i / strands + fx.rand.range(-0.18, 0.18),
    reach: fx.rand.range(0.79, 0.96),
    wave: fx.rand.angle(),
    slack: fx.rand.range(0.87, 1.12),
  }));

  // Cable coordinates: along the run and across the insulation.
  const wire = (s: number, r: number): Vec2 => {
    const x = span * (s - 0.5);
    const y = sag * (4 * (s - 0.5) ** 2 - 0.5) + r;
    return [0.92 * x - 0.392 * y, 0.392 * x + 0.92 * y];
  };
  const band = { space: 'ground', head: 1, tail: 0, close, taper: () => 1 } as const;
  const taper = (t: number) => Math.sin(Math.PI * t) ** 0.65;
  const coil = (t: number, u: number, i: number) => {
    const { offset, reach, wave, slack } = hair[i]!;
    const beat = TAU * u;
    const spin = calm ? 0.09 * Math.sin(beat) : loops * beat;
    const ripple = Math.sin(2 * TAU * t + wave - (calm ? 0 : beat));
    const angle = offset + TAU * turns * t - spin + 0.32 * ripple;
    const r = radius * slack * (0.29 + 0.74 * Math.sin(Math.PI * t) + 0.16 * ripple);
    const z = r * Math.sin(angle);
    const s = (1 - reach) * 0.5 + t * reach + 0.22 * z / span;
    const [x, y] = wire(s, r * Math.cos(angle));
    return { x, y, z };
  };

  // The flat trailing edge lies along the surface under each floating loop.
  for (let i = 0; i < strands; i++) {
    fx.ribbon({ ...band, name: 'tendrils', segments: 56, taper,
      path: (t, u) => {
        const { x, y } = coil(t, u, i);
        return [x, y];
      }, color: i % 2 ? ['secondary', 'accent', 'accent', 'primary'] : ['accent', 'primary', 'primary', 'secondary'],
      width: width * weight * (flat ? 1.18 : 1), glow: 0.25 });
  }
  for (const side of [-1, 1]) {
    const at = (s: number) => wire(s, side * gauge * (0.67 + 0.48 * Math.cos(Math.PI * s) ** 6));
    fx.ribbon({ ...band, name: 'cables', path: at, segments: 18, width: gauge, color: 'secondary', glow: 0 });
    fx.ribbon({ ...band, name: 'cables', path: (s, u) => {
      const [x, y] = at(s);
      const sheen = gauge * (0.15 + (calm ? 0.02 : 0.13) * Math.sin(TAU * (s - u) + side));
      return [x - sheen * 0.392, y + sheen * 0.92];
    }, segments: 18, width: u => gauge * (0.31 + 0.1 * Math.sin(TAU * u + side)),
    color: side > 0 ? 'primary' : 'accent', glow: 0.1 });
  }
  for (const stop of [0.105, 0.895]) {
    for (const stripe of [0, 1]) {
      const s = stop + stripe * gauge * 0.66 / span;
      fx.ribbon({ ...band, name: 'cables', path: t => wire(s, (t - 0.5) * 3.55 * gauge),
        width: gauge * (stripe === 0 ? 0.92 : 0.38), color: stripe === 0 ? 'secondary' : 'core', segments: 3, glow: 0 });
    }
  }

  // The leading edge of each fold crosses the pair, with a narrow crest that
  // rises clear of the trailing edge and returns to it at both ends.
  for (let i = 0; i < strands; i++) {
    const color = i % 2 ? 'accent' : 'primary';
    fx.ribbon({ ...band, name: 'filaments', segments: 56, taper,
      path: (t, u) => {
        const { x, y, z } = coil(t, u, i);
        const curl = z * 0.26 * taper(t);
        return [x - curl * 0.392, y + curl * 0.92];
      }, width: width * weight * (flat ? 0.58 : 0.46), color: [color, 'core', color], glow: 0.36 });
  }
  fx.sim({
    name: 'crests', space: 'ground',
    init: () => ({ sway: 0, velocity: 0 }),
    step(state, dt, _time, _rand, io) {
      // The wire tethers the base; wind catches only the raised edge.
      state.velocity += (io.wind - 36 * state.sway - 10 * state.velocity) * dt;
      state.sway += state.velocity * dt;
    },
    draw(state, pen, time, io) {
      const living = io.stopped ? 1 - ease.smooth(clamp01(io.sinceStop / (0.4 * release))) : 1;
      if (!living || !io.density) return;
      const u = (time / period) % 1;
      const n = Math.ceil((95 + 40 * turns) * (0.72 + 0.28 * io.density));
      for (let i = 0; i < strands; i++) {
        for (let j = 0; j < n; j++) {
          const t = (j + 0.5) / n;
          const { x, y, z } = coil(t, u, i);
          const lift = Math.max(0, z) * taper(t);
          if (lift > 0) {
            const size = width * weight * living * taper(t) * (0.34 + 0.25 * lift / radius);
            pen.mark({ x: x + state.sway * lift, y, z: lift, size, sprite: 'disc',
              color: i % 2 ? 'accent' : 'primary', glow: 0.24 });
          }
        }
      }
    },
  });
  fx.sound('hum', { loop: true, volume: 0.07, pitch: 0.8 });
}

export default defineEffect({
  id: 'ambient.cable-tendrils', category: 'ambient', title: 'Weightless tendrils around cables',
  use: 'Place at the midpoint of a cable run to show floating strands winding around the wires.',
  find: {
    en: ['weightless tendrils spiraling around cables', 'floating filaments coiling around wires', 'wispy strands wrapping a power line', 'zero gravity cable helix'],
    zh: ['失重的触须盘绕电缆', '缠绕电线的漂浮光丝', '线缆周围螺旋飘动的细丝'],
  },
  events: ['charge.gather'], timing: 'loop', duration: period, release,
  extent: 2.15, extentMax: 2.75, kind: 'strips', objects: ['cables'],
  params: {
    span: { default: 3.9, min: 3, max: 4.8, about: 'Length of the cable pair in units.' },
    sag: { default: 0.3, min: 0.05, max: 0.68, about: 'Bend at the middle of the cables in units.' },
    gauge: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of each insulated wire in units.' },
    count: { default: 2, min: 1, max: 3, about: 'Number of tendrils, each trailed by a fine filament.' },
    radius: { default: 0.63, min: 0.39, max: 0.88, about: 'Distance of the free loops from the cable in units.' },
    turns: { default: 1.85, min: 1.1, max: 2.8, about: 'Number of wraps along each strand.' },
    width: { default: 0.094, min: 0.06, max: 0.145, about: 'Thickness of a tendril at its broadest sweep.' },
    drift: { default: 1, min: 1, max: 3, about: 'Whole revolutions around the wire per cycle, rounded to the nearest integer.' },
  },
  variants: {
    gossamer: { about: 'One hairline strand hangs in a wide, slow curl.', speed: 0.6, params: { count: 1, turns: 1.3, width: 0.07, radius: 0.83 } },
    liveWire: { about: 'A tight fast winding hugs a taut high-voltage line.', params: { sag: 0.07, turns: 2.7, radius: 0.42, drift: 3 }, colors: ['#42e5ff', '#30408b', '#ffcd4c'] },
    creepers: { about: 'Three broad vine-like coils encircle a sagging cable bundle.', params: { count: 3, width: 0.13, sag: 0.6, turns: 1.35 }, colors: ['#36ce92', '#284761', '#b7df53'] },
  },
  build, reduced: build,
});
