import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, MeshSpec, Vec3 } from '../../core/index.ts';
import { ballSeams } from '../../shapes/ball-seams.ts';

// 3D-first: the panelled ball is a solid lathe sphere floating above the floor, with the glowing seam channels
// wrapped around it as thick bands and the running lights as ribbons travelling along those seams in space.
// The painted shader layers stand upright in front of the solid as its lit face, keeping the original drawing's
// silhouette, colours and timing; flat 2D hosts draw only that face, so the projection stays where it was.
const LIFT = 1.1;
const BALL_SOLID = 0.64;
const TAU = Math.PI * 2;
// In flat hosts the solid silhouette is squashed by cos 30 and sits lower than the painted face; fade it out
// while the ball is small so the painted face covers it completely.
const S_ZERO = 0.55;
const S_FULL = 0.85;
const solidRamp = (s: number): number => {
  const t = Math.max(0, Math.min(1, (s - S_ZERO) / (S_FULL - S_ZERO)));
  return t * t * (3 - 2 * t);
};

const SPHERE_STEPS = 12;
const SPHERE_PROFILE: readonly (readonly [number, number])[] = Array.from({ length: SPHERE_STEPS + 1 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / SPHERE_STEPS;
  return [Number(Math.cos(a).toFixed(4)), Number(Math.sin(a).toFixed(4))] as const;
});
const SPHERE_SOLID: MeshSpec['geometry'] = { kind: 'lathe', profile: SPHERE_PROFILE, segments: 26 };

/** Tilt of the ball's seam pattern about the mesh's local right axis (the spin axis is mesh up). */
function tilted(q: Vec3, tilt: number): Vec3 {
  const cd = Math.cos(tilt), sd = Math.sin(tilt);
  return [q[0], q[1] * cd - q[2] * sd, q[1] * sd + q[2] * cd];
}

/** Ball-frame point to effect axes: right, height, depth toward the viewer, spun by `yaw` about the mesh's up. */
function ballPoint(q: Vec3, tilt: number, yaw: number): Vec3 {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const cd = Math.cos(tilt), sd = Math.sin(tilt);
  const lx = q[0];
  const ly = q[1] * cd - q[2] * sd;
  const lz = q[1] * sd + q[2] * cd;
  return [lx * c - ly * sn, lz, -(lx * sn + ly * c)];
}

/** Largest |q.y| at which the bowed seam |q.x| = bow + 0.72 q.y^2 still meets the unit sphere. */
function bowYMax(bow: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    const x = bow + 0.72 * mid * mid;
    if (x * x + mid * mid <= 1) lo = mid; else hi = mid;
  }
  return lo;
}

/** A bowed seam on the unit sphere at `side` (+1 or -1), parameterised round its closed loop by t 0..2*PI. */
function bowedPoint(side: number, t: number, bow: number, ymax: number): Vec3 {
  const y = ymax * Math.sin(t);
  const x = side * (bow + 0.72 * y * y);
  const z2 = Math.max(0, 1 - x * x - y * y);
  const z = Math.cos(t) >= 0 ? Math.sqrt(z2) : -Math.sqrt(z2);
  return [x, y, z];
}

/** Add a raised band following a closed loop of local-frame points on the unit sphere to a custom geometry. */
function addLoop(out: { positions: number[]; indices: number[]; normals: number[] }, pts: Vec3[], half: number): void {
  const count = pts.length;
  const base = out.positions.length / 3;
  for (let k = 0; k < count; k++) {
    const p = pts[k]!;
    const prev = pts[(k + count - 1) % count]!;
    const next = pts[(k + 1) % count]!;
    let tx = next[0] - prev[0], ty = next[1] - prev[1], tz = next[2] - prev[2];
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl; ty /= tl; tz /= tl;
    let bx = p[1] * tz - p[2] * ty, by = p[2] * tx - p[0] * tz, bz = p[0] * ty - p[1] * tx;
    const bl = Math.hypot(bx, by, bz) || 1;
    bx /= bl; by /= bl; bz /= bl;
    for (const sgn of [-1, 1] as const) {
      out.positions.push(p[0] + sgn * half * bx, p[1] + sgn * half * by, p[2] + sgn * half * bz);
      out.normals.push(p[0], p[1], p[2]);
    }
  }
  for (let k = 0; k < count; k++) {
    const a = base + k * 2, b = a + 1;
    const c = base + ((k + 1) % count) * 2, d = c + 1;
    out.indices.push(a, b, d, a, d, c);
  }
}

