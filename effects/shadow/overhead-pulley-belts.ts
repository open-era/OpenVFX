import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lampPool, pulleyShade } from '../../shapes/overhead-pulley-belts.ts';

type Controls = 'turns' | 'wheel' | 'span' | 'beltWidth' | 'cast' | 'pool' | 'lift' | 'sway';

/** One loop of the belt drive, in seconds. */
const DURATION = 3;
/** Whole turns of the three wheels in one loop at turns 1: the belt surface speed matches around all of them. */
const RATIOS = [1, 2, 3] as const;
/** Shape of the spoked wheel: hub radius, arm half-width at the hub and its growth toward the rim, fit to the shadow. */
const HUB = 0.4;
const ARM0 = 0.085;
const ARM1 = 0.06;
const ARMS = 5;
/** The shadow shape sits inside its quad with this margin, room for its soft penumbra. */
const FIT = 0.78;
/** Wheel centres: x at span 1, away from the viewer, height above lift, and radius. The three centres lie on one line. */
const SPOTS = [
  { x: -0.78, away: -0.30, dh: -0.18, r: 0.66 },
  { x: 0.52, away: 0.05, dh: 0.23, r: 0.33 },
  { x: 1.12, away: 0.45, dh: 0.42, r: 0.22 },
] as const;

/** A five-spoke wheel outline: a solid hub joined to five tapered arms that reach the rim at radius 1. */
function wheelOutline(): [number, number][] {
  const pts: [number, number][] = [];
  const step = TAU / ARMS;
  const hubAng = Math.asin((ARM0 + ARM1 * HUB) / HUB);
  const mid = 0.72;
  const midAng = Math.asin((ARM0 + ARM1 * mid) / mid);
  const tipAng = Math.asin(ARM0 + ARM1);
  for (let k = 0; k < ARMS; k++) {
    const a = k * step;
    const between = a - step * 0.5;
    pts.push([HUB * Math.cos(between), HUB * Math.sin(between)]);
    pts.push([HUB * Math.cos(a - hubAng), HUB * Math.sin(a - hubAng)]);
    pts.push([mid * Math.cos(a - midAng), mid * Math.sin(a - midAng)]);
    pts.push([Math.cos(a - tipAng), Math.sin(a - tipAng)]);
    pts.push([Math.cos(a), Math.sin(a)]);
    pts.push([Math.cos(a + tipAng), Math.sin(a + tipAng)]);
    pts.push([mid * Math.cos(a + midAng), mid * Math.sin(a + midAng)]);
    pts.push([HUB * Math.cos(a + hubAng), HUB * Math.sin(a + hubAng)]);
  }
  return pts;
}

/** The solid spoked wheels, all three sharing one outline: radius 1, thickness along the viewer axis. */
const WHEEL = { kind: 'extrude' as const, outline: wheelOutline(), depth: 0.34, bevel: 0.025 };
/** The overhead rail the axles hang from: a long beam along the line of the wheel centres. */
const BEAM = {
  kind: 'extrude' as const,
  outline: [[-1, -0.048], [1, -0.048], [1, 0.048], [-1, 0.048]] as [number, number][],
  depth: 0.13,
  bevel: 0.02,
};

/** A closed belt loop around two circles in the vertical plane. */
interface Loop {
  /** Planar point on the belt at s (0..1): right, height, and a 0..1 blend from the first to the second wheel. */
  at: (s: number) => [number, number, number];
}

