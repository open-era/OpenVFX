import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { powerFlames, powerRing } from '../../shapes/power-aura.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'height' | 'radius' | 'surge' | 'tongues' | 'streaks' | 'sparks' | 'pebbles' | 'core' | 'flare';

const UP = Math.PI / 2;
// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), and 3 surges per period lands every 0.667 s.
const PERIOD = 2;
const SURGE_PERIOD = PERIOD / 3;
// Seconds the standing blaze takes to rise.
const OPEN = 0.2;
// Seconds the ending takes after stop(): flares up once, then drops away cleanly to zero.
const RELEASE = 0.6;
// Baseline y0 = -0.88 and standing flame half-height 0.64 span 1.28 in uv, leaving ample headroom so tongues and stop flare stay sharp.
const FLAME_Y0 = 0.88;
const FLAME_H = 0.64;
const FLAME_SPAN = FLAME_H * 2;
// Extra quad margin for expanding rings so their glow is never clipped into flat sides.
const ROOM = 1.24;

/** Flame height multiplier over the release: flares up once, then drops smoothly back down to the feet and vanishes. */
function flareDropHeight(flare: number): (e: number) => number {
  const peak = 1 + 0.08 * Math.min(flare, 2);
  return (e) => {
    if (e < 0.22) return 1 + (peak - 1) * ease.outCubic(e / 0.22);
    if (e < 0.8) return peak * (1 - ease.in((e - 0.22) / 0.58));
    return 0;
  };
}

/** Flame width multiplier over the release: puffs outward on the flare, then pinches shut as it drops away. */
function flareDropWidth(flare: number): (e: number) => number {
  const peak = 1 + 0.13 * Math.min(flare, 2);
  return (e) => {
    if (e < 0.2) return 1 + (peak - 1) * ease.out(e / 0.2);
    if (e < 0.78) return peak * (1 - ease.in((e - 0.2) / 0.58));
    return 0;
  };
}

/** Ring size multiplier over the release: kicks outward on the flare, then collapses cleanly into the feet. */
function ringClose(flare: number): (e: number) => number {
  const peak = 1 + 0.1 * Math.min(flare, 2);
  return (e) => {
    if (e < 0.2) return 1 + (peak - 1) * ease.out(e / 0.2);
    if (e < 0.76) return peak * (1 - ease.in((e - 0.2) / 0.56));
    return 0;
  };
}

