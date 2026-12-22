import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { goldenOilFilm, oilRipples, vinegarPool } from '../../shapes/liquid-golden-oil-above-vinegar.ts';

type Params =
  | 'poolSize'
  | 'slickSize'
  | 'floatHeight'
  | 'shadow'
  | 'swirl'
  | 'beadCount'
  | 'riseSpeed'
  | 'rippleRate'
  | 'glintCount'
  | 'jitter';

// Three seconds is a whole number of drawings in toon (45) and pixel (36), so the loop never stutters.
const PERIOD = 3;
const RELEASE = 0.6;
const TAU = Math.PI * 2;

const shut = keys([0, 1], [0.28, 1], [1, 0]);
const beadShape = keys([0, 0.55], [0.18, 1], [0.72, 0.86], [1, 0]);
const beadFade = keys([0, 0], [0.12, 1], [0.72, 1], [1, 0]);
const glintShape = keys([0, 0], [0.22, 1], [0.68, 0.72], [1, 0]);
const glintFade = keys([0, 0], [0.16, 1], [0.74, 1], [1, 0]);
const glintClose = keys([0, 1], [0.25, 0]);
const beadClose = keys([0, 1], [0.35, 0]);
const lightClose = keys([0, 1], [0.8, 0]);

function make(fx: Fx<Params>): void {
  const {
    poolSize, slickSize, floatHeight, shadow, swirl, beadCount, riseSpeed, rippleRate, glintCount, jitter,
  } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const calm = fx.reduced ? 1 : 0;
  const lift = floatHeight;
  const poolR = poolSize * k;
  const slickR = slickSize * k;

  // The golden film hovers a touch toward the far side of the pool, bobbing gently above it.
  const filmX = 0.09 * lift * k;
  const filmY = 0.06 * lift * k;
  // Its cast shadow lies on the vinegar surface below, shifted away from the light and wider the higher it floats.
  const shX = filmX + 0.38 * lift * k;
  const shY = filmY - 0.26 * lift * k;
  const shR = Math.min(0.82, (slickR * 0.86 + 0.28 * lift * k + 0.06 * k) / Math.max(poolR, 0.05));

  // ---- 1. Vinegar pool on the ground: wave bands, wet rim and the cast shadow of the hovering oil.
  fx.shape(vinegarPool, {
    name: 'vinegar', space: 'ground', pos: [0, 0, 0], size: poolR,
    color: 'secondary', color2: 'accent', color3: 'core', glow: soft ? 0.12 : 0,
    p: {
      radius: 0.74, jitter, cycles: 2, calm, shadow,
      shx: shX / Math.max(poolR, 0.05), shy: shY / Math.max(poolR, 0.05), shr: shR,
    },
    close: { size: shut },
  });

  // ---- 2. Ripples spreading across the vinegar surface.
  fx.shape(oilRipples, {
    name: 'ripples', space: 'ground', pos: [0, 0, 0.02], size: poolR,
    color: 'primary', color2: 'core', glow: soft ? 0.5 : 0,
    p: {
      reach: 0.78, width: 0.06 * Math.min(fx.look.chunk, 1.25), cycles: rippleRate, calm,
      radius: 0.74, jitter,
    },
    close: { size: shut },
  });

  // ---- 3. The golden oil film floating above the vinegar: marbled bands, droplets and rolled meniscus rim.
  fx.shape(goldenOilFilm, {
    name: 'oilFilm', space: 'ground',
    pos: (u) => [filmX, filmY, lift + 0.035 * k * Math.sin(u * TAU * 2)],
    size: slickR,
    color: 'gold', color2: 'core', color3: 'accent',
    glow: soft ? 0.35 : 0,
    p: { radius: 0.74, jitter: Math.max(0.15, jitter), swirl, cycles: 2, calm, sheen: flat ? 0.9 : 1 },
    close: { size: shut },
  });

  // ---- 4. Golden oil beads rising out of the vinegar and drifting outward toward the film above.
  const beadSpan = poolR * 0.94;
  const rise = Math.max(0.15, lift) * riseSpeed;
  fx.field({
    name: 'oilBeads', space: 'ground', sprite: 'drop',
    count: Math.max(0, Math.round(beadCount * fx.intensity)), emit: 1.7, life: [1.1, 1.5],
    from: { shape: 'disc', r: beadSpan * 0.46, at: [0, 0] },
    from3d: { shape: 'box', w: beadSpan, h: beadSpan, d: 0.06, at: [0, 0, 0.04 * k] },
    tilt: 1.05, speed: [0.9 * rise, 1.9 * rise], drag: 1.1, dragZ: 1.8, gravityZ: 0.55 * rise,
    size: [0.055 * k, 0.12 * k], sizeOver: beadShape, alphaOver: beadFade,
    color: ['gold', 'core'], glow: soft ? 0.32 : 0.12,
    close: { size: beadClose },
  });

  // ---- 5. Golden glints twinkling on the exposed surface of the floating oil film.
  fx.sprites({
    name: 'glints', space: 'ground', sprite: 'mote',
    rate: glintCount * fx.intensity * 0.55, life: [0.7, 1.1],
    from: { shape: 'disc', r: slickR * 0.58, at: [filmX, filmY] },
    speed: [0.01, 0.05], drag: 1.4, wobble: { amp: 0.02 * k, freq: 0.8 },
    size: [0.08 * k, 0.16 * k], rot: [0, TAU], spin: [-1.6, 1.6],
    sizeOver: glintShape, alphaOver: glintFade,
    color: ['gold', 'core'], glow: soft ? 0.85 : 0.12,
    depthOffset: (p) => lift + 0.06 * k + 0.05 * k * Math.sin(p.r[0] * TAU + p.u * 2.4),
    close: { size: glintClose },
  });

  // ---- 6. Soft golden light cast by the floating oil onto the pool and the floor around it.
  fx.light({
    name: 'oilFilm', space: 'ground', color: 'gold',
    pos: [filmX, filmY, lift + 0.14 * k],
    intensity: (u) => (soft ? 0.75 : 0.5) * (0.78 + 0.22 * Math.sin(u * TAU * 2)),
    radius: 2.6 * poolR,
    close: { alpha: lightClose },
  });

  fx.sound('water', { loop: true, volume: 0.32, pitch: 0.78 });
  fx.sound('bubble', { loop: true, volume: 0.18, pitch: 0.7 });
}

