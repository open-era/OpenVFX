import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { hushDisc, hushRing, lightFront } from '../../shapes/silent-ring.ts';

type Params = 'radius' | 'silence' | 'inflow' | 'ringWidth' | 'hush' | 'rays' | 'spark' | 'points' | 'burst';

// Seconds the dark ring takes to punch out to its full radius at contact.
const PUNCH = 0.1;
// The ring's quad is this much bigger than its radius, so its overshoot and any outer bloom stay well inside the quad.
const ROOM = 1.24;

/** Both versions share one builder; `calm` is the reduced-motion one: gentle inward light, no rushing streaks or flash. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const S = fx.p.silence;
  const F = fx.p.inflow;
  // When the light starts back in from the ring's edge, and when it reaches the centre.
  const back = PUNCH + S;
  const arrive = back + F;
  // Fit the closing spark and pop cleanly inside the effect's duration even when silence and inflow are at max.
  const left = Math.max(0.14, fx.duration - arrive - 0.02);
  const sparkDur = Math.min(0.22, left * 0.9);
  const popDur = Math.min(0.24, left);
  const quad = R * ROOM;
  const edge = 1 / ROOM;
  // Soft-light themes get luminous wakes and blooms; flat themes keep to solid bands that thin or shrink away.
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  // How dark the hush goes: pushes the colour toward deep shadow while keeping its hue visible under recolours.
  // Flat themes have no see-through paint (a grey patch in toon, a checker in pixel), so there it is always solid.
  const shade = 0.25 + 0.6 * fx.p.hush;
  const depth = flat ? 1 : (calm ? 0.48 : 0.58) + 0.32 * fx.p.hush;
  // The dark ring's band in quad units: slightly fuller in chunky themes so its lit rims never break up.
  const band = 0.095 * fx.p.ringWidth * Math.max(1, chunk * 0.85);

  // ---- the hush: the flat dark disc inside the ring, drawn first so the crisp dark ring frames its edge cleanly.
  // It opens with the ring, holds still and completely empty through the silence (no sparks, no sound), then closes
  // inward ahead of the returning light front.
  const hushDur = arrive;
  const hPunch = PUNCH / hushDur;
  const hBack = back / hushDur;
  const frontAt = (v: number): number => edge * (1 - ease.in(v));
  fx.shape(hushDisc, {
    name: 'hush', space: 'ground', pos: [0, 0, 0.015], dur: hushDur, size: quad, color: 'secondary', glow: 0,
    p: {
      radius: (u) => {
        if (u < hBack) return Math.min(1, ease.outCubic(Math.min(1, u / hPunch))) * edge * 0.96;
        return frontAt((u - hBack) / (1 - hBack)) * 0.96;
      },
      shade,
      depth,
    },
  });

  // ---- the ring: punches out to the radius in PUNCH seconds with a small crisp overshoot, holds completely still
  // through the silence with a primary outer rim and accent inner edge, then thins cleanly away as the light peels off.
  const ringDur = back + F * 0.45;
  const tPunch = PUNCH / ringDur;
  const tBack = back / ringDur;
  const over = calm ? 1 : 1.04;
  const ringRadius = keys([0, 0.15 * edge], [tPunch * 0.72, over * edge], [tPunch * 1.45, edge], [1, edge]);
  fx.shape(hushRing, {
    name: 'ring', space: 'ground', pos: [0, 0, 0.03], dur: ringDur, size: quad, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: {
      radius: (u) => ringRadius(u) * (1 - 0.05 * ease.in(Math.max(0, (u - tBack) / (1 - tBack)))),
      width: keys([0, band * 1.6], [tPunch, band], [tBack, band], [tBack + (1 - tBack) * 0.82, band * 0.35], [1, 0]),
      shade,
      rim: 1,
    },
  });

  // ---- the light: a luminous front flowing back inward from the ring's edge to the centre, accelerating and
  // brightening as it converges. In reduced motion it stays soft and non-flashing so no pixel spikes bright and dark.
  const frontW = 0.135 * Math.max(1, chunk * 0.75);
  fx.shape(lightFront, {
    name: 'light', space: 'ground', pos: [0, 0, 0.045], at: back, dur: F, size: quad, color: 'primary', color2: 'accent', color3: 'core',
    alpha: calm && !flat ? 0.36 : 1,
    glow: flat || calm ? 0 : 1,
    p: {
      radius: (u) => frontAt(u),
      width: (u) => Math.min(frontW * (0.65 + 0.55 * ease.out(u)), frontAt(u) * 0.95) * (u > 0.96 ? 0 : 1),
      edge,
      tail: calm ? 0.45 : 1,
    },
  });
  fx.light({ name: 'light', at: back, dur: F, color: 'primary', intensity: ramp(0.35, calm ? 0.8 : 1.5, ease.in), radius: R * 2.2 });

  // ---- streaks of light rushing inward with the front: pure light (no falling matter), released together from the
  // ring's edge and arriving right as the light meets at the centre, leaving zero stray dots afterwards.
  if (!calm) {
    fx.sprites({
      name: 'rays', space: 'ground', at: back, sprite: 'spark', count: fx.p.rays * k, emit: 0, life: [F * 0.82, F * 0.96],
      from: { shape: 'ring', r: R * 0.95 }, depthOffset: pt => 0.06 + pt.r[0] * 0.24, speed: 0, pull: { to: [0, 0], over: ease.in }, rot: 'radial',
      size: flat ? [0.04, 0.06] : [0.05, 0.08], aspect: flat ? [2.6, 4.2] : [4, 7],
      sizeOver: keys([0, 0.35], [0.22, 1], [0.85, 0.9], [1, 0]),
      alphaOver: flat ? undefined : fade(0.15, 0.12), color: ['accent', 'accent', 'core'], glow: flat ? 0 : 1,
    });
  }

  // ---- the spark: the moment the light reaches the centre, a single sharp bright star pops and snaps shut.
  const sp = fx.p.spark * k;
  const sparkRot = fx.rand.angle();
  fx.shape(burst, {
    name: 'spark', space: 'ground', pos: [0, 0, 0.08], at: arrive, dur: sparkDur,
    size: keys([0, 0.25 * sp], [0.18, 1.05 * sp], [0.62, 0.72 * sp], [0.92, 0.12 * sp], [1, 0]),
    rot: sparkRot, color: 'accent', color2: 'core', alpha: calm && !flat ? 0.55 : 1, glow: flat || calm ? 0 : 1,
    p: { spikes: Math.round(fx.p.points), sharp: 2.8, inner: 0.16, jitter: 0.18 },
  });
  if (soft && !calm) {
    fx.shape(glow, {
      name: 'spark', space: 'ground', pos: [0, 0, 0.065], at: arrive, dur: sparkDur * 1.15, size: 1.15 * sp, color: 'primary', color2: 'core', glow: 1,
      alpha: keys([0, 0.95], [0.35, 0.65], [1, 0]), p: { power: 2.1 },
    });
  }
  fx.light({ name: 'spark', at: arrive, dur: popDur, color: 'core', intensity: keys([0, calm ? 1.1 : 2.5], [1, 0]), radius: R * 2.6 });

  // ---- the pop: a crisp shock ring of light released from the centre when the spark lands, gone cleanly before end.
  const popR = R * fx.p.burst;
  if (flat) {
    fx.shape(solidRing, {
      name: 'pop', space: 'ground', pos: [0, 0, 0.055], at: arrive, dur: popDur, size: popR * 1.1, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: keys([0, 0.24], [0.46, 0.12], [0.54, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'pop', space: 'ground', pos: [0, 0, 0.055], at: arrive, dur: popDur, size: popR * 1.25, color: 'primary', color2: 'accent', glow: calm ? 0 : 1,
      alpha: calm ? keys([0, 0.45], [0.5, 0.35], [1, 0]) : keys([0, 1], [0.45, 0.85], [1, 0]),
      p: { radius: ramp(0.14, 0.8, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: calm ? 0.35 : 0.85 },
    });
  }

  // ---- feel and sound: a crisp freeze at contact with dead silence through the hold; a faint rise as the light
  // returns, then the delayed heavy hit and shake land the moment the spark pops.
  fx.feel({ at: 0, hitstop: 50 });
  fx.sound('rise', { at: back, volume: 0.3, pitch: 1.35 });
  fx.feel({ at: arrive, shake: 0.72, zoom: 0.06, hitstop: 35 });
  fx.sound('heavy', { at: arrive });
  fx.sound('pop', { at: arrive, volume: 0.65 });
}

export default defineEffect({
  id: 'signature.silent-ring',
  title: 'Silent ring',
  category: 'signature',
  kind: 'rings',
  objects: [],
  use: 'A critical blow that holds back: a dark ring punches out round the target and everything inside goes still, then light flows back in and one bright spark pops with a late heavy shake. Play it on the target.',
  find: {
    en: ['silent ring', 'critical hit', 'crit', 'delayed impact', 'hush', 'stillness', 'dark ring', 'heavy blow', 'one punch'],
    zh: ['寂静之环', '暴击', '延迟冲击', '静止', '暗环', '重击'],
  },
  events: ['hit.crit'],
  timing: 'once',
  duration: 0.9,
  // The ring's quad is ROOM x radius: 2.48 units at radius 2.
  extent: 2.5,
  // At radius 3.2 the ring's quad reaches 3.97 units.
  extentMax: 4.0,
  elemental: true,
  params: {
    radius: { default: 2, min: 1, max: 3.2, about: 'Radius in units the dark ring punches out to round the target.' },
    silence: { default: 0.25, min: 0.12, max: 0.36, about: 'Seconds everything inside the ring stays flat, dark and still before the light comes back.' },
    inflow: { default: 0.2, min: 0.12, max: 0.26, about: 'Seconds the light takes to flow back in from the ring\'s edge to the centre.' },
    ringWidth: { default: 1, min: 0.4, max: 2, about: 'Thickness of the dark ring: 0.4 a fine line, 2 a heavy band.' },
    hush: { default: 0.8, min: 0.35, max: 1, about: 'How dark the still area inside the ring goes: 0.35 a dim tint, 1 a deep shadow.' },
    rays: { default: 12, min: 0, max: 26, about: 'Streaks of light rushing in from the ring with the light front; 0 for none.' },
    spark: { default: 1.35, min: 0.6, max: 2.1, about: 'Size of the single bright spark that pops at the centre, in units.' },
    points: { default: 4, min: 3, max: 8, about: 'Points on the spark; rounded to a whole number.' },
    burst: { default: 0.5, min: 0.22, max: 0.8, about: 'How far the ring of light released by the spark spreads, as a share of the radius.' },
  },
  variants: {
    void: {
      about: 'A void strike: a long, deep hush in a heavy violet ring, broken by pale violet light.',
      colors: ['#a46bff', '#2a0a5c', '#e9dcff'], params: { silence: 0.36, hush: 1, ringWidth: 1.7 },
    },
    quick: {
      about: 'A quick crit for fast combat: a small, thin ring, a brief hush and a fast return of light.',
      params: { radius: 1.2, silence: 0.12, inflow: 0.12, ringWidth: 0.6, spark: 0.85, rays: 6 },
    },
    dawn: {
      about: 'Golden light pouring back in many streaks to a large eight-point star, over a dim amber hush.',
      colors: ['#ffc94a', '#6a3a00', '#fff3c4'], params: { rays: 24, points: 8, spark: 1.9, burst: 0.75, hush: 0.45 },
    },
    colossal: {
      about: 'A boss-sized blow: a huge heavy ring, a long hush and a slow flood of light with a harder shake.',
      params: { radius: 3.2, silence: 0.34, inflow: 0.26, ringWidth: 1.6, spark: 1.9 }, shake: 1.6,
    },
    eclipse: {
      about: 'A total eclipse: the whole view darkens in one deep navy wave, holds in shadow, then a huge white star flashes open.',
      colors: ['#9ab8ff', '#070a1a', '#d9ecff', '#ffffff'],
      scale: 1.55, speed: 0.85,
      params: { radius: 3.2, hush: 1, ringWidth: 1.4, silence: 0.3, inflow: 0.18, rays: 24, spark: 1.7, points: 8, burst: 0.5 },
    },
  },
  source: 'weapon-impacts/silent-ring-of-impact',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
