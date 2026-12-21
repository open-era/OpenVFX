import { clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  dancerContactPool,
  dancerWoodReflection,
  polishedWoodFloor,
  woodGrainSheen,
} from '../../shapes/light-dancer-wood-reflection.ts';

type Params =
  | 'floorWidth'
  | 'reflectionLength'
  | 'blur'
  | 'sway'
  | 'spinCycles'
  | 'plankCount'
  | 'sheen'
  | 'moteRate';

// Two seconds: exact whole frames at 15 fps (toon: 30) and 12 fps (pixel: 24) for a stutter-free loop.
const PERIOD = 2;
const RELEASE = 0.6;
const TAU = Math.PI * 2;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const floorW = fx.p.floorWidth * (0.88 + 0.12 * k);
  const reflL = fx.p.reflectionLength * (0.88 + 0.12 * k);
  const blur = fx.p.blur;
  const swayAmp = fx.p.sway * (calm ? 0.28 : 1);
  const cycles = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.spinCycles)));
  const planks = Math.max(4, Math.min(9, Math.round(fx.p.plankCount)));
  const sheen = fx.p.sheen;
  const moteRate = fx.p.moteRate * fx.intensity * (calm ? 0.45 : 1);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Per-play organic variation: plank grain stagger, turn handedness and initial dance phase.
  const grainSeed = fx.rand.next();
  const turnDir = fx.rand.next() < 0.5 ? 1 : -1;
  const startPhase = fx.rand.next() * TAU;

  // Strictly periodic C1 dancer glide and turn curves over the 2 s cycle (f(0) === f(1) for every integer `cycles`).
  const glideCurve = (u: number): number => Math.sin(u * TAU * turnDir + startPhase) * swayAmp;
  const turnCos = (u: number): number => Math.cos(u * cycles * TAU * turnDir + startPhase * 1.3);
  const turnSin = (u: number): number => Math.sin(u * cycles * TAU * turnDir + startPhase * 1.3);
  const pulseCurve = (u: number): number => clamp01(0.5 + 0.42 * Math.cos(u * cycles * TAU * 2 + startPhase * 0.7));

  // Clean closing curves on stop(): flat themes shrink solid geometry to 0 well before release ends (zero ghosts).
  const shrinkShut = keys([0, 1], [0.08, 1.03], [0.54, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.30, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.72, 0], [1, 0]);
  const shapeClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.36, ease.in), alpha: fadeDim };

  const floorQuadW = floorW * 0.56;
  const floorQuadH = Math.max(reflL * 0.68, 0.78);
  const reflQuadW = Math.min(floorQuadW * 0.88, reflL * 0.72 + blur * 0.16);
  const reflQuadH = reflL * 0.64;

  // ---- 1. Polished varnished hardwood floor (`woodFloor`, declared in `objects` so games can use their own floor).
  fx.shape(polishedWoodFloor, {
    name: 'woodFloor',
    pos: [0, 0],
    size: [floorQuadW, floorQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.08,
    p: {
      glide: glideCurve,
      pulse: pulseCurve,
      planks,
      sheen,
      blur,
      halfW: 0.90,
      halfH: 0.86,
      grainSeed,
    },
    close: shapeClose,
  });

  // ---- 2. Anisotropic glossy wood-grain varnish streaks catching the dancer's reflected glow (`grainSheen`).
  const sheenCore: Role = own('grainSheen') ? 'primary' : 'core';
  fx.shape(woodGrainSheen, {
    name: 'grainSheen',
    pos: [0, 0],
    size: [floorQuadW * 0.90, floorQuadH * 0.86],
    color: 'accent',
    color2: 'primary',
    color3: sheenCore,
    glow: flat ? 0 : 0.34,
    p: {
      glide: glideCurve,
      pulse: pulseCurve,
      sheen,
      blur,
      planks,
    },
    close: shapeClose,
  });

  // ---- 3. Inverted blurred dancer reflection sliced by wood plank seams and softened with depth (`dancerReflection`).
  const reflCore: Role = own('dancerReflection') ? 'primary' : 'core';
  fx.shape(dancerWoodReflection, {
    name: 'dancerReflection',
    pos: [0, 0],
    size: [reflQuadW, reflQuadH],
    color: 'primary',
    color2: 'accent',
    color3: reflCore,
    glow: flat ? 0 : 0.26,
    p: {
      glide: glideCurve,
      turnCos,
      turnSin,
      swayAmp,
      blur,
      planks,
      grainSeed,
    },
    close: shapeClose,
  });

  // ---- 4. Foot-contact spotlight reflection pool & pivot glint anchored in the same quad space (`contactGlow`).
  const contactCore: Role = own('contactGlow') ? 'primary' : 'core';
  fx.shape(dancerContactPool, {
    name: 'contactGlow',
    pos: [0, 0],
    size: [reflQuadW, reflQuadH],
    color: 'accent',
    color2: 'primary',
    color3: contactCore,
    glow: flat ? 0 : 0.34,
    p: {
      glide: glideCurve,
      pulse: pulseCurve,
      sheen,
      blur,
    },
    close: shapeClose,
  });

  // Warm stage-floor reflection bounce light synced with the dancer's turn (shares part name `contactGlow`).
  fx.light({
    name: 'contactGlow',
    pos: [0, reflQuadH * 0.55],
    color: 'primary',
    intensity: (u) => 0.72 + 0.55 * pulseCurve(u) * (0.65 + 0.35 * sheen),
    radius: Math.max(2.2, floorW * 0.95 + reflL * 0.55),
    close: { alpha: fall(0, ease.out) },
  });

  // ---- 5. Sunlit stage rosin/dust motes and subtle varnish floor glints (`stageMotes`).
  if (moteRate > 0) {
    const dustRate = moteRate * 0.60;
    const glintRate = moteRate * 0.40;
    const moteSizeOver = pix
      ? keys([0, 0.42], [0.20, 1], [0.72, 0.78], [1, 0])
      : flat
        ? keys([0, 0.36], [0.20, 1], [0.74, 0.72], [1, 0])
        : keys([0, 0.24], [0.20, 1], [0.76, 0.68], [1, 0.1]);

    // Gentle buoyant stage dust drifting upward through the warm spotlight (real negative gravity for forces-kept).
    // Longest life 1.0 s divides PERIOD = 2.0 s cleanly for a seamless loop.
    fx.sprites({
      name: 'stageMotes',
      sprite: 'mote',
      rate: dustRate,
      life: [0.5, 1],
      from: { shape: 'box', w: floorQuadW * 1.15, h: floorQuadH * 1.10, at: [0, 0] },
      dir: UP,
      spread: 0.95,
      speed: [0.14, 0.32],
      gravity: -0.52,
      drag: 0.75,
      wobble: calm ? undefined : { amp: 0.05, freq: 1.1 },
      size: [0.056, 0.094],
      sizeOver: moteSizeOver,
      alphaOver: flat ? undefined : fade(0.16, 0.34),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.80,
      close: { size: shrinkFast },
    });

    // Crisp floor varnish specular glints winking along the hardwood grain.
    // Longest life 0.5 s divides PERIOD = 2.0 s cleanly.
    fx.sprites({
      name: 'stageMotes',
      sprite: 'flare',
      rate: glintRate,
      life: [0.25, 0.5],
      from: { shape: 'box', w: floorQuadW * 1.20, h: floorQuadH * 1.05, at: [0, 0] },
      dir: UP,
      spread: 1.1,
      speed: [0.05, 0.16],
      gravity: -0.32,
      drag: 1.35,
      size: [0.072, 0.125],
      sizeOver: keys([0, 0.22], [0.26, 1], [0.74, 0.68], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.34),
      color: ['accent', 'primary', 'secondary'],
      glow: flat ? 0 : 0.86,
      close: { size: shrinkFast },
    });
  }

  // ---- Audio: quiet wooden stage ambience and soft turn shimmer.
  fx.sound('shield', { loop: true, volume: 0.12, pitch: 0.86 });
  for (let i = 0; i < cycles; i += 1) {
    fx.sound('sparkle', {
      at: (i / cycles) * PERIOD + 0.10,
      volume: calm ? 0.14 : 0.22,
      pitch: 1.14,
    });
  }
  fx.sound('whoosh', { when: 'stop', volume: 0.20, pitch: 0.90 });
}

