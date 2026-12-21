import { clamp01, defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { mudMound, mudPool, rockLump } from '../../shapes/mud-bury.ts';
import { mudSqueeze, pebbleRock } from '../../shapes/pebble-plug.ts';

type Params = 'plugSize' | 'pebbleSize' | 'rock' | 'rocks' | 'drops' | 'clods' | 'squelch' | 'wet';

/** Two seconds: 30 drawings at 15 fps toon and 24 at 12 fps pixel, so the loop has no stutter. */
const PERIOD = 2;
/** Seconds the mud plug and the pebble settle away after stop(). */
const RELEASE = 0.8;
/** Seconds between mud clod pulses; divides the 2 s period so the loop closes. */
const CLOD_PERIOD = 1;
/** Height of the unit dome mesh as a share of its radius. */
const DOME_PEAK = 0.966;

/** Holds solid parts a moment, then shrinks them shut well before the release ends so flat themes show no ghost. */
function shut(e: number): number {
  if (e < 0.25) return 1;
  if (e >= 0.9) return 0;
  return 1 - ease.in((e - 0.25) / 0.65);
}

/** Particles still in flight shrink away within the first third of the release. */
const shrinkFlight = keys([0, 1], [0.32, 0]);

/** Shared builder for the full and reduced-motion versions (calm keeps the same rock, gentler debris). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { plugSize, pebbleSize, rock, rocks: rockTurns, drops, clods, squelch, wet } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = plugSize * k;
  const P = pebbleSize * k;
  const cycles = Math.max(1, Math.round(rockTurns));
  const rockAmp = rock * (calm ? 0.72 : 1);
  const rockPhase = fx.rand.range(0, TAU);
  const rockTurn = fx.rand.range(-0.36, 0.36);
  const plugTurn = fx.rand.angle();
  const mudPhase = fx.rand.range(0, 9.5);
  const soft = fx.look.edge > 0.2;

  // Rocking angle: an uneven swing, a whole number of cycles per loop so the seam is clean.
  const rockAt = (u: number): number => {
    const w = TAU * cycles * u + rockPhase;
    return rockAmp * (0.82 * Math.sin(w) + 0.18 * Math.sin(2 * w + 0.6));
  };
  // The mud plug squashes and swells once per rock as the pebble bears down and lifts.
  const plugPulse = (u: number): number => 1 + 0.032 * Math.sin(TAU * cycles * u + rockPhase + 1.0);
  const plugR = (u: number): number => R * plugPulse(u);
  const plugTilt = (u: number): number => 0.028 * rockAmp * Math.sin(TAU * cycles * u + rockPhase);

  // A squeezed-up crown of mud on the base dome cradles the pebble; its peak sits just above the dome.
  const crownBase = 0.36 * R;
  const crownSize = (u: number): number => R * 0.68 * (1 + 0.05 * Math.sin(TAU * cycles * u + rockPhase + 1.0));
  // Where the pebble sits: its lower part pressed into the mud crown, most of it standing clear.
  const seatZ = (crownBase + DOME_PEAK * R * 0.68) * 1.02 + 0.44 * P;
  const collarH = 0.95 * R;

  // ---- 1. Wet mud slick spreading on the floor around the plug (the plug's ground contact).
  const slickR = (u: number): number => R * 1.28 * (1 + 0.02 * Math.sin(TAU * 2 * cycles * u + rockPhase));
  fx.shape(mudPool, {
    name: 'plug', space: 'ground', dur: PERIOD, loop: true,
    pos: [0, 0],
    size: (u) => slickR(u),
    color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.12,
    p: { recede: 0, phase: mudPhase, wet: Math.min(1, wet + 0.15), turn: plugTurn },
    close: { size: shut },
  });

  // ---- 2. The mud plug: a thick wet dome of mud on the floor, pulsing and sloshing under the rocking pebble.
  fx.mesh({
    name: 'plug', geometry: 'dome', count: 1, dur: PERIOD, loop: true,
    pos: [0, 0, 0], rot: plugTurn, tilt: plugTilt,
    variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    size: plugR, erode: 0, rim: 1.05, emissive: 0.12,
    color: 'primary', color2: 'secondary', color3: 'accent',
    close: { size: shut },
    fallback: {
      shape: mudMound,
      spec: {
        name: 'plug', dur: PERIOD, loop: true,
        pos: (u) => [0, 0.5 * plugR(u) * 1.02],
        size: (u) => plugR(u) * 1.02,
        color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.1,
        p: { erode: 0, wet: Math.min(1, wet + 0.1), lobes: 0.9, turn: plugTurn, phase: mudPhase },
        close: { size: shut },
      },
    },
  });

  // ---- 2b. The crown and two slumping lobes of thick mud on the plug: the mud squeezes up under the pebble.
  fx.mesh({
    name: 'plug', geometry: 'dome', count: 1, dur: PERIOD, loop: true,
    pos: [0, 0, crownBase], rot: plugTurn + 0.7, tilt: (u) => -0.05 * rockAmp * Math.sin(TAU * cycles * u + rockPhase),
    variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    size: crownSize, erode: 0, rim: 1.08, emissive: 0.14,
    color: 'primary', color2: 'secondary', color3: 'accent',
    close: { size: shut },
    fallback: 'none',
  });
  for (let i = 0; i < 2; i += 1) {
    const a = plugTurn + 0.6 + i * 2.4 + fx.rand.range(-0.25, 0.25);
    const lobeSize = (i === 0 ? 0.5 : 0.42) * R;
    const ph = rockPhase + 0.7 + i * 1.9;
    fx.mesh({
      name: 'plug', geometry: 'dome', count: 1, dur: PERIOD, loop: true,
      pos: [Math.cos(a) * (i === 0 ? 0.64 : 0.58) * R, Math.sin(a) * (i === 0 ? 0.64 : 0.58) * R, -0.12 * R], rot: a,
      tilt: (u) => 0.04 * Math.sin(TAU * cycles * u + ph),
      variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
      size: (u) => lobeSize * (1 + 0.05 * Math.sin(TAU * cycles * u + ph)),
      erode: 0, rim: 1.0, emissive: 0.1,
      color: 'primary', color2: 'secondary', color3: 'accent',
      close: { size: shut },
      fallback: 'none',
    });
  }

  // ---- 3. The single pebble: a faceted stone perched on the mud crown, rocking side to side and never sinking.
  fx.mesh({
    name: 'pebble', geometry: 'chunks', count: 1, dur: PERIOD, loop: true,
    pos: [0, 0, seatZ], rot: rockTurn, tilt: rockAt,
    variation: 0, speed: 0, lift: 0, gravity: 0, spin: 0,
    size: P, erode: 0, rim: 1.0, emissive: 0.08,
    color: 'accent', color2: 'secondary', color3: 'core',
    close: { size: shut },
    fallback: {
      shape: pebbleRock,
      spec: {
        name: 'pebble', dur: PERIOD, loop: true,
        pos: [0, seatZ],
        size: P * 1.22,
        color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.05,
        p: { rock: rockAt, wet: Math.min(1, wet + 0.15), turn: rockTurn },
        close: { size: shut },
      },
    },
  });

  // ---- 4. Rings of mud squeezed out around the plug base on the floor, two staggered each rock cycle.
  const ringPeriod = PERIOD / (2 * cycles);
  const outerPhys = R * (1.05 + 0.30 * squelch);
  const ringQuad = outerPhys / 0.82;
  const ringStartUv = (0.84 * R) / ringQuad;
  const ringW = 0.075 + 0.02 * Math.min(1.2, squelch);
  for (let i = 0; i < 2; i += 1) {
    const phase0 = (i * 0.5 + fx.rand.next() * 0.12) % 1;
    fx.shape(mudSqueeze, {
      name: 'squeeze', space: 'ground', at: i * ringPeriod * 0.5, dur: ringPeriod, loop: true,
      size: ringQuad,
      color: 'accent', color2: 'secondary', color3: 'primary',
      glow: soft ? 0.16 : 0,
      p: {
        radius: ramp(ringStartUv, 0.70, ease.outCubic),
        width: (u) => ringW * keys([0, 0], [0.12, 1], [0.5, 0.78], [0.86, 0.35], [1, 0])(u),
        phase: (u) => (phase0 + u) % 1,
        wet: Math.min(1, wet + 0.1),
      },
      close: { size: shut, p: { width: shut } },
    });
  }

  // ---- 5. Wet mud droplets squeezed up around the pebble in three dimensions, arcing up and back under gravity.
  if (drops > 0) {
    fx.field({
      name: 'spatter', sprite: 'mote', dur: PERIOD, loop: true,
      rate: drops * fx.intensity * (calm ? 0.4 : 1),
      life: [0.26, 0.5],
      from3d: { shape: 'cone', r: 0.22 * R, h: 0.14 * R, at: [0, collarH, 0] },
      speed: [0.9 * k, 2.2 * k * (calm ? 0.6 : 1)],
      gravity: 6 * k * (calm ? 0.8 : 1), drag: 0.45,
      size: [0.03 * k, 0.065 * k], aspect: [1, 1.6], rot: [0, TAU], spin: [-3, 3],
      sizeOver: keys([0, 0.45], [0.2, 1], [0.72, 0.85], [1, 0]),
      alphaOver: keys([0, 1], [0.68, 1], [0.96, 0]),
      color: ['accent', 'primary', 'secondary'], glow: 0.08,
      close: { size: shrinkFlight },
    });
  }

  // ---- 6. Mud clods popped out of the plug once a second, tumbling out and falling back under real gravity.
  if (clods > 0) {
    const clodSize = 0.062 * k;
    const clodCurve = keys([0, 0], [0.05, 1], [0.30, 1], [0.44, 0], [1, 0]);
    const clodSizeAt = (u: number): number => clodSize * clodCurve(u);
    fx.mesh({
      name: 'clods', geometry: 'chunks',
      count: Math.max(1, Math.round(clods * fx.intensity * (calm ? 0.4 : 1))),
      dur: CLOD_PERIOD, loop: true,
      pos: [0, 0, collarH], radius: 0.30 * R, rot: plugTurn,
      variation: 0.35, speed: 1.45 * k, lift: 1.9 * k * (calm ? 0.75 : 1), gravity: 12.5 * k, drag: 0.4, spin: 6.5,
      size: clodSizeAt, erode: 0, rim: 0.9, emissive: 0.06,
      color: 'primary', color2: 'secondary', color3: 'accent',
      close: { size: shut },
      fallback: {
        shape: rockLump,
        spec: {
          name: 'clods', dur: CLOD_PERIOD, loop: true,
          pos: (u): Vec2 => {
            const s = clodSizeAt(u) * 1.15;
            const f = clamp01(u / 0.44);
            const arc = Math.sin(Math.PI * f) * 0.32 * R;
            const out = ease.outCubic(f) * 0.5 * R;
            return [out * Math.cos(plugTurn), 0.62 * s + collarH * 0.55 + arc];
          },
          size: (u) => clodSizeAt(u) * 1.15,
          color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.05,
          p: { erode: 0, round: 0.82, wet: Math.min(1, wet + 0.2), turn: plugTurn },
          close: { size: shut },
        },
      },
    });
  }

  // ---- 7. Wet glints twinkling over the fresh mud as the sheen catches the light.
  fx.field({
    name: 'glints', sprite: 'mote', dur: PERIOD, loop: true,
    rate: Math.max(1, Math.round((4 + wet * 26) * fx.intensity * (calm ? 0.5 : 1))),
    life: [0.3, 0.5],
    from3d: { shape: 'box', w: 1.45 * R, h: 0.5 * R, d: 1.3 * R, at: [0, 0.46 * R, 0] },
    speed: [0.02, 0.15], drag: 2, dragZ: 2,
    size: [0.03 * k, 0.062 * k], aspect: [1, 1.5], rot: [0, TAU],
    sizeOver: keys([0, 0.15], [0.1, 1], [0.45, 0.55], [0.72, 0.95], [1, 0]),
    alphaOver: keys([0, 0], [0.14, 1], [0.42, 0.3], [0.68, 0.95], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.95,
    close: { size: shrinkFlight },
  });

  // ---- Sound: soft wet squelching while it rocks, a wet plop as the mud settles on stop.
  fx.sound('bubble', { loop: true, volume: calm ? 0.14 : 0.22, pitch: 0.58 });
  fx.sound('water', { loop: true, volume: calm ? 0.1 : 0.16, pitch: 0.7 });
  fx.sound('drip', { when: 'stop', volume: 0.28, pitch: 0.72 });
  fx.sound('pop', { when: 'stop', volume: 0.22, pitch: 0.6 });
}

export default defineEffect({
  id: 'earth.pebble-rocking-mud',
  title: 'Pebble rocking on mud plug',
  category: 'earth',
  use: 'Place on a patch of ground when a single pebble should stay perched and rock on a bulging mud plug, squeezing out wet rings, droplets and clods without sinking beneath the mud.',
  find: {
    en: ['pebble rocking on mud plug', 'pebble rocking', 'rocking stone on mud', 'pebble on mud plug', 'mud plug', 'pebble wobbling on mud mound', 'stone rocking on mud', 'mud squelch'],
    zh: ['泥塞上摇晃的石子', '石子摇晃泥塞', '泥塞上的鹅卵石', '泥浆上摇晃的石头', '泥塞 石子'],
  },
  events: ['debuff.slow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.55,
  extentMax: 2.1,
  center: [0, 0.5],
  kind: 'jolt',
  objects: ['pebble', 'plug'],
  elemental: true,
  params: {
    plugSize: { default: 0.86, min: 0.62, max: 1.14, about: 'Radius of the mud plug dome on the ground, in units.' },
    pebbleSize: { default: 0.4, min: 0.26, max: 0.52, about: 'Radius of the single pebble perched on the plug.' },
    rock: { default: 0.55, min: 0.15, max: 0.85, about: 'How far the pebble tips to each side as it rocks, in radians.' },
    rocks: { default: 2, min: 1, max: 4, about: 'Full rock cycles per loop; rounded to a whole number so the loop has no jump.' },
    drops: { default: 26, min: 0, max: 48, about: 'Mud droplets squeezed up around the pebble per second; 0 for none.' },
    clods: { default: 5, min: 0, max: 12, about: 'Mud clods popped out of the plug per pulse; 0 for none.' },
    squelch: { default: 1, min: 0.4, max: 1.6, about: 'How far the wet squeeze rings spread around the plug base, relative to its radius.' },
    wet: { default: 0.7, min: 0.2, max: 1, about: 'Wet gloss on the mud and how many glints twinkle on its surface.' },
  },
  variants: {
    clayHeavy: {
      about: 'Thick red clay: a broad heavy plug with a slow deep rock, big clods and glossy wet rings.',
      colors: ['#b56b42', '#5e3420', '#f0b27a', '#ffe8cc'],
      params: { plugSize: 1.05, pebbleSize: 0.44, rock: 0.62, rocks: 1, drops: 30, clods: 9, squelch: 1.35, wet: 0.65 },
      speed: 0.85,
    },
    siltRunny: {
      about: 'Runny pale silt: a low glossy plug with a small pebble rocking fast as rings race wide and droplets spray.',
      colors: ['#9aa0a2', '#565d60', '#d7e0e2', '#f5fafb'],
      params: { plugSize: 0.8, pebbleSize: 0.34, rock: 0.36, rocks: 4, drops: 44, clods: 3, squelch: 1.55, wet: 0.95 },
      speed: 1.15,
    },
    boulderPerch: {
      about: 'A big boulder barely rocking on a tall dark mud plug, with heavy clods and only a trickle of mud.',
      colors: ['#77706a', '#3a332e', '#b9ada0', '#f5efe8'],
      params: { plugSize: 1.14, pebbleSize: 0.52, rock: 0.16, rocks: 1, drops: 10, clods: 10, squelch: 1.45, wet: 0.4 },
      speed: 0.8,
    },
    spatterPop: {
      about: 'A small lively plug with a small pebble tipping hard and fast, spraying clods and droplets all around.',
      colors: ['#8a6a3f', '#472f17', '#e0b46c', '#fff0c8'],
      params: { plugSize: 0.7, pebbleSize: 0.3, rock: 0.82, rocks: 4, drops: 38, clods: 12, squelch: 0.85, wet: 0.85 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
