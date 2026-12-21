import { defineEffect, keys, TAU, type Fx, type Role, type Vec3 } from '../../core/index.ts';

type Controls = 'span' | 'height' | 'stays' | 'gauge' | 'swing' | 'beats' | 'gusts' | 'reach';
const period = 4;

function build(fx: Fx<Controls>) {
  const { span, height, stays, gauge, swing, beats, gusts, reach } = fx.p as Record<Controls, number>;
  const half = span / 2;
  const deck = -1.05;
  const count = Math.round(stays);
  const calm = fx.reduced;
  const strength = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, TAU);
  const edge = span * 0.072;
  const close = { size: keys([0, 1], [0.55, 0.94], [0.76, 0], [1, 0]),
    alpha: keys([0, 1], [0.28, 1], [0.7, 0], [1, 0]) };

  // Sample a continuous line in the upright world frame. Flight anchors the strand at
  // the pylon; each link gets its exact position rather than an independent launch.
  type Path = (s: number, u: number) => Vec3;
  const strand = (name: string, color: Role, width: number, length: number, path: Path,
    taper?: (s: number, u: number) => number) => {
    // Longer links suit the rigid beams; the flexing stays need closer sampling.
    const pitch = name === 'deck' ? 0.18 : name === 'tower' ? 0.15 : name === 'gusts' ? 0.14 : 0.105;
    fx.sprites({ name, color, sprite: 'disc', size: width * 0.55, glow: 0, close,
      dur: period, life: period, drag: 12, alphaOver: 1, count: Math.ceil(length / pitch),
      // A unit depth basis in 3D, zero on the flat host so its clip plane never cuts a wire.
      flight: { from3d: { shape: 'sphere', at: [0, 0, 1], r: 0 } },
      each(p) {
        const s = (p.i + 0.5) / p.n;
        const [px, py, depth] = path(s, p.u);
        p.x += px;
        p.y += py;
        p.z *= depth;
        if (taper) {
          const weight = taper(s, p.u);
          p.size *= Math.sqrt(weight);
          p.alpha *= Math.min(1, weight);
        }
        // Stretch along the projected tangent to keep thin wires joined at low density.
        const [x0, y0] = path(p.i / p.n, p.u);
        const [x1, y1] = path((p.i + 1) / p.n, p.u);
        p.rot = Math.atan2(y1 - y0, x1 - x0);
        p.aspect = Math.max(1, 0.65 + 1.2 * Math.hypot(x1 - x0, y1 - y0) / width);
      } });
  };

  // The wind moves across the span behind the cables. Retract each wisp before wrapping it.
  const streams = Math.max(1, Math.round(gusts * strength));
  for (let i = 0; i < streams; i++) {
    const offset = (i + fx.rand.range(0.1, 0.9)) / streams;
    const level = deck + height * (0.38 + 0.81 * ((i * 0.618 + phase / TAU) % 1));
    const length = reach * fx.rand.range(0.68, 1.15);
    const drift = (u: number) => (offset + u * (calm ? 1 : 3)) % 1;
    const gust: Path = (s, u) => {
      const x = (span - length) * (drift(u) - 0.5) + length * (s - 0.5);
      return [x, level + 0.09 * Math.sin(2 * x + i + 3 * s) + 0.055 * x,
        edge * (2.4 * drift(u) - 1.7 + 0.65 * (s - 0.5) - offset)];
    };
    const taper = (s: number, u: number) => strength * Math.sin(Math.PI * drift(u)) ** 1.25
      * Math.sin(Math.PI * s) ** 0.7;
    for (const [j, color] of (['secondary', 'accent', 'core'] as const).entries()) {
      strand('gusts', color, 0.135, length / 3, (s, u) => gust((s + j) / 3, u),
        (s, u) => taper((s + j) / 3, u));
    }
  }

  // Longitudinal girders fill the road between the two load-bearing edges.
  const girders = Math.ceil(2 * edge / 0.17);
  for (let i = 1; i < girders; i++) {
    const z = edge * (2 * i / girders - 1);
    strand('deck', 'secondary', 0.21, span, s => [span * (s - 0.5), deck - 0.11, z]);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const run = half * (0.28 + 0.65 * f);
      const rise = height * (0.54 + 0.44 * f);
      const hyp = Math.hypot(run, rise);
      const angle = phase + 0.87 * i + 1.4 * side + fx.rand.range(-0.24, 0.24);
      const cycles = calm ? 1 : Math.round(beats) + count - 1 - i;
      // Dense fans have less clearance between stays than a wide three-cable span.
      const clearance = Math.min(1, Math.hypot(half * 0.65, height * 0.44) / ((count - 1) * 0.79));
      const amplitude = swing * strength * clearance * (0.54 + 0.46 * f) * (calm ? 0.16 : 1);
      // A pair of standing modes and a passing gust share exactly the same fixed sockets.
      const socket = edge * (i % 2 ? -1 : 1);
      const cable: Path = (s, u) => {
        const t = TAU * u;
        const pulse = 0.76 + 0.24 * Math.cos(t - side * run * s + phase);
        const wave = Math.sin(cycles * t + angle) * Math.sin(TAU * s)
          + 0.45 * Math.sin((cycles + 1) * t - angle) * Math.sin(3 * Math.PI * s);
        const d = amplitude * pulse * wave - 0.046 * Math.sin(Math.PI * s);
        const bow = amplitude * pulse * Math.sin(Math.PI * s) * (0.7 + Math.cos(cycles * t + angle));
        return [side * (s * run + d * rise / hyp), deck + rise * (1 - s) + d * run / hyp, socket * s + bow];
      };
      const width = gauge * (1 + 0.22 * f + 0.14 * fx.look.solid);
      strand('stays', i % 2 ? 'accent' : 'primary', width, hyp, cable);
      strand('sockets', 'secondary', width * 1.85, 0.23, (s, u) => cable(1 - (1 - s) * 0.23 / hyp, u));
      strand('sockets', 'accent', width * 1.95, 0.05, (s, u) => cable(1 - (0.1 + 0.05 * s) / hyp, u));
    }
    // Feet bear on opposite edges of the road; each fascia runs under its sockets.
    const leg: Path = s => [side * (0.055 + 0.31 * s * s), deck + height * 0.55 * (1 - s) - 0.53 * s,
      side * edge * s];
    strand('tower', 'secondary', 0.19, height * 0.55 + 0.6, leg);
    strand('tower', 'accent', 0.067, height * 0.55 + 0.6, (s, u) => {
      const [x, y, z] = leg(s, u);
      return [x + side * 0.048, y, z + 0.06];
    });
    strand('deck', 'secondary', 0.23, span, s => [span * (s - 0.5), deck - 0.1, side * edge]);
    strand('deck', 'primary', 0.085, span, s => [span * (s - 0.5), deck + 0.015, side * edge]);
  }
  strand('tower', 'secondary', 0.27, height * 0.54, s => [0, deck + height * (0.5 + 0.54 * s), 0]);
  strand('tower', 'accent', 0.095, height * 0.53, s => [-0.06, deck + height * (0.51 + 0.53 * s), 0.095]);
  // Reflected light follows the wind without shifting the load-bearing structure.
  const shimmer = (u: number) => Math.sin(TAU * u + phase) * (calm ? 0.08 : 0.33);
  strand('tower', 'core', 0.073, height * 0.2,
    (s, u) => [-0.06, deck + height * (0.67 + 0.2 * s + 0.48 * shimmer(u)), 0.12], s => Math.sin(Math.PI * s));
  strand('deck', 'core', 0.075, span * 0.28,
    (s, u) => [span * (0.28 * (s - 0.5) + shimmer(u + 0.25)), deck + 0.015, edge], s => Math.sin(Math.PI * s));
  fx.sound('whoosh', { loop: true, volume: 0.2 });
}

