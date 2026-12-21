import { defineEffect, keys, materialShape, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { resinMound, resinPool, resinSheen } from '../../shapes/resin-star-glitter.ts';

type Params = 'stars' | 'glitter' | 'size' | 'body' | 'height' | 'drift' | 'twinkle' | 'gloss';

/** 3 s: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so the loop never stutters. */
const PERIOD = 3;
const RELEASE = 0.8;
/** Life of one suspended flake; divides the period so the stream closes the loop. */
const LIFE = 1.5;

/** Shared by the full and reduced-motion builds so parts, colours and sounds never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { stars, glitter, size, body, height, drift, twinkle, gloss } = fx.p as Record<Params, number>;
  const k = Math.pow(fx.intensity, 0.22);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const calmK = calm ? 0.65 : 1;
  const slow = drift * (calm ? 0.35 : 1);
  const twk = twinkle * (calm ? 0.45 : 1);
  // Mound dimensions: R its base half-width, Hh the half height of its quad (the shape sits on uv.y = -0.86).
  const R = 0.90 * body;
  const Hh = 0.50 * height;
  const qx = R / 0.86;
  const qy = Hh / 0.86;
  // Ending: the suspended flakes shrink away inside the full resin first, then the mound and its pool close shut.
  const shut = keys([0, 1], [0.38, 1], [0.72, 0], [1, 0]);
  const shutFlakes = keys([0, 1], [0.3, 0], [1, 0]);
  // Volume of suspended glitter inside the mound, in world space (right, height, depth).
  const bw = 1.40 * R;
  const bh = 1.08 * Hh;
  const bd = 1.15 * R;
  const by = 0.74 * Hh;

  // ---- 1. Cast pool: the amber glow and caustic ring on the floor under the resin (space: 'ground').
  fx.shape(resinPool, {
    name: 'pool',
    space: 'ground',
    dur: PERIOD,
    pos: [0, 0],
    size: R * 1.28,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.5 : 0.08,
    p: { strength: (u) => 0.86 + 0.14 * Math.cos(TAU * u), ring: 0.6 },
    close: { size: shut },
  });

  // ---- 2. The translucent resin itself: a ray-marched volume of amber resin in 3D, drawn as its dome shape in 2D.
  fx.volume({
    name: 'resin',
    ...materialShape('ice'),
    fallback: resinMound,
    dur: PERIOD,
    pos: [0, Hh],
    size: [qx, qy],
    thickness: 0.78,
    density: 1.4,
    turbulence: 0.22,
    flow: 0.12,
    alpha: 1,
    glow: soft ? 0.2 : 0.05,
    p: { wob: 0.048, bulge: 0, rim: 1, gloss: 0.55 + 0.35 * gloss, deep: 0.55 },
    close: { size: shut },
  });

  // ---- 3. Star flakes: four-point stars suspended through the dome's interior, drifting slowly in 3D with curl
  // flow, slight buoyancy and drag, twinkling as they turn through the light.
  const starScale = size * k * (soft ? 1.1 : 0.95);
  const starPulse = (u: number): number => {
    const env = keys([0, 0.05], [0.15, 1], [0.82, 1], [1, 0])(u);
    const p = pulse(calm ? 1 : 2)(u);
    return env * (1 - 0.52 * Math.min(1.25, twk) * (1 - p));
  };
  // 2D from is the planar projection of the 3D sphere volume given by flight.from3d inside the resin.
  const sphereR = 0.40 * R;
  fx.sprites({
    name: 'stars',
    sprite: 'flare',
    rate: (stars / LIFE) * fx.intensity * calmK,
    life: [LIFE, LIFE],
    from: { shape: 'box', w: bw, h: bh, at: [0, by] },
    flight: { from3d: { shape: 'sphere', at: [0, by, 0], r: sphereR }, tilt: 0.28, dragZ: 0.95, flowZ: 0.14 },
    speed: [0.06 * slow, 0.26 * slow],
    drag: 0.95,
    gravity: -0.10 * slow,
    wobble: { amp: 0.04 * slow, freq: 1.1 },
    rot: [0, Math.PI / 2],
    spin: [-0.45 * (calm ? 0.4 : 1), 0.45 * (calm ? 0.4 : 1)],
    size: [0.078 * starScale, 0.158 * starScale],
    sizeOver: starPulse,
    alphaOver: flat ? undefined : keys([0, 0], [0.14, 1], [0.82, 1], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.92 : 0.3,
    close: { size: shutFlakes },
  });

  // ---- 4. Fine glitter: tiny flecks filling the same resin volume, drifting a little faster and twinkling briskly.
  fx.sprites({
    name: 'glitter',
    sprite: 'mote',
    rate: (glitter / LIFE) * fx.intensity * calmK,
    life: [LIFE, LIFE],
    from: { shape: 'box', w: bw * 0.96, h: bh * 0.96, at: [0, by] },
    flight: { from3d: { shape: 'sphere', at: [0, by, 0.02], r: sphereR * 1.06 }, tilt: 0.34, dragZ: 1.1, flowZ: 0.18 },
    speed: [0.05 * slow, 0.22 * slow],
    drag: 1.1,
    gravity: -0.08 * slow,
    wobble: { amp: 0.05 * slow, freq: 1.4 },
    size: [0.024 * size * k, 0.052 * size * k],
    sizeOver: (u) => {
      const env = keys([0, 0], [0.16, 1], [0.84, 1], [1, 0])(u);
      const p = pulse(calm ? 1 : 3)(u);
      return env * (0.7 + 0.3 * Math.min(1.25, twk) * p);
    },
    alphaOver: flat ? undefined : keys([0, 0], [0.15, 1], [0.84, 1], [1, 0]),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.95 : 0.35,
    close: { size: shutFlakes },
  });

  // ---- 5. Surface sheen: a curved gloss reflection and crown glint sliding slowly over the resin surface.
  fx.shape(resinSheen, {
    name: 'sheen',
    dur: PERIOD,
    pos: [0, Hh],
    size: [qx, qy],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.65 : 0.14,
    p: {
      slide: (u) => Math.sin(TAU * u),
      shine: gloss,
      pulse: (u) => 0.84 + 0.16 * Math.cos(TAU * u),
    },
    close: { size: shut },
  });

  fx.sound('sparkle', { loop: true, volume: Math.min(1, 0.2 + 0.1 * Math.sqrt(stars / 16)) });
}

export default defineEffect({
  id: 'ambient.resin-star-glitter',
  title: 'Star glitter in resin',
  category: 'ambient',
  use: 'Play over a poured resin charm, slab or trinket on the ground when gold star flakes suspended inside it should drift slowly and twinkle.',
  find: {
    en: ['star glitter in resin', 'glitter suspended in resin', 'resin charm stars', 'drifting star flakes', 'amber resin glitter', 'resin trinket shimmer'],
    zh: ['树脂里的星光', '树脂中漂浮的闪片', '琥珀树脂星光', '树脂里的闪烁星星'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.18,
  extentMax: 1.56,
  center: [0, 0.18],
  kind: 'glints',
  objects: [],
  params: {
    stars: { default: 18, min: 7, max: 34, about: 'How many star flakes drift suspended inside the resin.' },
    glitter: { default: 58, min: 18, max: 130, about: 'How many tiny glitter flecks sparkle between the stars.' },
    size: { default: 1, min: 0.55, max: 1.7, about: 'Size of the star flakes and glitter flecks.' },
    body: { default: 1, min: 0.7, max: 1.32, about: 'Radius of the poured resin mound resting on the ground.' },
    height: { default: 1, min: 0.55, max: 1.5, about: 'Height of the resin dome.' },
    drift: { default: 1, min: 0.2, max: 1.2, about: 'How fast the star glitter drifts and swirls inside the resin.' },
    twinkle: { default: 1, min: 0.2, max: 1.7, about: 'How strongly the star glitter pulses and twinkles.' },
    gloss: { default: 1, min: 0, max: 1.6, about: 'Strength of the glossy highlight sliding over the resin surface (0 for none).' },
  },
  variants: {
    honeyAmber: {
      about: 'Warm honey-amber resin packed with glowing gold star glitter.',
      colors: ['#f0a01e', '#9c4412', '#ffe27a', '#fff6cf'],
      params: { stars: 22, glitter: 88, size: 1.08, twinkle: 1.25 },
    },
    midnightTide: {
      about: 'Deep blue midnight resin with pale ice-blue star flakes drifting very slowly.',
      colors: ['#2f62dc', '#131b62', '#8fe8ff', '#f0fdff'],
      params: { stars: 14, glitter: 104, size: 0.9, drift: 0.55, twinkle: 1.1 },
    },
    tinyKeepsake: {
      about: 'A small compact resin trinket with fewer, larger twinkling stars.',
      params: { body: 0.72, height: 0.78, stars: 9, glitter: 30, size: 1.25, twinkle: 1.35 },
    },
    deepPour: {
      about: 'A large deep resin slab holding a dense cloud of slowly drifting star glitter.',
      params: { body: 1.24, height: 1.34, stars: 28, glitter: 118, drift: 0.68, twinkle: 0.85 },
    },
  },
  build: (fx) => make(fx as Fx<Params>, false),
  reduced: (fx) => make(fx as Fx<Params>, true),
});
