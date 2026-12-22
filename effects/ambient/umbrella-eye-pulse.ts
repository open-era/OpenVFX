import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';

type Params = 'radius' | 'height' | 'eyeSize' | 'lid' | 'pupil' | 'pulseRate' | 'pulseDepth' | 'ringReach' | 'motes' | 'drift';

// 2 s period: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so stepped themes loop without stuttering.
const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.2;
const UP = Math.PI / 2;

// Canopy profile, [radius, height] bottom to top in canopy radii: shallow underside, rolled rim lip, domed
// top and a short finial spike. A closed lathe solid that stands upright in space.
const CANOPY_PROFILE: readonly (readonly [number, number])[] = [
  [0.0, 0.0], [0.35, 0.015], [0.68, 0.05], [0.9, 0.09],
  [1.0, 0.13], [0.985, 0.165], [0.93, 0.225], [0.83, 0.315],
  [0.68, 0.405], [0.5, 0.48], [0.3, 0.535], [0.13, 0.565],
  [0.055, 0.62], [0.0, 0.68],
];
const CANOPY_SOLID = { kind: 'lathe' as const, profile: CANOPY_PROFILE, segments: 16 };

// Eye centre height in canopy radii and the layers' lift off the dome surface, in canopy radii.
const ZC = 0.3;
const LIFT_LID = 0.014;
const LIFT_IRIS = 0.036;
const LIFT_PUPIL = 0.058;

type Solid = { kind: 'custom'; positions: number[]; indices: number[] };

/** Interpolated canopy surface radius and slope at height z in the canopy's own frame. */
function surfaceAt(z: number): { r: number; slope: number } {
  const p = CANOPY_PROFILE;
  let i = 1;
  while (i < p.length - 1 && z > p[i]![1]) i += 1;
  const [r0, z0] = p[i - 1]!;
  const [r1, z1] = p[i]!;
  const span = z1 - z0;
  const t = span > 0 ? Math.min(1, Math.max(0, (z - z0) / span)) : 0;
  return { r: r0 + (r1 - r0) * t, slope: span > 0 ? (r1 - r0) / span : 0 };
}

/** A point on the front of the canopy dome at (x, height), pushed out along the surface normal by lift. */
function domePoint(x: number, z: number, lift: number): [number, number, number] {
  const { r, slope } = surfaceAt(z);
  const away = -Math.sqrt(Math.max(1e-5, r * r - x * x));
  const rho = Math.max(1e-4, Math.hypot(x, away));
  const nx = x / rho;
  const na = away / rho;
  const nz = -slope;
  const len = Math.hypot(nx, na, nz) || 1;
  return [x + (nx / len) * lift, away + (na / len) * lift, z + (nz / len) * lift];
}

// Eye centre on the dome, in the canopy's frame (height is ZC).
const EYE_AT = domePoint(0, ZC, 0);
const EYE_R = -EYE_AT[1];

/** A round or oval loop of points in the eye's front-view plane, counterclockwise as seen from the front. */
function ovalLoop(rx: number, ry: number, n: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const t = (i / n) * TAU;
    pts.push([rx * Math.cos(t), ry * Math.sin(t)]);
  }
  return pts;
}

/** A lens-shaped eye outline: two arcs meeting at pointed corners, counterclockwise as seen from the front. */
function almondLoop(a: number, b: number, n: number): [number, number][] {
  const Ru = (a * a + b * b) / (2 * b);
  const k = (b * b - a * a) / (2 * b);
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = Math.PI * (i / n);
    const x = a * Math.cos(t);
    pts.push([x, k + Math.sqrt(Math.max(0, Ru * Ru - x * x))]);
  }
  for (let i = 1; i < n; i += 1) {
    const t = Math.PI * (i / n);
    const x = -a * Math.cos(t);
    pts.push([x, -k - Math.sqrt(Math.max(0, Ru * Ru - x * x))]);
  }
  return pts;
}

