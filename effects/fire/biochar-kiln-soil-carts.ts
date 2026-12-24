import { clamp01, defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { kilnAshCrust, kilnCoalBed, kilnCracks } from '../../shapes/fire-biochar-kiln-soil-carts.ts';

type Params =
  | 'radius'
  | 'glowDepth'
  | 'emberCount'
  | 'ashSkin'
  | 'cracks'
  | 'crackPulse'
  | 'smokeRate'
  | 'riseHeight';

const UP = Math.PI / 2;
// Two seconds: an exact whole number of frames in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// Opening warm-up before the standing loop hands off seamlessly at U = 0.
const OPEN = 0.35;
// Closing release after stop(): brief draught flare, then cools and shrinks completely empty.
const RELEASE = 0.65;
// Outer rim radius inside the -1..1 shape quad, leaving room for wobble and soft outer glow.
const RIM = 0.78;

/** Pale-ash tint for rising kiln smoke: softens saturation while preserving the game's recolour on every backdrop. */
function paleAsh(p: Particle, lightBg: boolean): void {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const fadePale = ease.smooth(clamp01(0.25 + p.u * 0.9));
  const target = lightBg ? Math.max(0.2, l * 0.54) : Math.min(0.95, l * 0.45 + 0.48);
  const mixAmt = 0.56 * fadePale;
  p.rgb[0] = p.rgb[0] + (target - p.rgb[0]) * mixAmt;
  p.rgb[1] = p.rgb[1] + (target - p.rgb[1]) * mixAmt;
  p.rgb[2] = p.rgb[2] + (target - p.rgb[2]) * mixAmt;
}

/** Smooth closing size curve over release e in 0..1: tiny flare then shrinks cleanly to zero before the end. */
function closeScale(e: number): number {
  if (e < 0.14) return 1 + 0.06 * ease.out(e / 0.14);
  const x = clamp01((e - 0.14) / 0.72);
  return 1.06 * (1 - ease.inCubic(x));
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const k = Math.sqrt(fx.intensity);
  const quad = R / RIM;
  const glowDepth = fx.p.glowDepth;
  const ashSkin = fx.p.ashSkin;
  const cracks = Math.round(fx.p.cracks);
  const crackPulse = calm ? 0 : Math.round(fx.p.crackPulse);
  const rise = fx.p.riseHeight * (0.55 + 0.45 * (R / 1.15));

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const playSeed = fx.rand.next();

  const sharedRim = { radius: RIM, ashSkin, cracks, pulse: crackPulse, playSeed };
  const bedParams = { radius: RIM, glowDepth, breath: calm ? 0.35 : 1, playSeed };
  const grow = (u: number): number => 0.32 + 0.68 * ease.outCubic(u);
  // At exact u = 1 the standing loop begins; drop intro size to 0 there so the two never double-draw.
  const introSize = (u: number): number => (u < 1 ? quad * grow(u) : 0);

  // Close curves: flat themes shrink solid to 0 before the end (zero grey ghost or pixel checker);
  // soft themes also cool glowDepth down smoothly as the kiln mouth shuts.
  const mouthClose = {
    size: flat ? (e: number) => (closeScale(e) < 0.2 ? 0 : closeScale(e)) : closeScale,
    p: { glowDepth: keys([0, 1.15], [0.15, 1], [0.75, 0.2]) },
  };
  const crustClose = {
    size: flat ? (e: number) => (closeScale(e) < 0.2 ? 0 : closeScale(e)) : closeScale,
  };
  const crackClose = {
    size: flat ? (e: number) => (closeScale(e) < 0.22 ? 0 : closeScale(e)) : closeScale,
    p: { glowDepth: keys([0, 1.3], [0.18, 1.05], [0.68, 0.15]) },
  };
  const shrinkParticle = { size: keys([0, 1], [0.32, 0]) };

  // Soft themes do not apply flat themes' chunk enlargement, so give embers a touch more body there.
  const emberMoteSize: readonly [number, number] = soft ? [0.09, 0.155] : [0.068, 0.12];
  const emberSparkSize: readonly [number, number] = soft ? [0.068, 0.105] : [0.055, 0.085];

  // ---- 1. Opening warm-up (0 .. OPEN): mouth lights up and settles into its standing state at U = 0.
  fx.shape(kilnCoalBed, {
    name: 'coalBed', loop: false, dur: OPEN, space: 'ground', size: introSize,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.65 : 0.1,
    p: { ...bedParams, active: 0, glowDepth: ramp(glowDepth * 0.55, glowDepth, ease.outCubic) },
  });
  fx.shape(kilnAshCrust, {
    name: 'ashSkin', loop: false, dur: OPEN, space: 'ground', size: introSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...sharedRim, active: 0 },
  });
  fx.shape(kilnCracks, {
    name: 'cracks', loop: false, dur: OPEN, space: 'ground', size: introSize,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.95 : 0.25,
    p: { ...sharedRim, active: 0, glowDepth: ramp(glowDepth * 0.6, glowDepth, ease.outCubic) },
  });
  if (soft) {
    fx.shape(glow, {
      name: 'coalBed', loop: false, dur: OPEN, pos: [0, 0.18 * R], size: [1.15 * R, 0.85 * R],
      color: 'primary', color2: 'accent', glow: 1,
      alpha: (u) => (u < 1 ? (0.18 + 0.18 * ease.outCubic(u)) * clamp01(glowDepth * 0.75) : 0),
      p: { power: 1.8 },
    });
  }

  // Initial draught puff of embers lifting clearly out of the kiln mouth as it wakes.
  fx.sprites({
    name: 'embers', loop: false, at: 0.04, sprite: 'spark', count: Math.max(5, Math.round(fx.p.emberCount * 0.5 * k)),
    emit: 0.16, life: [0.42, 0.68], from: { shape: 'ring', r: R * 0.74 },
    dir: UP, spread: 0.85, speed: [0.9 * rise, 1.75 * rise], gravity: (calm ? -1.2 : -3.0) * rise, drag: 1.1,
    size: emberSparkSize, aspect: pix ? [1.2, 1.6] : [2.0, 3.2],
    sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.75, 0.8], [1, 0]) : fall(0.35),
    alphaOver: pix ? undefined : fade(0.08, 0.32),
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  // ---- 2. Standing smoulder (at OPEN, looping cleanly every PERIOD = 2 s).
  // Soft atmospheric heat pool rising just above the mouth on soft-light themes.
  const breathe = pulse(1);
  if (soft) {
    fx.shape(glow, {
      name: 'coalBed', at: OPEN, pos: [0, 0.26 * R], size: [1.15 * R * (0.85 + 0.2 * glowDepth), 0.95 * R * (0.8 + 0.25 * glowDepth)],
      color: 'primary', color2: 'accent', glow: 1,
      alpha: (u) => (0.24 + (calm ? 0.04 : 0.12) * breathe(u)) * clamp01(0.45 + 0.45 * glowDepth),
      p: { power: 1.75 },
      close: { size: closeScale, alpha: keys([0, 1], [0.65, 0]) },
    });
  }

  fx.shape(kilnCoalBed, {
    name: 'coalBed', at: OPEN, space: 'ground', size: quad,
    color: 'secondary', color2: 'primary', color3: 'core', glow: soft ? 0.65 : 0.1,
    p: { ...bedParams, active: 1 },
    close: mouthClose,
  });
  fx.shape(kilnAshCrust, {
    name: 'ashSkin', at: OPEN, space: 'ground', size: quad,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { ...sharedRim, active: 1 },
    close: crustClose,
  });
  fx.shape(kilnCracks, {
    name: 'cracks', at: OPEN, space: 'ground', size: quad,
    color: 'accent', color2: 'core', color3: 'primary', glow: soft ? 0.95 : 0.25,
    p: { ...sharedRim, active: 1, glowDepth },
    close: crackClose,
  });

  // Warm buoyant embers rising cleanly above the kiln mouth (max life 1.0 divides PERIOD = 2 cleanly).
  const emberSizeOver = pix
    ? keys([0, 0.5], [0.15, 1], [0.78, 0.8], [1, 0])
    : keys([0, 0.35], [0.15, 1], [0.78, 0.78], [1, 0.15]);
  const emberAlphaOver = pix ? undefined : fade(0.08, 0.28);

  fx.sprites({
    name: 'embers', sprite: 'mote', rate: fx.p.emberCount * 0.62 * fx.intensity, life: [0.62, 1.0],
    from: { shape: 'ring', r: R * (0.76 - 0.10 * ashSkin), at: [0, 0.12 * R] },
    dir: UP, spread: 0.55, speed: [0.85 * rise, 1.45 * rise],
    gravity: (calm ? -1.35 : -3.1) * rise, drag: 0.55,
    size: emberMoteSize, sizeOver: emberSizeOver, alphaOver: emberAlphaOver,
    wobble: calm ? undefined : { amp: 0.16, freq: 1.9 },
    color: ['core', 'primary', 'accent'], glow: 1, close: shrinkParticle,
  });

  fx.sprites({
    name: 'embers', sprite: 'spark', rate: fx.p.emberCount * 0.38 * fx.intensity, life: [0.5, 0.9],
    from: { shape: 'ring', r: R * 0.78, at: [0, 0.15 * R] },
    dir: UP, spread: 0.7, speed: [1.05 * rise, 1.85 * rise],
    gravity: (calm ? -1.4 : -3.4) * rise, drag: 0.85,
    size: emberSparkSize, aspect: pix ? [1.25, 1.7] : [2.0, 3.2], sizeOver: emberSizeOver, alphaOver: emberAlphaOver,
    wobble: calm ? undefined : { amp: 0.12, freq: 2.3 },
    color: ['core', 'accent', 'accent'], glow: 1, close: shrinkParticle,
  });

  // Thin pale biochar smoke wisps curling upward ABOVE the kiln mouth so the glowing coals stay clear and readable.
  if (fx.p.smokeRate > 0) {
    const puffScale = (soft ? 0.9 : 0.65) * (0.75 + 0.25 * (R / 1.15)) / Math.sqrt(fx.look.chunk);
    const smokeSizeOver = pix
      ? keys([0, 0.25], [0.22, 0.78], [0.74, 0.92], [1, 0])
      : keys([0, 0.35], [0.24, 0.92], [0.82, 1.35], [1, 0.8]);
    fx.sprites({
      name: 'smoke', sprite: 'puff', rate: fx.p.smokeRate * fx.intensity, life: [0.68, 1.0],
      from: { shape: 'box', w: R * 1.15, h: R * 0.26, at: [0, 0.36 * R] },
      dir: UP, spread: 0.38, speed: [0.74 * rise, 1.3 * rise],
      gravity: (calm ? -1.0 : -2.15) * rise, drag: 0.65,
      size: [0.18 * puffScale, 0.3 * puffScale], sizeOver: smokeSizeOver,
      rot: [0, TAU], spin: calm ? 0 : [-0.75, 0.75],
      wobble: calm ? undefined : { amp: 0.18, freq: 1.2 },
      color: ['primary', 'secondary'],
      alpha: flat ? 0.5 : 0.52,
      alphaOver: pix ? undefined : fade(0.16, 0.38),
      glow: 0.08,
      each: (p) => paleAsh(p, lightBg),
      close: shrinkParticle,
    });
  }

  fx.light({
    name: 'coalBed', at: OPEN, pos: [0, 0.35 * R], color: 'primary',
    intensity: (u) => (0.75 + (calm ? 0.08 : 0.25) * breathe(u)) * (0.55 + 0.45 * glowDepth),
    radius: 3.4 * R + 0.8,
    close: { alpha: keys([0, 1.15], [0.15, 1], [0.78, 0]) },
  });

  // ---- 3. Closing quench (when: 'stop'): brief draught puff of embers and pale smoke, over before RELEASE.
  const quenchShrink = keys([0, 1], [0.65, 0.85], [1, 0]);
  fx.sprites({
    name: 'embers', when: 'stop', sprite: 'mote', count: Math.max(5, Math.round(fx.p.emberCount * 0.5 * k)),
    emit: 0.1, life: [0.22, 0.36], from: { shape: 'ring', r: R * 0.72, at: [0, 0.1 * R] },
    dir: UP, spread: 1.05, speed: [1.1 * rise, 2.0 * rise], gravity: (calm ? -1.0 : -2.4) * rise, drag: 1.3,
    size: emberMoteSize, sizeOver: quenchShrink, alphaOver: pix ? undefined : fade(0.05, 0.2),
    color: ['core', 'accent', 'primary'], glow: 1,
  });
  if (fx.p.smokeRate > 0) {
    const puffScale = (soft ? 0.85 : 0.6) * (0.75 + 0.25 * (R / 1.15)) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'smoke', when: 'stop', sprite: 'puff', count: Math.max(3, Math.round(fx.p.smokeRate * 0.45 * k)),
      emit: 0.1, life: [0.26, 0.4], from: { shape: 'box', w: R * 0.9, h: R * 0.2, at: [0, 0.28 * R] },
      dir: UP, spread: 0.65, speed: [0.85 * rise, 1.65 * rise], gravity: (calm ? -0.8 : -1.7) * rise, drag: 1.1,
      size: [0.16 * puffScale, 0.26 * puffScale], sizeOver: quenchShrink,
      rot: [0, TAU], spin: calm ? 0 : [-0.7, 0.7],
      color: ['primary', 'secondary'],
      alpha: flat ? 0.48 : 0.48,
      alphaOver: pix ? undefined : fade(0.08, 0.25),
      glow: 0.05,
      each: (p) => paleAsh(p, lightBg),
    });
  }

  fx.sound('whoosh', { volume: 0.45, pitch: 0.72 });
  fx.sound('charge', { loop: true, volume: 0.26, pitch: 0.58 });
  fx.sound('whoosh', { when: 'stop', volume: 0.35, pitch: 0.55 });
  if (!calm) {
    fx.feel({ shake: 0.04 });
    fx.feel({ when: 'stop', shake: 0.03 });
  }
}

