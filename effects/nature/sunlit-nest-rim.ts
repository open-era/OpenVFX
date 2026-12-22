import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec, Role, Vec3 } from '../../core/index.ts';
import { burst, disc, glow, ring } from '../../shapes/basic.ts';
import { sunlitNestBowl } from '../../shapes/sunlit-nest-bowl.ts';

type Params = 'nestSize' | 'rimSpan' | 'rimWidth' | 'glide' | 'motes' | 'moteSize' | 'sunGlow' | 'feathers';

const DURATION = 4;

/** Nest bowl cross-section, radius and height in local units, revolved a full turn around the up axis. */
const NEST_PROFILE: readonly (readonly [number, number])[] = [
  [0, 0.16], [0.24, 0.16], [0.44, 0.26], [0.60, 0.44], [0.72, 0.60], [0.80, 0.72],
  [0.88, 0.79], [0.97, 0.76], [1.00, 0.66], [0.96, 0.50], [0.86, 0.32], [0.68, 0.16],
  [0.44, 0.05], [0.22, 0.0], [0, 0.0],
];
const NEST_SEGMENTS = 16;

/** Revolve the nest cup profile into a closed hollow solid, outward wound, in self, immutable once built. */
function nestSolid(): { positions: number[]; indices: number[] } {
  const n = NEST_SEGMENTS;
  const pts: [number, number, number][] = [];
  const rings: number[][] = [];
  for (const [r, z] of NEST_PROFILE) {
    if (r === 0) {
      const id = pts.length;
      pts.push([0, 0, z]);
      rings.push(Array.from({ length: n }, () => id));
    } else {
      const base = pts.length;
      for (let i = 0; i < n; i++) {
        const a = (i * TAU) / n;
        pts.push([Math.round(r * Math.cos(a) * 1000) / 1000, Math.round(r * Math.sin(a) * 1000) / 1000, z]);
      }
      rings.push(Array.from({ length: n }, (_, i) => base + i));
    }
  }
  const faces: [number, number, number][] = [];
  let volume = 0;
  const face = (p: number, q: number, s: number): void => {
    if (p === q || q === s || p === s) return;
    const A = pts[p]!;
    const B = pts[q]!;
    const C = pts[s]!;
    const ux = B[0] - A[0]; const uy = B[1] - A[1]; const uz = B[2] - A[2];
    const vx = C[0] - A[0]; const vy = C[1] - A[1]; const vz = C[2] - A[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-6) return;
    volume += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
    faces.push([p, q, s]);
  };
  for (let k = 0; k < NEST_PROFILE.length - 1; k++) {
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      const a = rings[k]![i]!;
      const b = rings[k]![i2]!;
      const c = rings[k + 1]![i2]!;
      const d = rings[k + 1]![i]!;
      face(a, b, c);
      face(a, c, d);
    }
  }
  const positions: number[] = [];
  for (const p of pts) positions.push(p[0], p[1], p[2]);
  const indices: number[] = [];
  for (const [p, q, s] of faces) {
    if (volume < 0) indices.push(p, s, q);
    else indices.push(p, q, s);
  }
  return { positions, indices };
}

const NEST_SOLID = nestSolid();
const NEST_MESH: MeshSpec['geometry'] = { kind: 'custom', positions: NEST_SOLID.positions, indices: NEST_SOLID.indices };

/** Release easing for everything that stands: shrink away in flat themes, fade in soft ones. */
const close = {
  size: keys([0, 1], [0.78, 0], [1, 0]),
  alpha: keys([0, 1], [0.62, 0], [1, 0]),
};

