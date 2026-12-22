import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Role } from '../../core/types.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { glintStar } from '../../shapes/glint.ts';

// Solid tuning fork, cut from a flat profile and stood upright on the floor at the origin.
const BODY = 1.9;   // local height of the authored outline
const HEEL = 0.98;  // height of the centre of the U bend
const OUTER = 0.44; // outer edge of each tine
const INNER = 0.29; // inner edge of each tine
const TOP = 1.9;    // top of the tines
const STEPS = 27;   // contour samples; every piece boundary falls on a whole step
const DUR = 1.7;    // whole effect
const RING = 1.45;  // how long the tines keep ringing

function prongOutline(): [number, number][] {
  const pts: [number, number][] = [[OUTER, TOP], [OUTER, HEEL]];
  const outerArc = 10;
  for (let i = 1; i <= outerArc; i += 1) {
    const a = -Math.PI * (i / outerArc);
    pts.push([OUTER * Math.cos(a), HEEL + OUTER * Math.sin(a)]);
  }
  pts.push([-OUTER, TOP], [-INNER, TOP], [-INNER, HEEL]);
  const innerArc = 8;
  for (let i = 1; i <= innerArc; i += 1) {
    const a = Math.PI + Math.PI * (i / innerArc);
    pts.push([INNER * Math.cos(a), HEEL + INNER * Math.sin(a)]);
  }
  pts.push([INNER, TOP]);
  return pts;
}

const PRONG_SOLID = { kind: 'extrude' as const, outline: prongOutline(), depth: 0.17, bevel: 0.018 };

const STEM_PROFILE: readonly (readonly [number, number])[] = [
  [0.03, 0], [0.078, 0.016], [0.108, 0.055], [0.118, 0.105], [0.102, 0.165], [0.074, 0.235], [0.064, 0.31], [0.064, 0.68],
];

function stemOutline(): [number, number][] {
  const pts: [number, number][] = [];
  for (const [w, y] of STEM_PROFILE) pts.push([w, y]);
  for (let i = STEM_PROFILE.length - 1; i >= 0; i -= 1) {
    const p = STEM_PROFILE[i]!;
    pts.push([-p[0], p[1]]);
  }
  return pts;
}

const STEM_SOLID = { kind: 'extrude' as const, outline: stemOutline(), depth: 0.14, bevel: 0.014 };

// Closed outline of the U-shaped prongs at one instant: both tines flex by D at their tips,
// positive opening the gap, negative closing it. The heel stays rigid.
function contour(s: number, D: number): [number, number] {
  const E = Math.max(-INNER + 0.03, Math.min(INNER - 0.03, D));
  const t = clamp01(s) * STEPS;
  if (t < 5) {
    const h = t / 5;
    return [OUTER + E * h * h, HEEL + (TOP - HEEL) * h];
  }
  if (t < 6) return [OUTER + (INNER - OUTER) * (t - 5) + E, TOP];
  if (t < 10) {
    const h = 1 - (t - 6) / 4;
    return [INNER + E * h * h, HEEL + (TOP - HEEL) * h];
  }
  if (t < 13) {
    const a = -Math.PI * ((t - 10) / 3);
    return [INNER * Math.cos(a), HEEL + INNER * Math.sin(a)];
  }
  if (t < 17) {
    const h = (t - 13) / 4;
    return [-(INNER + E * h * h), HEEL + (TOP - HEEL) * h];
  }
  if (t < 18) return [-((INNER + (OUTER - INNER) * (t - 17)) + E), TOP];
  if (t < 23) {
    const h = 1 - (t - 18) / 5;
    return [-(OUTER + E * h * h), HEEL + (TOP - HEEL) * h];
  }
  const a = Math.PI + Math.PI * ((t - 23) / 4);
  return [OUTER * Math.cos(a), HEEL + OUTER * Math.sin(a)];
}

