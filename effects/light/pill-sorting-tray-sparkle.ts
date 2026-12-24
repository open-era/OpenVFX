import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { compartmentGlow, lidBloom, pillTray } from '../../shapes/light-pill-sorting-tray-sparkle.ts';

type Params =
  | 'lightSpread'
  | 'compartmentGlow'
  | 'traySize'
  | 'activeDay'
  | 'rimThickness'
  | 'dimLevel'
  | 'sparkleCount'
  | 'glintScale';

const DURATION = 1.7;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion versions. `calm` holds shimmer steady, slows sparkles, and removes shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.traySize;
  const sqrtS = Math.sqrt(S);
  const spread = fx.p.lightSpread;
  const glowAmt = fx.p.compartmentGlow;
  const slot = Math.min(6, Math.max(0, Math.round(fx.p.activeDay) - 1));
  const rimW = fx.p.rimThickness;
  const dim = fx.p.dimLevel;
  const sparkleCount = fx.p.sparkleCount;
  const glintSc = fx.p.glintScale;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;

  // Horizontal tray quad: 1.85:1 aspect matches pillTray & compartmentGlow coordinate space.
  const quadX = 1.66 * S;
  const quadY = (1.66 / 1.85) * S;

  // World-space centre of the active weekday compartment (matches shader cellCx / 1.85 * quadX).
  const trayHalfX = 1.68;
  const cellW = (trayHalfX * 2 - 0.16) / 7;
  const slotX = ((-trayHalfX + 0.08 + (slot + 0.5) * cellW) / 1.85) * quadX;
  const slotPos: readonly [number, number] = [slotX, 0];

  // Clean pop-in and shrink-out envelope for the tray and compartment so flat/pixel themes leave zero ghost.
  const trayEnv = (u: number): number => {
    if (u < 0.09) return 0.25 + 0.75 * ease.outBack(u / 0.09);
    if (u > 0.87) return Math.max(0, 1 - ease.in((u - 0.87) / 0.13));
    return 1;
  };
  const warmCurve = (u: number): number => {
    const t = u * 1.62;
    if (t < 0.12) return 0;
    if (t < 0.52) return ease.outCubic((t - 0.12) / 0.40);
    if (t > 1.40) return Math.max(0, 1 - ease.in((t - 1.40) / 0.22));
    return 1;
  };
  const creepCurve = (u: number): number => {
    const t = u * 1.62;
    if (t < 0.30) return 0;
    if (t < 0.84) return ease.inOut((t - 0.30) / 0.54);
    if (t > 1.42) return Math.max(0, 1 - ease.in((t - 1.42) / 0.20));
    return 1;
  };

  // ---- 1. Seven-compartment plastic organiser tray (six dim compartments + diffused bleed near the active slot).
  fx.shape(pillTray, {
    name: 'tray', at: 0, dur: 1.62,
    size: [(u) => quadX * trayEnv(u), (u) => quadY * trayEnv(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0.05 : 0.15,
    p: { slot, glow: (u) => glowAmt * warmCurve(u), spread, dim, solid },
  });

  // ---- 2. Active Monday (or chosen weekday) compartment warming from dark to pale light + creeping lid rim.
  fx.shape(compartmentGlow, {
    name: 'compartment', at: 0, dur: 1.62,
    size: [(u) => quadX * trayEnv(u), (u) => quadY * trayEnv(u)],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.15 : 0.62,
    p: { slot, warm: warmCurve, creep: creepCurve, bright: glowAmt, rimW, solid, calm: calm ? 1 : 0 },
  });

  // ---- 3. Frosted-plastic lid bloom spreading outward over the active compartment.
  // Finishes contracting before the tray begins shrinking at 1.41 s so it never detaches from the slot.
  const bloomEnv = (u: number): number => {
    if (u < 0.25) return ease.outCubic(u / 0.25);
    if (u > 0.78) return Math.max(0, 1 - ease.in((u - 0.78) / 0.22));
    return 1;
  };
  fx.shape(lidBloom, {
    name: 'bloom', at: 0.20, dur: 1.20, pos: slotPos,
    size: [0.80 * S * (0.65 + 0.35 * spread), 0.90 * S * (0.65 + 0.35 * spread)],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0.1 : 0.92,
    p: { spread, bright: glowAmt, env: bloomEnv, solid },
  });

  // ---- 4. Crisp star glints twinkling on the glowing compartment lid corners as the rim glow locks in.
  const glintSize = pix ? keys([0, 0.4], [0.22, 1], [0.75, 0.8], [1, 0]) : bump(0.32);
  const glintAlpha = pix ? undefined : fade(0.15, 0.35);
  const cornerW = 0.22 * S;
  const cornerH = 0.36 * S;
  fx.sprites({
    name: 'glints', at: 0.42, emit: 0.44, sprite: 'flare', count: Math.max(3, Math.round(5 * k)),
    life: [0.30, 0.52], from: { shape: 'box', w: cornerW * 2, h: cornerH * 2, at: slotPos },
    speed: [0.02 * S, 0.08 * S], drag: 4,
    size: [0.12 * S * glintSc, 0.19 * S * glintSc], sizeOver: glintSize, alphaOver: glintAlpha,
    spin: calm ? 0 : [-1.8, 1.8], color: ['core', 'accent', 'primary'], glow: 0.95,
  });

  // ---- 5. Buoyant light motes rising gently from the lit compartment lid (real negative gravity).
  if (sparkleCount > 0) {
    const moteSize = pix ? keys([0, 0.4], [0.18, 1], [0.72, 0.75], [1, 0]) : bump(0.35);
    const moteAlpha = pix ? undefined : fade(0.14, 0.38);
    fx.sprites({
      name: 'sparkles', at: 0.38, emit: 0.48, sprite: 'mote', count: Math.max(2, Math.round(sparkleCount * k)),
      life: [0.38, 0.64], from: { shape: 'box', w: 0.38 * S, h: 0.32 * S, at: [slotX, 0.16 * S] },
      dir: UP, spread: 0.75, speed: [0.32 * sqrtS, 0.68 * sqrtS], gravity: -(calm ? 1.1 : 2.15) * sqrtS, drag: 1.4,
      size: [0.065 * S, 0.11 * S], sizeOver: moteSize, alphaOver: moteAlpha,
      ...(calm ? {} : { wobble: { amp: 0.08 * S, freq: 2.2 } }),
      color: ['core', 'accent', 'primary'], glow: 0.92,
    });
  }

  // ---- 6. Steady compartment light cast into the host scene.
  fx.light({
    name: 'light', at: 0.14, dur: 1.44, pos: slotPos, color: 'primary',
    intensity: (u) => 1.2 * glowAmt * fade(0.28, 0.24)(u), radius: (2.2 + 1.2 * spread) * S,
  });

  // ---- Timed sounds and tactile feel.
  fx.sound('pop', { at: 0.12, volume: 0.34, pitch: 1.38 });
  fx.sound('rise', { at: 0.22, volume: 0.40, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.68, volume: 0.48, pitch: 1.24 });
  if (!calm) {
    fx.feel({ at: 0.68, shake: 0.03, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'light.pill-sorting-tray-sparkle',
  title: 'Pill Sorting Tray Sparkle',
  category: 'light',
  kind: 'rim',
  objects: ['tray', 'compartment'],
  use: 'A daily routine begins: the Monday compartment at the left end of a seven-slot plastic organiser tray warms from dark into a steady glow that creeps around the inner lid rim while the other six stay dim.',
  find: {
    en: [
      'pill organiser',
      'sorting tray',
      'weekday tray',
      'monday compartment',
      'daily routine light',
      'compartment glow',
      'plastic lid glow',
      'habit tracker sparkle',
    ],
    zh: ['分药盒', '每日整理盒', '星期格发光', '周一格亮起', '盒盖微光', '日常打卡闪光'],
  },
  events: ['ui.ready', 'ui.confirm', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [0, 0.08],
  // At max traySize 1.45, lightSpread 1.85 and glintScale 1.75, the tray, bloom and rising sparkles stay inside 3.3 units.
  extentMax: 3.3,
  elemental: true,
  source: 'pill-sorting-tray-sparkle/monday-compartment-first-light',
  params: {
    lightSpread: {
      default: 1.0, min: 0.45, max: 1.85,
      about: 'How far the frosted lid light spills past the lit compartment edge and across the neighbouring divider.',
    },
    compartmentGlow: {
      default: 1.0, min: 0.45, max: 1.85,
      about: 'Brightness and intensity of the glowing light warming the active weekday compartment.',
    },
    traySize: {
      default: 1.0, min: 0.65, max: 1.45,
      about: 'Overall width and scale of the seven-compartment plastic organiser tray in units.',
    },
    activeDay: {
      default: 1, min: 1, max: 7,
      about: 'Which weekday compartment warms up, from 1 (Monday, far left) to 7 (Sunday, far right); rounded to a whole number.',
    },
    rimThickness: {
      default: 1.0, min: 0.5, max: 1.85,
      about: 'Thickness of the glowing band creeping around the inner rim of the active lid.',
    },
    dimLevel: {
      default: 0.45, min: 0.15, max: 0.85,
      about: 'Ambient brightness of the six unlit compartments relative to the active one.',
    },
    sparkleCount: {
      default: 9, min: 0, max: 22,
      about: 'Buoyant sparkle motes rising gently above the lit compartment lid; 0 for none.',
    },
    glintScale: {
      default: 1.0, min: 0.5, max: 1.75,
      about: 'Size of the star glints popping along the glowing inner lid corners.',
    },
  },
  variants: {
    mintMorning: {
      about: 'Fresh pale mint light warming Monday morning with crisp aqua-gold glints and buoyant motes.',
      colors: ['#7affcf', '#1f5e52', '#d4ff8a'],
      params: { activeDay: 1, compartmentGlow: 1.25, lightSpread: 1.2, sparkleCount: 12 },
    },
    midweekBlue: {
      about: 'Calm sky-blue light glowing in the centre Thursday compartment with wide frosted scatter.',
      colors: ['#5cb8ff', '#253c78', '#b8f2ff'],
      params: { activeDay: 4, lightSpread: 1.65, rimThickness: 1.4, glintScale: 1.3 },
    },
    eveningAmber: {
      about: 'Warm bedside amber lighting the Sunday end compartment slowly, with dim unlit trays and no rising motes.',
      colors: ['#ffae3d', '#5e2b18', '#ffe787'],
      params: { activeDay: 7, compartmentGlow: 1.35, dimLevel: 0.22, sparkleCount: 0 },
      parts: { sparkles: { off: true } }, speed: 0.8, pitch: 0.85,
    },
    pocketStrip: {
      about: 'A compact travel organiser strip with a tight bold rim trace and bright corner glints.',
      params: { traySize: 0.72, lightSpread: 0.6, rimThickness: 1.55, glintScale: 1.45, sparkleCount: 5 },
      volume: 0.7,
    },
    roseQuartz: {
      about: 'Luminous rose-violet glow illuminating Friday with wide lid bloom and lively buoyant sparkles.',
      colors: ['#ff6ec7', '#4a1d6e', '#ffe07d'],
      params: { activeDay: 5, compartmentGlow: 1.6, lightSpread: 1.5, sparkleCount: 18, glintScale: 1.5 },
      intensity: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
