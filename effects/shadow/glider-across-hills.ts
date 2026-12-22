import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gliderShadow, rollingHills } from '../../shapes/glider-across-hills.ts';

type Params = 'span' | 'stretch' | 'hills' | 'ridg' | 'altitude' | 'hop' | 'sweep' | 'softness';

const DURATION = 4.2;
const PATCH = 2.8;

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => ease.smooth(clamp01(t));

/** Tapered, swept wing with dihedral in glider units: x forward, y span, z up. */
function wingGeometry(sweep: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  const N = 6;
  const stations = 2 * N + 1;
  for (let i = 0; i < stations; i += 1) {
    const yn = (i - N) / N;
    const ab = Math.abs(yn);
    const b = yn * 1.1;
    const chord = 0.27 - 0.2 * Math.pow(ab, 1.5);
    const ca = -(0.02 + sweep * 0.16 * Math.pow(ab, 1.6));
    const z = 0.075 * Math.pow(ab, 1.8);
    const t = 0.032 - 0.013 * ab;
    positions.push(ca + chord * 0.5, b, z, ca + chord * 0.1, b, z + t, ca - chord * 0.5, b, z, ca + chord * 0.1, b, z - t);
  }
  const v = (s: number, k: number) => s * 4 + k;
  for (let s = 0; s < stations - 1; s += 1) {
    for (let k = 0; k < 4; k += 1) {
      const k2 = (k + 1) % 4;
      indices.push(v(s, k2), v(s, k), v(s + 1, k), v(s, k2), v(s + 1, k), v(s + 1, k2));
    }
  }
  indices.push(v(0, 0), v(0, 1), v(0, 2), v(0, 0), v(0, 2), v(0, 3));
  const e = stations - 1;
  indices.push(v(e, 0), v(e, 2), v(e, 1), v(e, 0), v(e, 3), v(e, 2));
  return { kind: 'custom' as const, positions, indices };
}

/** Streamlined fuselage pod, turned around its long axis; tilted to lie along +x. */
const FUSELAGE = {
  kind: 'lathe' as const,
  segments: 12,
  profile: [[0.006, -0.5], [0.045, -0.32], [0.068, -0.08], [0.065, 0.14], [0.044, 0.32], [0.024, 0.46], [0, 0.54]] as const,
} as const;

/** Horizontal T-tail stabilizer at the fin top. */
const TAILPLANE = {
  kind: 'extrude' as const,
  depth: 0.62,
  bevel: 0.006,
  outline: [[-0.395, 0.13], [-0.44, 0.148], [-0.545, 0.138], [-0.545, 0.122], [-0.44, 0.112]] as const,
} as const;

/** Swept vertical fin standing on the tail. */
const FIN = {
  kind: 'extrude' as const,
  depth: 0.028,
  bevel: 0.004,
  outline: [[-0.32, -0.05], [-0.38, 0.02], [-0.45, 0.1], [-0.5, 0.14], [-0.56, 0.14], [-0.52, -0.05]] as const,
} as const;

