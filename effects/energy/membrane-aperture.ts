import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { membraneFilm, membraneRim, membraneVeil } from '../../shapes/membrane-aperture.ts';

type Param =
  | 'filmSize' | 'maxHole' | 'openTime' | 'jag' | 'veins' | 'rimThick'
  | 'mist' | 'shreds' | 'sparks' | 'shredSpeed' | 'glowSpread';

const DURATION = 1.8;

/** Shared builder for the full and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { filmSize, maxHole, openTime, jag, veins, rimThick, mist, shreds, sparks, shredSpeed, glowSpread } = fx.p;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const FS = filmSize * k;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next();
  const loud = calm ? 0.55 : 1;

  // Timing, in seconds: the film holds taut, a bright seam tears open in its middle, the ragged lip widens,
  // its hot rim rides outward, and the whole film thins out and vanishes.
  const T0 = 0.04;
  const openAt = T0 + openTime;
  const fullOpen = 0.48 * maxHole;
  const openFrac = (t: number): number => ease.outCubic(clamp01((t - T0) / openTime));
  const holeUV = (t: number): number => 0.012 + (fullOpen - 0.012) * openFrac(t);
  const rimWUV = (t: number): number => (0.016 + 0.05 * rimThick) * (0.55 + 0.45 * openFrac(t));
  const rimUnits = (t: number): number => holeUV(t) * FS;
  const fadeIn = keys([0, 0], [0.03, 1], [0.72, 1], [0.97, 0], [1, 0]);
  const heatAt = (u: number): number => (0.55 + 0.45 * openFrac(u * D)) * keys([0, 1], [0.72, 1], [0.97, 0.5], [1, 0])(u);

  // 1. Luminous mist pouring up out of the widening opening: ray-marched in 3D hosts, a soft wisp otherwise.
  //    Drawn first so the film and its hot rim sit in front of the plume welling up from beneath it.
  const mistDur = D - 0.05;
  const mistEnv = keys([0, 0], [0.07, 0.7], [0.36, 1], [0.7, 0.82], [0.95, 0], [1, 0]);
  const mistAlpha = (u: number): number => Math.min(1, 0.55 + 0.45 * mist) * keys([0, 0], [0.06, 1], [0.72, 0.95], [0.96, 0], [1, 0])(u);
  fx.volume({
    name: 'mist', material: 'holy', fallback: membraneVeil,
    at: 0.05, dur: mistDur,
    pos: (u: number) => [0, 0.18 + 0.76 * ease.outCubic(u)],
    size: [
      (u: number) => FS * 0.30 * (0.34 + 0.72 * openFrac(u * mistDur + 0.05)),
      (u: number) => FS * 0.32 * (0.30 + 0.80 * openFrac(u * mistDur + 0.05)),
    ],
    thickness: 0.82,
    density: (u: number) => (flat ? 1 : mist * 0.68 * mistEnv(u)),
    turbulence: 0.9, flow: 0.55,
    color: 'core', color2: 'primary', color3: 'secondary',
    alpha: mistAlpha,
    glow: soft ? 0.28 : 0,
    p: { age: (u: number) => clamp01(u * 1.05), drift: 0.22 },
  });

  // 2. The luminous membrane film lying taut on the ground: radial folds stretch and darken as the hole widens.
  fx.shape(membraneFilm, {
    name: 'membrane', space: 'ground', dur: D, size: FS,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.2 : 0.05,
    alpha: fadeIn,
    p: {
      open: (u: number) => holeUV(u * D),
      jag,
      phase,
      heat: heatAt,
      veins,
    },
  });

  // 3. The hot ragged rim riding the widening lip: a beaded ring of core light with the glow spilling inside.
  const rimFade = keys([0, 0], [0.04, 1], [0.74, 1], [0.96, 0], [1, 0]);
  fx.shape(membraneRim, {
    name: 'rim', space: 'ground', dur: D, size: FS,
    color: 'core', color2: 'accent', color3: 'primary',
    glow: soft ? 0.7 : 0.15,
    alpha: rimFade,
    p: {
      open: (u: number) => holeUV(u * D),
      jag,
      phase,
      width: (u: number) => rimWUV(u * D),
      heat: heatAt,
      bloom: 0.7 + 0.5 * glowSpread,
    },
  });

  // 4. A warm light over the opening, expanding with it and lighting the mist and the flakes.
  const lightEnv = keys([0, 0], [0.06, 0.6], [0.3, 1], [0.7, 0.9], [0.96, 0], [1, 0]);
  fx.light({
    name: 'rim', at: 0.02, dur: D - 0.02, color: 'core',
    radius: (2.1 + 1.4 * glowSpread * k) * (0.6 + 0.4 * k),
    intensity: (u: number): number => 1.7 * k * loud * lightEnv(u) * (0.55 + 0.45 * openFrac(u * (D - 0.02) + 0.02)),
  });

  // 5. Torn film shreds peeling off the ragged rim and curling up and away through space: a fine spray of flakes
  //    plus a handful of larger solid scraps tumbling free in 3D.
  const emitStart = 0.08;
  const emitW = Math.min(0.52, D * 0.34);
  const ringR = Math.max(0.16, 0.8 * fullOpen * FS);
  const speed = shredSpeed * k * (calm ? 0.62 : 1);
  const shredCount = Math.round(shreds * fx.intensity * (calm ? 0.5 : 1));
  fx.field({
    name: 'shreds', sprite: 'shard', at: emitStart, emit: emitW,
    count: shredCount, life: [0.46, 0.9],
    from: { shape: 'ring', r: ringR },
    from3d: { shape: 'box', w: ringR * 1.3, h: 0.06, d: ringR * 1.3, at: [0, 0.05, 0] },
    dir: Math.PI / 2, spread: 1.1,
    speed: [speed * 0.5, speed * 1.25],
    gravity: 4.6, drag: 0.95, tilt: 0.5, dragZ: 1.0,
    flow: { strength: 0.24, scale: 0.7, scroll: 1.4, z: 0.2 },
    size: [0.07 * k, 0.13 * k], aspect: [1.5, 3.0], rot: 'velocity',
    sizeOver: fall(0.34), alphaOver: fall(0.44),
    color: ['accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.82,
  });
  const flakeDur = 1.14;
  fx.mesh({
    name: 'shreds', geometry: 'shards', at: emitStart, dur: flakeDur,
    count: Math.max(2, Math.round(10 * fx.intensity * (calm ? 0.5 : 1))),
    radius: (u: number) => Math.max(0.14, rimUnits(emitStart + u * flakeDur)),
    size: 0.16 * k, speed: 0.55, lift: 1.6, gravity: 4.4, drag: 0.8, spin: 5.2, variation: 0.42,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.6, emissive: flat ? 0.25 : 0.82,
    erode: keys([0, 0], [0.55, 0], [0.97, 1], [1, 1]),
    alpha: keys([0, 0], [0.06, 1], [0.74, 1], [0.98, 0], [1, 0]),
    fallback: 'none',
  });

  // 6. Bright sparks spraying off the lip as it rips wider.
  const sparkCount = Math.round(sparks * fx.intensity * (calm ? 0.5 : 1));
  fx.field({
    name: 'sparks', sprite: 'spark', at: emitStart, emit: emitW + 0.06,
    count: sparkCount, life: [0.3, 0.62],
    from: { shape: 'ring', r: ringR },
    from3d: { shape: 'box', w: ringR * 1.3, h: 0.05, d: ringR * 1.3, at: [0, 0.06, 0] },
    dir: Math.PI / 2, spread: 1.0,
    speed: [speed * 0.85, speed * 1.9],
    gravity: 6.0, drag: 1.15, tilt: 0.42, dragZ: 1.1,
    flow: { strength: 0.22, scale: 0.6, scroll: 1.6, z: 0.18 },
    size: [0.06 * k, 0.105 * k], aspect: [2.2, 4.4], rot: 'velocity',
    sizeOver: fall(0.34), alphaOver: fall(0.5),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: flat ? 0 : 0.95,
  });

  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.1 });
    fx.feel({ at: openAt * 0.94, shake: 0.05 });
  }
  fx.sound('whoosh', { at: 0.05, pitch: 0.86, volume: 0.46 });
  fx.sound('shimmer', { at: 0.12, pitch: 0.94, volume: 0.38 });
  fx.sound('hum', { at: T0, pitch: 0.82, volume: 0.3 });
}

export default defineEffect({
  id: 'energy.membrane-aperture',
  title: 'Membrane aperture',
  category: 'energy',
  kind: 'rings',
  objects: ['membrane'],
  use: 'Play on the ground where a taut luminous membrane or veil tears open in the middle and its hole widens into a glowing aperture.',
  find: {
    en: [
      'glowing membrane hole widening',
      'widening hole in a glowing film',
      'luminous membrane tearing open',
      'membrane aperture opens wide',
      'glowing veil rip opens',
      'luminous skin hole enlarges',
    ],
    zh: ['发光薄膜破洞扩大', '发光膜上的洞变大', '薄膜裂口变宽', '发光膜洞扩大', '薄膜破开成洞'],
  },
  events: ['hit.heavy', 'explode.small'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.8,
  elemental: true,
  params: {
    filmSize: { default: 1.9, min: 1.35, max: 2.4, about: 'Half the width of the luminous membrane film in units.' },
    maxHole: { default: 0.62, min: 0.4, max: 0.78, about: 'How wide the opening finally widens, as a fraction of the film disc.' },
    openTime: { default: 0.95, min: 0.5, max: 1.3, about: 'Seconds the opening takes to widen from a pinhole to its full width.' },
    jag: { default: 0.55, min: 0.15, max: 0.9, about: 'How ragged the torn lip of the hole and the film edge are.' },
    veins: { default: 1, min: 0.3, max: 1.8, about: 'How many and how bright the radial tension folds across the film are.' },
    rimThick: { default: 1, min: 0.5, max: 1.6, about: 'Thickness and heat of the glowing rim around the opening.' },
    mist: { default: 1, min: 0.3, max: 1.8, about: 'How thick the luminous mist pouring out of the opening is.' },
    shreds: { default: 22, min: 6, max: 48, about: 'How many torn film shreds peel off the widening rim.' },
    sparks: { default: 30, min: 8, max: 64, about: 'How many bright sparks spray off the rim as it widens.' },
    shredSpeed: { default: 2.5, min: 1.2, max: 4.2, about: 'How fast shreds and sparks are thrown up and out from the rim, in units per second.' },
    glowSpread: { default: 1, min: 0.5, max: 1.8, about: 'How wide the warm light over the opening spreads around the film.' },
  },
  variants: {
    silk: {
      about: 'A slow, wide opening in a fine pale silk film with soft ragged edges and only a scatter of shreds.',
      colors: ['#c8b6ff', '#5b3fb8', '#fff2ff'],
      speed: 0.88,
      params: { maxHole: 0.74, openTime: 1.18, jag: 0.2, veins: 1.6, rimThick: 0.7, mist: 1.25, shreds: 10, sparks: 14, shredSpeed: 1.5, glowSpread: 1.25 },
    },
    tear: {
      about: 'A fast, ragged rip that slams wide open in a spray of torn flakes and hot sparks.',
      speed: 1.12,
      params: { maxHole: 0.72, openTime: 0.52, jag: 0.9, veins: 0.7, rimThick: 1.3, mist: 0.7, shreds: 44, sparks: 58, shredSpeed: 3.8, glowSpread: 0.85 },
    },
    void: {
      about: 'A deep violet membrane that parts into a narrow dark opening under heavy pale mist.',
      colors: ['#8d6bff', '#2b0b6b', '#c9fbff'],
      speed: 0.95,
      params: { maxHole: 0.42, openTime: 1.05, jag: 0.45, veins: 0.5, rimThick: 1.4, mist: 1.7, shreds: 30, sparks: 40, shredSpeed: 2.1, glowSpread: 1.55 },
    },
    searing: {
      about: 'A white-gold film whose hole blazes open fast with a thick hot rim and a thick spray of sparks.',
      colors: ['#ffd27a', '#a83c08', '#fffbe0'],
      speed: 1.05,
      params: { maxHole: 0.66, openTime: 0.72, jag: 0.72, veins: 1.2, rimThick: 1.35, mist: 1.1, shreds: 26, sparks: 52, shredSpeed: 3.2, glowSpread: 1.35 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