/** The seam channels as one solid band mesh: equator, two meridians and the two bowed side seams. */
function seamSolid(bow: number, tilt: number): MeshSpec['geometry'] {
  const out = { positions: [] as number[], indices: [] as number[], normals: [] as number[] };
  const half = 0.032;
  const ring = (f: (a: number) => Vec3): Vec3[] => {
    const pts: Vec3[] = [];
    for (let i = 0; i < 32; i++) pts.push(tilted(f((i / 32) * TAU), tilt));
    return pts;
  };
  addLoop(out, ring(a => [Math.cos(a), Math.sin(a), 0]), half);
  addLoop(out, ring(a => [Math.cos(a), 0, Math.sin(a)]), half);
  addLoop(out, ring(a => [0, Math.cos(a), Math.sin(a)]), half);
  const ymax = bowYMax(bow);
  for (const side of [-1, 1]) {
    const pts: Vec3[] = [];
    const n = 14;
    for (let i = 0; i <= n; i++) {
      const y = -ymax + (2 * ymax * i) / n;
      const x = bow + 0.72 * y * y;
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
      pts.push(tilted([side * x, y, z], tilt));
    }
    for (let i = n - 1; i >= 1; i--) {
      const y = -ymax + (2 * ymax * i) / n;
      const x = bow + 0.72 * y * y;
      const z = -Math.sqrt(Math.max(0, 1 - x * x - y * y));
      pts.push(tilted([side * x, y, z], tilt));
    }
    addLoop(out, pts, half);
  }
  return { kind: 'custom', positions: out.positions, indices: out.indices, normals: out.normals };
}

function spinBall(fx: Fx, calm: boolean) {
  const { radius, turns, tilt, width, length, bow, laps } = fx.p as Record<'radius' | 'turns' | 'tilt' | 'width' | 'length' | 'bow' | 'laps', number>;
  const envelope = keys([0, 0], [0.06, 0.68], [0.15, 1], [0.78, 1], [0.85, 0.84], [0.95, 0], [1, 0]);
  const scale = radius * Math.sqrt(fx.intensity) / 0.78;
  const size = (u: number) => scale * envelope(u);
  const spin = (u: number) => 0.43 + (calm ? 0.14 : turns * Math.PI * 2) * u * (1.36 - 0.36 * u);
  const phase = (u: number) => (calm ? 0.32 : laps * Math.PI) * u;
  const yaw = (u: number) => spin(u);
  const solid = (u: number) => BALL_SOLID * size(u) * solidRamp(size(u));
  const p = { spin, phase, tilt, width, length, bow };

  // ---- the glowing rim halo behind the ball
  fx.shape(ballSeams, {
    name: 'rim', dur: 1.6, size, pos: [0, LIFT, 0], color: 'secondary', color2: 'accent', glow: 0.8, p: { ...p, layer: 0 },
  });

  // ---- the ball body: a solid turned sphere floating above the floor, spinning about its tilted up axis
  fx.mesh({
    name: 'ball', dur: 1.6, geometry: SPHERE_SOLID, size: solid, pos: [0, 0, LIFT], rot: yaw, variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.4, emissive: 0.06, alpha: 1, fallback: 'none',
  });

  // ---- the recessed channels wrapped around the sphere as raised glowing bands
  fx.mesh({
    name: 'seams', dur: 1.6, geometry: seamSolid(bow, tilt), size: solid, pos: [0, 0, LIFT], rot: yaw, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.52, alpha: 1, fallback: 'none',
  });

  // ---- the running seam lights: short bright dashes travelling round the seams in 3D
  const ymax = bowYMax(bow);
  const arc = length * Math.PI;
  const trackPoint = (track: number, t: number): Vec3 => {
    if (track === 0) return [Math.cos(t), 0, Math.sin(t)];
    if (track === 1) return [0, Math.cos(t), Math.sin(t)];
    return bowedPoint(track === 2 ? 1 : -1, t, bow, ymax);
  };
  const tracerRadius = BALL_SOLID * 0.97;
  for (let track = 0; track < 4; track++) {
    const offset = 0.35 + track * 0.93;
    fx.ribbon({
      name: 'tracers', dur: 1.6, segments: 20,
      width: (u: number) => 0.7 * width * size(u),
      taper: (s: number) => Math.pow(Math.max(0, s), 0.6),
      color: ['primary', 'primary', 'core'], alpha: (u: number) => Math.min(1, envelope(u) * 5), glow: 0.85,
      path: (s: number, u: number): [number, number, number] => {
        const t = phase(u) + offset - arc * (1 - s);
        const P = ballPoint(trackPoint(track, t), tilt, yaw(u));
        const r = tracerRadius * size(u);
        return [r * P[0], LIFT + r * P[1], r * P[2]];
      },
    });
  }

  // ---- the lit face of the ball: the original painted shader layers, upright in front of the solid
  fx.shape(ballSeams, {
    name: 'ball', dur: 1.6, size, pos: [0, LIFT, 0.02], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...p, layer: 1 },
  });
  fx.shape(ballSeams, {
    name: 'seams', dur: 1.6, size, pos: [0, LIFT, 0.04], facing: 'upright',
    color: 'accent', color2: 'secondary', glow: 0.12, p: { ...p, layer: 2 },
  });
  fx.shape(ballSeams, {
    name: 'tracers', dur: 1.6, size, pos: [0, LIFT, 0.06], facing: 'upright',
    color: 'primary', color2: 'core', color3: 'primary', glow: 0, p: { ...p, layer: 3 },
  });
  fx.sound('whoosh');
}