/** Both normal and reduced-motion versions share one builder; `calm` holds the flames steady with no shake or flicker. */
function make(fx: Fx<Params>, calm: boolean): void {
  const H = fx.p.height;
  const R = fx.p.radius;
  const surge = calm ? 0 : fx.p.surge;
  const tongues = fx.p.tongues * (calm ? 0.5 : 1);
  const flare = fx.p.flare;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Outer flame teardrop quad: uv.y = -0.88 seats into the floor ring so flame tongues visibly pour right out of it.
  const quadH = H / FLAME_SPAN;
  const quadW = R * 1.56;
  const flamePos: readonly [number, number] = [0, FLAME_Y0 * quadH - 0.28 * R];

  // Tight inner hot core hugging the fighter's torso, scaled by `core` while leaving the upper crown open for streaks.
  const coreWidth = 0.22 + 0.14 * fx.p.core;
  const coreHeight = FLAME_H * (0.5 + 0.1 * Math.min(fx.p.core, 1.6));

  const minTone = Math.max(0.42, 0.86 - 0.22 * flare);
  const flameShared = {
    opening: OPEN,
    startTone: minTone,
    width: 0.6,
    height: FLAME_H,
    tongues,
    surge,
    surges: calm ? 0 : 3,
    flow: calm ? 0 : 2,
    coreMix: 0,
    hollow: 0.58,
    phase,
    solid: flat ? 1 : 0,
    tone: 1,
  };
  const coreShared = {
    ...flameShared,
    width: coreWidth,
    height: coreHeight,
    tongues: tongues * 0.5,
    flow: calm ? 0 : 3,
    coreMix: 1,
    hollow: 0.15,
    phase: (phase + 0.37) % 1,
  };
  const ringShared = {
    opening: OPEN,
    startTone: minTone,
    radius: 0.68,
    width: 0.095 * Math.sqrt(chunk),
    teeth: tongues,
    surge,
    surges: calm ? 0 : 3,
    flow: calm ? 0 : 2,
    phase,
    solid: flat ? 1 : 0,
    tone: 1,
  };

  // On stop: the blaze flares upward and flashes hot, then drops away cleanly into the feet before the release ends.
  const flareTone = keys([0, 1], [0.16, minTone], [0.46, 1]);
  const flameClose = {
    size: keys([0, 1], [0.8, 1], [0.88, 0]),
    p: { height: flareDropHeight(flare), width: flareDropWidth(flare), tone: flareTone },
  };
  const ringClosing = {
    size: ringClose(flare),
    p: { tone: flareTone },
  };
  const shrinkOut = { size: keys([0, 1], [0.2, 1.18], [0.42, 0]) };
  const surgeBeat = pulse(3);

  // ---- Ground layers first: every floor ring and shockwave sits cleanly underneath the rising flames.

  // Opening floor ring and shockwave.
  fx.shape(powerRing, {
    name: 'ring', space: 'ground', size: 1.24 * R,
    color: fx.recoloured('ring') ? 'secondary' : 'primary', color2: 'core', color3: 'secondary', glow: 0.75,
    p: ringShared, close: ringClosing,
  });
  const openRingDur = 0.32;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', loop: false, space: 'ground', dur: openRingDur, size: 1.42 * R * ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.32 / ROOM, 0.92 / ROOM, ease.outCubic), width: ramp(0.11 * Math.min(flare, 1.5), 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', loop: false, space: 'ground', dur: openRingDur, size: 1.42 * R * ROOM,
      color: 'primary', color2: 'core', glow: 0.9, alpha: fall(0.15, ease.out),
      p: { radius: ramp(0.3 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out), bloom: 0.75 * Math.min(flare, 1.5) },
    });
  }

  // Expanding surge shock ripple every 0.667 s (SURGE_PERIOD divides PERIOD cleanly 3x).
  if (!calm && surge > 0.05) {
    const sScale = Math.min(1, surge / 1.4);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ring', at: OPEN, dur: SURGE_PERIOD, space: 'ground', size: 1.44 * R * ROOM,
        color: 'primary', color2: 'core', glow: 0,
        p: {
          radius: ramp(0.48 / ROOM, 0.9 / ROOM, ease.outCubic),
          width: ramp((0.055 + 0.04 * sScale) / ROOM, 0, ease.out),
        },
        close: { size: keys([0, 1], [0.35, 0]) },
      });
    } else {
      fx.shape(ring, {
        name: 'ring', at: OPEN, dur: SURGE_PERIOD, space: 'ground', size: 1.44 * R * ROOM,
        color: 'primary', color2: 'core', glow: 0.85,
        alpha: keys([0, 0], [0.14, 0.3 + 0.36 * sScale], [0.82, 0], [1, 0]),
        p: {
          radius: ramp(0.45 / ROOM, 0.92 / ROOM, ease.outCubic),
          width: ramp((0.06 + 0.03 * sScale) / ROOM, 0.018 / ROOM, ease.out),
          bloom: 0.6,
        },
        close: { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 0]) },
      });
    }
  }

  // Stop-flare floor shockwave ring (drawn beneath the flaring flames).
  const stopRingDur = RELEASE * 0.55;
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', when: 'stop', dur: stopRingDur, space: 'ground', size: 1.46 * R * ROOM,
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.54 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.12 * Math.min(flare, 1.4), 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', when: 'stop', dur: stopRingDur, space: 'ground', size: 1.46 * R * ROOM,
      color: 'core', color2: 'primary', glow: 0.9, alpha: keys([0, 0.85], [0.22, 0.95], [1, 0]),
      p: { radius: ramp(0.52 / ROOM, 0.94 / ROOM, ease.outCubic), width: ramp(0.1 / ROOM, 0.02 / ROOM, ease.out), bloom: 0.8 },
    });
  }

  // ---- Upright body blaze: soft body halo, outer roaring flame teardrop, tight hot body core.

  // Soft outer body halo behind the flames (soft themes only so flat themes stay crisp and un-dithered).
  if (soft) {
    fx.shape(glow, {
      name: 'core', pos: [0, H * 0.4], size: [R * (0.9 + 0.3 * fx.p.core), H * 0.6],
      color: 'primary', color2: 'core', glow: 0.85,
      alpha: (u) => (0.16 + 0.11 * fx.p.core) * (0.8 + 0.28 * surge * surgeBeat(u)),
      p: { power: 1.9 },
      close: { size: flareDropWidth(flare), alpha: keys([0, 1], [0.22, 1.3], [0.75, 0]) },
    });
  }

  // Standing outer engulfing flame teardrop of roaring upward energy tongues.
  fx.shape(powerFlames, {
    name: 'flames', pos: flamePos, size: [quadW, quadH],
    color: 'primary', color2: fx.recoloured('flames') ? 'accent' : 'core', color3: 'secondary', glow: 0.55,
    p: flameShared, close: flameClose,
  });

  // Standing tight hot inner core hugging the body.
  fx.shape(powerFlames, {
    name: 'core', pos: flamePos, size: [quadW, quadH],
    color: fx.recoloured('core') ? 'secondary' : 'primary',
    color2: fx.recoloured('core') ? 'accent' : 'core', color3: 'secondary', glow: 0.72, alpha: flat ? 1 : 0.68,
    p: coreShared, close: flameClose,
  });

  // ---- Particles: upward racing streaks inside the blaze, hopping floor sparks, shedding embers, hopping pebbles.

  // Opening ignition bursts.
  fx.sprites({
    name: 'streaks', loop: false, sprite: 'spark', count: fx.p.streaks > 0 ? (7 + 6 * flare) * k : 0, emit: 0.14, life: [0.24, 0.42],
    from: { shape: 'box', w: R * 1.35, h: 0.35, at: [0, 0.15] }, dir: UP, spread: 0.14,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
    speed: [H * 0.9, H * 1.45], gravity: -H * 1.65, drag: 0.65,
    size: [0.044, 0.068], aspect: [2.8, 4.4], rot: 'velocity', sizeOver: bump(0.25), alphaOver: fade(0.08, 0.35),
    color: ['core', 'primary', 'primary'], glow: 1,
  });
  fx.sprites({
    name: 'sparks', loop: false, sprite: 'spark', count: fx.p.sparks > 0 ? (10 * flare) * k : 0, emit: 0.12, life: [0.28, 0.46],
    from: { shape: 'ring', r: R * 1.04 }, dir: UP, spread: 1.6,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.0 + 0.5 * p.u),
    speed: [2.1, 3.8], gravity: 11.5, drag: 1.4,
    size: [0.055, 0.088], aspect: [1.5, 2.5], rot: 'velocity', sizeOver: fall(0.35), alphaOver: fade(0.05, 0.3),
    color: ['core', 'primary', 'accent'], glow: 1,
  });
  fx.sprites({
    name: 'pebbles', loop: false, sprite: 'shard', count: fx.p.pebbles > 0 ? (7 * flare) * k : 0, emit: 0.12, life: [0.32, 0.48],
    from: { shape: 'ring', r: R * 1.08 }, dir: UP, spread: 1.5,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.05 + 0.45 * p.u),
    speed: [2.1, 3.6], gravity: 13.5, drag: 0.85,
    size: [0.078, 0.125], aspect: [1.0, 1.45], rot: [0, TAU], spin: calm ? 0 : [-11, 11],
    sizeOver: keys([0, 0.6], [0.14, 1], [0.78, 0.88], [1, 0]), alphaOver: fade(0.05, 0.18),
    color: ['secondary', 'primary', 'secondary'], glow: 0.15,
  });

  // Standing fast streaks racing upward from the feet all the way into the flame crown. Max life 0.5 s divides PERIOD (2 s).
  fx.sprites({
    name: 'streaks', sprite: 'spark', rate: fx.p.streaks * fx.intensity, life: [0.28, 0.5],
    from: { shape: 'box', w: R * 1.38, h: 0.45, at: [0, 0.15] }, dir: UP, spread: 0.12,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
    speed: calm ? [H * 0.65, H * 1.0] : [H * 0.9, H * 1.4],
    gravity: calm ? -H * 0.65 : -H * 1.65, drag: 0.65,
    size: [0.044, 0.068], aspect: [2.8, 4.4], rot: 'velocity',
    sizeOver: keys([0, 0.35], [0.15, 1], [0.78, 0.8], [1, 0.15]), alphaOver: fade(0.1, 0.3),
    color: ['core', 'primary', 'primary'], glow: 1, close: shrinkOut,
  });

  // Small sparks hopping off the floor ring (positive gravity -> real ballistic floor hops).
  fx.sprites({
    name: 'sparks', sprite: 'spark', rate: fx.p.sparks * 0.55 * fx.intensity, life: [0.3, 0.5],
    from: { shape: 'ring', r: R * 1.06 }, dir: UP, spread: 1.5,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.02 + 0.45 * p.u),
    speed: calm ? [1.2, 2.0] : [1.8, 3.3], gravity: 11.5, drag: 1.1,
    size: [0.052, 0.086], aspect: [1.5, 2.5], rot: 'velocity',
    sizeOver: keys([0, 0.5], [0.14, 1], [0.8, 0.85], [1, 0]), alphaOver: fade(0.05, 0.22),
    color: ['core', 'primary', 'accent'], glow: 1, close: shrinkOut,
  });

  // Buoyant ember sparks shedding upward off the roaring flame tongues.
  fx.sprites({
    name: 'sparks', sprite: 'mote', rate: fx.p.sparks * 0.45 * fx.intensity, life: [0.55, 1.0],
    from: { shape: 'box', w: R * 1.45, h: H * 0.35, at: [0, H * 0.32] }, dir: UP, spread: 0.35,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.6 * R,
    speed: calm ? [0.55, 1.0] : [0.85, 1.65], gravity: -H * 0.72, drag: 1.55,
    wobble: calm ? undefined : { amp: 0.14, freq: 2.0 },
    size: [0.054, 0.09], sizeOver: keys([0, 0.3], [0.16, 1], [0.78, 0.75], [1, 0]), alphaOver: fade(0.08, 0.28),
    color: ['core', 'primary', 'secondary'], glow: 1, close: shrinkOut,
  });

  // Small pebbles hopping and tumbling on the floor around the feet.
  fx.sprites({
    name: 'pebbles', sprite: 'shard', rate: fx.p.pebbles * fx.intensity, life: [0.32, 0.5],
    from: { shape: 'ring', r: R * 1.1 }, dir: UP, spread: 1.45,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.06 + 0.45 * p.u),
    speed: calm ? [1.3, 2.2] : [2.0, 3.4], gravity: 13.5, drag: 0.8,
    size: [0.078, 0.125], aspect: [1.0, 1.45], rot: [0, TAU], spin: calm ? 0 : [-10, 10],
    sizeOver: keys([0, 0.5], [0.12, 1], [0.8, 0.88], [1, 0]), alphaOver: fade(0.05, 0.18),
    color: ['secondary', 'primary', 'secondary'], glow: 0.15, close: shrinkOut,
  });

  // Stop-flare upward bursts (streaks, sparks, pebbles).
  fx.sprites({
    name: 'streaks', when: 'stop', sprite: 'spark', count: fx.p.streaks > 0 ? (7 + 7 * flare) * k : 0, emit: 0.12, life: [0.22, 0.36],
    from: { shape: 'box', w: R * 1.38, h: 0.45, at: [0, 0.18] }, dir: UP, spread: 0.18,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.5 * R,
    speed: [H * 1.05, H * 1.65], gravity: -H * 1.5, drag: 0.7,
    size: [0.048, 0.074], aspect: [2.8, 4.4], rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.25, 1], [0.75, 0.75], [1, 0]), alphaOver: fade(0.05, 0.15),
    color: ['core', 'primary', 'primary'], glow: 1,
  });
  fx.sprites({
    name: 'sparks', when: 'stop', sprite: 'spark', count: fx.p.sparks > 0 ? (10 * flare) * k : 0, emit: 0.1, life: [0.24, 0.38],
    from: { shape: 'ring', r: R * 1.06 }, dir: UP, spread: 1.5,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.02 + 0.5 * p.u),
    speed: [2.1, 3.7], gravity: 12, drag: 1.3,
    size: [0.055, 0.088], aspect: [1.5, 2.6], rot: 'velocity',
    sizeOver: keys([0, 0.8], [0.7, 0.85], [1, 0]), alphaOver: fade(0.05, 0.15),
    color: ['core', 'primary', 'accent'], glow: 1,
  });
  fx.sprites({
    name: 'pebbles', when: 'stop', sprite: 'shard', count: fx.p.pebbles > 0 ? (6 * flare) * k : 0, emit: 0.08, life: [0.26, 0.4],
    from: { shape: 'ring', r: R * 1.1 }, dir: UP, spread: 1.4,
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (1.06 + 0.45 * p.u),
    speed: [1.9, 3.2], gravity: 14, drag: 0.9,
    size: [0.076, 0.12], aspect: [1.0, 1.45], rot: [0, TAU], spin: calm ? 0 : [-10, 10],
    sizeOver: keys([0, 0.7], [0.75, 0.85], [1, 0]), alphaOver: fade(0.05, 0.15),
    color: ['secondary', 'primary', 'secondary'], glow: 0.15,
  });

  // Pulsing body light paired with the `core` part.
  fx.light({
    name: 'core', pos: [0, H * 0.45], color: 'primary',
    intensity: (u) => 1.05 + 0.35 * surge * surgeBeat(u),
    radius: R * 3.4 + 1,
    close: { alpha: keys([0, 1], [0.22, 1.45], [0.8, 0]) },
  });

  // ---- Sound & camera feel
  fx.sound('rise', { volume: 0.75 });
  fx.sound('charge', { loop: true, volume: 0.7 });
  fx.sound('whoosh', { when: 'stop', volume: 0.75, pitch: 1.15 });
  if (!calm) {
    fx.feel({ shake: 0.14 * Math.min(flare, 1.6), zoom: 0.025 * Math.min(flare, 1.6) });
    fx.feel({ when: 'stop', shake: 0.12 * Math.min(flare, 1.6), zoom: 0.02 * Math.min(flare, 1.6) });
  }
}