function beltLoop(c1: { x: number; y: number; r: number }, c2: { x: number; y: number; r: number }): Loop {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy) || 1e-4;
  const phi = Math.atan2(dy, dx);
  const alpha = Math.acos(Math.min(1, Math.max(-1, (c1.r - c2.r) / d)));
  const run = Math.sqrt(Math.max(0, d * d - (c1.r - c2.r) ** 2));
  const arc1 = 2 * alpha * c1.r;
  const arc2 = 2 * alpha * c2.r;
  const total = 2 * run + arc1 + arc2 || 1e-3;
  const cp = Math.cos(phi + alpha), sp = Math.sin(phi + alpha);
  const cm = Math.cos(phi - alpha), sm = Math.sin(phi - alpha);
  const p1a: [number, number] = [c1.x + c1.r * cp, c1.y + c1.r * sp];
  const p2a: [number, number] = [c2.x + c2.r * cp, c2.y + c2.r * sp];
  const p2b: [number, number] = [c2.x + c2.r * cm, c2.y + c2.r * sm];
  const p1b: [number, number] = [c1.x + c1.r * cm, c1.y + c1.r * sm];
  return {
    at(s: number): [number, number, number] {
      let dist = (((s % 1) + 1) % 1) * total;
      if (dist <= run) {
        const t = run > 1e-6 ? dist / run : 0;
        return [p1a[0] + (p2a[0] - p1a[0]) * t, p1a[1] + (p2a[1] - p1a[1]) * t, t];
      }
      dist -= run;
      if (dist <= arc2) {
        const a = phi + alpha - dist / c2.r;
        return [c2.x + c2.r * Math.cos(a), c2.y + c2.r * Math.sin(a), 1];
      }
      dist -= arc2;
      if (dist <= run) {
        const t = run > 1e-6 ? dist / run : 0;
        return [p2b[0] + (p1b[0] - p2b[0]) * t, p2b[1] + (p1b[1] - p2b[1]) * t, 1 - t];
      }
      dist -= run;
      const a = phi - alpha - dist / c1.r;
      return [c1.x + c1.r * Math.cos(a), c1.y + c1.r * Math.sin(a), 0];
    },
  };
}

interface WheelSpot {
  x: number;
  y: number;
  away: number;
  z: number;
  r: number;
  phase: number;
  speed: number;
}

/**
 * Shared builder for the full and calm plays. Three solid spoked wheels turn on an inclined overhead beam, two
 * belts loop around them in space (with a bright link running along each belt), and an overhead lamp throws the
 * wheels' turning spoke shadows and the belt loops flat onto a lit pool on the floor (`space: 'ground'`).
 */