/** A flat patch on the dome, draped over the front of the canopy and centred on the eye; local to the eye. */
function decal(loop: readonly (readonly [number, number])[], centre: readonly [number, number], lift: number): Solid {
  const base = domePoint(0, ZC, 0);
  const positions: number[] = [];
  const indices: number[] = [];
  const add = (pt: readonly [number, number]): number => {
    const p = domePoint(pt[0], ZC + pt[1], lift);
    positions.push(p[0] - base[0], p[1] - base[1], p[2] - base[2]);
    return positions.length / 3 - 1;
  };
  const ci = add(centre);
  const ringIdx: number[] = [];
  for (const pt of loop) ringIdx.push(add(pt));
  for (let i = 0; i < ringIdx.length; i += 1) {
    indices.push(ci, ringIdx[i]!, ringIdx[(i + 1) % ringIdx.length]!);
  }
  return { kind: 'custom', positions, indices };
}

/** A flat annulus as one simple outline (outer arc, a hairline slit, then the inner arc back) for an extrude. */
function ringOutline(outer: number, inner: number, n: number): [number, number][] {
  const gap = 0.05;
  const a0 = Math.PI / 2 + gap / 2;
  const sweep = TAU - gap;
  const pts: [number, number][] = [];
  for (let i = 0; i <= n; i += 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * outer, Math.sin(a) * outer]);
  }
  for (let i = n; i >= 0; i -= 1) {
    const a = a0 + (i / n) * sweep;
    pts.push([Math.cos(a) * inner, Math.sin(a) * inner]);
  }
  return pts;
}

const RING_SOLID = { kind: 'extrude' as const, outline: ringOutline(1, 0.88, 22), depth: 0.07, bevel: 0.012 };

/** The curved crook handle at the foot of the shaft: a stroke offset to both sides of its centre line. */
function hookOutline(): [number, number][] {
  const w = 0.046;
  const c: [number, number][] = [[0, 0.42], [0, 0.32], [0, 0.23]];
  const cx = -0.15;
  const cy = 0.195;
  const R = 0.15;
  for (let i = 0; i <= 10; i += 1) {
    const a = Math.PI * (i / 10);
    c.push([cx + R * Math.cos(a), cy - R * Math.sin(a)]);
  }
  c.push([-0.3, 0.25]);
  const outer: [number, number][] = [];
  const inner: [number, number][] = [];
  const n = c.length;
  for (let i = 0; i < n; i += 1) {
    const p = c[i]!;
    const prev = c[Math.max(0, i - 1)]!;
    const next = c[Math.min(n - 1, i + 1)]!;
    let tx = next[0] - prev[0];
    let ty = next[1] - prev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    outer.push([p[0] + nx * w, p[1] + ny * w]);
    inner.push([p[0] - nx * w, p[1] - ny * w]);
  }
  return [...outer, ...inner.reverse()];
}

const HOOK_OUTLINE = hookOutline();
const HOOK_SOLID = { kind: 'extrude' as const, outline: HOOK_OUTLINE, depth: 0.085, bevel: 0.022 };

/** Shaft lathe profile from the handle stem up into the canopy, in effect units. */
function shaftProfile(R: number, H: number): [number, number][] {
  const rb = 0.05 * R;
  const y0 = 0.2 * R;
  const y1 = H + 0.04 * R;
  const len = y1 - y0;
  return [
    [rb * 1.05, y0], [rb, y0 + len * 0.05], [rb * 0.82, y0 + len * 0.25],
    [rb * 0.78, y1 - len * 0.25], [rb * 0.95, y1 - len * 0.05], [rb * 1.2, y1],
  ];
}