export default defineEffect({
  id: 'aura.power',
  title: 'Power aura',
  category: 'aura',
  kind: 'glow',
  objects: [],
  use: 'A fighter powers up and energy pours off them in a tall engulfing blaze; play at their feet and stop when the power-up ends.',
  find: {
    en: ['power aura', 'power up aura', 'upgrade chosen power up aura', 'upgrade aura', 'power up', 'charge aura', 'battle aura', 'energy aura', 'fighting aura', 'blaze aura', 'ki aura', 'attack buff'],
    zh: ['蓄力光环', '爆发气场', '气焰', '能量光环', '战斗光环', '斗气', '力量光环'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.5,
  // Tall teardrop rises well above the feet while the floor ring sits under them.
  center: [0, 1.0],
  // At height 3.8, radius 1.6 and flare 2, the flame quad reaches y = 5.13 (+4.13 from center) and the surge ring reaches y = -2.9 (-3.9 from center).
  extentMax: 4.3,
  elemental: true,
  params: {
    height: { default: 2.6, min: 1.4, max: 3.8, about: 'Height of the flame teardrop above the feet, in units; 2.6 licks well above a character.' },
    radius: { default: 0.98, min: 0.55, max: 1.6, about: 'Radius of the floor ring and width of the engulfing blaze around the body, in units.' },
    surge: { default: 1, min: 0, max: 2.2, about: 'Strength of the 0.66 s upward energy surges and floor ripples; 0 holds the blaze steady.' },
    tongues: { default: 1, min: 0.25, max: 2, about: 'Wildness of the flame-shaped tongues licking off the sides and crown; 0.25 is sleek, 2 is ragged roaring fire.' },
    streaks: { default: 22, min: 0, max: 50, about: 'Fast vertical energy streaks racing upward inside the blaze per second, 0 for none.' },
    sparks: { default: 18, min: 0, max: 45, about: 'Sparks hopping off the floor ring and shedding off the blaze per second, 0 for none.' },
    pebbles: { default: 12, min: 0, max: 32, about: 'Small pebbles hopping and tumbling on the floor around the feet per second, 0 for none.' },
    core: { default: 1, min: 0.3, max: 1.8, about: 'Width and heat of the bright inner core hugging the body.' },
    flare: { default: 1, min: 0.2, max: 2, about: 'Strength of the opening ignition and the final flare-up when the aura stops.' },
  },
  variants: {
    golden: {
      about: 'A radiant golden awakening: taller blazing gold flames with wilder tongues, strong surges and dense upward streaks.',
      colors: ['#ffd43b', '#ff7b00', '#fff8d6'],
      params: { height: 3.2, surge: 1.7, tongues: 1.6, streaks: 40, sparks: 32 },
    },
    berserk: {
      about: 'A fierce crimson battle rage: wide, ragged flame tongues surging hard with heavy floor pebbles and extra camera shake.',
      colors: ['#ff2a3c', '#7a0018', '#ff9d5c'],
      params: { radius: 1.3, surge: 2, tongues: 1.9, pebbles: 28, core: 1.4 },
      shake: 1.8,
      pitch: 0.85,
    },
    arcane: {
      about: 'A sleek violet focus aura: narrow smooth energy sheath with diamond streaks, gentle pulses and no floor pebbles.',
      colors: ['#9b4dff', '#3c0f8f', '#e6ccff'],
      shapes: { spark: 'diamond' },
      params: { radius: 0.75, tongues: 0.35, surge: 0.4, streaks: 32 },
      parts: { pebbles: { off: true } },
      pitch: 1.25,
    },
    ember: {
      about: 'A low smouldering power stance: compact height, calm pulse and sparse sparks for an idle charge.',
      colors: ['#ff6a1a', '#991b00', '#ffe07a'],
      params: { height: 1.6, radius: 0.7, surge: 0.3, streaks: 8, sparks: 10, pebbles: 4, core: 0.6 },
      speed: 0.75,
      volume: 0.6,
      shake: 0.3,
    },
    storm: {
      about: 'A crackling electric power-up: tall jagged blue-white energy with fast streaks, dense sparks and bright jitter.',
      colors: ['#38d9ff', '#0055cc', '#e8fbff'],
      jitter: 0.45,
      speed: 1.3,
      params: { height: 3, tongues: 1.7, streaks: 44, sparks: 38, pebbles: 16 },
      sounds: { charge: 'zap' },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
