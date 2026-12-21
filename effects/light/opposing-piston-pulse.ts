import { clamp01, defineEffect, ease, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { burst, disc } from '../../shapes/basic.ts';
import { lightPulse, piston, shockRing } from '../../shapes/opposing-piston-pulse.ts';

type P =
  | 'gap'
  | 'barrel'
  | 'bore'
  | 'jolt'
  | 'bounces'
  | 'pulseLength'
  | 'pulseThick'
  | 'sparks'
  | 'flare';

const DURATION = 2.6;
const SPAN = 2.48;

/** Shared builder for the full and reduced-motion versions; `calm` keeps the pulse still in the gap. */
function scene(calm: boolean) {
  return function build(fx: Fx): void {
    const { gap, barrel, bore, jolt, bounces, pulseLength, pulseThick, sparks, flare } =
      fx.p as Record<P, number>;
    const n = Math.max(2, Math.round(bounces));
    const span = SPAN;

    // Seeded variation: a small lateral drift, a timing offset and a star turn reach every frame.
    const drift = fx.rand.range(-0.055, 0.055);
    const shift = fx.rand.range(-0.04, 0.04);
    const starTurn = fx.rand.range(-0.3, 0.3);

    // Lift the piston axis above the 3D floor (y = 0) so both cylinders and shock rings clear the ground.
    const yAxis = bore + 0.34;
    // Piston geometry: the shape's quad height follows the head half-height (0.84 in shape units).
    const H = bore / 0.84;
    const A = barrel / (2 * H) + 0.12;
    const halfLen = A * H;
    const faceOff = (A - 0.14) * H;
    const bodyLen = Math.max(0.45 * H, barrel);
    const headLen = Math.min(1.15 * H, Math.max(0.36 * H, 0.34 * bodyLen));
    const headStart = Math.max(0.45 * H, bodyLen - headLen);
    const collarZ = Math.max(0.26 * H, headStart - 0.21 * H);
    const grooveZ = Math.max(0.18 * H, collarZ - 0.23 * H);
    const pistonLathe = {
      kind: 'lathe' as const,
      segments: 14,
      profile: [
        [0, 0],
        [0.66 * H, 0],
        [0.66 * H, Math.min(0.16 * H, grooveZ * 0.8)],
        [0.48 * H, Math.min(0.18 * H, grooveZ * 0.9)],
        [0.48 * H, grooveZ],
        [0.42 * H, grooveZ + 0.015 * H],
        [0.48 * H, Math.min(collarZ - 0.09 * H, grooveZ + 0.05 * H)],
        [0.68 * H, collarZ - 0.07 * H],
        [0.68 * H, collarZ + 0.07 * H],
        [0.48 * H, Math.min(headStart - 0.02 * H, collarZ + 0.09 * H)],
        [0.48 * H, headStart],
        [0.84 * H, headStart + 0.04 * H],
        [0.84 * H, Math.max(headStart + 0.08 * H, bodyLen - 0.04 * H)],
        [0.72 * H, bodyLen],
        [0, bodyLen],
      ] as const,
    };

    // Pulse geometry: keep the capsule inside the gap at any mix of gap and pulse size.
    const L = Math.min(pulseLength, gap * 0.42);
    const Tp = Math.min(pulseThick, gap * 0.26, bore * 0.95);
    const reach = Math.max(0.05, gap / 2 - L);
    const pulseHalfW = L + 1.9 * Tp;
    const pulseHalfH = 3.0 * Tp;
    const pLen = L / pulseHalfH;
    const pThick = 1 / 3;

    // Timeline: the pulse leaves the centre, rebounds off alternating faces, then returns to the centre.
    const tStart = 0.14;
    const tFirst = 0.46;
    const tLast = 1.98;
    const step = (tLast - tFirst) / (n - 1);
    const hits = Array.from({ length: n }, (_, i) => ({
      t: tFirst + shift + i * step,
      side: i % 2 === 0 ? -1 : 1,
    }));
    const lastHit = hits[hits.length - 1]!;
    const returnDur = Math.min(0.30, Math.max(0.16, step * 0.42));
    const trailSpan = Math.min(0.24, Math.max(0.10, step * 0.45));

    const glide = ease.inOut;
    function pulseXAt(t: number): number {
      if (t <= tStart) return 0;
      const first = hits[0]!;
      if (t <= first.t) return -reach * glide(clamp01((t - tStart) / Math.max(0.01, first.t - tStart)));
      for (let i = 0; i < hits.length - 1; i += 1) {
        const a = hits[i]!;
        const b = hits[i + 1]!;
        if (t <= b.t) {
          const q = glide(clamp01((t - a.t) / Math.max(0.01, b.t - a.t)));
          return lerp(a.side * reach, b.side * reach, q);
        }
      }
      if (t <= lastHit.t + returnDur) {
        return lastHit.side * reach * (1 - ease.outCubic(clamp01((t - lastHit.t) / returnDur)));
      }
      return 0;
    }

    // How hard a piston face was just struck: rises fast, peaks, then decays back to rest.
    function kickAt(side: number, t: number): number {
      let k = 0;
      for (const h of hits) {
        if (h.side === side && t > h.t && t - h.t <= 0.30) {
          const dt = t - h.t;
          const kk = dt <= 0.05 ? dt / 0.05 : Math.pow(Math.max(0, 1 - (dt - 0.05) / 0.25), 2);
          if (kk > k) k = kk;
        }
      }
      return k;
    }

    const env = keys([0, 0], [0.06, 1], [0.88, 1], [1, 0]);
    const calmBreath = (u: number): number => 0.5 - 0.5 * Math.cos(TAU * 2 * u);
    const kickCurve = (side: number) => (u: number): number => (calm ? 0 : kickAt(side, u * span));
    const heatCurve = (side: number) => (u: number): number =>
      calm ? clamp01(0.32 + 0.3 * calmBreath(u)) : clamp01(0.22 + 0.78 * kickAt(side, u * span));
    const glowCurve = (side: number) => (u: number): number =>
      calm ? 0.55 + 0.45 * calmBreath(u) : 0.34 + 0.66 * kickAt(side, u * span);

    const flat = fx.look.solid > 0;
    const meshSize = flat ? (u: number): number => (env(u) < 0.22 ? 0 : env(u)) : 1;
    // ---- Piston pair (the object): two solid turned cylinders facing each other across the gap.
    for (const side of [-1, 1] as const) {
      const kick = kickCurve(side);
      fx.mesh({
        name: 'pistons', dur: span,
        geometry: pistonLathe,
        pos: [side * (gap / 2 + bodyLen), 0, yAxis],
        size: meshSize,
        // Use opposite tilts (not rot) so both 3D cylinders and 2D silhouettes point inward toward the gap.
        tilt: side < 0 ? Math.PI / 2 : -Math.PI / 2,
        rot: 0,
        variation: 0,
        color: 'secondary', color2: 'primary', color3: 'accent',
        alpha: flat ? 1 : env, rim: 0.68, emissive: 0.2,
        fallback: {
          shape: piston,
          spec: {
            name: 'pistons', dur: span,
            pos: (u): Vec2 => [side * (gap / 2 + faceOff - jolt * kick(u)), yAxis],
            size: [halfLen, H],
            color: 'secondary', color2: 'primary', color3: 'accent',
            alpha: env, glow: 0.12,
            p: { mirror: side > 0 ? 1 : 0, heat: heatCurve(side) },
          },
        },
      });
    }

    // ---- The light pulse: a hot capsule travelling between the faces.
    const breath = calm ? (u: number): number => 0.82 + 0.3 * calmBreath(u) : (): number => 1;
    fx.shape(lightPulse, {
      name: 'pulse', dur: span,
      pos: (u): Vec3 => (calm ? [0, yAxis + drift * 0.5, 0] : [pulseXAt(u * span), yAxis + drift, 0]),
      size: [(u): number => pulseHalfW * breath(u), (u): number => pulseHalfH * breath(u)],
      color: 'core', color2: 'primary', color3: 'accent',
      alpha: env, glow: 0.9,
      p: { len: pLen, thick: pThick },
    });

    // ---- Trail: a spatial comet streak following the pulse, or a steady beam when motion is reduced.
    const reachBeam = Math.max(0.1, gap / 2 - Tp * 0.3);
    const trailPath = calm
      ? (s: number, _u: number): Vec3 => [lerp(-reachBeam, reachBeam, s), yAxis + drift * 0.35, 0]
      : (s: number, u: number): Vec3 => {
          const th = u * span;
          const tt = Math.max(tStart, th - trailSpan);
          return [lerp(pulseXAt(tt), pulseXAt(th), s), yAxis + drift, Math.sin(s * Math.PI * 2 + u * TAU * 2) * 0.12 * Tp];
        };
    const trailTaper = calm
      ? (s: number): number => Math.pow(Math.sin(Math.PI * s), 0.7)
      : (s: number): number => Math.pow(s, 0.72);
    fx.ribbon({
      name: 'trail', dur: span,
      path: trailPath,
      width: (u): number => (calm ? 2.1 : 1.9) * Tp * env(u),
      taper: trailTaper,
      color: calm ? ['primary', 'accent', 'core', 'accent', 'primary'] : ['primary', 'accent', 'core'],
      glow: calm ? 0.78 : 0.86,
      segments: calm ? 24 : 16,
    });

    // ---- Face glow: each circular piston face carries a breathing core light aligned perpendicular to the bore axis.
    for (const side of [-1, 1] as const) {
      const kick = kickCurve(side);
      const glow = glowCurve(side);
      fx.shape(disc, {
        name: 'flare', dur: span,
        facing: [side < 0 ? 1 : -1, 0, 0],
        pos: (u): Vec3 => [side * (gap / 2 - jolt * kick(u) - 0.03), yAxis, 0],
        size: (u): number => bore * (1.0 + 0.22 * glow(u)),
        color: 'accent', color2: 'core', glow: 0.88,
        alpha: (u): number => clamp01(env(u) * glow(u)),
        p: { radius: 0.72, hole: -0.2, bloom: 0.6 },
      });
    }

    // ---- Impact flares and sparks: a ring, a star burst and a 3D spark spray at every circular piston face hit.
    if (!calm) {
      for (const h of hits) {
        const hitX = h.side * (gap / 2 - jolt);
        const faceDir: Vec3 = [h.side < 0 ? 1 : -1, 0, 0];
        const grow = (u: number): number => ease.outCubic(u);
        fx.shape(shockRing, {
          name: 'flare', at: h.t, dur: Math.min(0.34, span - h.t),
          facing: faceDir,
          pos: [hitX, yAxis, 0],
          size: [
            (u): number => (0.14 + 0.46 * grow(u)) * bore * flare,
            (u): number => (0.90 + 0.80 * grow(u)) * bore * flare,
          ],
          color: 'core', color2: 'primary', color3: 'accent',
          alpha: keys([0, 0], [0.12, 1], [0.5, 0.8], [1, 0]),
          glow: 0.86,
          p: { radius: 0.62, thick: 0.2, bloom: 0.9 },
        });
        fx.shape(burst, {
          name: 'flare', at: h.t, dur: Math.min(0.30, span - h.t),
          facing: faceDir,
          pos: [hitX, yAxis, 0],
          size: [
            (u): number => (0.34 + 0.42 * grow(u)) * bore * flare,
            (u): number => (0.62 + 0.72 * grow(u)) * bore * flare,
          ],
          rot: starTurn + h.side * 0.12,
          color: 'core', color2: 'accent', glow: 0.9,
          alpha: keys([0, 0], [0.10, 1], [0.45, 0.85], [1, 0]),
          p: { radius: 0.9, spikes: 6, sharp: 2.0, inner: 0.16, jitter: 0.45 },
        });
        fx.sprites({
          name: 'sparks', at: h.t,
          sprite: 'spark',
          count: Math.max(1, Math.round(sparks * fx.intensity)),
          from: { shape: 'point', at: [hitX, yAxis] },
          dir: h.side < 0 ? 0 : Math.PI,
          spread: 2.2,
          speed: [1.2, 4.4],
          gravity: 5,
          drag: 2.4,
          depthOffset: (p) => (p.r[3]! - 0.5) * bore * 2.2 * (0.25 + 0.75 * p.u),
          life: [0.16, 0.34],
          size: [0.035, 0.07],
          aspect: [1.5, 3],
          rot: 'velocity',
          sizeOver: fall(0.25),
          alphaOver: fall(0.3),
          color: ['core', 'primary', 'accent'],
          glow: 0.86,
          velocityStretch: 0.5,
        });
      }
    } else {
      // Reduced motion: one slow ripple and a few buoyant motes instead of the shuttling pulse.
      fx.shape(shockRing, {
        name: 'flare', dur: span,
        facing: 'upright',
        pos: [0, yAxis + drift * 0.5, 0],
        size: [
          (u): number => (0.25 + 1.6 * ease.inOut(u)) * gap * 0.25,
          (u): number => (0.35 + 1.3 * ease.inOut(u)) * bore * 1.2,
        ],
        color: 'core', color2: 'primary', color3: 'accent',
        alpha: keys([0, 0], [0.16, 0.9], [0.70, 0.6], [1, 0]),
        glow: 0.7,
        p: { radius: 0.55, thick: 0.16, bloom: 0.7 },
      });
      for (const side of [-1, 1] as const) {
        fx.sprites({
          name: 'sparks',
          sprite: 'mote',
          count: Math.max(1, Math.round(sparks * 0.5 * fx.intensity)),
          from: { shape: 'point', at: [side * (gap / 2 - 0.15), yAxis] },
          dir: Math.PI / 2 + side * 0.2,
          spread: 1.1,
          speed: [0.25, 0.7],
          gravity: -0.7,
          drag: 0.8,
          depthOffset: (p) => (p.r[3]! - 0.5) * bore * 1.4,
          life: [0.8, 1.4],
          size: [0.03, 0.06],
          alphaOver: keys([0, 0], [0.18, 1], [0.62, 0.8], [1, 0]),
          color: ['core', 'primary', 'accent'],
          glow: 0.8,
        });
      }
    }

    fx.sound('charge', { at: 0.02, volume: 0.32, pitch: 0.95 });
    fx.sound('shoot', { at: tStart, volume: 0.42, pitch: 1.08 });
    for (const h of hits) {
      fx.sound('zap', { at: h.t, volume: 0.46, pitch: h.side < 0 ? 1.15 : 0.9 });
    }
    fx.feel({ at: hits[0]!.t, shake: 0.1 });
  };
}

export default defineEffect({
  id: 'light.opposing-piston-pulse',
  title: 'Light pulse between opposing pistons',
  category: 'light',
  use: 'Place at the centre of the gap between two opposed piston faces when they fire a light pulse back and forth across the space.',
  find: {
    en: ['light pulse between opposing pistons', 'pulse bouncing between piston faces', 'opposed piston light beam',
      'piston chamber pulse', 'light shuttling between pistons'],
    zh: ['对置活塞间的光脉冲', '活塞间往返光脉冲', '对向活塞发光脉冲', '两活塞间光束往返'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.96],
  extent: 3.1,
  extentMax: 4.35,
  kind: 'pathpulse',
  objects: ['pistons'],
  elemental: true,
  params: {
    gap: { default: 2.4, min: 1.6, max: 3.6, about: 'Distance between the two piston faces at rest, in units.' },
    barrel: { default: 1.8, min: 1.2, max: 2.4, about: 'Length of each piston body behind its face, in units.' },
    bore: { default: 0.62, min: 0.44, max: 0.84, about: 'Half-height of the piston heads and the gap they frame.' },
    jolt: { default: 0.18, min: 0.06, max: 0.3, about: 'How far a piston slides inward when the pulse strikes its face.' },
    bounces: { default: 4, min: 2, max: 6, about: 'Number of face impacts the pulse makes, rounded to a whole number.' },
    pulseLength: { default: 0.45, min: 0.25, max: 0.8, about: 'Half-length of the travelling light pulse in units.' },
    pulseThick: { default: 0.26, min: 0.16, max: 0.4, about: 'Half-thickness of the travelling light pulse in units.' },
    sparks: { default: 12, min: 4, max: 22, about: 'Sparks thrown from each face impact, rounded to a whole number.' },
    flare: { default: 1, min: 0.6, max: 1.5, about: 'Size of the shock ring and star burst at each impact.' },
  },
  variants: {
    overdrive: {
      about: 'A short-gap rush with six searing orange impacts, thick sparks and heavy jolts.',
      colors: ['#ff8a3d', '#5b1a1e', '#ffd166', '#fff5d6'],
      params: { gap: 1.8, bounces: 6, jolt: 0.26, sparks: 18, pulseLength: 0.34, pulseThick: 0.3, flare: 1.2 },
      speed: 1.12,
    },
    steamHiss: {
      about: 'A wide cold-blue chamber where two slow pulses drift across and fade.',
      colors: ['#bfe9ff', '#2c4a66', '#7fd3ff', '#f4fbff'],
      params: { gap: 3.2, bounces: 2, jolt: 0.08, pulseLength: 0.6, pulseThick: 0.36, flare: 0.8, sparks: 6 },
      parts: { sparks: { off: true } },
      speed: 0.85,
    },
    heavySlam: {
      about: 'Thick gold pistons hammer a chunky pulse across a narrow chamber with huge flares.',
      colors: ['#ffd166', '#7a4a12', '#ffb347', '#fff8e1'],
      params: { gap: 2.0, barrel: 2.2, bore: 0.8, bounces: 4, jolt: 0.3, pulseLength: 0.55, pulseThick: 0.4,
        flare: 1.5, sparks: 14 },
      speed: 0.9,
    },
    droppedKeys: {
      about: 'A fast silver-white flash ricocheting between small steel bodies with brass glints, like dropped keys.',
      colors: ['#a9c8ea', '#3d4f69', '#ffb42e', '#fff6e0'],
      params: { gap: 1.9, barrel: 1.5, bore: 0.52, bounces: 5, jolt: 0.14, pulseLength: 0.3, pulseThick: 0.22,
        sparks: 8, flare: 0.85 },
      speed: 1.15,
    },
  },
  build: scene(false),
  reduced: scene(true),
});