/** Shared builder; `calm` is the reduced-motion version: a shallow slow pulse and fewer gentler motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, height, eyeSize, lid, pupil, pulseRate, pulseDepth, ringReach, motes, drift } =
    fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0.3;
  const R = radius * k;
  const H = height;
  const beats = calm ? 1 : Math.max(1, Math.round(pulseRate));
  const depth = pulseDepth * (calm ? 0.45 : 1);
  const phase = fx.rand.next();
  const beat = (u: number): number => Math.pow(0.5 + 0.5 * Math.cos(TAU * (u * beats + phase)), 1.7);
  const pulse = (u: number): number => depth * beat(u);

  const closeAll = keys([0, 1], [0.28, 0.96], [0.92, 0]);
  const closeMotes = keys([0, 1], [0.32, 0]);

  // ---- The umbrella: a lathe-turned canopy dome, a slender lathe shaft and an extruded crook handle standing
  // ---- on the ground. All three are ground-space solids, so the 2D view is their exact projection.
  fx.mesh({
    name: 'canopy', geometry: CANOPY_SOLID, size: R, pos: [0, 0, H],
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: soft ? 0.14 : 0.08,
    fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'shaft', geometry: { kind: 'lathe', profile: shaftProfile(R, H), segments: 10 }, size: 1, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: 0.07,
    fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'shaft', geometry: HOOK_SOLID, size: R, pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.65, emissive: 0.06,
    fallback: 'none', close: { size: closeAll },
  });

  // ---- The single eye on the front of the canopy: a carved almond lid, a luminous iris disc, a bright vertical
  // ---- slit pupil and a halo band that swells around it on every soft pulse. Each layer is a solid patch draped
  // ---- on the dome in space, so it hugs the canopy in the 3D view and lands on the canopy face in 2D.
  const eyePos: [number, number, number] = [0, -EYE_R * R, H + ZC * R];
  const a = eyeSize;
  const b = eyeSize * lid;
  const lidSolid = decal(almondLoop(a, b, 10), [0, 0], LIFT_LID);
  const irisSolid = decal(ovalLoop(a * 0.32, a * 0.32, 14), [0, 0], LIFT_IRIS);
  const pupilSolid = decal(ovalLoop(a * pupil, b * 0.84, 12), [0, 0], LIFT_PUPIL);

  fx.mesh({
    name: 'eye', geometry: lidSolid, size: (u) => R * (1 + 0.02 * pulse(u)), pos: eyePos,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.45, emissive: 0.12,
    fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'eye', geometry: irisSolid, size: (u) => R * (1 + 0.07 * pulse(u)), pos: eyePos,
    color: 'secondary', color2: 'accent', color3: 'core', rim: 0.72, emissive: soft ? 0.45 : 0.25,
    fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'eye', geometry: pupilSolid, size: (u) => R * (1 + 0.14 * pulse(u)), pos: eyePos,
    color: 'core', color2: 'primary', color3: 'core', rim: 0.9, emissive: 0.85,
    fallback: 'none', close: { size: closeAll },
  });
  fx.mesh({
    name: 'eye', geometry: RING_SOLID, size: (u) => R * ringReach * (0.9 + 0.4 * pulse(u)), pos: eyePos,
    color: 'accent', color2: 'core', color3: 'primary', rim: 0.95, emissive: soft ? 0.72 : 0.3,
    fallback: 'none', close: { size: closeAll },
  });

  // ---- A faint pool of light on the floor beneath the umbrella, breathing with the pulses. A flat theme draws it
  // ---- as a clean solid ring so no soft alpha ever ghosts there.
  const breath = (u: number): number => 0.86 + 0.34 * pulse(u);
  if (soft) {
    fx.shape(glow, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: [(u: number) => R * 1.08 * breath(u), (u: number) => R * 0.64 * breath(u)],
      color: 'primary', color2: 'accent', glow: 0.55, alpha: (u: number) => 0.28 + 0.24 * beat(u) * depth,
      p: { radius: 1, power: 2.1 }, close: { size: closeAll },
    });
  } else {
    fx.shape(ring, {
      name: 'pool', space: 'ground', pos: [0, 0],
      size: (u: number) => R * 0.86 * breath(u),
      color: 'primary', color2: 'accent', glow: 0.2, alpha: 1,
      p: { radius: 0.62, width: 0.12, bloom: 0.6 }, close: { size: closeAll },
    });
  }

  // ---- Faint motes drifting up through the space around the canopy. They are born in a sphere in 3D around the
  // ---- dome and rise on negative gravity, so the game's gravity and wind still act on them.
  const rate = motes * fx.intensity * (calm ? 0.45 : 1);
  if (rate > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', rate, life: [0.66, 1],
      from3d: { shape: 'sphere', at: [0, H + R * 0.45, 0], r: R * 0.6 },
      dir: UP, spread: 1.5, speed: [0.04, 0.16], gravity: -drift, drag: 0.5,
      size: [0.036 * k, 0.085 * k],
      sizeOver: keys([0, 0.2], [0.16, 1], [0.72, 0.82], [1, 0]),
      ...(flat ? {} : { alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.75], [1, 0]) }),
      flow: { strength: 0.09, z: 0.14, scale: 0.55 * R, scroll: 0.7 },
      color: ['core', 'primary', 'accent'], glow: soft ? 0.8 : 0.12, spin: [-2, 2],
      close: { size: closeMotes },
    });
  }

  fx.sound('hum', { loop: true, volume: 0.3 });
  fx.sound('pop', { when: 'stop', volume: 0.22 });
}

export default defineEffect<Params>({
  id: 'ambient.umbrella-eye-pulse',
  title: 'Umbrella eye pulse',
  category: 'ambient',
  use: 'Play on a standing umbrella prop while its single canopy eye pulses faintly in a slow watchful rhythm.',
  find: {
    en: ['umbrella with a pulsing eye', 'single eye on umbrella canopy', 'umbrella eye glowing faintly', 'watchful umbrella prop', 'slowly pulsing canopy eye'],
    zh: ['伞盖上眨动的独眼', '雨伞眼睛微微脉动', '伞面独眼发光', '脉动的伞眼'],
  },
  events: ['ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 1.4],
  extent: 1.95,
  extentMax: 2.6,
  kind: 'glow',
  objects: ['canopy', 'shaft', 'eye'],
  params: {
    radius: { default: 1.05, min: 0.85, max: 1.35, about: 'Radius of the umbrella canopy.' },
    height: { default: 1.55, min: 1.2, max: 1.95, about: 'Height the canopy is held above the ground.' },
    eyeSize: { default: 0.34, min: 0.24, max: 0.4, about: 'Width of the canopy eye relative to the canopy radius.' },
    lid: { default: 0.42, min: 0.3, max: 0.56, about: 'How wide the eye opens: its half-height over its half-width.' },
    pupil: { default: 0.13, min: 0.08, max: 0.24, about: 'Width of the bright slit pupil relative to the eye width.' },
    pulseRate: { default: 1, min: 1, max: 3, about: 'Soft pulses in each 2 second cycle.' },
    pulseDepth: { default: 0.5, min: 0.15, max: 0.95, about: 'How much the halo, iris and floor pool swell on each pulse.' },
    ringReach: { default: 0.44, min: 0.36, max: 0.56, about: 'Radius of the pulsing halo ring relative to the canopy.' },
    motes: { default: 24, min: 6, max: 42, about: 'Faint motes born around the canopy per second.' },
    drift: { default: 0.4, min: 0.18, max: 0.75, about: 'Buoyant rise of the motes, in units per second squared.' },
  },
  variants: {
    sleepy: {
      about: 'A heavy-lidded eye that barely glimmers while only a few motes drift.',
      params: { lid: 0.31, eyeSize: 0.3, pulseDepth: 0.25, pulseRate: 1, ringReach: 0.38, motes: 8, drift: 0.2 }, speed: 0.75,
    },
    watchful: {
      about: 'A wide-open eye that pulses quick and bright twice a cycle with a thick cloud of motes.',
      params: { lid: 0.56, eyeSize: 0.39, pulseRate: 2, pulseDepth: 0.85, ringReach: 0.5, motes: 34 }, speed: 1.2,
    },
    moonlit: {
      about: 'A tall pale-blue umbrella with a cool silver halo and slow drifting motes.',
      colors: { primary: '#7fa6e8', secondary: '#22345f', accent: '#bfe0ff', core: '#ffffff' },
      params: { height: 1.85, radius: 1.25, pulseDepth: 0.38, drift: 0.55, motes: 28 }, speed: 0.85,
    },
    crimson: {
      about: 'A broad deep-red umbrella with a hot rapid pulse and a thick rising drift.',
      colors: { primary: '#e8455a', secondary: '#4a1220', accent: '#ff9c6b', core: '#fff0c8' },
      params: { radius: 1.3, pulseRate: 3, pulseDepth: 0.9, eyeSize: 0.38, lid: 0.5, ringReach: 0.52, motes: 36, drift: 0.65 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
