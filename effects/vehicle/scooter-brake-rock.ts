// A motor scooter pitches forward on its front tire under a hard brake and rocks back on its suspension to rest:
// the front fork compresses, the tail lamp flares, the scrubbing front tire lays a dark scrub mark and kicks dust
// and road chips, and a tracing arc follows the rear wheel's swing before everything settles.
import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { roadSkid, scooterBody } from '../../shapes/scooter-brake-rock.ts';

type Params = 'size' | 'pitch' | 'rockBack' | 'rockRate' | 'damping' | 'dive' | 'skid' | 'dust' | 'gravel';

const U0 = 1.55; // game units per design unit of the scooter shape at size 1
const T0 = 0.17; // seconds for the brake dive to bottom out
const WHEELBASE = 0.76; // front-to-rear contact distance in the scooter shape's design units
// The scooter quad covers the body box: centre and half-size in design units, with a margin inside the quad's edges.
const CX = -0.34;
const CY = 0.475;
const QW = 0.78;
const QH = 0.56;
const ARC_R = 1.0; // radius of the rear wheel's swing tracer in design units, hugging the tire's outer edge
const SKID_EDGE = 0.86; // uv.x of the front tire contact and far end inside the road mark's quad

/** One builder for both versions: `calm` keeps the dive and the rock back, gentler and slower, with fewer wobbles. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { size, pitch, rockBack, rockRate, damping, dive, skid, dust, gravel } = fx.p;
  const D = fx.duration;
  const U = U0 * size;
  const k = Math.sqrt(fx.intensity);
  const amp = pitch * (calm ? 0.45 : 1) * (1 + fx.rand.range(-0.05, 0.05));
  const rate = rockRate * (calm ? 0.8 : 1);
  const w = Math.PI * 2 * rate;
  const dec = damping * (calm ? 1.25 : 1);
  // The damper's own first overshoot ratio: rockBack scales the backward swing to the share the game asked for.
  const r1 = Math.max(0.05, Math.exp(-dec / (2 * rate)));
  const rb = calm ? Math.min(rockBack, 0.3) : rockBack;
  const backGain = rb / r1;

  // Settle the angle to exactly zero before the scooter leaves, so nothing lingers.
  const settle = (t: number): number => 1 - ease.smooth(clamp01((t - (D - 0.46)) / 0.30));
  // Pitch angle in radians; negative means the nose is down (pitched forward under braking).
  const theta = (t: number): number => {
    if (t <= 0) return 0;
    if (t < T0) return -amp * ease.outCubic(t / T0);
    const s = t - T0;
    const c = Math.cos(w * s);
    const g = 1 + (backGain - 1) * ease.smooth(clamp01(-c / 0.4));
    return -amp * Math.exp(-dec * s) * c * g * settle(t);
  };
  // Grow in over the first blink, shrink away over the last quarter second.
  const show = (t: number): number =>
    ease.outCubic(clamp01(t / 0.10)) * (1 - ease.inCubic(clamp01((t - (D - 0.34)) / 0.28)));
  // While it rocks back past level the scooter pivots on its rear tire, lifting the front contact clear of the road.
  const lift = (t: number): number => U * WHEELBASE * Math.max(0, Math.sin(theta(t)));
  // Fork compression swells during the dive and returns as the nose comes back up.
  const diveAmt = clamp01(dive) * (calm ? 0.55 : 1);
  const comp = (t: number): number => {
    if (t < T0) return ease.outCubic(t / T0);
    const s = t - T0;
    return Math.max(0, Math.exp(-dec * s) * Math.cos(w * s));
  };
  // The brake lamp lights as the brake bites and goes out once the scooter has mostly settled.
  const lamp = (t: number): number => clamp01(t / 0.05) * (1 - ease.smooth(clamp01((t - 0.78) / 0.30)));

  // ---- 1. Road marks: contact shadow under the scooter and the scrub trail behind the front tire (ground plane).
  // The quad runs from the tire contact back quadLen, its content kept inside 86% of the quad.
  const trailLen = 0.9 * skid * U;
  const quadLen = Math.max(1.07 * U, 1.05 * trailLen);
  const fit = U / quadLen;
  const reach = trailLen / quadLen;
  const laid = (t: number): number => ease.outCubic(clamp01(t / 0.42));
  fx.shape(roadSkid, {
    name: 'skid', space: 'ground', dur: D,
    pos: [-quadLen * 0.5, 0],
    size: [quadLen / (2 * SKID_EDGE), (0.26 * U) / SKID_EDGE],
    color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.12,
    alpha: (u) => 1 - ease.inCubic(clamp01((u * D - (D - 0.34)) / 0.26)),
    p: { grow: (u) => laid(u * D), fit, reach },
  });

  // ---- 2. Swing tracer: the arc the rear tire lifts through around the front contact during the dive.
  const sweepDur = Math.min(0.8, D * 0.4);
  const swingMax = Math.max(0.14, amp);
  const arcR = ARC_R * U;
  const sweepAt = (u: number): number => ease.outCubic(clamp01((u * sweepDur) / T0));
  const arcPoint = (s: number, a: number): [number, number] => [-Math.cos(a) * arcR, Math.sin(a) * arcR];
  fx.ribbon({
    name: 'swing', at: 0, dur: sweepDur, segments: 18,
    path: (s, u) => arcPoint(s, swingMax * sweepAt(u) * s),
    head: 1, tail: 0,
    width: (u) => 0.10 * U * ease.outCubic(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - 0.42) / 0.40))),
    taper: (s) => 0.35 + 0.65 * s,
    color: ['core', 'accent'], alpha: 1, glow: 0.35,
  });

  // ---- 3. Skid dust: puffs kicked back and up from the scrubbing front tire, with depth from3d for 3D hosts.
  fx.sprites({
    name: 'dust', sprite: 'puff', at: 0.01, emit: 0.28,
    count: Math.max(1, Math.round(dust * fx.intensity)),
    from: { shape: 'disc', r: 0.09 * size, at: [0.0, 0.05 * size] },
    flight: { from3d: { shape: 'sphere', at: [0.0, 0.05 * size, 0.0], r: 0.09 * size }, tilt: 0.4, dragZ: 2.2 },
    dir: Math.PI, spread: 0.62,
    speed: [1.0 * k * size, 3.0 * k * size], drag: 1.9, gravity: -0.55,
    life: [0.34, 0.64],
    size: [0.11 * k * size, 0.24 * k * size],
    sizeOver: keys([0, 0.32], [0.22, 1], [0.70, 1.14], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.55, 0.72], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.2,
  });

  // ---- 4. The scooter itself, pivoting about its front tire contact and lifting on the rear tire as it rocks back.
  fx.shape(scooterBody, {
    name: 'scooter', dur: D,
    pos: (u) => {
      const t = u * D;
      const a = theta(t);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      return [U * (CX * ca - CY * sa), lift(t) + U * (CX * sa + CY * ca)];
    },
    size: [(u) => QW * U * show(u * D), (u) => QH * U * show(u * D)],
    rot: (u) => theta(u * D),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.06,
    p: {
      spin: (u) => (calm ? 1.7 : 6.2) * (1 - Math.exp(-(u * D) * 5.0)),
      dive: (u) => diveAmt * comp(u * D),
      lamp: (u) => lamp(u * D),
    },
  });

  // ---- 5. Road chips: faceted stones flicked out under the front tire, hopping and landing on the ground plane.
  fx.mesh({
    name: 'gravel', geometry: 'chunks', at: 0.04, dur: 0.55,
    count: Math.max(1, Math.round(gravel * fx.intensity)),
    pos: [0.0, 0.0, 0.035 * U], radius: 0.055 * size,
    size: (u) => 0.085 * k * size * (1 - u * u * 0.92),
    speed: 1.1 * k * size, lift: 2.35 * k * size, gravity: 8.6, spin: 9,
    variation: 0.45, color: 'primary', color2: 'secondary', color3: 'core', rim: 0.45, emissive: 0.05,
    fallback: {
      shape: disc,
      spec: {
        size: (u) => 0.09 * k * size * (1 - u), color: 'primary', color2: 'secondary',
        alpha: (u) => 1 - u * u, p: { radius: 0.9, hole: -0.1, bloom: 0 },
      },
    },
  });

  fx.feel({ at: T0, shake: 0.06 });
  fx.sound('hiss', { at: 0.01, volume: 0.42, pitch: 1.15 });
  fx.sound('click', { at: T0, volume: 0.34, pitch: 0.74 });
  fx.sound('tick', { at: T0 + Math.PI / w, volume: 0.22, pitch: 0.92 });
}

export default defineEffect({
  id: 'vehicle.scooter-brake-rock',
  title: 'Scooter rocks after braking',
  category: 'vehicle',
  use: 'Place at road level under a scooter when it brakes hard, pitches forward on its front tire and rocks back to rest.',
  find: {
    en: [
      'scooter rocks after braking',
      'scooter pitches forward braking',
      'moped nose dive stop',
      'scooter brake rock back',
      'motor scooter suspension dive settle',
    ],
    zh: ['踏板车刹车前倾回晃', '摩托车急刹点头回弹', '电动车刹车摇晃回正', '踏板车刹车前后晃动'],
  },
  events: ['dash', 'land'],
  timing: 'once',
  duration: 2.2,
  extent: 1.38, extentMax: 2.0, center: [-0.48, 0.78],
  kind: 'jolt', objects: ['scooter'],
  params: {
    size: { default: 1, min: 0.72, max: 1.32, about: 'Overall scale of the scooter, its skid mark and its spray.' },
    pitch: { default: 0.38, min: 0.18, max: 0.52, about: 'Peak forward pitch of the scooter under braking in radians.' },
    rockBack: { default: 0.58, min: 0.18, max: 0.75, about: 'How far the scooter rocks back past level, as a share of its dive.' },
    rockRate: { default: 1.4, min: 1.0, max: 2.6, about: 'Rocking swings per second once it rebounds.' },
    damping: { default: 1.7, min: 1.2, max: 4.5, about: 'How quickly the rocking dies down to rest.' },
    dive: { default: 0.55, min: 0.15, max: 1, about: 'How far the front fork compresses as the nose dips.' },
    skid: { default: 0.85, min: 0.35, max: 1.4, about: 'Length of the dark rubber scrub trail left behind the front tire.' },
    dust: { default: 20, min: 6, max: 30, about: 'Number of dust puffs kicked up by the scrubbing front tire.' },
    gravel: { default: 14, min: 4, max: 22, about: 'Number of road chips flicked out under the front tire.' },
  },
  variants: {
    hardBrake: {
      about: 'A steep dive with a fast sharp rock and a wide spray of dust and gravel.',
      colors: ['#ff6a3d', '#3b2430', '#ffd25a'], speed: 1.08,
      params: { size: 1.05, pitch: 0.49, rockBack: 0.72, rockRate: 2.2, damping: 2.0, dive: 0.95, dust: 29, gravel: 21, skid: 1.25 },
    },
    wetSkid: {
      about: 'A long dark smear on a rain-slick road while the scooter rocks back slowly.',
      colors: ['#39c9e6', '#163a55', '#d9fbff'], speed: 0.9,
      params: { pitch: 0.3, rockBack: 0.55, rockRate: 1.05, damping: 1.4, dive: 0.35, skid: 1.38, dust: 8, gravel: 4 },
    },
    mini: {
      about: 'A small light scooter dips briefly and settles in a hurry.',
      speed: 1.15,
      params: { size: 0.72, pitch: 0.22, rockBack: 0.26, rockRate: 2.5, damping: 3.9, dive: 0.2, skid: 0.42, dust: 7, gravel: 5 },
    },
    cargo: {
      about: 'A heavy delivery scooter pitches deep and rocks back on a slow soft spring with a lot of grit.',
      colors: ['#57d07a', '#1d3c2c', '#f2ffd0'], speed: 0.85,
      params: { size: 1.24, pitch: 0.44, rockBack: 0.6, rockRate: 1.05, damping: 1.3, dive: 0.82, dust: 28, gravel: 19, skid: 1.05 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