export default defineEffect({
  id: 'light.ball-seams',
  title: 'Spinning ball seam lights',
  category: 'light',
  use: 'Place at the centre of a charged shot to send light along the seams of a spinning ball.',
  find: {
    en: ['light traces spinning ball seams', 'glowing basketball channels', 'spin shot', 'luminous curved seams', 'charged sports ball'],
    zh: ['旋转球体光轨', '篮球接缝发光', '沿球缝流动的光', '蓄力投球'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.6,
  extent: 1.48,
  extentMax: 1.98,
  center: [0, LIFT],
  kind: 'glow',
  objects: ['ball'],
  elemental: true,
  params: {
    radius: { default: 1.12, min: 0.7, max: 1.5, about: 'Radius of the ball before stretching.' },
    turns: { default: 1.15, min: 0.35, max: 2.2, about: 'Full turns of the ball before it disappears.' },
    tilt: { default: -0.52, min: -1.4, max: 1.4, about: 'Inclination of the equator in radians.' },
    width: { default: 0.055, min: 0.032, max: 0.085, about: 'Thickness of the lit channels relative to the radius.' },
    length: { default: 0.44, min: 0.18, max: 0.78, about: 'Fraction of a half circuit lit behind each running point.' },
    bow: { default: 0.48, min: 0.31, max: 0.69, about: 'Distance of the curved side seams from the centre.' },
    laps: { default: 4.5, min: 1.5, max: 7, about: 'Half circuits travelled by the lights during the spin.' },
  },
  variants: {
    stretched: {
      about: 'Long golden seams glow on a stretched ball for a fast throw.',
      stretch: [1.48, 0.76], colors: ['#ff8335', '#812060', '#ffdf56', '#fffbd7'],
      params: { tilt: -0.18, length: 0.73, width: 0.068, turns: 1.7 },
    },
    slowRoll: {
      about: 'A slow icy roll with broad panel gaps for a frozen possession cue.',
      colors: ['#5cdcff', '#263191', '#8bffea'], params: { tilt: 0.84, turns: 0.42, laps: 1.8, bow: 0.65 },
      speed: 0.75,
    },
    liveWire: {
      about: 'Close red channels with short fast sparks for a charged trick shot.',
      colors: ['#e32d60', '#53208d', '#ff9540'], params: { turns: 2, laps: 6.7, length: 0.23, bow: 0.34, width: 0.078 },
      parts: { rim: { off: true } },
    },
  },
  build(fx) { spinBall(fx, false); },
  reduced(fx) { spinBall(fx, true); },
});