export default defineEffect({
  id: 'wind.bridge-cable-flutter', title: 'Bridge cables vibrating in wind', category: 'wind',
  use: 'Centre on a bridge pylon just above the deck when a crosswind sets the stays humming, then stop as the wind drops.',
  find: {
    en: ['bridge cables vibrating in wind', 'cable stayed bridge', 'bridge stay flutter', 'wind driven cable oscillation', 'galloping cables', 'bridge wire resonance'],
    zh: ['桥梁拉索风振', '斜拉桥', '桥索在风中颤动', '拉索振动', '钢缆共振', '横风吹动桥索'],
  },
  events: ['weather.storm'], timing: 'loop', duration: period, release: 0.55,
  extent: 3.2, extentMax: 3.95, kind: 'cord', objects: ['deck', 'tower', 'sockets'],
  params: {
    span: { default: 6, min: 4.8, max: 7.5, about: 'Length of the road girder between the two ends.' },
    height: { default: 3, min: 2.4, max: 3.8, about: 'Height of the upper saddle above the road.' },
    stays: { default: 4, min: 3, max: 6, about: 'Number of cables in each fan, rounded to a whole number.' },
    gauge: { default: 0.09, min: 0.06, max: 0.13, about: 'Thickness of the cables and their anchor sleeves.' },
    swing: { default: 0.21, min: 0.055, max: 0.34, about: 'Sideways excursion of the longest stay in a gust.' },
    beats: { default: 7, min: 3, max: 10, about: 'Whole oscillations of the longest cable in four seconds.' },
    gusts: { default: 6, min: 2, max: 10, about: 'Number of wind strokes crossing the tower at normal intensity.' },
    reach: { default: 1.5, min: 0.75, max: 2.4, about: 'Length of an individual gust across the span.' },
  },
  variants: {
    gale: { about: 'Hard gusts drive broad, fast ripples through three heavy stays per side.',
      params: { stays: 3, swing: 0.34, beats: 9, gauge: 0.13, gusts: 10, reach: 2.3 } },
    harp: { about: 'A high pylon carries a dense fan of fine, tightly tensioned wires.',
      params: { height: 3.8, stays: 6, gauge: 0.066, swing: 0.09, span: 7.4 } },
    breeze: { about: 'A short low crossing shivers gently in an occasional puff of air.',
      params: { span: 4.8, height: 2.4, swing: 0.07, beats: 3, gusts: 2, reach: 0.9 }, speed: 0.8 },
  },
  build, reduced: build,
});
