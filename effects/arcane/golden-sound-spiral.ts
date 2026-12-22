import { defineEffect, ease, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'reach' | 'turns' | 'band' | 'travel' | 'spin' | 'motes' | 'sparkSize' | 'ripples';

const DURATION = 1.7;
// Ground quad margin so the soft ripple bloom is never clipped into flat sides.
const ROOM = 1.25;
const unit = (x: number) => Math.max(0, Math.min(1, x));

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, turns, band, travel, spin, motes, sparkSize, ripples } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = reach * k;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.angle();
  const travelS = calm ? travel * 1.12 : travel;
  const turnsN = turns * (calm ? 0.82 : 1);
  const spinTurns = calm ? 0 : spin;
  const lift = 0.62 * R;
  const inner = 0.1;

  // The wave opens fast and settles slowly as it reaches its full reach.
  const expand = (u: number) => ease.outCubic(unit(u));
  const radiusAt = (s: number, u: number, rMul: number) => R * rMul * (0.055 + 0.945 * expand(u)) * (inner + (1 - inner) * s);
  const liftAt = (s: number, u: number, rMul: number) => lift * rMul * Math.pow(s, 1.3) * (0.1 + 0.9 * expand(u));
  const swirl = (u: number) => spinTurns * TAU * ease.out(u);
  const point = (s: number, u: number, tw: number, rMul: number): [number, number, number] => {
    const r = radiusAt(s, u, rMul);
    const a = phase + swirl(u) + s * tw * TAU;
    return [r * Math.cos(a), r * Math.sin(a), liftAt(s, u, rMul)];
  };

  const bandW = band * k * (1 + (flat ? 0.24 : 0));
  const weight = keys([0, 0], [0.055, 0.62], [0.16, 1], [0.72, 0.9], [0.9, 0.32], [1, 0]);
  const taper = (s: number) => Math.sin(Math.PI * (0.05 + 0.9 * s)) ** 0.45 * (0.32 + 0.68 * s);

  // ---- 1. The leading golden spiral: one continuous band expanding outward and rising off the floor
  const spiralPaint: readonly Role[] = ['secondary', 'accent', 'gold', 'gold', 'core'];
  fx.ribbon({
    name: 'spiral', space: 'ground', dur: travelS, segments: 144,
    path: (s, u) => point(s, u, turnsN, 1),
    taper, width: u => bandW * weight(u),
    color: spiralPaint, glow: 0.62,
  });

  // ---- 2. Harmonic echo trailing just inside the leading wave
  fx.ribbon({
    name: 'echo', space: 'ground', at: 0.04, dur: Math.max(0.4, travelS - 0.04), segments: 112,
    path: (s, u) => point(s, u, turnsN, 0.9),
    taper, width: u => bandW * 0.58 * weight(u),
    color: ['secondary', 'secondary', 'accent'], glow: 0.48,
  });

  // ---- 3. Floor ripples: thin sound rings spreading out under the spiral
  const ringN = Math.max(1, Math.round(ripples));
  const ringQuad = R * ROOM;
  const ringR0 = 0.14 / ROOM;
  const ringW0 = (flat ? 0.058 : 0.048) / ROOM;
  for (let i = 0; i < ringN; i += 1) {
    const delay = i * 0.13;
    const dur = Math.max(0.32, travelS * 1.06 - delay);
    const far = (0.9 - 0.075 * i) / ROOM;
    const away: number = far * (calm ? 0.9 : 1);
    const radius = (u: number) => ringR0 + (away - ringR0) * ease.outCubic(unit(u));
    const width = (u: number) => ringW0 * keys([0, 1], [0.22, 0.95], [0.76, 0.4], [1, 0])(u);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripple', space: 'ground', at: delay, dur, size: ringQuad, alpha: 1,
        color: 'accent', color2: 'secondary', glow: 0, p: { radius, width },
      });
    } else {
      fx.shape(ring, {
        name: 'ripple', space: 'ground', at: delay, dur, size: ringQuad,
        color: 'secondary', color2: 'accent', glow: 0.42,
        alpha: keys([0, 0.5], [0.1, 0.9], [0.55, 0.55], [1, 0]),
        p: { radius, width, bloom: 0.5 },
      });
    }
  }

  // ---- 4. Golden core flash where the sound starts
  const flashQuad = R * 0.3;
  const flashSize = flat
    ? keys([0, 0.8], [0.12, 1], [0.78, 0.1], [0.9, 0], [1, 0])
    : keys([0, 0.35], [0.12, 1], [0.55, 0.52], [1, 0.12]);
  fx.shape(disc, {
    name: 'core', space: 'ground', dur: 0.48, size: u => flashQuad * flashSize(u), color: 'gold', color2: 'core',
    alpha: flat ? 1 : keys([0, 0], [0.1, 1], [0.45, 0.72], [1, 0]),
    glow: flat ? 0 : 0.9,
    p: { hole: -0.1, radius: 0.74 },
  });
  fx.light({ name: 'core', dur: 0.75, pos: [0, 0.28], color: 'gold', intensity: u => (1 - u) ** 2 * 1.8, radius: R * 1.15 });

  // ---- 5. Golden dust motes and glints lifted off the floor by the passing wave
  const moteN = Math.max(3, Math.round(motes * (calm ? 0.62 : 1)));
  const emitS = Math.min(travelS * 0.72, DURATION - 0.98);
  fx.sprites({
    name: 'motes', space: 'ground', sprite: 'mote',
    count: moteN * fx.intensity, emit: emitS,
    life: [0.52, 0.94],
    from: { shape: 'disc', r: R * 0.2 },
    flight: { from3d: { shape: 'sphere', at: [0, 0, R * 0.12], r: R * 0.16 }, tilt: 0.46, dragZ: 1.9, flowZ: 0.08 },
    speed: [R * 0.85, R * 1.7], drag: 2.05, gravity: -0.18,
    size: [sparkSize * 0.55, sparkSize], sizeOver: fall(0.18), alphaOver: fade(0.14, 0.42),
    color: ['core', 'gold', 'accent'], glow: 0.96,
  });
  fx.sprites({
    name: 'glints', space: 'ground', sprite: 'flare',
    count: Math.max(3, Math.round(motes * 0.46)) * fx.intensity, emit: emitS,
    life: [0.26, 0.52],
    from: { shape: 'disc', r: R * 0.22 },
    flight: { from3d: { shape: 'sphere', at: [0, 0, R * 0.14], r: R * 0.18 }, tilt: 0.5, dragZ: 2.4 },
    speed: [R * 0.8, R * 1.55], drag: 2.15, gravity: -0.12,
    size: [sparkSize * 1.05, sparkSize * 2.2],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.45, 0.7], [0.8, 0], [1, 0]),
    rot: [-0.4, 0.4], spin: calm ? 0 : [-1.6, 1.6],
    color: ['core', 'gold', 'accent'], glow: 1,
  });

  fx.feel({ shake: 0.08, zoom: 0.02 });
  fx.sound('chime', { at: 0.02, volume: 0.74, pitch: 1.05 });
  fx.sound('sweep', { at: 0, volume: 0.42, pitch: 0.86 });
}