type Knob = 'height' | 'amplitude' | 'copies' | 'frequency' | 'lag' | 'fan' | 'sparks' | 'sparkSpeed' | 'ripple';

export default defineEffect({
  id: 'tech.vibrating-fork-ghosts',
  title: 'Vibrating fork ghost edges',
  category: 'tech',
  use: 'Place at the foot of a struck tuning fork to show its tines ringing with fanned ghost outlines, tip glints, sparks and a resonance ripple on the floor.',
  find: {
    en: ['vibrating tuning fork ghost edges', 'ringing tuning fork afterimage', 'quivering fork tine ghosts', 'fork resonance outline echoes', 'struck tuning fork echoes'],
    zh: ['振动音叉残影边缘', '音叉叉齿重影', '敲击音叉余振', '共振音叉轮廓残像'],
  },
  events: ['charge.release'],
  elemental: true,
  timing: 'once',
  duration: DUR,
  extent: 1.75,
  extentMax: 2.5,
  center: [0, 0.7],
  kind: 'echo',
  objects: ['fork'],
  params: {
    height: { default: 1.9, min: 1.45, max: 2.35, about: 'Height of the solid tuning fork standing on the floor, in units.' },
    amplitude: { default: 0.2, min: 0.09, max: 0.24, about: 'Sideways swing of the furthest tine ghost at full resonance, in units.' },
    copies: { default: 4, min: 2, max: 6, about: 'Number of ghost outline copies drawn for the vibrating tines.' },
    frequency: { default: 8.5, min: 4.5, max: 13, about: 'Vibration cycles per second while the tines ring.' },
    lag: { default: 1.2, min: 0.35, max: 2.2, about: 'Phase delay in radians between one ghost outline and the next.' },
    fan: { default: 0.62, min: 0.2, max: 1.2, about: 'How far the ghost outlines fan around the upright stem, in radians.' },
    sparks: { default: 44, min: 12, max: 72, about: 'Number of sparks each tine sheds while it rings.' },
    sparkSpeed: { default: 2.8, min: 1.2, max: 4.2, about: 'Fastest spark launch speed in units per second.' },
    ripple: { default: 1.15, min: 0.6, max: 1.75, about: 'Radius of the resonance ripple spreading on the floor.' },
  },
  variants: {
    glass: {
      about: 'A pale glassy fork with wide bright ghost outlines and only a few sparks.',
      colors: ['#8fe9ff', '#2b5f9e', '#e8fdff', '#ffffff'],
      params: { copies: 5, amplitude: 0.19, fan: 0.82, sparks: 22 },
    },
    overload: {
      about: 'A heavy vivid fork that quakes hard and showers sparks, its ghosts fanned deep.',
      colors: ['#ff8a3c', '#9c3520', '#ffd84a', '#fff6d0'],
      params: { amplitude: 0.21, copies: 6, fan: 1.15, sparks: 72, sparkSpeed: 4.0, frequency: 12.5, lag: 0.6, ripple: 1.6 },
      speed: 0.9,
    },
    pocket: {
      about: 'A small slow test fork for a handheld instrument, with a short quiet ring.',
      colors: ['#c39bff', '#5b3aa8', '#ff9fe0', '#f6ecff'],
      scale: 0.8,
      params: { height: 1.5, amplitude: 0.09, copies: 2, frequency: 5.2, lag: 1.4, fan: 0.32, sparks: 14, sparkSpeed: 1.5, ripple: 0.7 },
    },
    echoesOnly: {
      about: 'Only the ghost outlines, glints, sparks and floor ripple remain, for placing over a game\'s own fork.',
      parts: { fork: { off: true } },
      params: { copies: 5, fan: 0.85, ripple: 1.3 },
    },
  },
  build(fx) {
    const { height, amplitude, copies, frequency, lag, fan, sparks, sparkSpeed, ripple } = fx.p as Record<Knob, number>;
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const k = Math.sqrt(fx.intensity);
    const sH = height / BODY;
    const phase = fx.rand.angle();
    const lean = fx.rand.range(-0.04, 0.04);
    const swingK = amplitude * (calm ? 0.32 : 1);
    const hz = frequency * (calm ? 0.5 : 1);
    const mid = (INNER + OUTER) / 2;
    const tipY = TOP * sH;
    // Resonance envelope over the ringing time: quick attack, then a decay to rest.
    const active = (u: number) => clamp01(u / 0.035) * (1 - u) ** 1.1;
    // A band that opens and closes to zero width instead of fading, so flat themes leave no ghost.
    const band = (u: number) => clamp01(Math.min(u / 0.045, (1 - u) / 0.22));
    const liveSwing = (u: number, weight: number) => swingK * active(u) * weight * Math.sin(phase + TAU * hz * u * RING);

    // ---- Solid fork: two extruded profiles standing on the floor, quivering a little as it rings.
    const erode = (u: number) => ease.inCubic(clamp01((u - 0.74) / 0.22));
    const quake = (u: number) => clamp01(1 - u / 0.78);
    const forkTilt = (u: number) => (calm ? 0.006 : 0.024) * quake(u) * Math.sin(phase + TAU * hz * u * DUR);
    const forkRot = (u: number) => lean + (calm ? 0.02 : 0.085) * quake(u) * Math.sin(phase + TAU * hz * u * DUR + 0.9);
    fx.mesh({
      name: 'fork', at: 0, dur: DUR, geometry: PRONG_SOLID, size: sH, pos: [0, 0, 0], rot: forkRot, tilt: forkTilt, erode,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.22, fallback: 'none',
    });
    fx.mesh({
      name: 'fork', at: 0, dur: DUR, geometry: STEM_SOLID, size: sH, pos: [0, 0, 0], rot: forkRot, tilt: forkTilt, erode,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.42, emissive: 0.15, fallback: 'none',
    });

    // ---- Ghost outlines of the ringing tines, fanning around the upright stem into depth.
    const n = Math.max(2, Math.min(6, Math.round(copies * Math.sqrt(fx.intensity))));
    const zLive = 0.095;
    const heft = (0.4 + 0.6 / n);
    for (let g = 0; g < n; g += 1) {
      const frac = n > 1 ? g / (n - 1) : 0;
      const weight = 0.4 + 0.6 * ((g + 1) / n);
      const ang = fan * frac;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const z0 = zLive - fan * 0.6 * frac;
      const wg = (g === 0 ? 0.078 : 0.064 * Math.pow(0.9, g)) * (0.65 + 0.35 * k);
      const dg = (u: number) => swingK * active(u) * weight * Math.sin(phase + TAU * hz * u * RING - g * lag);
      const paint: readonly Role[] = g === 0
        ? ['accent', 'core', 'accent', 'primary', 'core', 'accent', 'primary']
        : g % 2 === 1
          ? ['primary', 'accent', 'primary', 'secondary', 'accent', 'primary', 'secondary']
          : ['secondary', 'accent', 'secondary', 'primary', 'accent', 'secondary', 'primary'];
      fx.ribbon({
        name: 'ghosts', at: 0, dur: RING, segments: STEPS, taper: () => 1,
        path: (s, u) => {
          const [x, y] = contour(s, dg(u) / sH);
          const wx = x * sH;
          return [wx * ca, y * sH, wx * sa + z0];
        },
        width: (u: number) => wg * band(u), color: paint, glow: g === 0 ? (flat ? 0 : 0.8) : Math.max(0.4, 0.66 - 0.05 * g),
      });
    }

    // ---- Specular glints riding the two vibrating tips.
    for (const side of [-1, 1]) {
      const twinkle = phase + (side > 0 ? 0.4 : 1.9);
      const tiltAngle = side > 0 ? 0.35 : -0.4;
      const base = 0.56 * k * (0.82 + 0.18 * sH);
      fx.shape(glintStar, {
        name: 'glints', at: 0.02, dur: RING,
        pos: (u: number) => [side * (mid * sH + liveSwing(u, heft)), tipY, 0.115],
        size: (u: number) => base * clamp01(Math.min(u / 0.08, (1 - u) / 0.24)) * (0.55 + 0.45 * Math.abs(Math.sin(twinkle + TAU * hz * 0.5 * u * RING))),
        rot: (u: number) => tiltAngle + 0.18 * Math.sin(phase + TAU * hz * u * RING),
        color: 'core', color2: 'accent', color3: 'primary', glow: flat ? 0 : 0.7,
        p: { rays: 4, reach: 0.64, width: flat ? 0.18 : 0.095, hub: 0.12, pinch: flat ? 0.48 : 0.74, bloom: flat ? 0 : 0.45 },
      });
    }

    // ---- Loose sparks shaken off both tips and thrown into the air.
    const sparkCount = Math.max(1, Math.round(sparks * fx.intensity));
    const throwK = 0.8 + 0.2 * k;
    for (const side of [-1, 1]) {
      fx.field({
        name: 'sparks', at: 0.03, count: sparkCount, emit: RING * 0.82, life: [0.14, 0.34], sprite: 'spark',
        from3d: { shape: 'box', at: [side * mid * sH, tipY, 0], w: (OUTER - INNER) * sH + 2 * amplitude, h: 0.07, d: 0.18 },
        dir: Math.PI / 2 - side * 0.62, spread: 1.95,
        tilt: side * 0.26, gravityZ: -2.4, dragZ: 2.4,
        speed: [0.42 * sparkSpeed * throwK, sparkSpeed * throwK],
        gravity: calm ? 3.2 : 4.6, drag: 2.4,
        size: [0.04 * k, 0.074 * k], sizeOver: (u: number) => 1 - u * u,
        aspect: [1.6, 3.0], rot: 'velocity',
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.86,
      });
    }

    // ---- Resonance ripples spreading across the floor from the foot of the fork.
    fx.shape(ring, {
      name: 'resonance', space: 'ground', at: 0.03, dur: RING, pos: [0, 0],
      size: (u: number) => ripple * k * (0.62 + 0.38 * ease.outCubic(u)),
      color: 'primary', color2: 'accent', glow: 0.72,
      p: { radius: (u: number) => 0.08 + 0.7 * ease.outCubic(u), width: (u: number) => 0.12 * band(u) * (0.6 + 0.4 * (1 - u)), bloom: 0.65 },
    });
    fx.shape(ring, {
      name: 'resonance', space: 'ground', at: 0.26, dur: RING * 0.86, pos: [0, 0],
      size: (u: number) => ripple * k * 0.72 * (0.55 + 0.45 * ease.outCubic(u)),
      color: 'secondary', color2: 'primary', glow: 0.5,
      p: { radius: (u: number) => 0.1 + 0.64 * ease.outCubic(u), width: (u: number) => 0.09 * band(u) * (0.5 + 0.5 * (1 - u)), bloom: 0.55 },
    });

    // ---- Quick strike flash at the waist of the fork.
    fx.shape(burst, {
      name: 'flash', at: 0, dur: 0.18, pos: [0, HEEL * sH, 0.11],
      size: (u: number) => 0.5 * k * Math.sin(Math.PI * clamp01(u)) ** 0.7,
      rot: (u: number) => phase + 0.6 * u,
      color: 'accent', color2: 'core', glow: 0.85,
      p: { spikes: 7, sharp: 2.4, inner: 0.22, jitter: 0.45 },
    });

    fx.sound('chime', { at: 0.02, volume: 0.42, pitch: 1.05 });
    fx.sound('sparkle', { at: RING * 0.45, volume: 0.2, pitch: 1.25 });
  },
});