/** Shared builder for the normal and the calm reduced-motion play. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, stretch, hills, ridg, altitude, hop, sweep, softness } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = PATCH * k;
  const cs = span / 2.2;
  const ridgCount = Math.round(ridg);

  // Per-play seeded variation: terrain phase, flight lane and glide rhythm.
  const phase = fx.rand.range(0, TAU);
  const shift = fx.rand.range(0, TAU);
  const lanePhase = fx.rand.range(0, TAU);
  const risePhase = fx.rand.range(0, TAU);
  const lane = fx.rand.range(-0.16, 0.16);

  const env = calm
    ? (u: number) => smooth(u / 0.3) * smooth((0.87 - u) / 0.32)
    : (u: number) => smooth(u / 0.085) * smooth((0.93 - u) / 0.12);
  const uu = (u: number) => (calm ? 0.5 : u);
  const reach = PATCH - 0.95;
  const gx = (u: number) => (-reach + 2 * reach * uu(u)) * k;
  const gy = (u: number) => (0.05 + lane + 0.24 * Math.sin(TAU * 0.52 * uu(u) + lanePhase)) * k;
  const hopAmp = hop * (calm ? 0 : 1);
  const gz = (u: number) => (altitude + hopAmp * Math.sin(TAU * 1.15 * uu(u) + risePhase)) * k;
  const pitch = (u: number) => {
    if (calm) return 0;
    const slope = Math.cos(TAU * 1.15 * uu(u) + risePhase) * (hopAmp / 0.25);
    return Math.max(-0.14, Math.min(0.14, -0.08 * slope));
  };
  const at = (u: number): [number, number, number] => [gx(u) * env(u), gy(u) * env(u), gz(u) * env(u)];
  const gsize = (u: number) => cs * k * env(u);

  // Rolling hills on the floor, and the glider's shadow warping and stretching across them.
  const terrain = { hills: hills * k, ridg: ridgCount, phase, shift };
  fx.shape(rollingHills, {
    name: 'hills', space: 'ground', size: R, glow: 0, alpha: env,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...terrain, light: 0.62, zoom: env },
  });
  fx.shape(gliderShadow, {
    name: 'shadow', space: 'ground', size: R, glow: 0, alpha: env,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      ...terrain, zoom: env,
      gx, gy, gz,
      span: span * k, sweep, stretch, soft: softness,
    },
  });

  // The sailplane itself: wing, fuselage pod, T-tail stabilizer and swept fin, gliding above the hills.
  const paint = { name: 'glider', color: 'primary', color2: 'secondary', color3: 'accent', fallback: 'none' } as const;
  fx.mesh({ ...paint, geometry: wingGeometry(sweep), size: gsize, pos: at, tilt: pitch, rim: 0.62, emissive: 0.16 });
  fx.mesh({
    ...paint, geometry: FUSELAGE, size: gsize, tilt: (u) => Math.PI / 2 + pitch(u),
    pos: (u) => [at(u)[0], at(u)[1], (gz(u) - 0.06 * cs * k) * env(u)], rim: 0.58, emissive: 0.12,
  });
  fx.mesh({ ...paint, geometry: TAILPLANE, size: gsize, pos: at, tilt: pitch, rim: 0.58, emissive: 0.12 });
  fx.mesh({ ...paint, geometry: FIN, size: gsize, pos: at, tilt: pitch, rim: 0.58, emissive: 0.12 });

  fx.sound('sweep', { at: DURATION * 0.06, pitch: 0.62, volume: 0.24 });
  fx.sound('whoosh', { at: DURATION * (calm ? 0.4 : 0.44), pitch: 0.74, volume: 0.34 });
}

export default defineEffect({
  id: 'shadow.glider-across-hills',
  title: 'Glider shadow across hills',
  category: 'shadow',
  kind: 'shadow',
  objects: ['hills', 'glider'],
  use: 'Place over rolling terrain as a glider crosses overhead and its shadow stretches, bends and slips across the hill crests and valleys in low sun.',
  find: {
    en: [
      'glider shadows stretching across hills', 'glider shadow over rolling hills', 'sailplane shadow across hills',
      'long shadow stretching over hills', 'glider crossing hills at sunset', 'plane shadow over rolling terrain',
    ],
    zh: ['滑翔机影子越过山丘', '山坡上拉长的滑翔机影子', '丘陵上的飞机阴影', '夕阳下越过山丘的影子'],
  },
  events: ['level.start'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  params: {
    span: { default: 2.4, min: 1.6, max: 2.8, about: 'Wingspan of the glider and its shadow, in units.' },
    stretch: { default: 0.78, min: 0.35, max: 0.85, about: 'How far the low sun throws the shadow ahead across the hills; 0.35 is a higher sun.' },
    hills: { default: 0.52, min: 0.3, max: 0.6, about: 'Height of the rolling hills, which sets how much the shadow bends and stretches.' },
    ridg: { default: 3, min: 2, max: 4, about: 'Number of rolling hill ridges the glider crosses.' },
    altitude: { default: 1.45, min: 1.15, max: 2.1, about: 'Height of the glider over the valley floor, in units.' },
    hop: { default: 0.2, min: 0, max: 0.38, about: 'Up and down bob of the glider as it rides the air; 0 for a steady glide.' },
    sweep: { default: 0.5, min: 0.15, max: 0.95, about: 'How far the long wings sweep and bow back.' },
    softness: { default: 0.5, min: 0.15, max: 1, about: 'Width and softness of the shadow penumbra.' },
  },
  variants: {
    sunsetLow: {
      about: 'A warm low sun drags the shadow far and soft across dark hills.',
      colors: ['#ff9d5c', '#6b3350', '#ffe6b0'],
      params: { stretch: 0.85, softness: 0.72, hills: 0.56, altitude: 1.3, hop: 0.16 },
      speed: 0.86,
    },
    highNoon: {
      about: 'A high bright sun pins a short crisp shadow under a small glider.',
      colors: ['#ffe9a0', '#4f7a78', '#fff8d8'],
      params: { stretch: 0.35, softness: 0.22, altitude: 2, ridg: 2, hills: 0.36, hop: 0.1 },
      speed: 1.2,
    },
    rollingRange: {
      about: 'Steep many-ridged country with a wide swept wing skimming low.',
      params: { ridg: 4, hills: 0.6, span: 2.6, sweep: 0.85, stretch: 0.82, altitude: 1.2, hop: 0.34 },
      speed: 0.9,
    },
    shadowOnly: {
      about: 'Only the long shadow sweeps the hills, with no glider drawn.',
      colors: ['#a9b9c9', '#3b4659', '#dbe9f5'],
      params: { span: 2.4, stretch: 0.84, softness: 0.6, altitude: 1.4 },
      parts: { glider: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
