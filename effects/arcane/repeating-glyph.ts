import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Point = [number, number];
type Path = (s: number) => Point;
type Params = 'radius' | 'weight' | 'spread' | 'bow' | 'gap' | 'writeTime' | 'linger' | 'sparks';
type Stroke = { name: string; path: Path; from: number; to: number; width: number; color: Paint };

// One period of the loop, a whole number of drawings in every stepped theme (15 and 12 a second).
const PERIOD = 2;
// Seconds the finished glyph takes to erase itself after its linger.
const DISSOLVE = 0.36;
// Seconds the seal ring and its light pulse after the glyph is complete.
const PULSE = 0.42;
const PULSE_U = PULSE / PERIOD;

const clamp = (n: number): number => (n < 0 ? 0 : n > 1 ? 1 : n);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
// Shrink every standing layer to nothing over the first three quarters of a release, so nothing is left as a ghost.
const closeSize = (e: number): number => clamp(1 - e / 0.65);

function poly(points: readonly Point[]): Path {
  return (s) => {
    const t = clamp(s) * (points.length - 1);
    const i = Math.min(Math.floor(t), points.length - 2);
    const a = points[i] ?? [0, 0];
    const b = points[i + 1] ?? [0, 0];
    const f = t - i;
    return [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
  };
}

function bezier(p0: Point, p1: Point, p2: Point): Path {
  return (s) => {
    const t = clamp(s);
    const q = 1 - t;
    return [q * q * p0[0] + 2 * q * t * p1[0] + t * t * p2[0], q * q * p0[1] + 2 * q * t * p1[1] + t * t * p2[1]];
  };
}

function arc(radius: number, a0: number, a1: number): Path {
  return (s) => {
    const a = lerp(a0, a1, clamp(s));
    return [Math.cos(a) * radius, Math.sin(a) * radius];
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, weight, spread, bow, gap, writeTime, linger, sparks } = fx.p;
  const R = radius * Math.sqrt(fx.intensity);
  // Every play leans and stretches the rune a little, so repeated casts are never stamped.
  const tilt = (fx.rand.next() - 0.5) * 0.12;
  const flex = 1 + (fx.rand.next() - 0.5) * 0.06;
  const ct = Math.cos(tilt);
  const sn = Math.sin(tilt);
  const place = (p: Point): Point => [(p[0] * ct - p[1] * sn) * R, (p[0] * sn + p[1] * ct) * R];

  const half = spread * flex;
  const reach = bow * flex;
  const horn = Math.max(0.22, half * 0.95);

  // The rune: a root at the foot of a hollow lozenge, a stave below it, a forked crown above,
  // two curved arms springing from the root, and a broken circle drawn last to enclose it.
  const diamond = poly([[0, -0.4], [half, 0.12], [0, 0.64], [-half, 0.12], [0, -0.4]]);
  const stave = poly([[0, -0.94], [0, -0.4]]);
  const crown = poly([[-horn, 0.97], [0, 0.64], [horn, 0.97]]);
  const left = bezier([0, -0.4], [-reach * 1.12, -0.05], [-reach, 0.46]);
  const right = bezier([0, -0.4], [reach * 1.12, -0.05], [reach, 0.46]);
  const arms: Path = (s) => (s <= 0.5 ? left(1 - 2 * s) : right(2 * s - 1));
  const circle = arc(1.1, -Math.PI / 2 + gap, -Math.PI / 2 - gap + TAU);

  const strokes: Stroke[] = [
    { name: 'stave', path: stave, from: 0, to: 0.05, width: 1.05, color: ['primary', 'core'] },
    { name: 'diamond', path: diamond, from: 0.05, to: 0.26, width: 1.05, color: ['primary', 'core'] },
    { name: 'arms', path: arms, from: 0.26, to: 0.43, width: 0.94, color: ['accent', 'primary'] },
    { name: 'crown', path: crown, from: 0.43, to: 0.51, width: 0.96, color: ['accent', 'core'] },
    { name: 'circle', path: circle, from: 0.51, to: 1, width: 0.86, color: ['secondary', 'primary'] },
  ];

  const eraseStart = writeTime + linger;
  const baseWidth = R * weight;

  const headOf = (st: Stroke) => (u: number): number => {
    if (calm) return 1;
    const t = u * PERIOD;
    return clamp((t - st.from * writeTime) / ((st.to - st.from) * writeTime));
  };
  const tail = (u: number): number => {
    if (calm) return 0;
    const t = u * PERIOD;
    return ease.inOut(clamp((t - eraseStart) / DISSOLVE));
  };
  const widthOf = (mul: number) => (u: number): number => {
    if (calm) return baseWidth * mul * (0.94 + 0.06 * Math.sin(TAU * u));
    const t = u * PERIOD;
    const k = clamp((t - eraseStart) / DISSOLVE);
    return baseWidth * mul * (1 - ease.in(k));
  };

  // Soft seal halo behind the glyph on glowing themes only; flat styles carry the pulse with the ring alone.
  if (fx.look.edge > 0.2) {
    const glowPeak = fx.look.backdrop === 'light' ? 0.24 : 0.5;
    fx.shape(glow, {
      name: 'seal',
      at: writeTime,
      size: R * 1.3,
      color: 'primary',
      color2: 'core',
      alpha: calm ? keys([0, glowPeak * 0.45], [0.04, glowPeak * 0.45], [PULSE_U, 0], [1, 0])
        : keys([0, glowPeak], [0.04, glowPeak], [PULSE_U * 0.65, glowPeak * 0.45], [PULSE_U, 0], [1, 0]),
      glow: 1,
      p: { power: 2.1 },
      close: { size: closeSize },
    });
  }

  for (const st of strokes) {
    fx.ribbon({
      name: st.name,
      path: (s) => place(st.path(s)),
      head: headOf(st),
      tail,
      width: widthOf(st.width),
      color: st.color,
      glow: 0.55,
      close: { size: closeSize, alpha: closeSize },
    });
  }

  // The hand: a four-point nib riding the active stroke, thinning to nothing between strokes.
  const activeAt = (during: number): Stroke => {
    for (const st of strokes) if (during <= st.to) return st;
    return strokes[strokes.length - 1]!;
  };
  const penPos = (u: number): Point => {
    if (calm) return place([0, 0.64]);
    const t = u * PERIOD;
    const during = clamp(t / writeTime);
    const st = activeAt(during);
    const s = clamp((during - st.from) / (st.to - st.from));
    return place(st.path(s));
  };
  const penAlpha = (u: number): number => {
    if (calm) return 0.9 + 0.1 * Math.sin(TAU * u);
    const t = u * PERIOD;
    if (t >= writeTime) return 0;
    const during = t / writeTime;
    const st = activeAt(during);
    const s = clamp((during - st.from) / (st.to - st.from));
    return clamp(Math.min(Math.min(1, s / 0.045, (1 - s) / 0.045), t / 0.05));
  };
  const penSize = R * 0.16;
  fx.shape(burst, {
    name: 'pen',
    pos: penPos,
    size: (u) => penSize * (calm ? 0.92 + 0.08 * Math.sin(TAU * u) : 1),
    rot: tilt,
    color: 'accent',
    color2: 'core',
    alpha: penAlpha,
    glow: 1,
    p: { radius: 0.92, spikes: 4, sharp: 1.7, inner: 0.14, jitter: 0 },
    close: { size: closeSize },
  });

  // Seal: a thin ring and its light burst outward at the moment the last stroke closes the glyph.
  fx.shape(ring, {
    name: 'seal',
    at: writeTime,
    size: R * 1.42,
    color: 'accent',
    color2: 'core',
    alpha: calm ? keys([0, 0.65], [0.04, 0.65], [PULSE_U, 0], [1, 0])
      : keys([0, 0.95], [0.04, 0.95], [PULSE_U * 0.55, 0.7], [PULSE_U, 0], [1, 0]),
    glow: 0.7,
    p: {
      radius: ramp(0.6, 0.94, ease.outCubic),
      width: (u) => (calm ? 0.07 : 0.095) * Math.max(0, 1 - clamp(u / PULSE_U)),
    },
    close: { size: closeSize },
  });

  fx.light({
    name: 'seal',
    at: writeTime,
    color: 'primary',
    intensity: calm ? keys([0, 0.35], [0.04, 0.35], [PULSE_U, 0], [1, 0])
      : keys([0, 1], [0.04, 1], [PULSE_U * 0.5, 0.6], [PULSE_U, 0], [1, 0]),
    radius: R * 3.2,
    close: { alpha: closeSize },
  });

  // Sparks fly from the rim of the completed circle under the game's gravity and wind.
  const count = Math.max(1, Math.round(sparks * (calm ? 0.5 : 1) * fx.intensity));
  fx.sprites({
    name: 'sparks',
    at: writeTime,
    sprite: 'spark',
    count,
    life: [0.22, 0.42],
    from: { shape: 'ring', r: R * 1.06 },
    speed: [0.55 * R, 1.5 * R],
    drag: 4,
    gravity: 1.2,
    size: [0.045 * R, 0.085 * R],
    aspect: [1.4, 2.6],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.65], [1, 0]),
    alphaOver: fade(0.08, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 0.9,
    close: { size: closeSize },
  });

  fx.sound('shimmer', { loop: true, volume: calm ? 0.11 : 0.18, pitch: 1.08 });
  fx.sound('sparkle', { at: writeTime, volume: calm ? 0.26 : 0.42, pitch: 1.04 });
}