export default defineEffect({
  id: 'arcane.golden-sound-spiral',
  title: 'Expanding golden sound spiral',
  category: 'arcane',
  use: 'Place at the source of a tolling sound or bell when it should send a golden spiral wave rolling outward across the floor.',
  find: {
    en: ['expanding golden sound spiral', 'golden sound wave spiral', 'sonic spiral ripple', 'spiral sound wave', 'golden resonance spiral'],
    zh: ['扩散的金色声波螺旋', '金色声波螺旋', '声波螺旋扩散', '螺旋音波', '金色音浪螺旋'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.1,
  kind: 'rings',
  objects: [],
  params: {
    reach: { default: 2.15, min: 1.5, max: 2.8, about: 'Final radius of the golden spiral.' },
    turns: { default: 2.35, min: 1.5, max: 3.25, about: 'Number of turns the spiral winds from centre to rim.' },
    band: { default: 0.19, min: 0.11, max: 0.28, about: 'Thickness of the main golden spiral band.' },
    travel: { default: 1.15, min: 0.75, max: 1.42, about: 'Seconds the spiral takes to reach its full radius.' },
    spin: { default: 0.3, min: 0, max: 0.8, about: 'Turns the spiral makes while it expands; 0 for no swirl.' },
    motes: { default: 32, min: 8, max: 52, about: 'Number of golden motes and glints lifted by the wave.' },
    sparkSize: { default: 0.085, min: 0.05, max: 0.12, about: 'Size of the largest golden mote.' },
    ripples: { default: 2, min: 1, max: 4, about: 'Number of thin floor ripple rings spreading under the spiral.' },
  },
  variants: {
    hymn: {
      about: 'A tall, slow cathedral spiral winding wide with a generous trail of golden motes.',
      params: { turns: 3.1, reach: 2.65, travel: 1.4, spin: 0.55, ripples: 3, motes: 42, band: 0.15, sparkSize: 0.08 },
    },
    ping: {
      about: 'A quick, compact ping: one thick short turn with a single floor ring and only a few sparks.',
      params: { reach: 1.6, turns: 1.6, travel: 0.76, spin: 0.1, band: 0.22, ripples: 1, motes: 12, sparkSize: 0.05 },
      parts: { echo: { off: true } },
    },
    tide: {
      about: 'A broad, low swell that sends out four thin ripple rings and a wide dusting of motes.',
      params: { reach: 2.8, turns: 1.9, travel: 1.4, band: 0.12, ripples: 4, motes: 46, sparkSize: 0.052, spin: 0.4 },
    },
    whisper: {
      about: 'A pale, fine silver spiral that whispers out in many loose turns with few sparks.',
      colors: ['#bfe6ff', '#6f8cff', '#ffffff'],
      params: { band: 0.11, reach: 1.9, turns: 2.8, travel: 1.22, motes: 16, spin: 0.2 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