export default defineEffect({
  id: 'fire.biochar-kiln-soil-carts',
  title: 'Smouldering kiln mouth ring',
  category: 'fire',
  kind: 'glow',
  objects: [],
  source: 'biochar-kiln-soil-carts/smouldering-kiln-mouth-ring',
  use: 'An earthen kiln or charcoal pit smoulders through its open mouth: glowing coals under a cracked ash skin with rising embers and pale smoke. Place on the ground over the kiln mouth and stop it when quenched.',
  find: {
    en: ['biochar kiln', 'kiln mouth', 'smouldering ring', 'charcoal pit', 'ash crust', 'ember rim', 'cracked coals', 'hearth ring', 'kiln fire'],
    zh: ['炭窑口', '焖烧窑环', '炭火灰壳', '余烬裂纹', '生物炭窑', '土窑余火'],
  },
  events: ['fire.burn', 'debuff.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.8,
  center: [0, 0.7],
  // At radius 2.2 and riseHeight 1.6, buoyant embers & smoke climb up to ~5.6 units above y=0 (center y=0.7 -> extentMax 5.8).
  extentMax: 5.8,
  elemental: true,
  params: {
    radius: { default: 1.15, min: 0.6, max: 2.2, about: 'Radius of the earthen kiln mouth in units; 1.15 suits a low yard kiln.' },
    glowDepth: { default: 0.85, min: 0.25, max: 1.5, about: 'How deeply the smouldering charcoal glow fills the kiln mouth: 0.25 keeps a narrow rim glow, 1.5 lights the full hearth.' },
    emberCount: { default: 14, min: 2, max: 36, about: 'Buoyant embers and hot cinders lifting from the kiln mouth each second.' },
    ashSkin: { default: 0.72, min: 0.2, max: 1.0, about: 'How thickly the grey ash crust skins over the glowing rim edge.' },
    cracks: { default: 9, min: 5, max: 15, about: 'Number of glowing fissures dividing the ash skin around the mouth; rounded to a whole number.' },
    crackPulse: { default: 1, min: 0, max: 3, about: 'Turns the glowing heat wave travels around the rim cracks per 2 s loop; 0 pulses all cracks together. Rounded to a whole number.' },
    smokeRate: { default: 7, min: 0, max: 18, about: 'Pale wisps of biochar smoke curling upward from the mouth per second; 0 for none.' },
    riseHeight: { default: 1.0, min: 0.5, max: 1.6, about: 'How high the rising embers and smoke lift above the kiln mouth.' },
  },
  variants: {
    banked: {
      about: 'A quiet banked kiln under a thick ash skin with slow deep coals and sparse sparks, for an overnight char burn.',
      colors: ['#d95a1e', '#78210d', '#ffb84d'],
      speed: 0.7,
      params: { ashSkin: 0.96, glowDepth: 0.55, emberCount: 4, smokeRate: 11, crackPulse: 1 },
    },
    stoked: {
      about: 'A freshly stoked kiln mouth burning bright through many wide cracks with a brisk shower of high rising embers.',
      colors: ['#ffaa2b', '#ff3b0a', '#fff08a'],
      params: { glowDepth: 1.45, ashSkin: 0.3, emberCount: 32, cracks: 13, crackPulse: 2, riseHeight: 1.4 },
      volume: 1.2,
    },
    smothered: {
      about: 'A damp earthen kiln mouth throwing heavy pale biochar plumes with muted embers, for when soil seals the rim.',
      colors: ['#c96f3a', '#593322', '#e8a86b'],
      params: { ashSkin: 0.88, smokeRate: 17, emberCount: 3, riseHeight: 1.35 },
      parts: { embers: { opacity: 0.6 } },
    },
    miniHearth: {
      about: 'A compact brazier mouth with fewer cracks and low drifting embers, for a camp pot or small forge vent.',
      params: { radius: 0.65, cracks: 6, emberCount: 8, smokeRate: 4, riseHeight: 0.65 },
      volume: 0.7,
    },
    blueGas: {
      about: 'A hot wood-gas burn with cyan-blue flames sweeping rapidly through clean cracks and no smoke.',
      colors: ['#38d9ff', '#1850c8', '#b8f4ff'],
      params: { ashSkin: 0.4, glowDepth: 1.35, crackPulse: 3, smokeRate: 0, emberCount: 22 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