function paint(fx: Fx<Controls>, calm: boolean): void {
  const { turns, wheel, span, beltWidth, cast, pool, lift, sway } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const width = beltWidth * k;
  const n = Math.max(1, Math.round(turns));
  const S = span * k;
  // The lamp hangs behind and to the left: shadows slide right and toward the viewer with height.
  const sx = 0.12 * cast;
  const d = 0.32 * cast;
  const ax = Math.hypot(1, sx);
  const swayPhase = fx.rand.range(0, TAU);
  const slide = (u: number): [number, number] => {
    const w = TAU * u + swayPhase;
    const amt = sway * k * (calm ? 0.35 : 1);
    return [amt * Math.sin(w), amt * 0.4 * Math.sin(w + 0.9)];
  };
  const wheels: WheelSpot[] = SPOTS.map((spot, i) => ({
    x: spot.x * S,
    y: (lift + spot.dh) * k,
    away: spot.away * k,
    z: -spot.away * k,
    r: spot.r * wheel * k,
    phase: fx.rand.range(0, TAU),
    speed: RATIOS[i] ?? 1,
  }));
  // A spoked wheel turns clockwise seen from the front; tilt is its angle in the vertical plane.
  const angle = (w: WheelSpot, u: number): number => w.phase + (calm ? 0 : TAU * n * w.speed * u);

  // Where the lamp throws each wheel's shadow on the floor: shifted by (sx, -d) per unit of height.
  const casts = wheels.map((w) => ({ x: w.x + sx * w.y, a: w.away - d * w.y, r: w.r }));
  const minX = Math.min(...casts.map((c) => c.x - c.r * ax));
  const maxX = Math.max(...casts.map((c) => c.x + c.r * ax));
  const minA = Math.min(...casts.map((c) => c.a - c.r * d));
  const maxA = Math.max(...casts.map((c) => c.a + c.r * d));
  const poolX = (minX + maxX) / 2;
  const poolA = (minA + maxA) / 2;

  // 1. The lamp pool on the floor, with faint spoke beams turning through it under the largest wheel.
  fx.shape(lampPool, {
    name: 'pool', space: 'ground', pos: [poolX, poolA],
    size: [1.62 * pool * k, 0.66 * pool * k],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { beams: ARMS, turn: (u: number) => -angle(wheels[0]!, u) },
  });

  // 2. Each pulley's cast shadow on the floor: flat (space: 'ground'), sheared by the lamp tilt, its arms turning.
  const shadowRole = fx.recoloured('shadow') ? 'primary' : 'dark';
  wheels.forEach((w) => {
    const cx = w.x + sx * w.y;
    const ca = w.away - d * w.y;
    fx.shape(pulleyShade, {
      name: 'shadow', space: 'ground',
      pos: (u: number): [number, number] => {
        const [dx, da] = slide(u);
        return [cx + dx, ca + da];
      },
      size: [w.r * ax / FIT, w.r * d / FIT],
      color: shadowRole, glow: 0,
      p: { spokes: ARMS, spin: (u: number) => -angle(w, u), hub: HUB, arm0: ARM0, arm1: ARM1, shear: sx, ax, fit: FIT, soft: 0.5 },
    });
  });

  // Each belt loops around two wheels: radius clears the arm tips, depth twists between the wheels' planes.
  const pairs: [number, number][] = [[0, 1], [1, 2]];
  const loops = pairs.map(([i, j]) => {
    const a = wheels[i]!;
    const b = wheels[j]!;
    return {
      loop: beltLoop({ x: a.x, y: a.y, r: a.r + width * 0.08 }, { x: b.x, y: b.y, r: b.r + width * 0.08 }),
      z1: a.z,
      z2: b.z,
    };
  });

  // 3. The belt loops' cast shadows on the floor: the same loops laid flat, the lamp tilt applied to their heights.
  loops.forEach(({ loop, z1, z2 }) => {
    fx.ribbon({
      name: 'shadow', space: 'ground', segments: 16,
      path: (s: number, u: number): [number, number, number] => {
        const [x, y, b] = loop.at(s);
        const [dx, da] = slide(u);
        return [x + sx * y + dx, -(z1 + (z2 - z1) * b) - d * y + da, 0.012];
      },
      width: width * 1.08, taper: () => 1, color: shadowRole, glow: 0,
    });
  });

  // 4. The overhead beam the axles hang from, tilted along the line of the wheel centres.
  const X0 = wheels[0]!.x;
  const H0 = wheels[0]!.y;
  const slope = (wheels[2]!.y - H0) / (wheels[2]!.x - X0 || 1e-4);
  const beamX = 0.02 * S;
  fx.mesh({
    name: 'rig', geometry: BEAM, size: 1.55 * S, pos: [beamX, 0.62 * k, H0 + slope * (beamX - X0)],
    rot: 0, tilt: -Math.atan(slope), variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.06, fallback: 'none',
  });

  // 5. The three solid spoked wheels, spinning around the depth axis in space.
  wheels.forEach((w) => {
    fx.mesh({
      name: 'pulleys', geometry: WHEEL, size: w.r, pos: [w.x, w.away, w.y],
      rot: 0, tilt: (u: number) => angle(w, u), variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.68, emissive: 0.08, fallback: 'none',
    });
  });

  // 6. The belts themselves: bands looping in space between the wheel planes.
  loops.forEach(({ loop, z1, z2 }) => {
    fx.ribbon({
      name: 'belts', segments: 20,
      path: (s: number): [number, number, number] => {
        const [x, y, b] = loop.at(s);
        return [x, y, z1 + (z2 - z1) * b];
      },
      width, taper: () => 1, color: ['primary', 'secondary', 'primary'], glow: 0.15,
    });
  });

  // 7. A bright belt link riding each loop, showing the belt running.
  loops.forEach(({ loop, z1, z2 }) => {
    const phase = fx.rand.range(0, 1);
    const lap = (u: number): number => (calm ? phase : phase + n * u);
    fx.ribbon({
      name: 'belts', segments: 8,
      path: (s: number, u: number): [number, number, number] => {
        const [x, y, b] = loop.at(lap(u) + (s - 0.5) * 0.09);
        return [x, y, z1 + (z2 - z1) * b + 0.03];
      },
      width: width * 1.35, taper: (s: number) => Math.sin(Math.PI * s) ** 0.6,
      color: ['accent', 'core', 'accent'], glow: 0.2,
    });
  });

  fx.sound('hum', { loop: true, volume: 0.16, pitch: 0.72 });
}

