import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, disc, glow } from '../../shapes/basic.ts';

type Param = 'reach' | 'width' | 'radius' | 'wake' | 'strands' | 'lag' | 'pulse' | 'turns';

function build(fx: Fx<Param>): void {
  const { reach, width, radius, wake, strands, lag, pulse, turns } = fx.p as Record<Param, number>;
  const soft = fx.look.edge > 0.2;
  const quiet = fx.reduced;
  const phase = fx.rand.angle();
  const spin = Math.round(turns) * TAU;
  const power = Math.sqrt(fx.intensity);
  const angle = (u: number) => phase + (quiet ? 0.08 * Math.sin(TAU * u) : spin * u);
  const beat = (u: number) => 1 + pulse * (quiet ? 0.15 : 1) * Math.cos(2 * angle(u));
  const shut = {
    size: keys([0, 1], [0.35, 0.36], [0.66, 0]),
    alpha: keys([0, 1], [0.22, 1], [0.62, 0]),
  };
  const dim = { size: keys([0, 1], [0.1, 1.08], [0.8, 0]) };
  const polar = (a: number, r: number): Vec2 => [r * Math.cos(a), r * Math.sin(a)];

  // Each magnetic pole sweeps the same world plane. Light farther out was emitted earlier.
  for (const pole of [0, Math.PI]) {
    const ray = (s: number, u: number) => polar(angle(u) + pole - lag * s * s, reach * s);
    const count = Math.round(strands);
    for (let i = 0; i < count; i++) {
      const f = (i + 0.5) / count;
      const end = 0.97 - 0.58 * f ** 1.28;
      const arc = wake * (1 - 0.66 * f) * (0.85 + 0.3 * fx.rand.next());
      const echo = (u: number) => 1 + pulse * (quiet ? 0.15 : 1) * Math.cos(2 * (angle(u) - arc * 0.65));
      // The faint end spirals back towards the star, leaving space between successive filaments.
      fx.ribbon({ name: 'trails', space: 'ground', segments: 16, close: shut,
        path: (s, u) => {
          const age = 1 - s;
          const r = end * (1 - age * (0.12 + 0.21 * f));
          return polar(angle(u) + pole - lag * r * r - arc * age, reach * r);
        },
        width: u => width * (1.58 - 0.74 * f) * power * echo(u),
        taper: s => s ** 1.2, color: ['secondary', 'secondary', 'primary', 'accent'],
        alpha: soft ? 0.86 : 1, glow: 0.68,
      });
    }
    const taper = (s: number) => (0.52 + 0.76 * s) * (1 - s ** 5);
    fx.ribbon({ name: 'beams', space: 'ground', segments: 16, close: shut, path: ray,
      width: u => width * 2.1 * power * beat(u), taper,
      color: ['accent', 'primary', 'primary', 'secondary'], glow: 0.52,
    });
    fx.ribbon({ name: 'spines', space: 'ground', segments: 16, close: shut, path: ray,
      width: u => width * power * (0.56 + 0.14 * beat(u)), taper: s => (1 - s ** 4) * (1 + 0.6 * s),
      color: ['core', 'core', 'accent'], glow: 0.94,
    });
  }

  const size = (u: number) => radius * (0.56 + 0.44 * beat(u)) * power;
  if (soft) fx.shape(glow, { name: 'corona', size: u => 3.5 * size(u), color: 'primary', alpha: 0.54, glow: 1, close: dim });
  fx.shape(burst, { name: 'corona', size: u => 2.85 * size(u), rot: angle, close: dim,
    p: { spikes: 8, inner: 0.35, sharp: 2.2, jitter: 0.25 }, color: 'accent', color2: 'primary', glow: 0.68 });
  fx.shape(disc, { name: 'star', size: u => 1.2 * size(u), close: dim, p: { hole: -0.1 },
    color: 'primary', color2: 'secondary', glow: 0.56 });
  fx.shape(disc, { name: 'star', size: u => 0.88 * size(u), close: dim, p: { hole: -0.1 },
    color: 'core', color2: 'accent', glow: 0.92 });
  fx.mesh({ name: 'star', geometry: 'dome', size, color: 'core', color2: 'primary', color3: 'accent',
    rim: 0.72, emissive: 0.9, close: dim, fallback: 'none' });
  fx.mesh({ name: 'magnetosphere', geometry: 'ring3', size: u => 1.62 * size(u),
    tilt: 0.84, rot: angle, color: 'secondary', color2: 'primary', color3: 'accent',
    rim: 0.65, emissive: 0.65, close: dim, fallback: 'none' });
  fx.sound('sweep', { volume: 0.35, pitch: 0.72 });
}

export default defineEffect({
  id: 'beam.pulsar-trails', title: 'Sweeping pulsar beam trails', category: 'beam',
  use: 'Place at the center of a neutron star as its twin jets sweep through space and leave curved trails of light.',
  find: {
    en: ['sweeping pulsar beam trails', 'rotating neutron star jets', 'twin stellar beams', 'pulsar afterglow', 'spinning star rays'],
    zh: ['脉冲星光束拖尾', '中子星旋转射流', '双极光束扫过', '旋转星光余辉'],
  },
  events: ['charge.gather'], elemental: true, kind: 'sweep', objects: ['star'],
  timing: 'loop', duration: 3, release: 0.45, extent: 2.8, extentMax: 3.7,
  params: {
    reach: { default: 2.65, min: 1.9, max: 3.5, about: 'Distance from the star to the end of each beam.' },
    width: { default: 0.16, min: 0.105, max: 0.25, about: 'Thickness of the jets and their trailing ribbons.' },
    radius: { default: 0.29, min: 0.18, max: 0.4, about: 'Radius of the neutron star and scale of its corona.' },
    wake: { default: 1.55, min: 0.65, max: 2.45, about: 'Angle in radians swept by the longest afterimage.' },
    strands: { default: 4, min: 2, max: 6, about: 'Number of curved light trails behind each pole.' },
    lag: { default: 0.18, min: 0.02, max: 0.5, about: 'Angular delay of light at the beam tips in radians.' },
    pulse: { default: 0.23, min: 0.06, max: 0.4, about: 'Strength of the swell as a pole sweeps past.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole revolutions every three seconds.' },
  },
  variants: {
    millisecond: { about: 'A fast, tightly wound violet pulsar with fine jets.', colors: ['#9750ff', '#4235ae', '#ff9bfc'], params: { turns: 3, lag: 0.45, wake: 2.4, width: 0.11, strands: 5 } },
    magnetar: { about: 'A heavy amber star with thick, strongly pulsing jets.', colors: ['#ff751d', '#b1234b', '#ffed78'], params: { radius: 0.4, pulse: 0.4, width: 0.24, strands: 3, reach: 2.2 } },
    beacon: { about: 'Long pale blue search beams leave just two short echoes.', colors: ['#32afff', '#425bd9', '#91fff9'], params: { reach: 3.4, wake: 0.75, strands: 2, lag: 0.035, radius: 0.2 }, speed: 0.65 },
  },
  build, reduced: build,
});
