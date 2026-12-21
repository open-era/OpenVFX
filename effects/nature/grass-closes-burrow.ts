import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burrowMouth, grassCover, grassFan } from '../../shapes/grass-closes-burrow.ts';

type Params =
  | 'mouth'
  | 'closeTime'
  | 'blades'
  | 'bladeHeight'
  | 'lean'
  | 'creep'
  | 'tufts'
  | 'tuftHeight'
  | 'crumbs'
  | 'dust'
  | 'seeds'
  | 'sway';

const DURATION = 2.4;

/** Builds the full and the calm reduced-motion plays from one set of layers. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { mouth, closeTime, blades, bladeHeight, lean, creep, tufts, tuftHeight, crumbs, dust, seeds, sway } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const R = mouth * k;
  const H = bladeHeight * k;
  const TH = tuftHeight * k;
  const soft = fx.look.edge > 0.2;
  const salt = fx.rand.range(0, 9);
  const phase = fx.rand.range(0, TAU);
  const turn0 = fx.rand.range(-0.35, 0.35);
  const weaveTurn = fx.rand.range(-0.6, 0.6);
  const foldAmt = calm ? 0.42 : 1;
  const swayAmp = calm ? 0 : sway;
  const closeT = closeTime;

  // The closed grass settles and shrinks away at the end so every layer ends empty in every theme.
  const endStart = Math.min(DURATION - 0.34, closeT + 0.16);
  const endSpan = Math.max(0.2, DURATION - 0.04 - endStart);
  const collapse = (u: number): number => 1 - ease.smooth(clamp01((u * DURATION - endStart) / endSpan));
  const growEnd = Math.max(0.22, 0.45 * closeT);
  const grow = (u: number): number => ease.smooth(clamp01((u * DURATION) / growEnd));
  const foldStart = 0.26 * closeT;
  const fold = (u: number): number => ease.inOut(clamp01((u * DURATION - foldStart) / Math.max(0.12, closeT - foldStart))) * foldAmt;
  // The tunnel mouth darkens shut as the grass folds over it.
  const holeOpen = (u: number): number => 1 - ease.inOut(clamp01((u * DURATION - 0.30 * closeT) / Math.max(0.12, 0.48 * closeT)));
  // The woven mat creeps inward from the rim behind the folding blades.
  const coverGrow = (u: number): number => ease.inOut(clamp01((u * DURATION - 0.28 * closeT) / Math.max(0.12, 0.66 * closeT)));
  const appear = (u: number): number => 0.85 + 0.15 * ease.outCubic(clamp01((u * DURATION) / 0.16));

  // ---- 1. The burrow entrance itself: soil mound, pushed-up lip, creases and the dark tunnel mouth.
  fx.shape(burrowMouth, {
    name: 'burrow',
    space: 'ground',
    dur: DURATION,
    size: (u) => R * appear(u) * collapse(u),
    pos: [0, 0],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: 1,
    glow: soft ? 0.1 : 0,
    p: { open: holeOpen, salt, lump: 1 },
  });

  // ---- 2. Short grass tufts standing in a ring around the outside of the mound in 3D.
  const tuftN = Math.max(1, Math.round(tufts * fx.intensity));
  const tuftTilt = (u: number): number => {
    const f = fold(u);
    const wob = swayAmp * 0.55 * Math.sin(TAU * 1.35 * u * DURATION + phase * 1.3) * (1 - 0.55 * f);
    return lerp(0.24, 0.08, f) + wob;
  };
  const tuftH = (u: number): number => TH * grow(u) * collapse(u);
  fx.mesh({
    name: 'tufts',
    geometry: 'spikes',
    dur: DURATION,
    count: tuftN,
    radius: (u) => R * lerp(1.42, 1.24, fold(u)),
    pos: [0, 0, 0],
    size: tuftH,
    rot: (u) => turn0 + 0.18 * fold(u) + swayAmp * 0.35 * Math.sin(TAU * 0.9 * u * DURATION + phase),
    tilt: tuftTilt,
    variation: 0.3,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    rim: 0.45,
    emissive: 0.1,
    fallback: {
      shape: grassFan,
      spec: {
        dur: DURATION,
        color: 'primary',
        color2: 'accent',
        color3: 'secondary',
        size: [R * 1.82, (u) => Math.max(0.001, tuftH(u) * 1.45)],
        pos: (u) => [0, tuftH(u) * 0.725],
        alpha: 1,
        glow: soft ? 0.12 : 0,
        p: { blades: Math.min(12, Math.max(3, tuftN)), fold: 0.16, sway: swayAmp, seed: salt + 1.3 },
      },
    },
  });

  // ---- 2b. A taller clump of reed blades standing on the soil bank side, so the tussock has a clear front.
  const bankAng = 0.8;
  const stalkN = Math.max(1, Math.round(3.4 * fx.intensity));
  const stalkH = (u: number): number => H * 1.02 * grow(u) * collapse(u);
  fx.mesh({
    name: 'tufts',
    geometry: 'spikes',
    dur: DURATION,
    count: stalkN,
    radius: R * 0.2,
    pos: [R * 0.98 * Math.cos(bankAng), R * 0.98 * Math.sin(bankAng), 0],
    size: stalkH,
    rot: (u) => turn0 + 0.4 * fold(u) + swayAmp * 0.6 * Math.sin(TAU * 1.1 * u * DURATION + phase * 1.7),
    tilt: (u) => 0.2 - 0.1 * fold(u) + swayAmp * 0.7 * Math.sin(TAU * 1.3 * u * DURATION + phase * 0.6),
    variation: 0.3,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    rim: 0.5,
    emissive: 0.14,
    fallback: {
      shape: grassFan,
      spec: {
        dur: DURATION,
        color: 'primary',
        color2: 'accent',
        color3: 'core',
        size: [R * 0.68, (u) => Math.max(0.001, stalkH(u) * 1.45)],
        pos: (u) => [R * 0.66 * Math.cos(bankAng), stalkH(u) * 0.725 + R * 0.66 * Math.sin(bankAng)],
        alpha: 1,
        glow: soft ? 0.12 : 0,
        p: { blades: Math.min(8, Math.max(2, stalkN)), fold: 0.12, sway: swayAmp, seed: salt + 3.4 },
      },
    },
  });

  // ---- 3. The woven grass mat creeping from the rim inward over the tunnel mouth.
  fx.shape(grassCover, {
    name: 'cover',
    space: 'ground',
    dur: DURATION,
    size: (u) => R * 0.74 * creep * collapse(u),
    pos: [0, 0.012],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.06 : 0,
    p: { grow: coverGrow, salt },
  });

  // ---- 4. Folded-down blades lying across the burrow: flat leaf arcs growing in from the rim over the hole.
  const weaveN = Math.max(5, Math.round(blades * 0.62 * Math.min(2, fx.intensity)));
  const rWeave = R * 1.04;
  const wBlade = R * 0.2;
  const weaveAt0 = 0.24 * closeT;
  const weaveSpan = Math.max(0.14, 0.34 * closeT);
  const weaveStagger = Math.max(0.08, 0.4 * closeT);
  for (let i = 0; i < weaveN; i += 1) {
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const ang = weaveTurn + ((i + 0.5 + (r1 - 0.5) * 0.5) / weaveN) * TAU;
    const side = i % 2 === 0 ? 1 : -1;
    const rA = rWeave * (0.96 + 0.1 * r2);
    const rB = rWeave * (0.52 + 0.26 * r3);
    const endAng = ang + Math.PI + side * (0.18 + 0.3 * r1);
    const a: Vec2 = [Math.cos(ang) * rA, Math.sin(ang) * rA];
    const b: Vec2 = [Math.cos(endAng) * rB, Math.sin(endAng) * rB];
    const cAng = ang + side * (0.42 + 0.22 * r2);
    const cR = rWeave * (0.7 + 0.14 * r3);
    const c: Vec2 = [Math.cos(cAng) * cR, Math.sin(cAng) * cR];
    const atI = weaveAt0 + weaveStagger * ((i * 0.618) % 1);
    const gI = (u: number): number => ease.outCubic(clamp01((u * DURATION - atI) / weaveSpan));
    fx.ribbon({
      name: 'cover',
      dur: DURATION,
      segments: 10,
      path: (s) => {
        const m = 1 - s;
        return [m * m * a[0] + 2 * m * s * c[0] + s * s * b[0], m * m * a[1] + 2 * m * s * c[1] + s * s * b[1]];
      },
      head: gI,
      width: (u) => wBlade * collapse(u),
      alpha: collapse,
      taper: (s) => Math.pow(1 - s, 0.72) * (0.6 + 0.4 * (1 - s)),
      color: ['secondary', 'accent', 'primary'],
      glow: soft ? 0.16 : 0.06,
    });
  }

  // ---- 5. The main subject: a ring of tall grass blades standing on the rim that fold inward over the entrance.
  const bladeN = Math.max(1, Math.round(blades * fx.intensity));
  const bladeSize = (u: number): number => H * (0.94 + 0.06 * grow(u)) * grow(u) * collapse(u);
  const bladeTilt = (u: number): number => {
    const f = fold(u);
    const wob = swayAmp * 0.75 * Math.sin(TAU * 1.25 * u * DURATION + phase * 1.9) * (1 - 0.65 * f) * grow(u);
    return lerp(0.09, -lean, f) + wob;
  };
  fx.mesh({
    name: 'blades',
    geometry: 'spikes',
    dur: DURATION,
    count: bladeN,
    radius: (u) => R * lerp(1.15, 0.44, fold(u)),
    pos: [0, 0, 0],
    size: bladeSize,
    rot: (u) => turn0 + 0.72 * fold(u) + swayAmp * 0.3 * Math.sin(TAU * 1.05 * u * DURATION + phase * 0.7) * (1 - 0.6 * fold(u)),
    tilt: bladeTilt,
    variation: 0.42,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.5,
    emissive: 0.14,
    fallback: {
      shape: grassFan,
      spec: {
        dur: DURATION,
        color: 'primary',
        color2: 'secondary',
        color3: 'core',
        size: [R * 1.5, (u) => Math.max(0.001, bladeSize(u) * 1.12)],
        pos: (u) => [0, bladeSize(u) * 0.56],
        alpha: 1,
        glow: soft ? 0.14 : 0,
        p: { blades: Math.min(14, Math.max(4, bladeN)), fold, sway: swayAmp, seed: salt + 2.1 },
      },
    },
  });

  // ---- 6. Soil clods and crumbs kicked out of the rim as the grass starts to fold.
  const crumbAt = Math.min(0.55, Math.max(0.2, 0.2 * closeT));
  const clodN = Math.max(1, Math.round(crumbs * 0.24 * fx.intensity));
  fx.mesh({
    name: 'crumbs',
    geometry: 'chunks',
    at: crumbAt,
    dur: 1.3,
    count: clodN,
    size: (u) => R * 0.115 * keys([0, 0], [0.06, 1], [0.55, 0.9], [0.85, 0], [1, 0])(u),
    radius: R * 0.74,
    pos: [0, 0, R * 0.08],
    variation: 0.45,
    speed: 0.52 * k,
    lift: 2.0 * k,
    gravity: 5.4,
    drag: 0.9,
    spin: 5.5,
    tilt: 0.35,
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    rim: 0.45,
    emissive: 0.08,
    fallback: 'none',
  });
  fx.field({
    name: 'crumbs',
    sprite: 'shard',
    count: Math.max(1, Math.round(crumbs * 0.8 * fx.intensity)),
    at: crumbAt,
    emit: 0.55,
    life: [0.32, 0.62],
    from: { shape: 'disc', r: 0.7 * R, at: [0, 0.06 * R] },
    from3d: { shape: 'sphere', at: [0, 0.08 * R, 0], r: 0.72 * R },
    speed: [0.5 * k, 1.75 * k],
    gravity: 4.6,
    drag: 1.15,
    size: [0.028 * k, 0.062 * k],
    aspect: [1.1, 1.8],
    spin: [-8, 8],
    color: ['accent', 'secondary', 'primary'],
    sizeOver: keys([0, 0], [0.08, 1], [0.6, 0.9], [0.88, 0], [1, 0]),
    glow: soft ? 0.1 : 0,
  });

  // ---- 7. Dust puffs lifting off the rim as the blades press down.
  const dustAt = Math.min(0.55, Math.max(0.24, 0.24 * closeT));
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    count: Math.max(1, Math.round(dust * fx.intensity)),
    at: dustAt,
    emit: 0.5,
    life: [0.48, 0.88],
    from: { shape: 'disc', r: 0.5 * R, at: [0, 0.14 * R] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.22 * R, 0], r: 0.52 * R }, tilt: 0.5, dragZ: 1.4 },
    speed: [0.1 * k, 0.42 * k],
    gravity: -0.32,
    drag: 1.45,
    size: [0.1 * R, 0.2 * R],
    sizeOver: keys([0, 0.22], [0.2, 0.85], [0.55, 1], [0.85, 0.5], [1, 0]),
    alpha: 0.8,
    color: ['secondary', 'primary', 'accent'],
    glow: soft ? 0.14 : 0,
  });

  // ---- 8. Downy grass seeds shaken loose as the blades fold, drifting up in the eddies.
  if (Math.round(seeds * fx.intensity) > 0) {
    const seedAt = Math.min(0.55, Math.max(0.26, 0.26 * closeT));
    fx.field({
      name: 'seeds',
      sprite: 'mote',
      count: Math.round(seeds * fx.intensity),
      at: seedAt,
      emit: 0.65,
      life: [0.48, 0.86],
      from: { shape: 'disc', r: 0.62 * R, at: [0, 0.6 * R] },
      from3d: { shape: 'sphere', at: [0, 0.52 * R, 0], r: 0.64 * R },
      speed: [0.05 * k, 0.3 * k],
      gravity: -0.42,
      drag: 1.15,
      flow: { strength: 0.16, scale: 0.6, scroll: 0.6, z: 0.14 },
      size: [0.028 * k, 0.058 * k],
      color: ['core', 'accent', 'primary'],
      sizeOver: keys([0, 0], [0.12, 1], [0.7, 0.85], [0.9, 0], [1, 0]),
      alphaOver: fade(0.14, 0.36),
      glow: 0.85,
    });
  }

  // ---- 9. Rustle, settle and a soft seal as the grass closes over the entrance.
  fx.sound('sweep', { at: 0.08, pitch: 0.86, volume: 0.32 });
  fx.sound('rise', { at: Math.min(0.55, Math.max(0.2, 0.2 * closeT)), pitch: 0.78, volume: 0.4 });
  fx.sound('heavy', { at: closeT * 0.94, pitch: 0.66, volume: 0.42 });
  fx.sound('chime', { at: closeT, pitch: 1.15, volume: 0.22 });
  if (!calm) fx.feel({ at: closeT * 0.94, shake: 0.07, zoom: 0.01 });
}

export default defineEffect({
  id: 'nature.grass-closes-burrow',
  title: 'Grass closes over burrow entrance',
  category: 'nature',
  use: 'Play on the ground over a burrow, hole or nest mouth when tall grass folds inward to hide the entrance, such as a hiding spell or a creature covering its trail.',
  find: {
    en: [
      'grass closes over burrow entrance',
      'grass folds over burrow',
      'burrow entrance hidden by grass',
      'grass covers hole in ground',
      'tall grass closes burrow',
      'hide a burrow entrance',
      'grass closes hole',
      'burrow hidden',
      'grass seal over hole',
    ],
    zh: ['草叶合拢遮住洞口', '草丛盖住洞口', '草封住洞穴入口', '草叶折回盖住地洞', '草盖住洞口'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.15],
  extent: 1.78,
  extentMax: 2.4,
  kind: 'growth',
  objects: ['burrow'],
  elemental: true,
  params: {
    mouth: { default: 0.92, min: 0.68, max: 1.18, about: 'Half-size of the soil mound and burrow entrance in units.' },
    closeTime: { default: 1.65, min: 1.1, max: 2.05, about: 'Seconds the grass takes to fold shut over the entrance.' },
    blades: { default: 26, min: 14, max: 36, about: 'Number of tall grass blades in the closing ring.' },
    bladeHeight: { default: 0.86, min: 0.62, max: 1.08, about: 'Length of the tall closing grass blades in units.' },
    lean: { default: 0.86, min: 0.58, max: 1.1, about: 'How far the blades lean inward as they fold over the burrow, in radians.' },
    creep: { default: 1, min: 0.82, max: 1.28, about: 'How far the woven grass mat spreads over the mound as it closes.' },
    tufts: { default: 16, min: 6, max: 20, about: 'Number of short standing grass tufts around the outside of the mound.' },
    tuftHeight: { default: 0.34, min: 0.2, max: 0.5, about: 'Height of the standing outer grass tufts in units.' },
    crumbs: { default: 26, min: 4, max: 44, about: 'Soil clods and crumbs kicked out of the rim as the grass closes.' },
    dust: { default: 9, min: 3, max: 18, about: 'Dust puffs lifted off the rim.' },
    seeds: { default: 12, min: 0, max: 28, about: 'Downy grass seeds freed as the blades fold; 0 for none.' },
    sway: { default: 0.11, min: 0, max: 0.26, about: 'How far the standing grass rustles, in radians; 0 leaves it still.' },
  },
  variants: {
    overgrown: {
      about: 'Tall, dense grass grows slowly and folds shut over a wide burrow in deep meadow greens.',
      colors: ['#4f9c3f', '#1e3d22', '#c6ec6a', '#f4ffe0'],
      params: { blades: 36, bladeHeight: 1.04, tufts: 20, tuftHeight: 0.46, closeTime: 2, creep: 1.2, lean: 0.96, seeds: 24 },
    },
    quickSnap: {
      about: 'A fast, tight clump snaps shut over a small entrance with a flurry of crumbs and dust.',
      colors: ['#68d048', '#234d20', '#e8ff7e', '#ffffff'],
      params: { mouth: 0.74, blades: 20, bladeHeight: 0.72, tufts: 10, tuftHeight: 0.26, closeTime: 1.15, lean: 1.04, crumbs: 44, dust: 15, seeds: 4 },
    },
    dryMound: {
      about: 'A dry, golden tussock burrow with sparse bleached grass, many drifting seeds and a slow close.',
      colors: ['#c9a44e', '#5b4321', '#ffe38a', '#fff8e1'],
      params: { blades: 18, tufts: 20, tuftHeight: 0.44, closeTime: 1.95, lean: 0.8, seeds: 28, crumbs: 34, dust: 12, creep: 0.88 },
    },
    darkDecay: {
      about: 'A gloomy old burrow sealed by few pale blades under a cloud of dust in cold ash greens, with no seeds.',
      colors: ['#5c7a5a', '#20291f', '#b8c98d', '#f0f5e0'],
      params: { blades: 16, tufts: 8, bladeHeight: 0.96, closeTime: 1.4, lean: 1.08, dust: 18, seeds: 0, crumbs: 16, creep: 1.24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
