import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { triFlightStair } from '../../shapes/portal-staircase-loop-impossible.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param =
  | 'flightLength'
  | 'lapSpeed'
  | 'steps'
  | 'stairWidth'
  | 'railTrail'
  | 'tilt'
  | 'motes'
  | 'sparks';

const UP = Math.PI / 2;
const DURATION = 2.0;
const CLIMB_DUR = DURATION * 0.9;
// Margin around the staircase quad so the wide sawtooth treads, corner landings and glow never clip.
const QUAD_ROOM = 1.46;
const SQRT3_HALF = 0.86602540378;

// Depth offset ratio for the three triangle corners so the flights step through 3D space.
const DEPTH_RATIO = 0.28;
const VERT_DEPTH: readonly [number, number, number] = [-DEPTH_RATIO, DEPTH_RATIO, -0.06 * DEPTH_RATIO];

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

/** Evaluates one of the three equilateral triangle vertices in upright `[right, up, towardViewer]` coordinates. */
function triVert3D(idx: number, radius: number, tilt: number, depthScale: number, yLift = 0): Vec3 {
  const i = ((idx % 3) + 3) % 3;
  const x0 = i === 0 ? 0 : i === 1 ? -SQRT3_HALF * radius : SQRT3_HALF * radius;
  const y0 = i === 0 ? radius : -0.5 * radius;
  const c = Math.cos(tilt);
  const sn = Math.sin(tilt);
  return [x0 * c - y0 * sn, x0 * sn + y0 * c + yLift, VERT_DEPTH[i]! * radius * depthScale];
}

/**
 * Evaluates a point along the three-flight Penrose triangle perimeter for normalised loop coordinate `s` (wraps 0..1),
 * matching the exact 3D vertex positions and `tilt` rotation of the sculpted stair flights.
 */
function triPath3D(s: number, radius: number, tilt: number, depthScale: number, zBias = 0, yLift = 0): Vec3 {
  const w = ((s % 1) + 1) % 1;
  const seg = w * 3;
  const idx = Math.min(2, Math.floor(seg));
  const t = seg - idx;
  const a = triVert3D(idx, radius, tilt, depthScale, yLift);
  const b = triVert3D(idx + 1, radius, tilt, depthScale, yLift);
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t + zBias,
  ];
}

/** Appends a right-handed axis-aligned box in `(dir, out, side)` basis to `positions` and `indices`. */
function pushBox(
  positions: number[],
  indices: number[],
  origin: Vec3,
  dir: Vec3,
  out: Vec3,
  side: Vec3,
  p0: number, p1: number,
  o0: number, o1: number,
  s0: number, s1: number,
): void {
  const base = positions.length / 3;
  const corners: readonly (readonly [number, number, number])[] = [
    [p0, o0, s0], [p1, o0, s0], [p1, o1, s0], [p0, o1, s0],
    [p0, o0, s1], [p1, o0, s1], [p1, o1, s1], [p0, o1, s1],
  ];
  for (const [dp, doff, ds] of corners) {
    positions.push(
      origin[0] + dir[0] * dp + out[0] * doff + side[0] * ds,
      origin[1] + dir[1] * dp + out[1] * doff + side[1] * ds,
      origin[2] + dir[2] * dp + out[2] * doff + side[2] * ds,
    );
  }
  const quads: readonly (readonly [number, number, number, number])[] = [
    [3, 7, 6, 2], // +out
    [0, 1, 5, 4], // -out
    [4, 5, 6, 7], // +side
    [0, 3, 2, 1], // -side
    [1, 2, 6, 5], // +dir
    [0, 4, 7, 3], // -dir
  ];
  for (const [a, b, c, d] of quads) {
    indices.push(base + a, base + b, base + c, base + a, base + c, base + d);
  }
}

/**
 * Builds one sculpted 3D stair flight (in mesh `[right, away, up]` units normalized to `quadSize = 1`)
 * with a solid inner stringer, discrete protruding treads separated by riser grooves, and its corner landing plinth.
 */