export default defineEffect({
  id: 'liquid.golden-oil-above-vinegar',
  title: 'Golden oil floating above vinegar',
  category: 'liquid',
  kind: 'liquid',
  objects: [],
  use: 'A shallow pool of vinegar with a golden oil film hovering just above it, never mixing: play it for a separated oil-and-vinegar dish, a potion layering station or a floating slick marker on the ground.',
  find: {
    en: ['golden oil floating above vinegar', 'oil above vinegar', 'oil and vinegar layers', 'floating oil film', 'separated liquids', 'golden oil slick', 'dressing pool'],
    zh: ['金黄浮油', '醋上浮油', '油醋分层', '浮油层', '金色油膜', '油醋汁'],
  },
  events: ['debuff.poison'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 1.55,
  // At poolSize 2.0 the vinegar puddle fills its 2.0-unit quad; slickSize 1.35 and the rising beads stay inside.
  extentMax: 2.1,
  params: {
    poolSize: { default: 1.45, min: 0.9, max: 2.0, about: 'Radius of the vinegar pool on the ground, in units.' },
    slickSize: { default: 0.95, min: 0.55, max: 1.35, about: 'Radius of the golden oil film floating above the pool.' },
    floatHeight: { default: 0.44, min: 0.14, max: 0.85, about: 'Height the golden oil floats above the vinegar; higher floats widen and shift its cast shadow.' },
    shadow: { default: 0.7, min: 0, max: 1, about: 'Strength of the cast shadow the floating oil throws on the vinegar; 0 for none.' },
    swirl: { default: 1, min: 0.35, max: 1.9, about: 'Frequency and curl of the marbled golden bands across the floating film.' },
    beadCount: { default: 26, min: 0, max: 48, about: 'Golden oil beads rising from the vinegar to the film in each cycle; 0 for none.' },
    riseSpeed: { default: 1, min: 0.55, max: 1.45, about: 'How fast and high the oil beads rise and spread as they surface.' },
    rippleRate: { default: 2, min: 1, max: 3, about: 'Ripple pulses across the vinegar surface per cycle; rounded to a whole number so the loop stays seamless.' },
    glintCount: { default: 14, min: 0, max: 30, about: 'Golden glints twinkling across the floating film per second; 0 for none.' },
    jitter: { default: 0.55, min: 0.12, max: 1.15, about: 'Irregularity of the lobed pool and oil film outlines.' },
  },
  variants: {
    amberPantry: {
      about: 'A warm pantry dressing: deep golden olive oil floating over dark amber vinegar.',
      colors: ['#ffcf45', '#a8622a', '#ffe6a6', '#fff4d2'],
      params: { swirl: 1.25, floatHeight: 0.5, shadow: 0.8 },
    },
    deepFloat: {
      about: 'A wide, heavy pool with the golden oil floating much higher, its long shadow thrown across the vinegar.',
      params: { poolSize: 1.95, slickSize: 1.3, floatHeight: 0.82, beadCount: 34, riseSpeed: 1.15, shadow: 1 },
    },
    briskBeads: {
      about: 'A busy potion: many golden beads surging up through the vinegar with quick ripples and a strongly swirled film.',
      speed: 1.35,
      params: { beadCount: 46, riseSpeed: 1.4, rippleRate: 3, swirl: 1.8, glintCount: 28, floatHeight: 0.32 },
    },
    tinyDish: {
      about: 'A small tasting dish: a compact vinegar pool with a dainty golden film and only a few beads.',
      scale: 0.62,
      speed: 1.15,
      params: { poolSize: 1.2, slickSize: 0.72, beadCount: 12, glintCount: 8, floatHeight: 0.3, swirl: 1.15 },
    },
  },
  build(fx) {
    make(fx);
  },
});