export default defineEffect({
  id: 'arcane.repeating-glyph',
  title: 'Repeating glyph',
  category: 'arcane',
  use: 'Place at the centre of a sealing circle or spell altar for a glowing glyph that keeps drawing itself stroke by stroke, seals with a pulse and starts again.',
  find: {
    en: [
      'glowing glyph draws itself repeatedly',
      'glyph draws itself repeatedly',
      'self drawing repeating glyph',
      'looping magic rune',
      'endless sigil redraw',
      'recursive spell glyph',
    ],
    zh: ['发光符文反复自绘', '咒印循环自动描绘', '魔法符文重复绘制', '符文反复书写'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.45,
  attack: 0,
  extent: 1.8,
  extentMax: 2.3,
  elemental: true,
  kind: 'glyph',
  objects: [],
  params: {
    radius: { default: 1.2, min: 0.85, max: 1.55, about: 'Overall radius of the glyph and its enclosing circle, in effect units.' },
    weight: { default: 0.112, min: 0.085, max: 0.155, about: 'Thickness of the luminous pen strokes relative to the glyph radius.' },
    spread: { default: 0.34, min: 0.22, max: 0.46, about: 'Half width of the hollow central lozenge.' },
    bow: { default: 0.7, min: 0.44, max: 0.94, about: 'How far the two curved arms reach outward from the root.' },
    gap: { default: 0.42, min: 0.18, max: 1, about: 'Half angle in radians of the opening at the bottom of the outer circle.' },
    writeTime: { default: 1.02, min: 0.8, max: 1.26, about: 'Seconds the pen spends drawing all five strokes before the seal pulses.' },
    linger: { default: 0.16, min: 0.06, max: 0.26, about: 'Seconds the finished glyph holds bright before it starts to erase.' },
    sparks: { default: 8, min: 3, max: 16, about: 'Number of small sparks thrown off the rim when the glyph seals.' },
  },
  variants: {
    swift: {
      about: 'A small, quick glyph drawn in a breath with tight curves and only a few sparks.',
      speed: 1.3,
      params: { radius: 0.95, weight: 0.092, spread: 0.27, bow: 0.5, gap: 0.72, writeTime: 0.8, linger: 0.08, sparks: 5 },
    },
    grand: {
      about: 'A large gilded seal with a broad crown, wide arms and a long deliberate sweep.',
      colors: ['#ffd24c', '#c96a00', '#fff4b8'],
      speed: 0.9,
      params: { radius: 1.45, weight: 0.14, spread: 0.42, bow: 0.88, gap: 0.28, writeTime: 1.2, linger: 0.22, sparks: 15 },
    },
    frost: {
      about: 'Fine ice blue script with a wide bottom opening and a cold fringe of diamond sparks.',
      colors: ['#65eaff', '#4976fa', '#d4fcff'],
      shapes: { spark: 'diamond' },
      speed: 0.85,
      params: { radius: 1.18, weight: 0.088, spread: 0.29, bow: 0.58, gap: 0.95, writeTime: 1.22, linger: 0.14, sparks: 14 },
    },
    ember: {
      about: 'Thick crimson strokes with a broad crown, a short hold and a heavy burst of embers.',
      colors: ['#ff4759', '#991743', '#ffbc64'],
      shapes: { spark: 'streak' },
      speed: 1.15,
      params: { radius: 1.12, weight: 0.152, spread: 0.44, bow: 0.9, gap: 0.5, writeTime: 0.9, linger: 0.24, sparks: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