function build(fx: Fx<Params>): void {
  const { nestSize, rimSpan, rimWidth, glide, motes, moteSize, sunGlow, feathers } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const S = nestSize;
  const m = 0.98 * S;
  const phase = fx.rand.next() * TAU;
  const tint = fx.rand.range(0.86, 1.14);
  const wobble = fx.rand.range(-1, 1);
  const moteK = flat ? 0.78 : 1;

  // ---- 1. Soft contact shadow on the floor under the nest.
  const shadowBase = 1.02 * m;
  if (soft) {
    fx.shape(glow, {
      name: 'shadow', dur: DURATION, space: 'ground', pos: [0.04 * m, 0.02 * m, 0.004],
      size: [shadowBase * 1.12, shadowBase * 0.9],
      color: 'dark', color2: 'dark', alpha: 0.66, glow: 0, p: { radius: 0.96, power: 1.35 }, close,
    });
  } else {
    fx.shape(disc, {
      name: 'shadow', dur: DURATION, space: 'ground', pos: [0.04 * m, 0.01 * m, 0.004],
      size: [shadowBase * 0.98, shadowBase * 0.48],
      color: 'dark', color2: 'dark', alpha: 1, glow: 0, p: { radius: 0.88, hole: -0.1 }, close,
    });
  }

  // ---- 2. Warm sunlight pooled on the floor around the foot of the nest.
  const poolPulse = (u: number): number => 0.92 + 0.08 * Math.sin(TAU * u + phase);
  if (soft) {
    fx.shape(glow, {
      name: 'sunlight', dur: DURATION, space: 'ground', pos: [0.14 * m, -0.06 * m, 0.008],
      size: [u => 1.28 * m * sunGlow * poolPulse(u), u => 1.02 * m * sunGlow * poolPulse(u)],
      color: 'secondary', color2: 'primary', alpha: 0.42, glow: 0.6, p: { radius: 0.98, power: 1.7 }, close,
    });
  } else {
    fx.shape(ring, {
      name: 'sunlight', dur: DURATION, space: 'ground', pos: [0.14 * m, -0.06 * m, 0.008],
      size: [u => 1.18 * m * sunGlow * poolPulse(u), u => 0.98 * m * sunGlow * poolPulse(u)],
      color: 'secondary', color2: 'primary', alpha: 1, glow: 0, p: { radius: 0.84, width: 0.15, bloom: 0.25 }, close,
    });
  }

  // ---- 3. Warm sun halo behind the upper right of the nest rim.
  const haloPos: Vec3 = [0.62 * S, 1.14 * S + 0.12 * (sunGlow - 1), -0.3 * S];
  const haloPulse = (u: number): number => 0.9 + 0.1 * Math.sin(TAU * u + phase);
  const haloBase = 0.74 * sunGlow * S;
  if (soft) {
    fx.shape(glow, {
      name: 'sunlight', dur: DURATION, pos: haloPos,
      size: u => haloBase * haloPulse(u),
      color: 'primary', color2: 'core', alpha: u => 0.74 * haloPulse(u), glow: 0.85,
      p: { radius: 0.96, power: 1.9 }, close,
    });
  } else {
    fx.shape(burst, {
      name: 'sunlight', dur: DURATION, pos: haloPos,
      size: u => 0.76 * haloBase * haloPulse(u),
      color: 'primary', color2: 'core', alpha: 1, glow: 0, rot: u => 0.12 * Math.sin(TAU * u + phase),
      p: { radius: 0.88, spikes: 10, sharp: 1.35, inner: 0.38, jitter: 0.36 }, close,
    });
  }

  // ---- 4. Slanted sunbeams crossing the nest: one behind it, one in front, so the 3D view has layered depth.
  const shaft = (pos: Vec3, rotBase: number, length: number, width: number, strength: number): void => {
    const sway = (u: number): number => rotBase + 0.045 * Math.sin(TAU * u + phase);
    if (soft) {
      fx.shape(glow, {
        name: 'sunlight', dur: DURATION, pos, rot: sway,
        size: [u => width * sunGlow * S * (0.9 + 0.1 * haloPulse(u)), u => length * sunGlow * S * haloPulse(u)],
        color: 'primary', color2: 'core', alpha: 0.42 * strength, glow: 0.7,
        p: { radius: 1, power: 1.9 }, close,
      });
    } else {
      fx.shape(disc, {
        name: 'sunlight', dur: DURATION, pos, rot: sway,
        size: [u => width * 0.45 * sunGlow * S, u => length * 0.8 * sunGlow * S],
        color: 'primary', color2: 'core', alpha: 1, glow: 0,
        p: { radius: 0.96, hole: -0.1 }, close,
      });
    }
  };
  shaft([0.62 * S, 1.46 * S, -0.5 * S], -0.72, 1.16, 0.3, 0.8);
  shaft([0.9 * S, 1.2 * S, 0.5 * S], -0.8, 0.86, 0.22, 1);

  // ---- 5. The woven nest cup: a solid lathe-like bowl standing on the ground, the thing the sun lights.
  fx.mesh({
    name: 'nest', dur: DURATION,
    geometry: NEST_MESH,
    size: m,
    pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent',
    rim: 0.75, emissive: 0.04, alpha: 1,
    fallback: {
      shape: sunlitNestBowl,
      spec: {
        name: 'nest', dur: DURATION, pos: [0, 0.4 * m], size: [m, 0.4 * m],
        color: 'primary', color2: 'secondary', color3: 'accent', alpha: 1,
        p: { rows: 9, seed: phase }, close,
      },
    }, close,
  });

  // ---- 6. Woven twig bands spiralling around the outside of the bowl.
  const bands: { r: number; z: number; tilt: number; w: number; color: readonly Role[]; glow: number }[] = [
    { r: 0.89, z: 0.26, tilt: 0.07, w: 0.082, color: ['secondary', 'primary', 'secondary'], glow: 0.16 },
    { r: 0.98, z: 0.42, tilt: 0.08, w: 0.098, color: ['accent', 'primary', 'accent'], glow: 0.22 },
  ];
  bands.forEach((band, i) => {
    const br = band.r * tint;
    const bt = band.tilt * (0.85 + 0.15 * Math.abs(wobble));
    const seedPhase = phase + i * 2.1;
    fx.ribbon({
      name: 'nest', dur: DURATION,
      path: (s: number, u: number): Vec3 => {
        const a = s * TAU + phase;
        const rr = br * m * (1 + 0.032 * Math.sin(a * 3 + seedPhase));
        const y = (band.z - bt * Math.sin(a)) * m + 0.022 * m * Math.sin(a * 4 + seedPhase + TAU * u);
        return [rr * Math.cos(a), y, rr * Math.sin(a)];
      },
      width: u => band.w * m * (0.9 + 0.1 * Math.sin(TAU * u + seedPhase)),
      taper: () => 1,
      color: band.color,
      alpha: 1, glow: band.glow, segments: 36, close,
    });
  });

  // ---- 7. Loose twig ends poking out around the rim.
  const spikeCount = Math.round(12 * fx.intensity);
  fx.mesh({
    name: 'nest', dur: DURATION,
    geometry: 'spikes', count: spikeCount,
    size: u => 0.2 * m * (0.9 + 0.1 * Math.sin(TAU * u + phase)),
    radius: 0.88 * m,
    pos: [0, 0, 0.68 * m],
    tilt: 1.05, variation: 0.5, rot: phase,
    color: 'primary', color2: 'secondary',
    fallback: 'none', close,
  });

  // ---- 8. The sunlit rim: two glowing bands and a sliding glint riding the front lip of the bowl.
  const RA = 1.03 * m;
  const YA = 0.72 * m;
  const SAG = 0.075 * m;
  const A = rimSpan;
  const arc = (s: number): Vec3 => {
    const a = (s * 2 - 1) * A;
    const x = RA * Math.sin(a);
    const z = RA * Math.cos(a);
    const y = YA - SAG * Math.cos(a) + 0.014 * m * Math.sin(a * 9 + phase);
    return [x, y, z];
  };
  const rimBreath = (u: number): number => 0.9 + 0.1 * Math.sin(TAU * u + phase);
  fx.ribbon({
    name: 'rim', dur: DURATION, path: arc,
    width: u => rimWidth * m * 2.25 * rimBreath(u),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.55),
    color: ['secondary', 'primary', 'secondary'],
    alpha: 1, glow: 0.55, segments: 28, close,
  });
  fx.ribbon({
    name: 'rim', dur: DURATION, path: arc,
    width: u => rimWidth * m * rimBreath(u),
    taper: s => Math.pow(Math.sin(Math.PI * s), 0.5),
    color: ['primary', 'core', 'primary'],
    alpha: 1, glow: 0.9, segments: 28, close,
  });

  const GLINT_LEN = 0.3;
  const glintAmp = glide * (0.5 - GLINT_LEN / 2 - 0.02);
  const glintHead = (u: number): number => 0.5 + glintAmp * Math.sin(TAU * u + phase) + GLINT_LEN / 2;
  const glintTail = (u: number): number => glintHead(u) - GLINT_LEN;
  fx.ribbon({
    name: 'rim', dur: DURATION, path: arc,
    head: glintHead, tail: glintTail,
    width: rimWidth * m * 0.74,
    taper: () => 1,
    color: ['primary', 'core', 'primary'],
    alpha: 1, glow: 1, segments: 20, close,
  });

  const glintPos = (u: number): Vec3 => {
    const s = clamp01(glintHead(u));
    const a = (s * 2 - 1) * A;
    const r = RA * 1.014;
    return [r * Math.sin(a), YA - SAG * Math.cos(a) + 0.02 * m, r * Math.cos(a) + 0.02 * m];
  };
  const glintPulse = (u: number): number => 0.76 + 0.24 * Math.sin(TAU * 2 * u + phase);
  if (soft) {
    fx.shape(glow, {
      name: 'rim', dur: DURATION, pos: glintPos,
      size: u => 0.15 * m * glintPulse(u),
      color: 'core', color2: 'accent', alpha: u => 0.85 * glintPulse(u), glow: 0.95,
      p: { radius: 0.95, power: 1.8 }, close,
    });
  } else {
    fx.shape(burst, {
      name: 'rim', dur: DURATION, pos: glintPos,
      size: u => 0.17 * m * glintPulse(u),
      color: 'core', color2: 'accent', alpha: 1, glow: 0, rot: u => phase + TAU * u,
      p: { radius: 0.9, spikes: 6, sharp: 1.5, inner: 0.22, jitter: 0.3 }, close,
    });
  }

  // ---- 9. Sunlit dust motes drifting through the shafts in three dimensions.
  fx.sprites({
    name: 'motes', sprite: 'mote', dur: DURATION,
    rate: motes * fx.intensity,
    life: [1, 2],
    from: { shape: 'box', w: 1.9 * S * tint, h: 1.24 * S, at: [0.14 * S, 1.12 * S] },
    depthOffset: p => (p.r[3] - 0.5) * 1.6 * S,
    speed: [0.05, 0.3],
    gravity: -0.06,
    drag: 0.75,
    wobble: { amp: 0.2 * S, freq: 0.65 },
    size: [0.03 * moteSize * k * moteK, 0.056 * moteSize * k * moteK],
    sizeOver: flat
      ? keys([0, 0.3], [0.16, 1], [0.76, 0.86], [1, 0])
      : keys([0, 0.35], [0.15, 1], [0.8, 0.86], [1, 0.1]),
    alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.75, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: flat ? 0 : 0.6,
    close,
  });

  // ---- 10. Loose down feathers drifting down past the nest.
  fx.sprites({
    name: 'feathers', sprite: 'petal', dur: DURATION,
    rate: feathers * fx.intensity,
    life: 2,
    from: { shape: 'box', w: 1.4 * S, h: 0.36 * S, at: [0.1 * S, 1.7 * S] },
    depthOffset: p => (p.r[3] - 0.5) * 1.4 * S,
    gravity: 0.75,
    drag: 0.9,
    wobble: { amp: 0.3 * S, freq: 0.9 },
    rot: [0, TAU],
    spin: [-1.2, 1.2],
    size: [0.055 * S * k * moteK, 0.095 * S * k * moteK],
    aspect: [1.3, 1.9],
    sizeOver: flat ? keys([0, 0.3], [0.16, 1], [0.9, 1], [1, 0]) : keys([0, 0.5], [0.16, 1], [1, 0.85]),
    alphaOver: flat ? 1 : keys([0, 0], [0.12, 1], [0.82, 0.9], [1, 0]),
    color: ['primary', 'core', 'primary'],
    glow: flat ? 0 : 0.5,
    close,
  });

  // ---- 11. A warm low sun light over the sunlit side of the nest.
  fx.light({
    name: 'sunlight', dur: DURATION,
    pos: [0.6 * S, 0.95 * S, 0.4 * S],
    color: 'primary',
    intensity: u => 0.8 + 0.18 * Math.sin(TAU * u + phase),
    radius: 1.85 * S,
  });

  fx.sound('wind', { loop: true, pitch: 1.08, volume: 0.18 });
  fx.sound('sparkle', { at: 0.6, volume: 0.14, pitch: 1.22 });
}

