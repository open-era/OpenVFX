import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { arenaPool, seatBowl } from '../../shapes/circling-seat-glow.ts';

type Params = 'radius' | 'seats' | 'trail' | 'tempo' | 'glowSize' | 'twist' | 'motes' | 'spill';

/** One loop of the chase: a whole number of drawings in toon (15 fps) and pixel (12 fps). */
const DURATION = 3;
const RELEASE = 0.6;
/** Radii of the three seating tiers as shares of the outer tier radius. */
const TIER_R = [0.56, 0.78, 1] as const;
/** Quad half-size of the seat bowl over the outer tier radius. */
const BOWL = 1.18;
const R_IN = TIER_R[0] / BOWL;
const R_STEP = (TIER_R[1] - TIER_R[0]) / BOWL;
/** Beads along the glowing tail of each tier. */
const BEADS = 18;
const CALM_BEADS = 14;

/** Shared builder for the full play and the calm reduced-motion one. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const S = R * BOWL;
  const counts = TIER_R.map((f) => Math.max(2, Math.round(p.seats * f)));
  const turns = Math.max(1, Math.round(p.tempo));
  const phase0 = fx.rand.next() * TAU;
  const trailRad = p.trail * TAU;
  const twistRad = p.twist * TAU;
  const headSize = 0.15 * R * p.glowSize;
  const soft = fx.look.edge > 0.2;
  const turn = (u: number): number => phase0 + TAU * turns * u;

  // ---- 1. The tiers of seats: three curved rows around a round arena floor, lying on the ground.
  // The row under the sweeping head brightens as it passes, so the circling glow also reads on the seats.
  fx.shape(seatBowl, {
    name: 'seats', space: 'ground', pos: [0, 0], size: S, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      rIn: R_IN, rStep: R_STEP,
      n0: counts[0] as number, n1: counts[1] as number, n2: counts[2] as number,
      bw: 0.062, cr: 0.044,
      head: turn, tail: trailRad, twist: twistRad,
    },
  });

  // ---- 2. Light spilling onto the arena floor in the middle of the bowl.
  fx.shape(arenaPool, {
    name: 'floorGlow', space: 'ground', pos: [0, 0], size: R * 0.47, dur: DURATION,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: fx.look.solid > 0 ? 0.12 : 0.6,
    alpha: p.spill * (calm ? 0.9 : 1),
    p: { radius: 0.78, ring: 0.9, ringW: 0.05, bloom: 1 },
  });

  // ---- 3. The travelling glow: a bright head with a tapering trail of beads that circles each tier ring
  // at its own height above the floor, its tail trailing behind along the curve of the seats.
  fx.sim({
    name: 'glow', space: 'ground',
    init: () => null,
    step() {},
    draw(_s, pen, t, io) {
      const tt = Math.max(0, t - io.sinceStop);
      const u = (((tt / DURATION) % 1) + 1) % 1;
      for (let i = 0; i < 3; i += 1) {
        const r = R * (TIER_R[i] as number);
        const headA = phase0 + TAU * turns * u - i * twistRad;
        const size = headSize * (0.78 + 0.22 * (TIER_R[i] as number));
        if (calm) {
          // Calm version: a still ring of soft lights around each tier, gently breathing.
          for (let j = 0; j < CALM_BEADS; j += 1) {
            const a = TAU * j / CALM_BEADS + phase0 * (1 + i * 0.31) + i * 0.6;
            const breathe = 0.86 + 0.14 * Math.sin(TAU * u + j * 0.95 + i * 1.7);
            pen.mark({
              x: Math.cos(a) * r, y: Math.sin(a) * r,
              size: size * 0.7 * breathe, sprite: 'mote',
              color: j % 3 === 0 ? 'core' : j % 3 === 1 ? 'accent' : 'primary', glow: 0.85, alpha: 1,
            });
          }
        } else {
          for (let j = 0; j < BEADS; j += 1) {
            const s = j / (BEADS - 1);
            const a = headA - s * trailRad;
            const fall = 1 - s;
            pen.mark({
              x: Math.cos(a) * r, y: Math.sin(a) * r,
              size: size * (0.17 + 0.83 * fall ** 1.3),
              sprite: 'mote',
              color: s < 0.08 ? 'core' : s < 0.62 ? 'accent' : 'primary',
              glow: 0.68 + 0.32 * fall, alpha: 1,
            });
          }
          // A soft halo around the head in soft themes only; flat themes rely on the larger head bead.
          if (soft) {
            pen.mark({
              x: Math.cos(headA) * r, y: Math.sin(headA) * r,
              size: size * 2.1, sprite: 'glow', color: 'accent', glow: 1, alpha: 0.5,
            });
          }
        }
      }
    },
  });

  // ---- 4. Tiny motes of light lifting off the seats: over the bowl in the flat view, in a volume around the bowl
  // in a 3D host, buoyant under the game's gravity and free to drift in its wind.
  if (p.motes > 0.5) {
    const mr = R * 0.8;
    fx.sprites({
      name: 'motes', sprite: 'mote',
      rate: Math.max(1, Math.round(p.motes)) * fx.intensity,
      life: [0.85, 1.5],
      from: { shape: 'disc', r: R * 0.92 },
      flight: { from3d: { shape: 'sphere', at: [0, mr * 1.02, 0], r: mr }, tilt: 0.35, dragZ: 1.1 },
      speed: [0.07 * k, 0.3 * k], gravity: -0.2 * k, drag: 1.1,
      size: [0.042 * k, 0.095 * k],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.74, 0.85], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.78,
    });
  }

  // ---- 5. A slow point light so hosts with lighting see the bowl lit by the glow.
  fx.light({ name: 'glow', color: 'accent', intensity: calm ? 0.5 : 0.68, radius: R * 1.55 });
  fx.sound('shimmer', { loop: true, volume: 0.14, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.circling-seat-glow',
  title: 'Glow circling rows of seats',
  category: 'ambient',
  use: 'Place over an arena seating bowl while a show runs so a bright glow travels in circles along the rows of seats.',
  find: {
    en: ['glow circling rows of seats', 'light going around the seating tiers', 'chasing glow around an arena bowl',
      'travelling light around theatre rows', 'circling glow on the seating'],
    zh: ['光晕绕着座位区转圈', '观众席上旋转的光', '环形座位追逐光', '剧场座位环绕的光', '看台座位绕圈发光'],
  },
  events: ['ambient.fireflies'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.3,
  extentMax: 2.9,
  kind: 'orbit',
  objects: ['seats'],
  params: {
    radius: { default: 1.8, min: 1.35, max: 2.35, about: 'Radius of the outer seating tier in units.' },
    seats: { default: 12, min: 6, max: 15, about: 'Seats on the back tier, rounded to a whole seat; the inner tiers take fewer.' },
    trail: { default: 0.36, min: 0.12, max: 0.7, about: 'Share of the ring that glows behind each head; smaller is a tighter comet.' },
    tempo: { default: 1, min: 1, max: 3, about: 'Full circuits the glow makes around each tier in one loop, rounded to a whole count.' },
    glowSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the glow heads and their trail of lights.' },
    twist: { default: 0.34, min: 0, max: 0.66, about: 'How far each outer tier lags the tier inside it as a share of a circuit; 0 makes every tier glow in step.' },
    motes: { default: 24, min: 0, max: 60, about: 'Rising specks of light lifted off the seats; 0 for none.' },
    spill: { default: 0.7, min: 0, max: 1, about: 'Size and brightness of the light pool on the arena floor; 0 for none.' },
  },
  variants: {
    matinee: {
      about: 'A small quiet matinee: a compact cyan bowl with short trails and only a few drifting specks.',
      colors: ['#7fe0ff', '#274b82', '#ffeaa8', '#f2fbff'],
      speed: 0.86,
      params: { radius: 1.45, seats: 8, trail: 0.22, tempo: 1, glowSize: 0.82, twist: 0.5, motes: 10, spill: 0.4 },
    },
    gala: {
      about: 'A packed gala: a wide warm bowl with fast long trails and a rich shower of golden specks.',
      colors: ['#ffb347', '#6d2a1d', '#ffe9b0', '#fff7dd'],
      speed: 1.12,
      params: { radius: 2.25, seats: 14, trail: 0.52, tempo: 2, glowSize: 1.32, twist: 0.66, motes: 42, spill: 1 },
    },
    slowGlide: {
      about: 'A slow violet glide where all three tiers glow in step with long soft trails.',
      colors: ['#c87bff', '#3d1f6e', '#ffd0ef', '#f7ecff'],
      speed: 0.72,
      params: { radius: 1.95, seats: 10, trail: 0.6, tempo: 1, glowSize: 1.12, twist: 0, motes: 16, spill: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
