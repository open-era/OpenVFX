import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Params = 'count' | 'turns' | 'width' | 'height' | 'belly' | 'gap' | 'spin' | 'motes' | 'pool';

/** One loop of the wrapping glass strands, in seconds: a whole number of drawings in toon and pixel. */
const DURATION = 6;
/** Seconds the effect takes to close after stop(). */
const RELEASE = 0.8;

/** Vase silhouette: normalised wall radius along the height fraction, foot (0) to mouth (1). */
const VASE_T = [0, 0.03, 0.11, 0.29, 0.48, 0.66, 0.82, 0.895, 0.962, 1] as const;
const VASE_R = [0, 0.52, 0.56, 0.82, 1, 0.88, 0.58, 0.45, 0.51, 0.62] as const;

/** Piecewise wall radius ratio matching the lathe profile, so a strand rides the vase shape at a steady gap. */
function wallRatio(t: number): number {
  const x = clamp01(t);
  for (let i = 1; i < VASE_T.length; i += 1) {
    const t1 = VASE_T[i]!;
    if (x <= t1) {
      const t0 = VASE_T[i - 1]!;
      const f = (x - t0) / Math.max(1e-6, t1 - t0);
      const r0 = VASE_R[i - 1]!;
      const r1 = VASE_R[i]!;
      return r0 + (r1 - r0) * f;
    }
  }
  return VASE_R[VASE_R.length - 1]!;
}

// Each strand's glass body carries all four palette roles along its length, with the bright core in the middle.
const BODY_PAINT: readonly (readonly Role[])[] = [
  ['secondary', 'primary', 'accent', 'core', 'accent', 'primary', 'secondary'],
  ['secondary', 'accent', 'primary', 'core', 'primary', 'accent', 'secondary'],
  ['primary', 'secondary', 'accent', 'core', 'accent', 'secondary', 'primary'],
];