function buildFlightSolid(
  segIdx: number,
  radius: number,
  halfW: number,
  halfD: number,
  steps: number,
  tilt: number,
  depthScale: number,
  yLift: number,
): { readonly kind: 'custom'; readonly positions: number[]; readonly indices: number[] } {
  const va = triVert3D(segIdx, radius, tilt, depthScale, yLift);
  const vb = triVert3D(segIdx + 1, radius, tilt, depthScale, yLift);
  // Convert upright [right, up, towardViewer] to mesh local [right, away, up].
  const a: Vec3 = [va[0], -va[2], va[1]];
  const b: Vec3 = [vb[0], -vb[2], vb[1]];
  const ab: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const len = Math.hypot(ab[0], ab[1], ab[2]) || 1;
  const dir: Vec3 = [ab[0] / len, ab[1] / len, ab[2] / len];

  // Outward perpendicular in the triangle's (right, up) plane, Gram-Schmidt orthogonalized to `dir`.
  const dx2 = vb[0] - va[0];
  const dy2 = vb[1] - va[1];
  const out2: Vec3 = normalize3([dy2, 0, -dx2]);
  const dotOD = out2[0] * dir[0] + out2[1] * dir[1] + out2[2] * dir[2];
  const out: Vec3 = normalize3([
    out2[0] - dir[0] * dotOD,
    out2[1] - dir[1] * dotOD,
    out2[2] - dir[2] * dotOD,
  ]);
  const side: Vec3 = normalize3(cross3(dir, out));

  const positions: number[] = [];
  const indices: number[] = [];
  const padEnd = halfW * 0.42;

  // Inner structural stringer spine connecting landing to landing.
  pushBox(positions, indices, a, dir, out, side, -padEnd, len + padEnd, -halfW, halfW * 0.16, -halfD, halfD);

  // Outer carved stair treads with recessed riser grooves and wider side cheeks for strong 45-degree relief.
  // Fewer steps form chunky protruding treads; more steps form finer, sleeker treads (matching both 2D and 3D views).
  const margin = halfW * 0.76;
  const span = Math.max(halfW * 0.4, len - 2 * margin);
  const pitch = span / steps;
  const chunky = 1 - Math.max(0, Math.min(1, (steps - 3) / 8));
  const treadScale = 0.68 + 0.5 * chunky;
  const cheekScale = 1.06 + 0.24 * chunky;
  for (let i = 0; i < steps; i += 1) {
    const p0 = margin + i * pitch;
    const p1 = p0 + pitch * 0.78;
    const stepLift = ((i % 2) * 0.08 + treadScale) * halfW;
    pushBox(positions, indices, a, dir, out, side, p0, p1, halfW * 0.06, stepLift, -halfD * cheekScale, halfD * cheekScale);
  }

  // Chamfered-feel stepped corner landing plinth at vertex `a`.
  const pR = halfW * 1.18;
  const pD = halfD * 1.32;
  const ax: Vec3 = [1, 0, 0];
  const ay: Vec3 = [0, 0, 1];
  const az: Vec3 = [0, 1, 0];
  pushBox(positions, indices, a, ax, ay, az, -pR, pR, -pR * 0.84, pR * 0.84, -pD, pD);
  pushBox(positions, indices, a, ax, ay, az, -pR * 0.76, pR * 0.76, -pR * 1.04, pR * 1.04, -pD * 0.88, pD * 0.88);

  return { kind: 'custom', positions, indices };
}

/**
 * Smooth invertible climb progress over normalised climb time `t` in 0..1: starts steady, gently accelerates
 * into the impossible loop (`0.82 * t + 0.18 * t^2`), so corner arrival times are exact for any `lapSpeed`.
 */
function climbProgress(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 0.82 * c + 0.18 * c * c;
}

/** Exact inverse of `climbProgress`: returns time in seconds when progress hits `target` (0..1). */
function timeAtProgress(target: number): number {
  const c = (-0.82 + Math.sqrt(0.82 * 0.82 + 4 * 0.18 * target)) / (2 * 0.18);
  return c * CLIMB_DUR;
}