export default defineEffect({
  id: 'light.dancer-wood-reflection',
  title: 'Blurred dancer reflection on wood',
  category: 'light',
  use: 'A turning dancer casts an upside-down blurred reflection across varnished hardwood planks with anisotropic wood-grain sheen and a foot-contact spotlight pool; place on a dance studio, stage or ballroom floor and stop when the dancer leaves.',
  find: {
    en: [
      'blurred dancer reflection on wood',
      'dancer reflection on wood',
      'dancer reflection on wooden floor',
      'wood floor reflection',
      'ballet studio floor reflection',
      'blurred reflection on hardwood',
      'polished wood dancer reflection',
      'stage floor reflection',
      'varnished wood reflection',
    ],
    zh: [
      '木地板上的模糊舞者倒影',
      '木面舞者倒影',
      '地板舞者模糊反射',
      '实木地板反光倒影',
      '舞蹈室木地板倒影',
      '舞台木板舞者倒影',
    ],
  },
  events: ['ambient.dust', 'ambient.fireflies'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 1.55,
  extentMax: 2.25,
  elemental: true,
  kind: 'reflect',
  objects: ['woodFloor'],
  params: {
    floorWidth: {
      default: 2.3,
      min: 1.6,
      max: 3.0,
      about: 'Horizontal span of the polished hardwood floor planks and glossy grain reflection, in units.',
    },
    reflectionLength: {
      default: 1.45,
      min: 0.95,
      max: 1.95,
      about: 'Vertical length the inverted dancer silhouette stretches across the varnished wood, in units.',
    },
    blur: {
      default: 0.55,
      min: 0.15,
      max: 1.0,
      about: 'Optical blur and horizontal wood-grain smear softening the dancer reflection across the varnish.',
    },
    sway: {
      default: 0.62,
      min: 0.15,
      max: 1.0,
      about: 'Amplitude of the dancer twirl, billowing skirt swing and sweeping arm motion across each loop.',
    },
    spinCycles: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of full dancer turn-and-sway cycles per 2 s loop; rounded to a whole number for seamless looping.',
    },
    plankCount: {
      default: 6,
      min: 4,
      max: 9,
      about: 'Number of horizontal hardwood planks slicing across the reflection with subtle board seams.',
    },
    sheen: {
      default: 0.65,
      min: 0.15,
      max: 1.0,
      about: 'Glossiness of the wood varnish, strengthening the anisotropic grain sheen streaks and foot-contact pool.',
    },
    moteRate: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Sunlit stage dust motes and tiny varnish floor glints drifting per second; 0 for none.',
    },
  },
  variants: {
    amberStudio: {
      about: 'Warm golden-hour ballet studio sunlight over honey-oak planks with lush varnish sheen and dreamy soft blur.',
      colors: ['#f5b85c', '#5e3518', '#ffe3a3', '#fff7e0'],
      params: { blur: 0.78, sheen: 0.92, reflectionLength: 1.65 },
      glow: 1.15,
    },
    moonlitBallroom: {
      about: 'Cool silver-indigo moonlight across wide dark-walnut planks with a crisper reflection and slow single-turn sway.',
      colors: ['#8ec5ff', '#23304d', '#d9ecff', '#f5fbff'],
      params: { blur: 0.24, spinCycles: 1, plankCount: 5, reflectionLength: 1.82, moteRate: 6 },
      speed: 0.8,
    },
    spotlightStage: {
      about: 'Bold theatrical crimson-and-gold stage spotlight over narrow maple boards with lively triple turns and dense rosin dust.',
      colors: ['#ff5c6c', '#521a28', '#ffd269', '#fff3d6'],
      params: { spinCycles: 3, sway: 0.95, plankCount: 8, moteRate: 22, floorWidth: 2.85 },
    },
    frostedVarnish: {
      about: 'Satin-matte wood finish blurring the dancer into broad soft lavender-teal streaks across narrow boards.',
      colors: ['#6be6d9', '#382c61', '#c7b3ff', '#effcff'],
      params: { blur: 0.96, sheen: 0.32, sway: 0.82, plankCount: 9 },
      parts: { contactGlow: { brightness: 0.85 } },
    },
    bareReflection: {
      about: 'Blurred dancer reflection, wood-grain sheen and foot-contact pool alone with the hardwood floor hidden for your own art.',
      colors: ['#f2a65a', '#7a3e1a', '#ffe099', '#fff8e6'],
      params: { blur: 0.65, sheen: 0.85 },
      parts: { woodFloor: { off: true } },
    },
    wipedWoodGrain: {
      about: 'Oiled hardwood planks whose warm wood grain brightens in a smooth sweeping sheen as if wiped clean, with the dancer reflection hidden.',
      colors: ['#eba852', '#42220d', '#ffe8b8', '#fffaf0'],
      params: { blur: 0.22, sheen: 1, sway: 1, spinCycles: 1, plankCount: 4, floorWidth: 2.65, reflectionLength: 1.55, moteRate: 0 },
      glow: 1.15,
      parts: {
        woodFloor: { off: false },
        grainSheen: { off: false, brightness: 1.2 },
        dancerReflection: { off: true },
        contactGlow: { off: true },
        stageMotes: { off: true },
      },
    },
    longExposureSilhouette: {
      about: 'Softly blurred moving human silhouette drifting in slow motion like a ghostly long-exposure photograph, with the wood floor and sheen hidden.',
      colors: ['#ced7e2', '#38424f', '#eff4fa', '#ffffff'],
      speed: 0.6,
      glow: 1.2,
      params: { blur: 1, sway: 0.95, spinCycles: 1, plankCount: 4, reflectionLength: 1.85, moteRate: 0 },
      parts: {
        woodFloor: { off: true },
        grainSheen: { off: true },
        contactGlow: { off: true },
        stageMotes: { off: true },
        dancerReflection: { off: false, rotation: Math.PI, brightness: 1.1 },
      },
    },
    mirrorSpinSmear: {
      about: 'Fast triple-turning dancer reflection smeared into broad streaking afterimages across a dark glossy mirror-like floor with no stage dust.',
      colors: ['#82b9ec', '#0c1524', '#d6eeff', '#f6fcff'],
      speed: 1.2,
      glow: 1,
      params: { blur: 0.95, spinCycles: 3, sway: 1, plankCount: 4, floorWidth: 2.9, reflectionLength: 1.9, sheen: 1, moteRate: 0 },
      parts: {
        woodFloor: { brightness: 0.78 },
        contactGlow: { off: true },
        grainSheen: { brightness: 1.2, glow: 1.2 },
        stageMotes: { off: true },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