/** Build the normal and reduced-motion plays. `calm` holds the spirals in a slow sway instead of circling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { count, turns, width, height, belly, gap, spin, motes, pool } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const strandCount = Math.max(2, Math.round(count));
  const laps = Math.max(1, Math.round(spin));
  const H = height * k;
  const R = belly * k;
  const gapU = gap * k;
  const wU = width * k;
  const poolU = pool * k;
  const soft = fx.look.edge > 0.2;

  // Closing curves over the release (0 at stop, 1 at the end): every standing part shrinks shut well before the
  // release ends, so no ghost or stray block is left in the flat styles.
  const closeShrink = (r: number): number => 1 - ease.inCubic(clamp01(r / 0.42));
  const closeAlpha = keys([0, 1], [0.42, 1], [0.47, 0]);

  // Seed picks the starting angle of the weave and small variations in each strand, so no two plays match.
  const basePhase = fx.rand.range(0, TAU);

  // ---- 1. The vase: a turned solid standing on the floor, in real depth.
  const profile: [number, number][] = [];
  for (let j = 0; j < VASE_T.length; j += 1) profile.push([R * VASE_R[j]!, H * VASE_T[j]!]);
  fx.mesh({
    name: 'vase',
    geometry: { kind: 'lathe', profile, segments: 20 },
    pos: [0, 0, 0],
    size: 1,
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    rim: 0.5,
    emissive: 0.2,
    fallback: 'none',
    close: { size: closeShrink },
  });

  // ---- 2. The light pool and contact ring on the floor under the vase.
  if (soft) {
    fx.shape(glow, {
      name: 'pool',
      space: 'ground',
      pos: [0, 0, 0.004],
      size: (u) => poolU * 1.04 * (1 + 0.025 * Math.sin(TAU * u)),
      color: 'primary',
      color2: 'accent',
      alpha: 0.55,
      glow: 0.55,
      p: { radius: 0.97, power: 2.2 },
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }
  fx.shape(ring, {
    name: 'pool',
    space: 'ground',
    pos: [0, 0, 0.006],
    size: (u) => poolU * (1 + 0.02 * Math.sin(TAU * u + 1)),
    color: 'primary',
    color2: 'accent',
    alpha: 0.9,
    glow: 0.65,
    p: { radius: 0.82, width: 0.09, bloom: 0.8 },
    close: { size: closeShrink, alpha: closeAlpha },
  });

  // ---- 3. Glass strands spiraling around the vase in space: alternating handedness so they cross like a glass cage.
  const segments = 32;
  const stride = strandCount > 1 ? 1 / strandCount : 0;
  for (let i = 0; i < strandCount; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const phase = basePhase + i * stride * TAU + fx.rand.range(-0.28, 0.28);
    const strandTurns = Math.max(1, turns * (1 + fx.rand.range(-0.09, 0.09)));
    const twistN = Math.max(1, Math.round(turns));
    const twist0 = fx.rand.next();
    const breathe = fx.rand.range(0, TAU);
    const slack = fx.rand.range(0.9, 1.1);
    const t0 = 0.055 + fx.rand.range(0, 0.015);
    const t1 = 0.962 - fx.rand.range(0, 0.022);
    const wStrand = wU * fx.rand.range(0.86, 1.1);

    const point = (s: number, u: number, lift: number): [number, number, number] => {
      const t = t0 + (t1 - t0) * s;
      const swell = 1 + (calm ? 0.018 : 0.045) * Math.sin(TAU * u + breathe);
      const wave = gapU * 0.22 * Math.sin(TAU * (strandTurns * 1.5 * s + breathe));
      const r = R * wallRatio(t) + gapU * slack * swell + wave + lift;
      const swirl = calm ? 0.12 * Math.sin(TAU * u + breathe) : TAU * laps * u;
      const a = phase + dir * (TAU * strandTurns * (s - 0.5) + swirl);
      const bob = calm ? 0 : 0.012 * H * Math.sin(TAU * u + breathe);
      return [r * Math.cos(a), H * t + bob, r * Math.sin(a)];
    };

    // Twisted glass ribbon profile: pinched ends and regular edge-on pinches along the run, like a blown glass twist.
    const taper = (s: number): number => {
      const ends = Math.pow(Math.sin(Math.PI * s), 0.55);
      const twist = 0.32 + 0.68 * Math.pow(Math.abs(Math.cos(Math.PI * (twistN * s + twist0))), 0.62);
      return ends * twist;
    };

    fx.ribbon({
      name: 'strands',
      path: (s, u) => point(s, u, 0),
      width: (u) => wStrand * (1 + 0.05 * Math.sin(TAU * (u + breathe))),
      taper,
      color: BODY_PAINT[i % BODY_PAINT.length]!,
      alpha: 1,
      glow: 0.42,
      segments,
      close: { size: closeShrink, alpha: closeAlpha },
    });
    fx.ribbon({
      name: 'strands',
      path: (s, u) => point(s, u, gapU * 0.16 + 0.008 * k),
      width: () => wStrand * 0.36,
      taper: (s) => Math.pow(taper(s), 1.15),
      color: ['accent', 'core', 'accent'],
      alpha: 1,
      glow: 0.85,
      segments,
      close: { size: closeShrink, alpha: closeAlpha },
    });
  }

  // ---- 4. Glass dust and glints hanging in the space around the vase, drifting slowly in three dimensions.
  fx.field({
    name: 'glints',
    sprite: 'mote',
    rate: motes * fx.intensity,
    life: [0.75, 1.5],
    from3d: { shape: 'sphere', at: [0, H * 0.55, 0], r: (R + gapU) * 1.16 },
    from: { shape: 'disc', r: (R + gapU) * 1.16, at: [0, H * 0.55] },
    speed: [0.06 * k, 0.24 * k],
    gravity: 0.25,
    drag: 1.8,
    size: [0.04 * k, 0.08 * k],
    sizeOver: keys([0, 0.35], [0.18, 1], [0.7, 0.75], [1, 0]),
    alphaOver: keys([0, 0.1], [0.18, 1], [0.68, 0.8], [1, 0]),
    color: ['primary', 'accent', 'core'],
    glow: 0.95,
    spin: [-1.2, 1.2],
    flow: { strength: calm ? 0.05 : 0.14, scale: 0.45, scroll: calm ? 0.15 : 0.6, z: calm ? 0.02 : 0.09 },
    close: { size: closeShrink },
  });

  fx.sound('shimmer', { loop: true, volume: 0.07, pitch: 0.92 });
  fx.sound('sparkle', { at: 1.6, volume: 0.18, pitch: 1.12 });
}

export default defineEffect({
  id: 'ambient.glass-strands-around-vase',
  title: 'Glass strands around a vase',
  category: 'ambient',
  use: 'Place a tall vase on the floor when glass strands should spiral continuously around it as a showpiece glow.',
  find: {
    en: ['glass strands spiraling around vase', 'spiral glass ribbons around a vase', 'glass filaments wrapping a vase', 'glowing crystalline strands on a vase', 'wrapped glass vase showcase'],
    zh: ['环绕花瓶的玻璃丝', '玻璃细丝螺旋缠绕花瓶', '花瓶周围的玻璃光带', '螺旋玻璃丝花瓶', '玻璃丝缠花瓶'],
  },
  events: ['objective'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.38,
  center: [0, 0.6],
  extentMax: 1.72,
  kind: 'trail',
  objects: ['vase'],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'How many glass strands wrap the vase; rounded to a whole number.' },
    turns: { default: 2.25, min: 1.25, max: 3.5, about: 'Helix turns each strand makes from foot to mouth.' },
    width: { default: 0.115, min: 0.06, max: 0.17, about: 'Width of each twisted glass strand in units.' },
    height: { default: 1.5, min: 1.1, max: 1.85, about: 'Height of the vase in units.' },
    belly: { default: 0.5, min: 0.36, max: 0.62, about: 'Widest radius of the vase belly in units.' },
    gap: { default: 0.075, min: 0.03, max: 0.15, about: 'Clear distance of the glass strands off the vase wall in units.' },
    spin: { default: 1, min: 1, max: 3, about: 'Whole laps the strands circle the vase in one cycle.' },
    motes: { default: 22, min: 8, max: 48, about: 'Glints of glass dust drifting around the vase per second.' },
    pool: { default: 0.64, min: 0.46, max: 0.86, about: 'Radius of the glowing pool on the floor around the foot.' },
  },
  variants: {
    frosted: {
      about: 'Pale frosted glass strands wind tightly around the vase with extra sparkle and a cool blue cast.',
      colors: { primary: '#8fd8ff', secondary: '#234a7a', accent: '#ffd27a', core: '#f4ffff' },
      speed: 0.85,
      params: { width: 0.15, turns: 3, count: 5, motes: 36 },
    },
    amberGlow: {
      about: 'Warm honey-amber glass wraps a fuller vase with a broad golden pool below.',
      colors: { primary: '#ffb347', secondary: '#8a4420', accent: '#fff1a8', core: '#fffbe8' },
      speed: 0.9,
      params: { width: 0.155, turns: 2.75, motes: 34, pool: 0.84, belly: 0.58 },
    },
    whirl: {
      about: 'Thin fast strands race around a taller vase in a quick helical whirl.',
      speed: 1.35,
      params: { turns: 3.5, count: 3, width: 0.09, gap: 0.12, height: 1.8, spin: 3, motes: 30 },
    },
    bareGlass: {
      about: 'Bare glass strands and glints swirling around any vase the game brings itself.',
      objects: false,
      params: { count: 3, width: 0.1, motes: 30 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
