import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { chargeOrb } from '../../shapes/charge.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'gatherRadius'
  | 'streakRate'
  | 'ballSize'
  | 'moteRate'
  | 'rings'
  | 'flicker'
  | 'streakLength'
  | 'popBurst';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so the loop and its 0.66 s rings close cleanly.
const PERIOD = 2;
// First second: the central energy ball grows from a spark to full size, then hands off seamlessly to the standing loop.
const GROW = 1;
// Seconds the stop flare and small pop burst take after stop().
const RELEASE = 0.45;
// Orb's base radius inside its quad, leaving generous margin for corona flicker and soft glow without clipping.
const ORB = 0.54;
// Margin factor for ring quads so soft glow never clips into a visible square.
const RING_ROOM = 1.18;

/** Ball's closing size over the release (0 at stop, 1 at end): brief flare-up (0..0.09 s) then snappy collapse. */
function closeBall(e: number): number {
  if (e < 0.2) return 1 + 0.36 * ease.out(e / 0.2);
  if (e < 0.38) return 1.36 * (1 - ease.in((e - 0.2) / 0.18));
  return 0;
}

/** Shared builder for normal and reduced-motion (`calm`) versions so the two stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const gatherR = fx.p.gatherRadius;
  const ballR = fx.p.ballSize;
  const k = Math.sqrt(fx.intensity);
  const quad = ballR / ORB;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const flicker = calm ? 0 : fx.p.flicker;
  const phase = fx.rand.next();
  const ringCount = fx.p.rings > 0 ? Math.max(1, Math.round(fx.p.rings)) : 0;
  const popCount = fx.p.popBurst;

  const orbBase = {
    radius: ORB,
    core: 0.52,
    flicker,
    lobes: 5,
    phase,
    bloom: soft ? 1 : 0,
  };
  const ballClose = {
    size: closeBall,
    p: { cool: keys([0, 1], [0.16, 0.1], [0.38, 0]) },
  };
  const streamClose = { size: keys([0, 1], [0.16, 0]) };

  // ---- Contracting rings: snap inward onto the growing ball every 0.66 s (3 per 2 s cycle by default).
  if (ringCount > 0) {
    const ringDur = PERIOD / ringCount;
    const ringQuad = gatherR * RING_ROOM;
    const outerUv = 0.92 / RING_ROOM;
    const innerUv = Math.min(0.45, Math.max(0.08, (ballR * 0.72) / ringQuad));
    const ringEase = calm ? ease.linear : ease.in;

    if (flat) {
      // Measure ring width in world units so pixel themes stay cleanly above 1.5 art pixels at any gatherRadius.
      const ringW = (pixel ? 0.16 : 0.085) / ringQuad;
      fx.shape(solidRing, {
        name: 'rings',
        facing: 'upright',
        pos: (u) => [0, 0, 0.25 * gatherR * (1 - ringEase(u))],
        dur: ringDur,
        size: ringQuad,
        color: fx.recoloured('rings') ? 'secondary' : 'primary',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(outerUv, innerUv, ringEase),
          width: keys([0, 0], [0.12, ringW * 0.9], [0.78, ringW * 1.2], [1, 0]),
        },
        // Thin away in place on stop rather than shrinking onto the flaring ball, then drop the empty quad once gone.
        close: {
          size: keys([0, 1], [0.12, 1], [0.14, 0]),
          p: { width: keys([0, 1], [0.12, 0]) },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings',
        facing: 'upright',
        pos: (u) => [0, 0, 0.25 * gatherR * (1 - ringEase(u))],
        dur: ringDur,
        size: ringQuad,
        color: fx.recoloured('rings') ? 'secondary' : 'primary',
        color2: 'core',
        glow: 0.85,
        alpha: keys([0, 0], [0.16, 0.56], [0.8, 0.72], [1, 0]),
        p: {
          radius: ramp(outerUv, innerUv, ringEase),
          width: ramp(0.018, 0.048, ringEase),
          bloom: 0.7,
        },
        close: { alpha: keys([0, 1], [0.14, 0]) },
      });
    }
  }

  // ---- Converging thin streaks: fly straight inward from gatherRadius, accelerating as they near the ball.
  // Max life 0.5 s divides the 2 s period exactly (4 repeats), keeping baked and stepped loops seamless.
  const streakPull = calm ? (u: number): number => u ** 1.15 : (u: number): number => u ** 1.9;
  const lenScale = fx.p.streakLength;
  fx.sprites({
    name: 'streaks',
    sprite: 'spark',
    rate: fx.p.streakRate * fx.intensity,
    life: [0.34, 0.5],
    // Start at the outer edge with varied inward velocities. The core adds wind
    // and lift to each path, then draws the accelerating stream into the orb.
    from: { shape: 'ring', r: gatherR },
    depthOffset: (p: Particle) => (p.r[3] - 0.5) * 1.8 * gatherR * (1 - streakPull(p.u)),
    speed: [-0.72 * gatherR, 0],
    pull: { to: [0, 0], over: streakPull },
    size: soft ? [0.052, 0.08] : [0.042, 0.066],
    aspect: [3.3 * lenScale, 5.6 * lenScale],
    sizeOver: keys([0, 0.2], [0.14, 1], [0.76, 0.92], [1, 0]),
    alphaOver: fade(0.1, 0.18),
    color: fx.recoloured('streaks') ? ['secondary', 'secondary', 'accent'] : ['primary', 'core', 'core'],
    glow: 1,
    close: streamClose,
    each: (p: Particle) => {
      // Point head-first along the straight line into the origin, stretching longer as speed increases.
      p.rot = Math.atan2(-p.y, -p.x);
      p.aspect *= 0.72 + (calm ? 0.35 : 0.95) * p.u;
    },
  });

  // ---- Converging motes: glowing particles drawn straight in alongside the streaks, max life 1 s (divides 2 s).
  const motePull = calm ? (u: number): number => u ** 1.1 : (u: number): number => u ** 1.65;
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: fx.p.moteRate * fx.intensity,
    life: [0.55, 1],
    from: { shape: 'ring', r: gatherR },
    depthOffset: (p: Particle) => (p.r[3] - 0.5) * 1.8 * gatherR * (1 - motePull(p.u)),
    speed: [-0.58 * gatherR, 0],
    pull: { to: [0, 0], over: motePull },
    size: [0.055, 0.1],
    sizeOver: keys([0, 0.2], [0.16, 1], [0.8, 0.85], [1, 0]),
    alphaOver: fade(0.1, 0.2),
    color: fx.recoloured('motes') ? ['secondary', 'primary'] : ['primary', 'core'],
    glow: 1,
    close: streamClose,
  });

  // ---- Central glowing ball: grows smoothly over the first 1 s, then holds and flickers until stopped.
  // Soft themes get a wide ambient aura glow behind the orb that grows with it.
  if (soft) {
    const glowClose = { size: closeBall, alpha: keys([0, 1], [0.2, 0.95], [0.4, 0]) };
    fx.shape(glow, {
      name: 'ball',
      facing: 'camera',
      pos: [0, 0, -0.28 * ballR],
      loop: false,
      dur: GROW,
      size: (u) => ballR * (0.7 + 1.55 * ease.outCubic(u)),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => u >= 1 - 1e-8 ? 0 : 0.24 + 0.38 * ease.outCubic(u),
      p: { power: 2 },
      close: glowClose,
    });
    fx.shape(glow, {
      name: 'ball',
      facing: 'camera',
      pos: [0, 0, -0.28 * ballR],
      at: GROW,
      size: ballR * 2.25,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => 0.62 + 0.09 * flicker * Math.sin(u * TAU * 4),
      p: { power: 2 },
      close: glowClose,
    });
  }

  // Growing orb copy (0..1 s, cycles: 1) hands off with matching angle, speed and size to the standing copy (at 1 s, cycles: 2).
  fx.shape(chargeOrb, {
    name: 'ball',
    loop: false,
    dur: GROW,
    size: (u) => u >= 1 - 1e-8 ? 0 : quad * (0.2 + 0.8 * ease.outCubic(u)),
    color: 'primary',
    color2: fx.recoloured('ball') ? 'accent' : 'core',
    color3: 'secondary',
    glow: soft ? 0.85 : 0,
    p: { ...orbBase, cycles: 1, cool: 1 },
    close: ballClose,
  });
  fx.shape(chargeOrb, {
    name: 'ball',
    at: GROW,
    size: quad,
    color: 'primary',
    color2: fx.recoloured('ball') ? 'accent' : 'core',
    color3: 'secondary',
    glow: soft ? 0.85 : 0,
    p: { ...orbBase, cycles: 2, cool: 1 },
    close: ballClose,
  });

  // ---- Dynamic light: grows with the ball over the first second, flickers gently while held, flares on stop.
  fx.light({
    name: 'light',
    loop: false,
    dur: GROW,
    color: 'primary',
    intensity: (u) => u >= 1 - 1e-8 ? 0 : 0.25 + 1.15 * ease.outCubic(u),
    radius: gatherR * 1.8 + ballR * 2,
    close: { alpha: keys([0, 1], [0.2, 1.6], [0.55, 0]) },
  });
  fx.light({
    name: 'light',
    at: GROW,
    color: 'primary',
    intensity: (u) => 1.4 + 0.22 * flicker * Math.sin(u * TAU * 4),
    radius: gatherR * 1.8 + ballR * 2,
    close: { alpha: keys([0, 1], [0.2, 1.6], [0.55, 0]) },
  });

  // ---- Stop ending: beat 1 (0..0.09 s) ball flares bright; beat 2 (0.08..0.34 s) ball pops in a small burst.
  const popScale = 0.65 + 0.35 * (popCount / 12);
  const popSize = Math.min(gatherR * 0.9, Math.max(0.75, ballR * 2.15) * Math.min(1.3, popScale));

  if (popCount > 0) {
    // Crisp starburst at the moment of the pop: shrinks shut cleanly on flat themes so no ghost remains.
    fx.shape(burst, {
      name: 'pop',
      when: 'stop',
      at: 0.08,
      dur: 0.17,
      size: flat
        ? keys([0, popSize * 0.35], [0.32, popSize * 0.92], [0.7, popSize * 0.72], [1, 0])
        : ramp(popSize * 0.3, popSize * 0.95, ease.outExpo),
      rot: fx.rand.angle(),
      color: 'primary',
      color2: 'core',
      alpha: flat ? 1 : fall(0.35, ease.out),
      glow: soft ? 0.95 : 0,
      p: { spikes: 6, sharp: 3.1, inner: ramp(0.22, 0.06), jitter: 0.5 },
    });

    // Small expanding pop ring, wider than the starburst so the two separate cleanly in pixel and toon themes.
    const popRingQuad = popSize * 1.28 * RING_ROOM;
    if (flat) {
      fx.shape(solidRing, {
        name: 'pop',
        facing: 'upright',
        when: 'stop',
        at: 0.08,
        dur: 0.21,
        size: popRingQuad,
        color: 'primary',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.32 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic),
          width: keys([0, 0.12 * chunk], [0.65, 0.055 * chunk], [0.9, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'pop',
        facing: 'upright',
        when: 'stop',
        at: 0.08,
        dur: 0.22,
        size: popRingQuad,
        color: 'primary',
        color2: 'core',
        alpha: fall(0.2, ease.out),
        glow: 0.9,
        p: { radius: ramp(0.28 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic), width: ramp(0.13, 0.025, ease.out) },
      });
    }

    // Small radial burst of sparks and motes, all finished by ~0.34 s so the final stepped frame is completely clean.
    fx.sprites({
      name: 'pop',
      when: 'stop',
      at: 0.08,
      sprite: 'spark',
      count: popCount * k,
      emit: 0.02,
      life: [0.13, 0.24],
      from: { shape: 'ring', r: ballR * 0.55 },
      depthOffset: (p: Particle) => (p.r[3] - 0.5) * popSize * 1.4 * p.u,
      speed: calm ? [1.2, 2.5] : [2.8, 5.8],
      drag: 6.5,
      size: [0.05, 0.082],
      aspect: [2.2, 4],
      sizeOver: keys([0, 1], [0.55, 0.85], [0.92, 0], [1, 0]),
      alphaOver: fall(0.45),
      color: ['core', 'primary', 'secondary'],
      glow: 1,
    });
    fx.sprites({
      name: 'pop',
      when: 'stop',
      at: 0.08,
      sprite: 'mote',
      count: popCount * 0.5 * k,
      emit: 0.02,
      life: [0.14, 0.25],
      from: { shape: 'disc', r: ballR * 0.6 },
      depthOffset: (p: Particle) => (p.r[3] - 0.5) * popSize * 1.2 * p.u,
      speed: calm ? [0.6, 1.5] : [1.4, 3.2],
      drag: 4.8,
      size: [0.052, 0.088],
      sizeOver: keys([0, 1], [0.55, 0.8], [0.92, 0], [1, 0]),
      alphaOver: fall(0.45),
      color: ['core', 'primary'],
      glow: 1,
    });
  }

  // ---- Sound and feel.
  fx.sound('rise', { volume: 0.5 });
  fx.sound('charge', { loop: true, volume: 0.65 });
  fx.sound('pop', { when: 'stop', at: 0.08, volume: 0.72 });
  if (!calm) {
    fx.feel({ when: 'stop', at: 0.08, shake: 0.09, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'charge.gather',
  kind: 'motes',
  objects: [],
  title: 'Charge up',
  category: 'charge',
  use: 'A character gathers power into a hand or weapon before a release: place it at the hand or weapon tip and stop it when the charge ends.',
  find: {
    en: ['charge up', 'charge up energy gathering', 'energy gathering', 'charge', 'gather power', 'power up', 'energy ball', 'focus energy', 'charging', 'build up'],
    zh: ['蓄力', '聚能', '充能', '凝聚能量', '蓄气', '能量球'],
  },
  events: ['charge.gather', 'absorb'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.4,
  // At gatherRadius 3.5 the contracting ring quad (3.5 x 1.18) reaches 4.13 units, and long outer streaks reach ~4.35.
  extentMax: 4.5,
  elemental: true,
  params: {
    gatherRadius: { default: 2, min: 1, max: 3.5, about: 'Distance in units from which streaks, motes and rings are pulled inward.' },
    streakRate: { default: 32, min: 0, max: 60, about: 'Thin energy streaks converging toward the ball per second, 0 for none.' },
    ballSize: { default: 0.42, min: 0.2, max: 0.9, about: 'Full radius of the central glowing ball in units once grown.' },
    moteRate: { default: 18, min: 0, max: 45, about: 'Glowing motes pulled straight into the ball per second, 0 for none.' },
    rings: {
      default: 3, min: 0, max: 6,
      about: 'Contracting rings snapping onto the ball per 2 s cycle; 3 is one every 0.66 s, 0 turns them off. Rounded to a whole number.',
    },
    flicker: { default: 1, min: 0, max: 2.5, about: 'Strength of the energy ball\'s corona shimmer and flicker while held; 0 holds it smooth.' },
    streakLength: { default: 1, min: 0.4, max: 2, about: 'Length of the converging streaks: 0.4 draws short darts, 2 long razor needles.' },
    popBurst: { default: 12, min: 0, max: 30, about: 'Sparks in the small pop burst when stopped; 0 ends with a quiet collapse.' },
  },
  variants: {
    plasma: {
      about: 'A volatile magenta-violet plasma charge with long razor streaks, rapid rings and a fiercely flickering core.',
      colors: ['#ff3da5', '#7a1cff', '#ffe07d'],
      params: { streakRate: 46, streakLength: 1.75, flicker: 2, rings: 4 },
    },
    solar: {
      about: 'A warm golden sun charge: a large, calm core drawing in a dense field of bright motes and slow rings.',
      colors: ['#ffd53d', '#ff7b1a', '#fff7cc'],
      params: { ballSize: 0.72, gatherRadius: 2.8, streakRate: 10, moteRate: 38, flicker: 0.35, rings: 2 },
    },
    void: {
      about: 'A dark arcane siphon: deep violet rings and sharp needles pulling swiftly from afar into a compact core.',
      colors: ['#7a4dff', '#1a0b3d', '#e0d4ff'],
      params: { ballSize: 0.3, gatherRadius: 3.1, streakRate: 48, moteRate: 8, rings: 5, popBurst: 20 },
    },
    quick: {
      about: 'A tight, snappy weapon charge: small gather field, fast tempo and a brisk pop.',
      speed: 1.4,
      params: { gatherRadius: 1.25, ballSize: 0.34, streakRate: 22, moteRate: 10, rings: 3, popBurst: 16 },
    },
    overcharge: {
      about: 'A massive unstable build-up: wide gather field, oversized blazing orb, rapid rings and a heavy pop.',
      params: { gatherRadius: 3.2, ballSize: 0.8, streakRate: 54, moteRate: 34, rings: 6, flicker: 2.2, popBurst: 28 },
      shake: 1.8,
      pitch: 0.85,
    },
  },
  source: 'energy-weapons/hand-gathering-light',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
