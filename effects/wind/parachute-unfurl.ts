import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { parachuteSilk } from '../../shapes/parachute-silk.ts';

type Param = 'span' | 'panels' | 'depth' | 'lines' | 'drift' | 'bank' | 'unfurl' | 'flutter';
const duration = 3.2;
function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function flight(motion: number) {
  return function build(fx: Fx<Param>) {
    const { span, panels, depth, lines, drift, bank, unfurl, flutter } = fx.p as Record<Param, number>;
    const n = Math.round(panels);
    const phase = fx.rand.range(-0.65, 0.65);
    const ripplePhase = fx.rand.next() * TAU;
    const k = Math.sqrt(fx.intensity);
    const open = (u: number) => smooth(u / unfurl);
    const spread = (u: number) => 0.9 - 0.79 * motion * (1 - open(u));
    const swell = (u: number) => smooth((u / unfurl - 0.32) / 0.8);
    const size = (u: number) => span * k * smooth(u / 0.085) * smooth((0.98 - u) / 0.21);
    const gust = (u: number) => phase + TAU * u * 1.42;
    const tilt = (u: number) => motion * bank * Math.sin(gust(u) - 0.75);
    const wave = (u: number) => ripplePhase + motion * 5.4 * TAU * u;
    const ripple = (u: number) => motion * flutter * (1.5 - 0.7 * swell(u));
    const pos = (u: number): Vec2 => [
      k * drift * motion * (1.95 * u - 0.82 + 0.2 * Math.sin(gust(u))),
      k * (0.52 + motion * (0.22 * swell(u) - 0.16 * Math.sin(gust(u) + 0.6) - 0.36 * u)),
    ];
    const pos3 = (u: number): Vec3 => {
      const [cx, cy] = pos(u);
      return [cx, cy, 0];
    };
    const point3 = (x: number, y: number, z: number, u: number): Vec3 => {
      const [cx, cy] = pos(u);
      const a = tilt(u), r = size(u);
      return [cx + r * (x * Math.cos(a) - y * Math.sin(a)), cy + r * (x * Math.sin(a) + y * Math.cos(a)), r * z];
    };
    const retract = (u: number) => smooth((u - 0.85) / 0.11);
    const tetherX = (u: number) => -motion * (0.08 + 0.65 * bank * Math.sin(gust(u) - 1.3));
    const tetherY = (u: number) => -0.31 - lines * (0.67 + 0.33 * swell(u));

    // Two gusts sweep through depth around the silk, with a thinner echo following each one.
    for (let i = 0; i < 4; i++) {
      const side = i < 2 ? 1 : -1;
      const echo = i % 2;
      const y = side * (0.84 + 0.14 * echo) + 0.1 * phase;
      const zMid = (echo ? -0.58 : 0.46) * side * k;
      fx.ribbon({
        name: 'breeze', at: 0.14 + (i < 2 ? 0 : 1.18) + echo * 0.16, dur: 1.22,
        segments: 32, head: u => smooth(u * 1.58), tail: u => smooth((u - 0.32) / 0.68),
        path: (s): Vec3 => [k * (s - 0.5) * (2.1 + 1.55 * motion) * (1 - echo * 0.22),
          k * (y + 0.15 * Math.sin(TAU * s + phase) + s * 0.16),
          zMid + k * 0.24 * Math.sin(Math.PI * s) * (echo ? -1 : 1)],
        width: u => k * (0.103 - echo * 0.036) * Math.sin(Math.PI * u) * (0.4 + 0.6 * motion),
        taper: s => 0.24 + 0.76 * Math.sin(Math.PI * s), color: ['secondary', 'accent', 'primary'], glow: 0.12,
      });
    }
    // The loose lines fan from the oval 3D skirt rim down to the harness, bowing downwind until taut.
    for (let i = 0; i <= n; i++) {
      const x = Math.sin(Math.PI * (i / n - 0.5));
      const zRim = (i === 0 || i === n ? 0 : (i % 2 ? -1 : 1)) * 0.38 * Math.sqrt(Math.max(0, 1 - x * x));
      fx.ribbon({
        name: 'shrouds', dur: duration, segments: 10, head: 1, tail: retract,
        path: (s, u): Vec3 => {
          const hem = -0.31 + 0.09 * (1 - x*x) + ripple(u) * Math.sin(wave(u) - x * 5);
          const slack = motion * Math.sin(Math.PI * s) * (0.03 + 0.18 * (1 - swell(u)));
          return point3(s * x * 0.986 * spread(u) + (1 - s) * tetherX(u) + slack,
            s * (hem + 0.048) + (1 - s) * tetherY(u) - 0.3 * slack,
            s * zRim * spread(u), u);
        },
        width: u => size(u) * (i === 0 || i === n ? 0.056 : 0.038), taper: () => 1,
        color: ['primary', 'core', 'primary'], glow: 0,
      });
    }
    const silkParams = {
      spread, panels: n, wave, ripple,
      depth: (u: number) => depth * (1 + motion * (0.22 * (1 - open(u)) + 0.13 * Math.sin(Math.PI * swell(u)))),
    };
    const shellPos = (zFrac: number) => (u: number): Vec3 => {
      const [cx, cy] = pos(u);
      return [cx, cy, zFrac * spread(u) * size(u)];
    };
    // Taper two upright shell slices behind the canopy so the dome reads thick and rounded at oblique angles while 2D stays unchanged.
    for (const [zFrac, sc, c1, c2, c3] of [
      [-0.28, 0.88, 'secondary', 'secondary', 'secondary'],
      [-0.14, 0.95, 'secondary', 'secondary', 'primary'],
    ] as const) {
      fx.shape(parachuteSilk, {
        name: 'canopy', facing: 'upright', dur: duration, size: (u) => size(u) * sc, pos: shellPos(zFrac), rot: tilt, glow: 0,
        color: c1, color2: c2, color3: c3, p: silkParams,
      });
    }
    fx.shape(parachuteSilk, {
      name: 'canopy', facing: 'upright', dur: duration, size, pos: pos3, rot: tilt, glow: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', p: silkParams,
    });
    // Webbing loop swings below the point where the cords meet.
    fx.ribbon({
      name: 'harness', dur: duration, segments: 20, head: 1, tail: retract,
      path: (s, u): Vec3 => point3(tetherX(u) + 0.08 * Math.sin(s * TAU),
        tetherY(u) - 0.085 * (1 - Math.cos(s * TAU)),
        0.04 * Math.sin(s * TAU), u),
      width: u => size(u) * 0.067, taper: () => 1, color: ['primary', 'accent', 'secondary'], glow: 0,
    });
    fx.sound('whoosh', { volume: 0.23, pitch: 1.34 });
    fx.sound('whoosh', { at: duration * unfurl * 0.62, volume: 0.38, pitch: 0.78 });
  };
}

