import { bump, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  whaleRibArch,
  whaleRibGlimmers,
  whaleRibShine,
  whaleSiltBed,
} from '../../shapes/water-whale-fall-garden.ts';

type Params = 'glimmerCount' | 'ribTint' | 'archSize' | 'ribWidth' | 'ribs' | 'pulses' | 'spores' | 'siltSnow';

const DURATION = 2.2;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Shared builder for full and reduced-motion plays. `calm` wakes the arch in one quiet swell without rapid pulse beats. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.archSize;
  const k = Math.sqrt(fx.intensity);
  const quad = S / 0.72;
  const scale = Math.sqrt(S / 1.25);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const ribs = Math.round(fx.p.ribs);
  const glimmers = Math.round(fx.p.glimmerCount);
  const pulses = calm ? 1 : Math.round(fx.p.pulses);
  const phase = fx.rand.next();

  // Gentle envelope: opens cleanly (solid on flat themes so frame 1 is never an ink hairline), holds through the
  // even shine, and clears cleanly before DURATION (siltBed finishes just ahead of the ribs).
  const reveal = keys([0, flat ? 0.55 : 0], [0.08, 1], [0.75, 1], [0.9, 0]);
  const bedReveal = keys([0, flat ? 0.55 : 0], [0.09, 1], [0.72, 1], [0.86, 0]);
  // Layer-level scale for flat themes (shrinking solid to 0 before the end) and alpha for soft themes, so no shape pops at the end.
  const archScale = (u: number): number => {
    if (!flat) return quad;
    if (u < 0.08) return quad * (0.6 + 0.4 * ease.outCubic(u / 0.08));
    if (u <= 0.76) return quad;
    const s = 1 - ease.in(Math.min(1, (u - 0.76) / 0.14));
    return s < 0.18 ? 0 : quad * s;
  };
  const bedScaleX = (u: number): number => (flat ? archScale(Math.min(1, u * 1.04)) * 0.96 : quad * 0.96);
  const bedScaleY = (u: number): number => (flat ? archScale(Math.min(1, u * 1.04)) * 0.28 : quad * 0.28);

  // Bioluminescent wake advancing in slow pulsed steps from the rib tip (0) to the silt-buried root (1).
  const wake = (u: number): number => {
    if (u <= 0.04) return 0.05 * ease.out(u / 0.04);
    if (u >= 0.68) return 1;
    const t = (u - 0.04) / 0.64;
    const step = Math.floor(t * pulses);
    const frac = t * pulses - step;
    const stepped = (step + ease.smooth(frac)) / pulses;
    return 0.05 + 0.95 * stepped;
  };

  // Slow rhythmic pulse amplitude that peaks while specks wake, then settles into an even shine.
  const beat = (u: number): number => {
    if (u < 0.04 || u > 0.74) return 0;
    const t = (u - 0.04) / 0.7;
    return (calm ? 0.35 : 1) * Math.sin(t * Math.PI) * (0.5 - 0.5 * Math.cos(t * pulses * TAU));
  };

  // Travelling wave crest moving tip-to-root on each pulse.
  const crest = (u: number): number => {
    if (u < 0.04 || u > 0.74) return 1;
    const t = (u - 0.04) / 0.7;
    return (t * pulses) % 1;
  };

  const common = {
    ribs,
    ribWidth: fx.p.ribWidth,
    tint: fx.p.ribTint,
    wake,
    pulse: beat,
    solid: flat ? 1 : 0,
  };

  // Exact world coordinates of the swept hero rib tip (s = 0) where the very first pale speck blinks on.
  const tipRawX = Math.cos(0.24) * 0.7;
  const tipRawY = Math.sin(0.24) * 0.68;
  const tipX = (-0.12 + tipRawX + 0.16 * tipRawY) * quad;
  const tipY = (-0.34 + tipRawY) * quad;
  const baseY = -0.34 * quad;

  const moteSize = pix ? keys([0, 0.45], [0.18, 1], [0.72, 0.85], [1, 0]) : keys([0, 0.2], [0.16, 1], [0.75, 0.8], [1, 0.15]);
  const moteAlpha = pix ? undefined : fade(0.12, 0.35);

  // ---- 1. Low seafloor silt bank and glowing microbial lantern mat clusters cradling the rib roots
  fx.shape(whaleSiltBed, {
    name: 'siltBed',
    space: 'ground',
    pos: [-0.02 * quad, baseY + 0.04 * S],
    size: [bedScaleX, bedScaleY],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: flat ? 1 : bedReveal,
    glow: flat ? 0.1 : 0.45,
    p: { ...common, reveal: flat ? bedReveal : 1, phase },
  });

  // ---- 2. Curved sunken cetacean rib arch(es) resting on the dark seafloor silt
  fx.shape(whaleRibArch, {
    name: 'ribArch',
    size: archScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: flat ? 1 : reveal,
    glow: flat ? 0.1 : 0.4,
    p: { ...common, reveal: flat ? reveal : 1 },
  });

  // ---- 3. Bioluminescent sheen sweeping from tip to root until the whole arch holds an even shine
  fx.shape(whaleRibShine, {
    name: 'archShine',
    size: archScale,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: flat ? 1 : reveal,
    glow: flat ? 0.2 : 0.9,
    p: { ...common, crest, reveal: flat ? reveal : 1 },
  });

  // ---- 4. Individual pale bioluminescent specks waking along the curve over the pulses
  fx.shape(whaleRibGlimmers, {
    name: 'glimmerNodes',
    size: archScale,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: flat ? 1 : reveal,
    glow: flat ? 0.25 : 0.95,
    p: { ...common, count: glimmers, reveal: flat ? reveal : 1, phase },
  });

  // ---- 5. Opening first-glimmer blink right at the rib tip, plus waking star glints along the arch
  fx.sprites({
    name: 'tipSpark',
    at: 0.04,
    sprite: 'flare',
    count: Math.max(2, Math.round(3 * k)),
    emit: 0.12,
    life: [0.35, 0.65],
    from: { shape: 'disc', r: 0.08 * S, at: [tipX, tipY] },
    dir: UP,
    spread: 1.4,
    speed: [0.08 * S, 0.22 * S],
    gravity: -0.25 * S,
    drag: 1.2,
    size: [0.11 * scale, 0.18 * scale],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.85], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : bump(0.35),
    spin: calm ? 0 : [-1.8, 1.8],
    color: ['core', 'accent'],
    glow: flat ? 0.25 : 1,
  });

  fx.sprites({
    name: 'tipSpark',
    at: 0.22,
    sprite: 'flare',
    count: Math.max(3, Math.round(glimmers * 0.55 * k)),
    emit: 1.05,
    life: [0.32, 0.58],
    from: { shape: 'arc', r: S * 0.96, a0: 0.24, a1: 2.86, at: [-0.08 * quad, baseY] },
    dir: UP,
    spread: 0.8,
    speed: [0.06 * S, 0.18 * S],
    gravity: -0.22 * S,
    drag: 1.0,
    size: [0.075 * scale, 0.13 * scale],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.75, 0.8], [1, 0]) : bump(0.35),
    alphaOver: pix ? undefined : bump(0.38),
    spin: calm ? 0 : [-1.4, 1.4],
    color: ['core', 'accent'],
    glow: flat ? 0.25 : 1,
  });

  // ---- 6. Buoyant bioluminescent spores lifting off the illuminated rib arch (negative gravity)
  fx.sprites({
    name: 'spores',
    at: 0.16,
    sprite: 'mote',
    count: fx.p.spores * fx.intensity,
    emit: 1.1,
    life: [0.48, 0.82],
    from: { shape: 'arc', r: S * 0.95, a0: 0.24, a1: 2.86, at: [-0.08 * quad, baseY] },
    dir: UP,
    spread: 0.45,
    speed: [0.12 * S, 0.28 * S],
    gravity: -1.15 * S,
    drag: 0.35,
    wobble: calm ? undefined : { amp: 0.08 * scale, freq: 1.5 },
    size: [0.052 * scale, 0.095 * scale],
    sizeOver: moteSize,
    alphaOver: moteAlpha,
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.2 : 0.95,
  });

  // ---- 7. Gentle deep-sea marine snow flakes drifting downward over the bone garden (positive gravity)
  fx.sprites({
    name: 'siltSnow',
    at: 0.08,
    sprite: 'mote',
    count: fx.p.siltSnow * fx.intensity,
    emit: 1.15,
    life: [0.5, 0.84],
    from: { shape: 'box', w: 2.0 * S, h: 0.45 * S, at: [0, 0.52 * S] },
    dir: DOWN,
    spread: 0.3,
    speed: [0.1 * S, 0.26 * S],
    gravity: 0.85 * S,
    drag: 0.55,
    wobble: calm ? undefined : { amp: 0.07 * scale, freq: 1.1 },
    size: [0.048 * scale, 0.082 * scale],
    sizeOver: moteSize,
    alphaOver: moteAlpha,
    color: ['primary', 'secondary'],
    glow: flat ? 0.15 : 0.7,
  });

  // ---- 8. Soft ambient light waking over the rib arch and settling before the end
  fx.light({
    name: 'light',
    pos: [0, 0.05 * S],
    color: 'primary',
    intensity: (u) => (0.3 + 0.7 * wake(u) + 0.25 * beat(u)) * reveal(u),
    radius: S * 3.0,
  });

  // ---- Sound & subtle feel
  fx.sound('sparkle', { at: 0.05, volume: 0.55, pitch: 0.9 });
  fx.sound('heal', { at: 0.42, volume: 0.45, pitch: 0.78 });
  fx.sound('whoosh', { at: 1.55, volume: 0.3, pitch: 0.65 });
  if (!calm) {
    fx.feel({ at: 0.05, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'water.whale-fall-garden',
  title: 'Whale Fall Garden',
  category: 'water',
  kind: 'lamprow',
  objects: ['siltBed', 'ribArch'],
  use: 'A sunken cetacean rib arch resting on seafloor silt wakes into a bioluminescent garden, blinking on at the rib tip and pulsing along the curve into an even shine.',
  find: {
    en: ['whale fall', 'bioluminescent bone', 'seafloor rib arch', 'deep sea garden', 'glowing reef ribs', 'abyssal shimmer', 'cetacean skeleton'],
    zh: ['鲸落花园', '深海鲸骨', '生物荧光肋骨', '海底花园', '深海微光'],
  },
  events: ['spawn', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  // At archSize 2.0 the rib quad reaches 2.0 / 0.72 = 2.78 units; rising spores and falling silt snow stay within 3.6.
  extentMax: 3.6,
  elemental: true,
  source: 'whale-fall-garden/cetacean-rib-first-glimmer',
  params: {
    glimmerCount: { default: 9, min: 3, max: 16, about: 'Number of bioluminescent specks waking along the curved rib arch; rounded to a whole number.' },
    ribTint: { default: 1.0, min: 0.25, max: 1.8, about: 'Strength of the ancient bone tint and bioluminescent sheen held across the arch.' },
    archSize: { default: 1.25, min: 0.65, max: 2.0, about: 'Span of the sunken whale rib arch in units; 1.25 frames a medium seafloor garden.' },
    ribWidth: { default: 1.0, min: 0.5, max: 1.8, about: 'Thickness of the tapered cetacean rib bones; 0.5 is slender ivory, 1.8 heavy ancient bone.' },
    ribs: { default: 2, min: 1, max: 3, about: 'Number of curved cetacean ribs nested along the seafloor mound; rounded to a whole number.' },
    pulses: { default: 3, min: 1, max: 5, about: 'Number of slow bioluminescent pulses that wake specks along the curve; rounded to a whole number.' },
    spores: { default: 14, min: 0, max: 36, about: 'Buoyant bioluminescent spores lifting off the illuminated rib arch; 0 for none.' },
    siltSnow: { default: 10, min: 0, max: 28, about: 'Fine marine snow flakes drifting down over the bone garden; 0 for none.' },
  },
  variants: {
    pearlReef: {
      about: 'Luminous pearl-teal whale fall: three grand nested ribs packed with glowing specks and drifting plankton spores.',
      colors: ['#7cf7e4', '#386fa4', '#d8f3ff'],
      params: { ribs: 3, glimmerCount: 14, ribTint: 1.4, spores: 24 },
    },
    amberSeep: {
      about: 'Warm hydrothermal mussel-hearth garden glowing amber-gold over a single thick ancient rib in heavy marine snow.',
      colors: ['#ffc857', '#8c4a1c', '#9ef01a'],
      params: { ribs: 1, ribWidth: 1.6, pulses: 4, siltSnow: 18 },
    },
    abyssalBloom: {
      about: 'Deep-violet bioluminescent colony waking rapidly with electric cyan-magenta specks and abundant rising spores.',
      colors: ['#56cfe1', '#5e60ce', '#ff66d8'],
      speed: 1.35,
      params: { glimmerCount: 15, spores: 32, pulses: 2 },
    },
    ancientRelic: {
      about: 'Quiet solitary slender rib resting in still water with sparse slow glimmers, no silt bed and no marine snow.',
      speed: 0.7,
      params: { ribs: 1, ribWidth: 0.65, glimmerCount: 5, spores: 4, siltSnow: 0 },
      parts: { siltBed: { off: true } },
      volume: 0.65,
    },
    saplingGarden: {
      about: 'Compact young whale-fall cluster with crisp pale glimmers suited to a small seafloor prop or shrine.',
      params: { archSize: 0.75, ribs: 2, glimmerCount: 7, spores: 8, siltSnow: 6 },
    },
    ribCascade: {
      about: 'One pale ivory rib lit tip to root by a stepped cascade of glints running along its curve.',
      colors: ['#8ff6ff', '#c7b18a', '#ffffff'],
      glow: 0.8,
      speed: 0.85,
      params: { ribs: 1, ribWidth: 0.9, archSize: 1.45, glimmerCount: 16, pulses: 5, ribTint: 1.15, spores: 4, siltSnow: 2 },
      parts: { glimmerNodes: { size: 1.05 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
