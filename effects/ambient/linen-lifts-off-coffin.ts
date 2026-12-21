import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { giltAura, goldenCoffin, linenSheet } from '../../shapes/linen-coffin.ts';

type Param =
  | 'linenWidth'
  | 'linenLength'
  | 'liftHeight'
  | 'liftSpeed'
  | 'billow'
  | 'sway'
  | 'coffinWidth'
  | 'motes'
  | 'glowStrength';

const DURATION = 2.6;
const TAU = Math.PI * 2;

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeInOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

type Paint3 = readonly [Role, Role, Role];

/** Shared builder for normal and reduced-motion plays. `calm` softens the billow and sway, keeping the lift and its sounds. */
function make(fx: Fx<Param>, calm: boolean): void {
  const {
    linenWidth, linenLength, liftHeight, liftSpeed, billow, sway, coffinWidth, motes, glowStrength,
  } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const seed = fx.rand.next();
  const seed2 = fx.rand.next();
  const driftDir = seed2 < 0.5 ? -1 : 1;
  const calmK = calm ? 0.35 : 1;

  // Role choices: keep the relic golden by default; under a recolour spread the four roles across every part
  // so a game's list of colours lands on real areas of paint.
  const coffinPaint: Paint3 = fx.recoloured('coffin') ? ['primary', 'core', 'secondary'] : ['gold', 'core', 'dark'];
  const linenPaint3: Paint3 = fx.recoloured('linen') ? ['primary', 'accent', 'secondary'] : ['core', 'primary', 'secondary'];
  const auraPaint: Paint3 = fx.recoloured('glow') ? ['primary', 'core', 'secondary'] : ['gold', 'core', 'dark'];
  const motePaint: readonly Role[] = fx.recoloured('motes') ? ['core', 'primary', 'secondary'] : ['core', 'gold', 'gold'];
  const lintPaint: readonly Role[] = fx.recoloured('motes') ? ['core', 'accent', 'secondary'] : ['core', 'primary', 'secondary'];

  // ---- Timing: the sheet shivers in place, lifts free, floats, then both it and the casket clear before the end.
  const liftStart = 0.14;
  const liftSpan = Math.min(0.66, 0.62 / Math.max(0.55, liftSpeed));
  const liftCurve = (u: number): number => ease.outCubic(clamp01((u - liftStart) / liftSpan));
  const closeZ = (u: number, from: number, span: number): number => (u < from ? 1 : Math.max(0, 1 - ease.in(clamp01((u - from) / span))));

  // ---- 1. Gilded aura behind the casket (part: glow): soft halo in soft styles, crisp ring and rays in flat ones.
  const auraOpen = (u: number): number => 0.30 + 0.70 * ease.outCubic(clamp01(u / 0.20));
  const auraAlpha = (u: number): number => auraOpen(u) * (1 - ease.in(clamp01((u - 0.80) / 0.16)));
  const auraClose = (u: number): number => closeZ(u, 0.80, 0.15);
  const auraScale = (u: number): number => auraOpen(u) * (soft ? 1 : auraClose(u));
  const [ac0, ac1, ac2] = auraPaint;
  fx.shape(giltAura, {
    name: 'glow', dur: DURATION,
    pos: [0, 0.50 * coffinWidth * k],
    size: (u) => 1.45 * coffinWidth * k * auraScale(u),
    color: ac0, color2: ac1, color3: ac2,
    glow: soft ? 0.85 : 0,
    alpha: soft ? auraAlpha : 1,
    p: {
      strength: glowStrength * (calm ? 0.85 : 1),
      lift: liftCurve,
      phase: (u) => seed + u * 0.85,
      rays: 12,
    },
  });
  fx.light({
    name: 'glow', dur: DURATION, color: ac0,
    pos: [0, 0.60 * coffinWidth * k],
    radius: 2.6 * coffinWidth * k,
    intensity: (u) => glowStrength * 1.35 * Math.sin(Math.PI * clamp01(u)) * (0.35 + 0.65 * liftCurve(u)),
  });

  // ---- 2. Object part: the golden casket resting on the ground (part: coffin).
  const coffinOpen = (u: number): number => 0.86 + 0.14 * ease.outCubic(clamp01(u / 0.07));
  const coffinClose = (u: number): number => closeZ(u, 0.80, 0.14);
  const coffinScale = (u: number): number => coffinOpen(u) * (soft ? 1 : coffinClose(u));
  const coffinAlpha = soft ? (u: number): number => coffinOpen(u) * (1 - ease.in(clamp01((u - 0.82) / 0.15))) : 1;
  const sweep = (u: number): number => easeInOut(clamp01((u - 0.26) / 0.34));
  const [cc0, cc1, cc2] = coffinPaint;
  fx.shape(goldenCoffin, {
    name: 'coffin', dur: DURATION,
    pos: [0, 0.36 * 1.32 * coffinWidth * k],
    size: (u) => 1.32 * coffinWidth * k * coffinScale(u),
    color: cc0, color2: cc1, color3: cc2,
    glow: soft ? 0.12 : 0,
    alpha: coffinAlpha,
    p: {
      shine: (u) => -1.5 + 2.6 * sweep(u),
      reveal: (u) => clamp01(liftCurve(u) * 1.12) * (0.82 + 0.18 * Math.sin(u * 9 + seed * TAU)),
      pulse: (u) => 0.5 + 0.5 * Math.sin(u * 11 + seed * TAU),
    },
  });

  // ---- 3. The linen sheet (part: linen): draped over the casket, then lifts free and floats upward.
  const linenR = 1.34 * linenWidth * k;
  const linenScale = (u: number): number =>
    (0.88 + 0.12 * ease.outCubic(clamp01(u / 0.11))) * (1 + 0.05 * liftCurve(u)) * closeZ(u, 0.82, 0.145);
  const linenX = (u: number): number => {
    const p = liftCurve(u);
    const drift = driftDir * sway * 0.75 * Math.pow(p, 1.4);
    const wobble = Math.sin(p * 5.2 + seed * TAU) * 0.08 * sway * p * calmK;
    return drift + wobble;
  };
  const bobAmp = 0.04 + 0.05 * billow;
  const linenY = (u: number): number => {
    const lift = liftCurve(u);
    const bob = bobAmp * k * Math.sin((u - 0.22) * 15 + seed * TAU) * clamp01((u - 0.22) / 0.18);
    return 0.66 * k + liftHeight * k * lift + bob;
  };
  const [lc0, lc1, lc2] = linenPaint3;
  fx.shape(linenSheet, {
    name: 'linen', dur: DURATION,
    pos: (u) => [linenX(u), linenY(u)],
    size: (u) => linenR * linenScale(u),
    rot: (u) => driftDir * 0.12 * sway * Math.sin(liftCurve(u) * 3.0 + seed * TAU) * liftCurve(u),
    color: lc0, color2: lc1, color3: lc2,
    glow: soft ? 0.16 : 0,
    alpha: 1,
    p: {
      lift: liftCurve,
      billow: (u) => billow * calmK * (0.28 + 0.72 * liftCurve(u)),
      phase: (u) => seed + u * (calm ? 0.5 : 1.35),
      tilt: (u) => driftDir * 0.30 * sway * Math.sin(liftCurve(u) * 2.4 + seed * TAU) * calmK,
      length: linenLength,
      folds: 3,
    },
  });

  // ---- 4. Golden motes and pale linen lint rising under buoyancy as the sheet leaves (part: motes).
  fx.sprites({
    name: 'motes', sprite: 'mote',
    count: Math.max(1, Math.round(motes * n * 0.65)),
    at: 0.20, emit: 0.90,
    life: [0.55, 1.0],
    from: { shape: 'box', w: 1.85 * coffinWidth * k, h: 0.50 * k, at: [0, 0.55 * coffinWidth * k] },
    dir: Math.PI / 2, spread: 1.05,
    speed: [0.25, 1.1], gravity: -1.55 * k, drag: 0.45,
    size: [0.05, 0.095],
    rot: [-0.4, 0.4], spin: [-1.2, 1.2],
    sizeOver: keys([0, 0], [0.18, 1], [0.72, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.68, 1], [1, 0]),
    color: motePaint,
    glow: soft ? 0.75 : 0,
  });
  fx.sprites({
    name: 'motes', sprite: 'spark',
    count: Math.max(1, Math.round(motes * n * 0.35)),
    at: 0.16, emit: 0.85,
    life: [0.50, 0.9],
    from: { shape: 'box', w: 1.9 * coffinWidth * k, h: 0.40 * k, at: [0, 0.58 * coffinWidth * k] },
    dir: Math.PI / 2, spread: 1.25,
    speed: [0.2, 0.95], gravity: -1.15 * k, drag: 0.6,
    size: [0.032, 0.055], aspect: [2.2, 4.2], rot: 'velocity', spin: [-0.8, 0.8],
    sizeOver: keys([0, 0], [0.18, 1], [0.70, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 1], [1, 0]),
    color: lintPaint,
    glow: soft ? 0.55 : 0,
  });

  // ---- 5. Sound: a soft lift of air, a shimmer as the linen leaves, a quiet chime on the gold.
  fx.sound('whoosh', { at: 0.30, volume: 0.55, pitch: 0.9 });
  fx.sound('shimmer', { at: 0.86, volume: 0.6 });
  fx.sound('chime', { at: 1.30, volume: 0.45, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.linen-lifts-off-coffin',
  title: 'Linen lifts off golden coffin',
  category: 'ambient',
  use: 'Play at a golden coffin or tomb prop when its linen shroud lifts away and floats upward, uncovering the gilded lid.',
  find: {
    en: ['linen floats off golden coffin', 'shroud lifting off coffin', 'golden coffin reveal', 'floating linen sheet', 'coffin shroud lifts', 'relic unveiling'],
    zh: ['亚麻布飘离金棺', '金棺掀布', '裹尸布飘起', '金棺', '布幔飘起'],
  },
  events: ['chest.open', 'reward.big', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 2.6,
  center: [0, 1.55],
  kind: 'peel',
  objects: ['coffin'],
  params: {
    linenWidth: { default: 1, min: 0.85, max: 1.25, about: 'Width of the linen sheet as a multiple of its standard span.' },
    linenLength: { default: 1, min: 0.7, max: 1.25, about: 'Length of the linen sheet: how far it hangs and how tall it billows.' },
    liftHeight: { default: 1.75, min: 0.9, max: 2.15, about: 'How high above the coffin the linen floats before it clears.' },
    liftSpeed: { default: 1, min: 0.55, max: 1.5, about: 'How briskly the sheet lifts free of the coffin.' },
    billow: { default: 0.75, min: 0.2, max: 0.95, about: 'How much the airborne linen waves and billows.' },
    sway: { default: 0.35, min: 0, max: 0.9, about: 'Sideways drift of the floating linen; 0 for a straight lift.' },
    coffinWidth: { default: 1, min: 0.8, max: 1.25, about: 'Width of the golden coffin and its aura.' },
    motes: { default: 18, min: 4, max: 40, about: 'Number of golden motes and linen lint threads drifting off the coffin.' },
    glowStrength: { default: 0.8, min: 0.25, max: 1.6, about: 'Brightness and reach of the golden aura and its light.' },
  },
  variants: {
    solemn: {
      about: 'A slow, low, quiet lift with a dim aura and only a few drifting motes.',
      params: { liftHeight: 1.05, liftSpeed: 0.6, glowStrength: 0.4, motes: 6, billow: 0.3, sway: 0.15 },
    },
    radiant: {
      about: 'A bright, high ascension with a strong golden aura and a flurry of motes.',
      params: { liftHeight: 2.0, glowStrength: 1.6, motes: 38, billow: 0.85, linenWidth: 1.15 },
    },
    gusty: {
      about: 'A wind-gust version: the linen whips sideways high and wide while the coffin gleams.',
      params: { sway: 0.9, billow: 0.95, liftSpeed: 1.45, liftHeight: 1.95, linenWidth: 1.2, linenLength: 1.15 },
    },
    bareGold: {
      about: 'The linen sheet is gone and only the gleaming golden coffin, its aura and motes remain.',
      parts: { linen: { off: true } },
      params: { glowStrength: 1.25, motes: 26, liftHeight: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