export default defineEffect({
  id: 'shadow.overhead-pulley-belts',
  title: 'Overhead pulley belts casting shadows',
  category: 'shadow',
  use: 'Hang over a lit floor to show a belt-drive rig turning overhead while its spoked pulleys and belts sweep their shadows across the floor.',
  find: {
    en: ['overhead pulley belts casting shadows', 'overhead belt drive shadow', 'pulley wheel shadow on floor', 'turning pulley cast shadows', 'hanging belt drive shadows', 'machinery pulley shadow'],
    zh: ['头顶滑轮皮带投影', '滑轮组影子', '皮带轮影子', '过顶滑轮投影', '机械皮带影子', '悬挂滑轮阴影'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: 0.35,
  extent: 2.19,
  extentMax: 2.85,
  center: [0.17, 0.76],
  kind: 'shadow',
  objects: ['pulleys', 'belts', 'rig'],
  params: {
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns the largest wheel makes each loop; the smaller wheels turn faster on the same belt speed.' },
    wheel: { default: 1, min: 0.8, max: 1.15, about: 'Radius of the pulleys, scaling all three wheels together.' },
    span: { default: 1, min: 0.82, max: 1.15, about: 'Spread of the wheels along the overhead beam.' },
    beltWidth: { default: 0.16, min: 0.08, max: 0.22, about: 'Width of the belt bands and their floor shadows.' },
    cast: { default: 1, min: 0.7, max: 1.35, about: 'How far the lamp tilts, sliding and squashing the shadows on the floor.' },
    pool: { default: 1, min: 0.8, max: 1.2, about: 'Size of the lamp pool on the floor.' },
    lift: { default: 2.2, min: 1.85, max: 2.6, about: 'Height of the overhead rig above the floor.' },
    sway: { default: 0.06, min: 0.02, max: 0.12, about: 'Sideways swing of the lamp sliding the shadows, in units.' },
  },
  variants: {
    quick: {
      about: 'A brisk run of small, narrow pulleys with quickly turning spoke shadows.',
      speed: 1.15,
      params: { turns: 2, wheel: 0.86, beltWidth: 0.12, cast: 0.85, pool: 0.9 },
    },
    heavy: {
      about: 'Broad slow wheels with wide belts throw long dark shadows across a deep lamp pool.',
      speed: 0.85,
      params: { wheel: 1.15, beltWidth: 0.21, cast: 1.3, pool: 1.18, lift: 2.45, sway: 0.1 },
    },
    quiet: {
      about: 'A tight soft pool and a gentle sway under nearly still, closely spaced wheels for a calm scene.',
      params: { cast: 0.72, pool: 1.15, sway: 0.025, beltWidth: 0.18, span: 0.86 },
    },
    warm: {
      about: 'A warm amber lamp deepens the pool and stretches the shadows over a bright floor.',
      colors: ['#ffb04a', '#7c3a1e', '#ffe7a8', '#fff8e6'],
      params: { cast: 1.18, pool: 1.1, lift: 2.38, beltWidth: 0.18 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