/**
 * Shared builder for normal and reduced-motion plays.
 * In calm (reduced motion), the lamp climbs smoothly along a shorter calm circuit without camera shake or
 * starburst flashes, keeping the impossible three-flight geometry, luminous rail wake and all sounds intact.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const L = fx.p.flightLength * k;
  const laps = calm ? Math.min(0.75, fx.p.lapSpeed * 0.5) : fx.p.lapSpeed;
  const steps = Math.round(fx.p.steps);
  const widthScale = fx.p.stairWidth;
  const trailArc = fx.p.railTrail;
  const tilt = fx.p.tilt;
  // Seeded starting landing corner (0, 1/3, or 2/3) so each seed begins cleanly at a landing.
  const startOffset = fx.rand.int(3) / 3;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Staircase quad half-size and its internal triangle vertex radius (matching triPath world radius).
  const quadSize = L * QUAD_ROOM;
  const triRInQuad = 0.64;
  const worldTriR = quadSize * triRInQuad;

  // Lamp coordinate as a function of a layer's `u` when that layer runs over `CLIMB_DUR` starting at `at`.
  const lampAtTime = (sec: number): number => startOffset + laps * climbProgress(sec / CLIMB_DUR);

  // ---- 1. Staircase: three sculpted 3D stair flights with carved treads, riser grooves and corner landings.
  // Flight 0 carries the original triFlightStair shader as its Canvas2D fallback.
  const stairDur = DURATION * 0.94;
  const baseW = Math.max(0.225 * widthScale * (flat ? Math.sqrt(chunk) : 1), pix ? 0.16 / quadSize : 0);
  const stairDepthScale = Math.min(1.25, 0.8 + 0.25 * widthScale);
  const stepChunky = 1 - Math.max(0, Math.min(1, (steps - 3) / 8));
  const halfDLocal = baseW * 0.56;
  const halfWLocal = baseW * 0.5;
  // Lift the triangle so its lowest corner landing rests cleanly on the floor (y = 0) in 3D space.
  const minVertY = Math.min(
    triVert3D(0, triRInQuad, tilt, stairDepthScale, 0)[1],
    triVert3D(1, triRInQuad, tilt, stairDepthScale, 0)[1],
    triVert3D(2, triRInQuad, tilt, stairDepthScale, 0)[1],
  );
  const yLiftLocal = -minVertY + halfWLocal * 1.28;
  const yLiftWorld = yLiftLocal * quadSize;
  const stairSize = (u: number): number => {
    if (u < 0.12) return quadSize * (0.3 + 0.7 * ease.outBack(u / 0.12));
    if (u > 0.85) return quadSize * (1 - 0.16 * ease.in((u - 0.85) / 0.15));
    return quadSize;
  };
  const stairAlpha = flat ? 1 : keys([0, 0.45], [0.09, 1], [0.84, 0.96], [1, 0]);
  const railZBias = halfDLocal * quadSize * 1.15;
  for (let segIdx = 0; segIdx < 3; segIdx += 1) {
    const solid = buildFlightSolid(segIdx, triRInQuad, halfWLocal, halfDLocal, steps, tilt, stairDepthScale, yLiftLocal);
    // Shaded base flight leads with secondary (matching classic three-tone Penrose planes and giving every colour role real area).
    const isBase = segIdx === 1;
    fx.mesh({
      name: 'staircase',
      dur: stairDur,
      geometry: solid,
      size: stairSize,
      color: isBase ? 'secondary' : 'primary',
      color2: isBase ? 'primary' : 'secondary',
      color3: 'accent',
      alpha: stairAlpha,
      emissive: soft ? 0.48 + 0.1 * stepChunky : 0.18 + 0.08 * stepChunky,
      rim: soft ? 0.8 + 0.18 * stepChunky : 0.38 + 0.16 * stepChunky,
      fallback: segIdx === 0
        ? {
            shape: triFlightStair,
            spec: {
              dur: stairDur,
              pos: [0, yLiftWorld],
              size: stairSize,
              color: 'primary',
              color2: 'core',
              color3: 'secondary',
              glow: soft ? 0.58 : 0.1,
              alpha: stairAlpha,
              p: {
                radius: triRInQuad,
                width: flat
                  ? keys([0, baseW * 0.72], [0.1, baseW], [0.82, baseW], [0.96, 0], [1, 0])
                  : keys([0, baseW * 0.7], [0.1, baseW], [0.84, baseW], [1, baseW * 0.28]),
                steps,
                lamp: (u) => lampAtTime(u * stairDur),
                beam: 0.23 + 0.08 * trailArc,
                tilt,
                bloom: soft ? 0.95 : 0,
              },
            },
          }
        : 'none',
    });
  }

  // ---- 2. Rail glow: bold luminous banister ribbon trailing behind the travelling lamp around every 3D corner.
  // Kept at alpha 1 and ended by taking width to 0 so flat/pixel themes have zero grey streaks or dithering.
  const railAt = 0.03;
  const railDur = CLIMB_DUR - railAt;
  const ribbonW = (0.17 + 0.085 * widthScale) * (flat ? Math.sqrt(chunk) : 1) * k;
  fx.ribbon({
    name: 'railGlow',
    at: railAt,
    dur: railDur,
    segments: 36,
    path: (s, u) => {
      const sec = railAt + u * railDur;
      const head = lampAtTime(sec);
      const span = trailArc * Math.min(1, u / 0.16) * (1 - Math.max(0, (u - 0.82) / 0.18));
      const posS = head - (1 - s) * span;
      return triPath3D(posS, worldTriR, tilt, stairDepthScale, railZBias, yLiftWorld);
    },
    width: keys([0, 0], [0.08, ribbonW], [0.8, ribbonW * 0.96], [0.97, 0], [1, 0]),
    taper: (s) => 0.18 + 0.82 * ease.out(s),
    color: ['accent', 'accent', 'core'],
    alpha: 1,
    glow: soft ? 0.9 : 0.22,
  });

  // ---- 3. Lamp orb: the single lantern climbing the flights, locked mathematically to the 3D triangle path.
  const lampSize = (0.28 + 0.09 * widthScale) * k;
  fx.shape(disc, {
    name: 'lampOrb',
    at: railAt,
    dur: railDur,
    pos: (u) => triPath3D(lampAtTime(railAt + u * railDur), worldTriR, tilt, stairDepthScale, railZBias * 1.1, yLiftWorld),
    size: flat
      ? keys([0, 0.25 * lampSize], [0.08, lampSize], [0.8, lampSize], [0.96, 0], [1, 0])
      : keys([0, 0.35 * lampSize], [0.08, lampSize * 1.15], [0.82, lampSize], [1, 0]),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.22,
    alpha: flat ? 1 : keys([0, 0.45], [0.08, 1], [0.82, 0.95], [1, 0]),
    p: { radius: 0.74, hole: -0.1, bloom: soft ? 1.1 : 0 },
  });

  // Point light following the climbing lamp's intensity arc.
  fx.light({
    name: 'lampOrb',
    at: railAt,
    dur: railDur,
    color: 'accent',
    radius: L * 3.5,
    pos: [0, yLiftWorld * 0.75],
    intensity: keys([0, 0.35], [0.12, calm ? 1.0 : 1.5], [0.82, 1.1], [1, 0]),
  });

  // ---- 4. Corner flash: crisp landing pulses triggered at the EXACT moment the lamp hits each 120-degree 3D bend.
  // Kept strictly inside the staircase's standing window so no stray ring lingers after the stairs fold away.
  const cornerEndLimit = stairDur * 0.88;
  for (let hit = 1; hit <= 4; hit += 1) {
    const progressNeeded = (hit / 3) / laps;
    const cornerAt = progressNeeded <= 0.82 ? timeAtProgress(progressNeeded) : cornerEndLimit;
    const pulseDur = Math.min(0.3, cornerEndLimit - cornerAt);
    if (progressNeeded <= 0.82 && pulseDur >= 0.16) {
      const cornerPos = triPath3D(startOffset + hit / 3, worldTriR, tilt, stairDepthScale, railZBias * 1.15, yLiftWorld);
      const pulseSize = (0.56 + 0.18 * widthScale) * k;
      if (flat) {
        fx.shape(solidRing, {
          name: 'cornerFlash',
          at: cornerAt,
          dur: pulseDur,
          pos: cornerPos,
          size: pulseSize,
          color: 'accent',
          color2: 'core',
          glow: 0,
          p: {
            radius: ramp(0.24, 0.92, ease.outCubic),
            width: keys([0, 0.16 * chunk], [0.24, 0.12 * chunk], [0.92, 0], [1, 0]),
          },
        });
      } else {
        fx.shape(ring, {
          name: 'cornerFlash',
          at: cornerAt,
          dur: pulseDur,
          pos: cornerPos,
          size: pulseSize * 1.18,
          color: 'accent',
          color2: 'core',
          glow: 0.9,
          alpha: keys([0, 0], [0.12, calm ? 0.55 : 0.92], [1, 0]),
          p: {
            radius: ramp(0.24 / 1.18, 0.92 / 1.18, ease.outCubic),
            width: ramp(0.16 / 1.18, 0.03 / 1.18, ease.out),
            bloom: 0.95,
          },
        });
      }
      if (!calm && (hit === 1 || hit === 3)) {
        fx.shape(burst, {
          name: 'cornerFlash',
          at: cornerAt,
          dur: Math.min(0.22, pulseDur),
          pos: cornerPos,
          size: flat
            ? keys([0, 0.35 * pulseSize], [0.3, 0.9 * pulseSize], [0.92, 0], [1, 0])
            : ramp(0.28 * pulseSize, 0.96 * pulseSize, ease.outExpo),
          rot: tilt + hit * 1.047,
          color: 'accent',
          color2: 'core',
          alpha: flat ? 1 : keys([0, 0.92], [0.35, 0.82], [1, 0]),
          glow: soft ? 0.9 : 0.2,
          p: { spikes: 6, sharp: 2.0, inner: 0.26, jitter: 0.22 },
        });
      }
    }
  }

  // ---- 5. Stair motes: warm dust motes drifting upward out of the lit stairwell under real buoyancy.
  if (fx.p.motes >= 1) {
    fx.sprites({
      name: 'stairMotes',
      sprite: 'mote',
      at: 0.06,
      count: fx.p.motes * n,
      emit: 0.74,
      life: [0.58, 0.96],
      from: { shape: 'ring', r: worldTriR * 0.74, at: [0, yLiftWorld] },
      depthOffset: (p) => (p.r[3] - 0.5) * worldTriR * 0.9 * (0.4 + 0.6 * p.u),
      dir: UP,
      spread: 0.9,
      speed: calm ? [0.22, 0.58] : [0.4, 1.05],
      drag: 1.45,
      gravity: -1.4,
      wobble: { amp: calm ? 0.03 : 0.1, freq: 1.4 },
      size: [0.065, 0.115],
      sizeOver: pix
        ? keys([0, 0.4], [0.18, 1], [0.72, 0.85], [1, 0])
        : keys([0, 0.32], [0.18, 1], [0.76, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      color: ['secondary', 'secondary', 'primary', 'core'],
      glow: soft ? 0.82 : 0.15,
    });
  }

  // ---- 6. Step sparks: fine luminous flecks spilling off the illuminated stairs under real positive gravity.
  if (fx.p.sparks >= 1) {
    fx.sprites({
      name: 'stepSparks',
      sprite: 'spark',
      at: 0.08,
      count: fx.p.sparks * n,
      emit: 0.7,
      life: [0.42, 0.76],
      from: { shape: 'ring', r: worldTriR * 0.9, at: [0, yLiftWorld] },
      depthOffset: (p) => (p.r[3] - 0.5) * worldTriR * 1.15 * Math.sqrt(p.u),
      speed: calm ? [0.45, 1.1] : [1.1, 2.5],
      drag: 2.3,
      gravity: 3.0,
      size: [0.055, 0.095],
      aspect: calm ? [1.8, 2.6] : [2.4, 4.0],
      sizeOver: pix
        ? keys([0, 0.45], [0.15, 1], [0.72, 0.85], [1, 0])
        : keys([0, 0.4], [0.15, 1], [0.75, 0.75], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: ['core', 'accent', 'secondary'],
      glow: soft ? 0.88 : 0.25,
    });
  }

  // ---- Feel and sound: resonant portal hum, corner chime and looping whoosh.
  fx.feel(calm ? { hitstop: 25 } : { shake: 0.14, zoom: 0.018 });
  fx.sound('portal', { volume: 0.62, pitch: 1.06 });
  fx.sound('sparkle', { at: 0.34, volume: 0.46, pitch: 1.18 });
  fx.sound('whoosh', { at: 0.72, volume: 0.4, pitch: 0.94 });
}

export default defineEffect({
  id: 'portal.staircase-loop-impossible',
  title: 'Impossible Staircase Loop',
  category: 'portal',
  use: 'A glowing impossible three-flight staircase forms and a single lamplight climbs endlessly round its corners back into its own first step. Play it on a spatial warp, puzzle portal or paradox trigger.',
  find: {
    en: ['impossible staircase', 'penrose stairs', 'escher loop', 'tri flight stair', 'paradox portal', 'endless stairs', 'staircase loop', 'spatial rift'],
    zh: ['不可能楼梯', '彭罗斯阶梯', '埃舍尔循环', '三段回环楼梯', '悖论传送门', '无限阶梯'],
  },
  events: ['teleport.in', 'teleport.out', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.9,
  center: [0, 1.0],
  // At flightLength 2.1, stairWidth 1.65, lifted above the floor, furthest reach is ~3.4 units from center.
  extentMax: 3.9,
  kind: 'pathpulse',
  objects: ['staircase'],
  elemental: true,
  source: 'staircase-loop-impossible/tri-flight-first-lap',
  params: {
    flightLength: {
      default: 1.48,
      min: 0.8,
      max: 2.1,
      about: 'Length scale of each of the three stair flights in units; 1.48 frames a bold doorway-sized impossible loop.',
    },
    lapSpeed: {
      default: 1.5,
      min: 0.7,
      max: 2.6,
      about: 'How many full three-flight laps the travelling lamplight completes around the staircase during the play.',
    },
    steps: {
      default: 6,
      min: 3,
      max: 11,
      about: 'Number of distinct carved stair treads along each of the three flights; rounded to a whole number.',
    },
    stairWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Width of each stair flight and corner landing as a share of the default band.',
    },
    railTrail: {
      default: 0.44,
      min: 0.16,
      max: 0.78,
      about: 'Length of the luminous banister wake trailing behind the travelling lamp, as a share of one full lap.',
    },
    tilt: {
      default: 0,
      min: -0.52,
      max: 0.52,
      about: 'Rotation angle of the three-flight triangle in radians, tilting the impossible perspective.',
    },
    motes: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Luminous dust motes rising out of the lit stairwell as the lamp climbs; 0 for none.',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Crisp glint sparks tumbling off the illuminated stair corners under gravity; 0 for none.',
    },
  },
  variants: {
    escherGold: {
      about: 'A warm brass-and-stone lantern stairwell: nine fine treads per flight, a long golden rail wake and steady climb.',
      colors: ['#f5c256', '#7a4a1f', '#fff0a6', '#fffbe6'],
      params: { steps: 9, railTrail: 0.58, lapSpeed: 1.6, stairWidth: 1.15 },
    },
    voidAscent: {
      about: 'An eerie violet-indigo infinite stairwell: wide flights, a single slow meditative lap and no falling sparks.',
      colors: ['#9b6bff', '#30166e', '#58e8ff', '#f0e6ff'],
      speed: 0.75,
      params: { flightLength: 1.75, lapSpeed: 1.0, stairWidth: 1.35, sparks: 0, motes: 28 },
      parts: { stepSparks: { off: true } },
    },
    sprintLoop: {
      about: 'A frantic high-speed cyan-lime paradox circuit: rapid laps, tilted geometry, chunky treads and a blazing long wake.',
      colors: ['#2ef2d6', '#165e7a', '#c8ff42', '#f7fff0'],
      speed: 1.25,
      params: { lapSpeed: 2.45, railTrail: 0.72, steps: 4, tilt: 0.35, sparks: 24 },
    },
    pocketGlyph: {
      about: 'A compact crimson-amber teleport sigil stair: small tilted frame with brisk corner pulses and no rising motes.',
      colors: ['#ff5e4d', '#7d1b2d', '#ffd166', '#fff2d9'],
      scale: 0.75,
      params: { flightLength: 0.92, tilt: -0.42, motes: 0, stairWidth: 0.85 },
      parts: { stairMotes: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