export default defineEffect({
  id: 'nature.sunlit-nest-rim',
  title: 'Sunlit bird nest rim',
  category: 'nature',
  use: 'Place on a branch fork, ledge or garden spot to throw warm low sunlight across the woven rim of a bird nest with drifting pollen and loose down.',
  find: {
    en: ['sunlit bird nest rim', 'sunlit nest rim', 'golden nest in sunlight', 'warm light on a bird nest', 'bird nest in sunbeams', 'nest rim catchlight'],
    zh: ['阳光下的鸟巢边缘', '日光鸟巢', '晨光中的鸟窝', '暖阳鸟巢', '阳光照在鸟巢上'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  attack: 0.2,
  release: 0.55,
  extent: 1.7,
  center: [0.18, 0.92],
  extentMax: 2.9,
  kind: 'rim',
  objects: ['nest'],
  params: {
    nestSize: { default: 1, min: 0.82, max: 1.32, about: 'Size of the woven nest cup and the width of its sunlit rim.' },
    rimSpan: { default: 1.25, min: 0.6, max: 2.1, about: 'Half-angle of the sunlit band wrapping around the front lip, in radians.' },
    rimWidth: { default: 0.1, min: 0.055, max: 0.16, about: 'Thickness of the golden band of sunlit twigs along the rim.' },
    glide: { default: 0.5, min: 0.12, max: 0.95, about: 'How far the bright sun glint slides along the lit rim each cycle.' },
    motes: { default: 70, min: 18, max: 160, about: 'Number of sunlit dust motes drifting through the beams above the nest.' },
    moteSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each drifting mote.' },
    sunGlow: { default: 1, min: 0.55, max: 1.7, about: 'Reach and brightness of the warm sun halo, floor pool and beams.' },
    feathers: { default: 6, min: 0, max: 8, about: 'Number of loose down feathers drifting down past the nest; 0 for none.' },
  },
  variants: {
    golden: {
      about: 'High golden hour: a broad warm halo, a thick rim light and a haze of sunlit motes.',
      colors: ['#ffd36b', '#ff9c3a', '#fff4d0'],
      params: { sunGlow: 1.45, rimSpan: 1.6, rimWidth: 0.13, motes: 120, moteSize: 1.15 },
    },
    dusk: {
      about: 'Low late sun: a tight deep-orange rim, a narrow glow and only a few drifting feathers.',
      colors: ['#ff7a3c', '#7c2d4f', '#ffd9a0'],
      params: { sunGlow: 0.85, rimSpan: 1.05, rimWidth: 0.085, glide: 0.3, motes: 42, feathers: 1 },
    },
    mini: {
      about: 'A small compact nest with a tight glow and a few motes for a tile or thumbnail.',
      scale: 0.62,
      params: { motes: 24, feathers: 2, sunGlow: 0.72, rimSpan: 0.9, moteSize: 0.85 },
    },
    spring: {
      about: 'Bright spring morning: a wide sunlit rim, busy motes and a lot of floating down.',
      params: { rimSpan: 1.75, rimWidth: 0.14, motes: 150, feathers: 8, glide: 0.8, sunGlow: 1.25, moteSize: 1.2 },
    },
  },
  build,
});
