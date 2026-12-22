import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';

type Controls =
  | 'height'
  | 'sway'
  | 'bend'
  | 'wobbles'
  | 'flutter'
  | 'radius'
  | 'flicker'
  | 'trail'
  | 'sparks'
  | 'gauge';

const DURATION = 2;
const RELEASE = 0.5;

function make(fx: Fx<Controls>, calm: boolean): void {
  const { height, sway, bend, wobbles, flutter, radius, flicker, trail, sparks, gauge } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const h = height * k;
  const reach = Math.max(0.16, Math.min(0.95, bend));
  const cycles = Math.max(1, Math.round(wobbles));
  const swingWidth = sway * k;
  const treble = flutter * k;
  const lamp = radius * k;
  const shaft = gauge * k;
  const phase = fx.rand.range(0, TAU);
  const tremblePhase = fx.rand.range(0, TAU);
  const ringPhase = fx.rand.next();

  const frac = (x: number) => x - Math.floor(x);
  const flex = (s: number) => {
    const q = Math.max(0, Math.min(1, (s - (1 - reach)) / reach));
    return q * q;
  };
  const swing = (u: number): number => {
    if (calm) return swingWidth * 0.24 * Math.sin(TAU * u + phase);
    return swingWidth * Math.sin(TAU * cycles * u + phase)
      + treble * Math.sin(TAU * 2 * cycles * u + tremblePhase);
  };
  const tipAt = (u: number): Vec2 => {
    const x = swing(u);
    return [x, h - 0.35 * x * x];
  };
  const shaftAt = (s: number, u: number): Vec2 => {
    const f = flex(s);
    const x = swing(u) * f;
    return [x, h * s - 0.35 * (swing(u) * swing(u)) * f];
  };
  const bright = (u: number): number => {
    if (calm) return 1 - 0.08 * flicker * (0.5 + 0.5 * Math.sin(TAU * u + tremblePhase));
    const slow = 0.5 + 0.5 * Math.sin(TAU * 2 * cycles * u + tremblePhase);
    const quick = 0.5 + 0.5 * Math.sin(TAU * 4 * cycles * u + phase);
    return 1 - flicker * (0.26 * slow + 0.1 * quick);
  };

  const shut = keys([0, 1], [0.14, 1.07], [0.66, 0.28], [0.88, 0], [1, 0]);
  const closeAlpha = flat
    ? (e: number) => (shut(e) > 0 ? 1 : 0)
    : keys([0, 1], [0.68, 0], [1, 0]);
  const close = { size: shut, alpha: closeAlpha };
  const closeMarks = { size: keys([0, 1], [0.3, 0], [1, 0]) };

  fx.ribbon({
    name: 'antenna', path: shaftAt, segments: 22,
    width: () => shaft * (flat ? 1.35 : 1),
    taper: s => 1.35 - 1.05 * s,
    color: ['secondary', 'primary', 'accent'], glow: 0, close,
  });
  fx.ribbon({
    name: 'antenna',
    path: (s, u) => {
      const [x, y] = shaftAt(s, u);
      return [x - 0.3 * shaft * (1.35 - 1.05 * s) * 0.5, y];
    },
    segments: 22,
    width: () => shaft * (flat ? 0.34 : 0.24),
    taper: s => 1.2 - 0.85 * s,
    color: ['accent', 'core', 'accent'], glow: 0.28, close,
  });
  fx.shape(disc, {
    name: 'antenna', pos: [0, 0.02], size: [shaft * 1.6, shaft * 0.55],
    color: 'secondary', color2: 'primary',
    p: { radius: 0.86, hole: -0.12, bloom: 0.1 }, glow: 0.08, close,
  });

  if (flat) {
    fx.shape(disc, {
      name: 'tip', pos: tipAt,
      size: u => lamp * (1.78 + 0.22 * bright(u)),
      color: 'secondary', color2: 'primary',
      p: { radius: 0.9, hole: -0.12, bloom: 0 }, glow: 0, close,
    });
  } else {
    fx.shape(glow, {
      name: 'tip', pos: tipAt,
      size: u => lamp * 1.72 * (0.82 + 0.18 * bright(u)),
      color: 'secondary', color2: 'accent',
      alpha: u => 0.5 + 0.26 * bright(u),
      glow: 1, close,
    });
  }
  fx.shape(burst, {
    name: 'tip', pos: tipAt, rot: u => TAU * u,
    size: u => lamp * (1.28 + 0.34 * bright(u)),
    color: 'accent', color2: 'core',
    p: { spikes: 6, sharp: 2.1, inner: 0.24, jitter: 0 },
    glow: soft ? 0.9 : 0.15, close,
  });
  fx.shape(disc, {
    name: 'tip', pos: tipAt,
    size: u => lamp * (0.88 + 0.12 * bright(u)),
    color: 'primary', color2: 'core',
    p: { radius: 0.8, hole: -0.12, bloom: 0.22 },
    glow: flat ? 0.1 : 0.55, close,
  });

  fx.ribbon({
    name: 'trail', segments: 24,
    path: (s, u) => tipAt(frac(u - (1 - s) * trail)),
    width: u => lamp * (flat ? 0.9 : 0.74) * (0.74 + 0.26 * bright(u)),
    taper: s => 0.5 + 0.5 * s,
    color: ['secondary', 'accent', 'core'],
    alpha: flat ? 1 : u => 0.62 + 0.28 * bright(u),
    glow: soft ? 0.8 : 0, close,
  });
  fx.ribbon({
    name: 'trail', segments: 24,
    path: (s, u) => tipAt(frac(u - (1 - s) * trail)),
    width: u => lamp * (flat ? 0.3 : 0.24) * (0.8 + 0.2 * bright(u)),
    taper: s => 0.4 + 0.6 * s,
    color: ['accent', 'core', 'core'],
    alpha: flat ? 1 : u => 0.78 + 0.2 * bright(u),
    glow: soft ? 1 : 0, close,
  });

  for (let i = 0; i < 2; i += 1) {
    const offset = frac(ringPhase + i * 0.5);
    const step = (u: number) => frac(u + offset);
    const open = (u: number) => ease.outCubic(step(u));
    const band = (u: number) => Math.pow(Math.sin(Math.PI * step(u)), 0.85);
    fx.shape(ring, {
      name: 'pulse', pos: tipAt,
      size: u => lamp * (1.2 + 1.35 * open(u)),
      color: i === 0 ? 'primary' : 'secondary', color2: 'accent',
      alpha: (u) => {
        const a = band(u);
        if (a < 0.03) return 0;
        if (flat) return 1;
        return 0.88 * (1 - step(u) * step(u));
      },
      glow: soft ? 0.58 : 0,
      p: { radius: 0.7, width: u => (flat ? 1.2 : 1) * 0.1 * band(u), bloom: soft ? 1 : 0 },
      close,
    });
  }

  const sweep = Math.max(0.16, swingWidth + treble);
  const emitterY = h - 0.35 * sweep * sweep;
  const rate = sparks * fx.intensity * (calm ? 0.5 : 1) * (pix ? 0.8 : 1);
  fx.sprites({
    name: 'sparks', sprite: 'spark',
    rate,
    life: [0.35, 0.5],
    from: { shape: 'line', from: [-sweep, emitterY], to: [sweep, emitterY] },
    dir: -Math.PI / 2, spread: 1.4,
    speed: [0.35, 1.45], gravity: 3.2, drag: 0.9,
    size: [0.045 * k, 0.085 * k],
    aspect: [1.5, 2.6],
    sizeOver: keys([0, 0.85], [0.16, 1], [0.72, 0.75], [1, 0]),
    alphaOver: keys([0, 0.7], [0.12, 1], [0.7, 0.8], [1, 0.15]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.9 : 0,
    wobble: calm ? undefined : { amp: 0.05, freq: 2.4 },
    close: closeMarks,
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 1.02 + 0.08 / cycles });
  fx.sound('sparkle', { at: 0.04, pitch: 1.18, volume: 0.18 });
}

export default defineEffect({
  id: 'light.wobbling-antenna-tip',
  title: 'Wobbling antenna tip',
  category: 'light',
  use: 'Play at the foot of a radio mast or beacon tower while its glowing tip sways in the wind and signals to the sky.',
  find: {
    en: [
      'glowing antenna tip wobbling',
      'wobbling glowing antenna tip',
      'swaying antenna beacon',
      'shaking signal mast light',
      'wavering antenna lamp',
      'radio tower tip sway',
    ],
    zh: ['晃动的天线顶端发光', '天线尖端摇晃闪光', '摇摆的信号塔灯', '天线灯晃动', '电台塔顶摇曳光点'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0.18,
  extent: 2.8,
  extentMax: 4.25,
  center: [0, 1.9],
  elemental: true,
  kind: 'jolt',
  objects: ['antenna'],
  params: {
    height: { default: 3.6, min: 2.8, max: 4.5, about: 'Height of the antenna from its base to the glowing tip.' },
    sway: { default: 0.52, min: 0.18, max: 0.85, about: 'Distance the tip swings to each side of the mast, in units.' },
    bend: { default: 0.52, min: 0.28, max: 0.82, about: 'Fraction of the mast height that bends with the wobble.' },
    wobbles: { default: 2, min: 1, max: 4, about: 'Whole side-to-side wobble cycles in each two-second loop.' },
    flutter: { default: 0.13, min: 0, max: 0.28, about: 'Extra quick tremble of the tip at twice the sway rate, in units; 0 for a smooth sway.' },
    radius: { default: 0.42, min: 0.22, max: 0.62, about: 'Radius of the glowing lamp and its halo at the tip, in units.' },
    flicker: { default: 0.55, min: 0, max: 1, about: 'How strongly the tip light flickers as it swings; 0 for a steady glow.' },
    trail: { default: 0.26, min: 0.12, max: 0.45, about: 'Fraction of the wobble cycle the glowing motion trail keeps behind the tip.' },
    sparks: { default: 14, min: 4, max: 26, about: 'Sparks shaken off the tip per second.' },
    gauge: { default: 0.2, min: 0.12, max: 0.3, about: 'Width of the antenna shaft at its base, in units.' },
  },
  variants: {
    warning: {
      about: 'A warm amber hazard lamp swings wide and flickers hard above a short mast.',
      colors: ['#ffb02e', '#8c2f1e', '#ffd76a', '#fff5cc'],
      params: { sway: 0.78, bend: 0.66, wobbles: 1, flicker: 0.92, radius: 0.52, trail: 0.4, sparks: 20 },
    },
    radio: {
      about: 'A cool blue relay beacon trembles briskly with a compact lamp and sparse sparks.',
      colors: ['#56c8ff', '#25418f', '#9feaff', '#eefbff'],
      params: { height: 4.2, sway: 0.26, bend: 0.38, wobbles: 3, flutter: 0.18, radius: 0.3, flicker: 0.32, trail: 0.16, sparks: 6, gauge: 0.16 },
    },
    storm: {
      about: 'A tall violet mast thrashes in a gale, shedding dense white-hot sparks along a long trail.',
      colors: ['#b172ff', '#46208f', '#ff8fe2', '#fff1ff'],
      params: { height: 4.3, sway: 0.82, bend: 0.76, wobbles: 2, flutter: 0.2, radius: 0.5, flicker: 0.78, trail: 0.43, sparks: 25, gauge: 0.26 },
    },
    steady: {
      about: 'A calm green marker rocks gently without flicker or flutter for a quiet waypoint.',
      colors: ['#66ffb4', '#196b58', '#c9ffdc', '#f4fff8'],
      speed: 0.75,
      params: { sway: 0.34, bend: 0.44, wobbles: 1, flutter: 0, flicker: 0, radius: 0.36, trail: 0.14, sparks: 4 },
    },
    bamboo: {
      about: 'A tall slender bamboo-green mast bends low from its base in one slow wind-swept sway.',
      colors: ['#86cf3c', '#2f6b2a', '#dcff7a', '#f8ffe6'],
      speed: 0.78,
      params: { height: 4.4, sway: 0.66, bend: 0.8, wobbles: 1, flutter: 0.05, radius: 0.24, flicker: 0.14, trail: 0.32, sparks: 4, gauge: 0.14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
