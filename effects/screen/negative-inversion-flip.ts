import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  leafShutterBlades,
  negativeEdgeRim,
  negativeFilmGate,
  negativePlate,
} from '../../shapes/screen-negative-inversion-flip.ts';

type Params = 'flipSpeed' | 'holdBeat' | 'edgeWhite' | 'blades' | 'grain' | 'gateWidth';

const DURATION = 0.95;
const EXTENT = 4;
const UNITS = EXTENT * 1.08;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { flipSpeed, holdBeat, edgeWhite, grain, gateWidth } = fx.p;
  const blades = Math.round(fx.p.blades);
  const px = fx.look.theme.pixel;
  const flat = fx.look.solid > 0;

  // Compute shutter close end (`tClose`), negative hold end (`tOpen`), and full recovery end (`tDone`).
  // Everything ends cleanly by 0.84 of duration so stepped themes (12/15 fps) never pop on the last frame.
  const moveTotal = Math.max(0.24, 0.82 - holdBeat);
  const closeShare = Math.max(0.11, Math.min(0.26, (moveTotal * 0.48) / Math.sqrt(flipSpeed)));
  const tClose = closeShare;
  const tOpen = Math.min(0.68, tClose + holdBeat);
  const tDone = Math.min(0.83, tOpen + closeShare * 1.1);

  /** Shutter opening 1 (open) -> 0 (snapped shut) -> holds open during negative -> brief reopen snap on restore. */
  const shutterOpen = (u: number): number => {
    if (calm) {
      // Reduced motion: blades frame only the very edges calmly instead of snapping across the screen.
      if (u <= 0.04 || u >= 0.82) return 1;
      const inOut = u < tClose ? ease.smooth(u / tClose) : u > tOpen ? 1 - ease.smooth((u - tOpen) / (0.82 - tOpen)) : 1;
      return 1 - 0.14 * inOut;
    }
    // Mechanical leaf shutter bites into the corners right from frame 1, snaps shut, then pops open into the negative.
    const snapInEnd = tClose * 0.6;
    if (u < snapInEnd) return 0.92 * (1 - ease.inCubic(u / snapInEnd));
    if (u < tClose) return ease.outCubic((u - snapInEnd) / (tClose - snapInEnd));
    // Re-triggers a quick crisp leaf-shutter click as the negative flips back to normal colours.
    const snapOutMid = tOpen + (tDone - tOpen) * 0.42;
    if (u >= tOpen && u < snapOutMid) return 1 - 0.76 * ease.inCubic((u - tOpen) / (snapOutMid - tOpen));
    if (u >= snapOutMid && u < tDone) return 0.24 + 0.76 * ease.outCubic((u - snapOutMid) / (tDone - snapOutMid));
    return 1;
  };

  /** Shutter alpha drops cleanly to 0 once blades retract past corners so no post layer lingers at end. */
  const shutterAlpha = (u: number): number => {
    if (u >= tDone + 0.01) return 0;
    const o = shutterOpen(u);
    if (o >= 0.992) return 0;
    return flat ? 1 : Math.min(1, (1 - o) * 8);
  };

  const wholeNeg = fx.recoloured('negativeField') ? 1 : 0;
  const wholeGate = fx.recoloured('filmGate') ? 1 : 0;
  const wholeBlades = fx.recoloured('shutterBlades') ? 1 : 0;

  // ---- Part 1: Whole-screen colour-inverted negative plate holding cleanly for `holdBeat`.
  // Marked `flash: true` so the core's WCAG flash limiter throttles rapid stacked plays and reduced motion drops it.
  const negAlpha = (u: number): number => {
    // Snaps straight into negative right as the leaf shutter closes, holds firm, then snaps cleanly off.
    const cutIn = tClose * 0.52;
    const cutOut = tOpen + (tDone - tOpen) * 0.35;
    if (u < cutIn) return 0;
    if (u < tClose) return ease.outCubic((u - cutIn) / (tClose - cutIn));
    if (u <= tOpen) return 1;
    if (u < cutOut) return 1 - ease.inCubic((u - tOpen) / (cutOut - tOpen));
    return 0;
  };

  if (!calm) {
    fx.post(negativePlate, {
      name: 'negativeField', anchored: true, flash: true,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: negAlpha,
      p: { grain, px, vignette: 0.78, whole: wholeNeg },
    });
  }

  // ---- Part 2: 35mm darkroom sprocket border and optical viewfinder gate.
  // In reduced motion (`calm`), smoothly eases in/out at modest contrast without any full-screen luminance flash.
  const gateAlpha = (u: number): number => {
    if (calm) return keys([0, 0], [0.22, 0.72], [0.64, 0.72], [0.84, 0], [1, 0])(u);
    return negAlpha(u) * (flat ? 1 : 0.94);
  };
  fx.post(negativeFilmGate, {
    name: 'filmGate', anchored: true,
    color: 'accent', color2: 'secondary', color3: 'core',
    alpha: gateAlpha,
    p: { weight: gateWidth, px, units: UNITS, whole: wholeGate },
  });

  // ---- Part 3: Mechanical leaf-shutter blades snapping shut and back open (marked `flash: true` for WCAG stacking safety).
  if (!calm) {
    fx.post(leafShutterBlades, {
      name: 'shutterBlades', anchored: true, flash: true,
      color: 'secondary', color2: 'primary', color3: 'core',
      alpha: shutterAlpha,
      p: { open: shutterOpen, blades, px, twist: 0.48, units: UNITS, whole: wholeBlades },
    });
  }

  // ---- Part 4: Crisp white photographic rim lingering around all four edges as colours snap back.
  const rimStart = calm ? 0.14 : Math.max(tClose * 0.75, tOpen - 0.04);
  const rimEnd = 0.84;
  const rimAlpha = (u: number): number => {
    if (u < rimStart || u >= rimEnd) return 0;
    const x = (u - rimStart) / (rimEnd - rimStart);
    if (calm) {
      // Gentle, slow-eased perimeter rim with zero flash transitions in reduced motion.
      const env = x < 0.3 ? ease.smooth(x / 0.3) : x > 0.65 ? 1 - ease.smooth((x - 0.65) / 0.35) : 1;
      return env * 0.42;
    }
    const rise = x < 0.16 ? ease.out(x / 0.16) : 1 - ease.inCubic((x - 0.16) / 0.84);
    return Math.min(1, rise * (0.55 + 0.45 * Math.min(1, edgeWhite)));
  };
  const rimRecede = (u: number): number => {
    if (calm || u <= rimStart) return 0;
    return ease.outCubic(Math.min(1, (u - rimStart) / (rimEnd - rimStart)));
  };

  fx.post(negativeEdgeRim, {
    name: 'edgeRim', anchored: true,
    color: 'core', color2: 'accent', color3: 'primary',
    alpha: rimAlpha,
    p: { rim: edgeWhite * Math.sqrt(fx.intensity), px, units: UNITS, recede: rimRecede },
  });

  // ---- Mechanical leaf-shutter clicks and subtle camera impact punch.
  fx.sound('pop', { at: fx.duration * (tClose * 0.45), volume: 0.75, pitch: 1.5 });
  fx.sound('sweep', { at: 0, volume: 0.4, pitch: 1.25 });
  fx.sound('pop', { at: fx.duration * tOpen, volume: 0.65, pitch: 1.85 });
  if (!calm) {
    fx.feel({ at: fx.duration * (tClose * 0.55), shake: 0.07, hitstop: 35, zoom: 0.022 });
    fx.feel({ at: fx.duration * tOpen, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'screen.negative-inversion-flip',
  title: 'Negative Inversion Flip',
  category: 'screen',
  kind: 'transition',
  objects: ['filmGate', 'shutterBlades'],
  source: 'negative-inversion-flip/leaf-shutter-snap-negative',
  use: 'A mechanical leaf shutter snaps closed and flips the whole frame into a colour-inverted film negative for a beat, then snaps back with a crisp white edge rim.',
  find: {
    en: [
      'negative flip', 'colour inversion', 'leaf shutter', 'camera snap', 'film negative',
      'screen flash', 'invert screen', 'darkroom reversal', 'impact negative', 'shutter cut',
    ],
    zh: ['负片翻转', '反色闪烁', '叶片快门', '胶片底片', '全屏反相', '暗房反转', '快门切镜'],
  },
  events: ['hit.crit', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: EXTENT,
  elemental: true,
  params: {
    flipSpeed: {
      default: 1, min: 0.4, max: 2.2,
      about: 'How briskly the leaf shutter snaps shut and reopens: 0.4 glides deliberately, 2.2 snaps in a crisp click.',
    },
    holdBeat: {
      default: 0.36, min: 0.14, max: 0.62,
      about: 'Share of the duration the screen holds in negative before snapping back to normal colours.',
    },
    edgeWhite: {
      default: 1, min: 0.35, max: 2,
      about: 'Width and intensity of the crisp white photographic rim lingering around the screen edges on restore.',
    },
    blades: {
      default: 6, min: 4, max: 9,
      about: 'Number of overlapping mechanical camera shutter blades snapping across the frame; rounded to a whole number.',
    },
    grain: {
      default: 0.55, min: 0.1, max: 1,
      about: 'Strength of the darkroom silver-halide emulsion grain and Sabattier tonal contour lines across the negative plate.',
    },
    gateWidth: {
      default: 1, min: 0.45, max: 1.9,
      about: 'Weight of the 35mm film-strip sprocket rails and optical viewfinder ticks framing the negative hold.',
    },
  },
  variants: {
    darkroomAmber: {
      about: 'Warm orange-mask colour negative film strip with heavy silver grain and bold 35mm sprocket rails.',
      colors: ['#e87d2e', '#3a1a0d', '#ffe7a3'],
      params: { grain: 0.9, gateWidth: 1.6, holdBeat: 0.48, edgeWhite: 1.3 },
    },
    cyanotypeFlash: {
      about: 'A crisp cyan-and-indigo photographic inversion snap with an eight-blade iris and bright wide white recovery rim.',
      colors: ['#32d4ff', '#0f2557', '#d8f6ff'],
      params: { blades: 8, flipSpeed: 1.8, holdBeat: 0.28, edgeWhite: 1.85 },
    },
    noirShutter: {
      about: 'High-contrast monochrome silver-gelatin negative with a tight four-blade shutter, no film sprockets and a long hold.',
      colors: ['#c8ccd4', '#1c2029', '#ffffff'],
      params: { blades: 4, holdBeat: 0.58, flipSpeed: 0.65, grain: 0.75 },
      parts: { filmGate: { off: true } }, speed: 0.8,
    },
    quickBlink: {
      about: 'A razor-fast mechanical camera click: brisk nine-blade snap, brief negative beat and subtle hairline edge rim.',
      params: { blades: 9, flipSpeed: 2.1, holdBeat: 0.16, edgeWhite: 0.45, gateWidth: 0.6 },
      speed: 1.4, volume: 0.75,
    },
    solarisedViolet: {
      about: 'Psychedelic Sabattier darkroom reversal in deep violet and magenta with strong tonal contours and bold shutter blades.',
      colors: ['#b84dff', '#260a47', '#ff70c8'],
      params: { grain: 1, holdBeat: 0.44, gateWidth: 1.35, edgeWhite: 1.5 },
      parts: { shutterBlades: { hue: -25 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