export default defineEffect({
  id: 'wind.parachute-unfurl', title: 'Parachute opening in the wind', category: 'wind',
  use: 'Place at the middle of an airdrop to show the folded chute filling with air and drifting sideways.',
  find: {
    en: ['unfurling canopy drifting in wind', 'parachute opening', 'billowing silk parachute', 'chute deployment', 'airdrop drifting on the breeze'],
    zh: ['降落伞展开', '伞衣随风飘动', '空投开伞', '降落伞迎风鼓起'],
  },
  events: ['spawn'], timing: 'once', duration, kind: 'deform', objects: ['canopy', 'shrouds', 'harness'],
  extent: 2.35, extentMax: 3.1,
  params: {
    span: { default: 1.55, min: 1.18, max: 1.88, about: 'Size of the silk canopy and its rigging.' },
    panels: { default: 7, min: 5, max: 10, about: 'Number of fabric panels across the mouth.' },
    depth: { default: 0.83, min: 0.63, max: 1.01, about: 'Height of the dome above the hem.' },
    lines: { default: 0.87, min: 0.61, max: 1.1, about: 'Length of the suspension fan under the skirt.' },
    drift: { default: 0.81, min: 0.22, max: 1.28, about: 'Sideways travel in the crosswind.' },
    bank: { default: 0.23, min: 0.06, max: 0.4, about: 'How far the chute rolls with each gust in radians.' },
    unfurl: { default: 0.32, min: 0.18, max: 0.49, about: 'Fraction of the flight before the canopy spreads fully.' },
    flutter: { default: 0.031, min: 0.009, max: 0.064, about: 'Depth of the travelling ripple along the skirt.' },
  },
  variants: {
    supplyDrop: { about: 'A broad orange cargo chute opens quickly on long lines.',
      colors: ['#ff7732', '#953440', '#ffe8b9'], params: { span: 1.76, panels: 9, lines: 1.05, unfurl: 0.2, bank: 0.12 } },
    squall: { about: 'A small striped rescue chute pitches sharply across the wind.',
      colors: ['#ff355d', '#512754', '#fff5da'], speed: 1.28, params: { span: 1.25, drift: 1.26, bank: 0.38, flutter: 0.061, panels: 5 } },
    lazyFloat: { about: 'A deep pastel dome rocks gently as the fabric takes its time opening.',
      colors: ['#75daca', '#4366ac', '#fff29d'], speed: 0.72, params: { depth: 0.98, drift: 0.32, bank: 0.08, unfurl: 0.46, lines: 0.68 } },
  },
  build: flight(1), reduced: flight(0.22),
});
