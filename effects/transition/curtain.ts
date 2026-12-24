import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { curtainPanels, curtainSeam, curtainTrim } from '../../shapes/curtain.ts';

type Param = 'hold' | 'closing' | 'overshoot' | 'seamGlow' | 'folds' | 'trim' | 'tilt' | 'tint';

const EXTENT = 4;
// Preview framing half-height in effect units (matches transition.iris so trim and seam widths scale consistently).
const UNITS = EXTENT * 1.08;
// Minimum share of duration kept for closing and for opening so stepped themes always get several frames of motion.
const MOVE = 0.22;

function make(fx: Fx<Param>, calm: boolean): void {
  const { hold, closing, overshoot, seamGlow, folds, trim, tilt, tint } = fx.p;
  const a = Math.max(MOVE, (1 - hold) * closing);
  const b = Math.max(a + 0.06, 1 - Math.max(MOVE, (1 - hold) * (1 - closing)));
  const px = fx.look.theme.pixel;
  const chunk = fx.look.chunk;
  const whole = fx.recoloured('panels') ? 1 : 0;

  // Closing motion (x in 0..1): the two panels accelerate inward and meet in the middle; with overshoot > 0 they
  // hit early, rebound slightly apart with a fabric sway, then seat firmly shut at x = 1.
  const xHit = 1 - 0.28 * overshoot;
  const closeGap = (x: number): number => {
    if (overshoot <= 0.001) return 1 - ease.inOut(x);
    if (x < xHit) return 1 - ease.in(x / xHit);
    const r = (x - xHit) / Math.max(0.001, 1 - xHit);
    return 0.14 * overshoot * Math.sin(Math.PI * r);
  };
  // Opening motion (x in 0..1): panels draw cleanly apart from the centre and clear the edges just before the end,
  // so stepped themes (12/15 fps) always show a completely empty final frame.
  const openGap = (x: number): number => ease.inOut(clamp01(x / 0.94));
  /** How open the centre gap is: 1 at the screen edges (clear), 0 fully closed in the middle. */
  const gap = (u: number): number => (u < a ? closeGap(u / a) : u > b ? openGap((u - b) / (1 - b)) : 0);

  // Subtle drapery sway that billows the lower hem as the curtains rush in, swings at impact and settles over the hold.
  const sway = (u: number): number => {
    if (folds <= 0.001) return 0;
    if (u < a) {
      const x = u / a;
      if (overshoot <= 0.001) return 0.9 * Math.sin(Math.PI * x);
      return x < xHit ? 1.15 * Math.sin((Math.PI * 0.5 * x) / Math.max(0.001, xHit)) : -(0.5 + 0.8 * overshoot) * Math.sin(Math.PI * ((x - xHit) / Math.max(0.001, 1 - xHit)));
    }
    if (u <= b) {
      const h = (u - a) / Math.max(0.001, b - a);
      return 0.55 * (0.35 + overshoot) * Math.sin(Math.PI * h) * (1 - h);
    }
    const o = (u - b) / Math.max(0.001, 1 - b);
    return -0.95 * Math.sin(Math.PI * o);
  };

  // Seam flare: sparks on the initial impact (when overshoot bounces) and surges brightly right as the panels seat
  // shut at `a`, glowing gently across the hold and extinguishing cleanly right as the panels begin to part at `b`.
  const seamStrength = (u: number): number => {
    if (seamGlow <= 0) return 0;
    const hitU = a * xHit;
    // Initial contact flash only fires at or after the panels actually meet (never in open air beforehand).
    const bounceFlash = !calm && overshoot > 0.05 && u >= hitU ? 0.65 * Math.exp(-(((u - hitU) / 0.03) ** 2)) : 0;
    if (u < a - 0.02) return bounceFlash;
    if (u < a) return Math.max(bounceFlash, ease.out((u - (a - 0.02)) / 0.02));
    if (u <= b) {
      const h = (u - a) / Math.max(0.001, b - a);
      const out = 1 - clamp01((h - 0.8) / 0.2);
      return (0.55 + 0.45 * Math.exp(-h * 4.5)) * out;
    }
    return 0;
  };
  // Short impact surge right as the panels lock together at `a` (zero in reduced motion).
  const seamFlash = (u: number): number => {
    if (calm || seamGlow <= 0 || u < a - 0.02 || u > b) return 0;
    if (u < a) return ease.out((u - (a - 0.02)) / 0.02);
    const h = (u - a) / Math.max(0.001, b - a);
    return Math.max(0, 1 - h * 3.2) ** 2;
  };

  if (calm) {
    // Reduced motion: a smooth fade to the same dark pleated curtain cover, with no sliding motion or bright seam flash.
    const alpha = (u: number): number => (u < a ? ease.inOut(u / a) : u > b ? 1 - ease.inOut((u - b) / (1 - b)) : 1);
    fx.post(curtainPanels, {
      name: 'panels', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent', alpha,
      p: { gap: 0, folds, sway: 0, tilt, tint, whole, px },
    });
  } else {
    fx.post(curtainPanels, {
      name: 'panels', anchored: true, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { gap, folds, sway, tilt, tint, whole, px },
    });
    if (trim > 0) {
      fx.post(curtainTrim, {
        name: 'trim', anchored: true, color: 'accent', color2: 'core',
        p: { gap, trim: trim * chunk * Math.sqrt(fx.intensity), folds, sway, tilt, units: UNITS, px },
      });
    }
    if (seamGlow > 0) {
      fx.post(curtainSeam, {
        name: 'seam', anchored: true, flash: true, color: 'core', color2: 'accent', color3: 'primary',
        p: { strength: seamStrength, flash: seamFlash, width: 0.024 * seamGlow * chunk * Math.sqrt(fx.intensity), tilt, units: UNITS, px },
      });
    }
    // Soft bump when the two halves seat together in the middle.
    fx.feel({ at: fx.duration * a, shake: 0.14 * (0.6 + 0.4 * overshoot), zoom: 0.02 });
  }

  fx.signal('covered', fx.duration * ((a + b) / 2));
  fx.sound('sweep', { volume: 0.75 });
  fx.sound('heavy', { at: fx.duration * a, volume: 0.45, pitch: 1.15 });
  fx.sound('sweep', { at: fx.duration * b, pitch: 1.25, volume: 0.7 });
}

export default defineEffect({
  id: 'transition.curtain',
  title: 'Curtain',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene or finish a stage: two halves slide in from the left and right edges, meet in the middle with a soft bump and bright seam, signal "covered", and part again to reveal the new scene.',
  find: {
    en: ['curtain transition', 'stage curtain', 'barn door', 'sliding doors', 'split transition', 'scene change', 'theatre curtain', 'close curtains'],
    zh: ['幕布转场', '拉幕', '对开门转场', '双开转场', '场景切换', '舞台幕布'],
  },
  events: ['scene.change', 'level.complete'],
  timing: 'transition',
  // At default hold 0.28 and closing 0.5, each half slides to the centre in 0.50 s, holds 0.39 s, and parts in 0.50 s.
  duration: 1.4,
  extent: EXTENT,
  params: {
    hold: { default: 0.28, min: 0.08, max: 0.54, about: 'Share of the transition the curtains stay shut in the middle; at default 0.28 each slide takes 0.5 s.' },
    closing: { default: 0.5, min: 0.25, max: 0.75, about: 'Share of the moving time spent closing rather than opening: low snaps shut fast and parts slowly, high draws closed slowly and opens briskly.' },
    overshoot: { default: 0.35, min: 0, max: 1, about: 'How far the two panels rebound after meeting in the middle before seating shut; 0 closes cleanly with no bounce.' },
    seamGlow: { default: 1, min: 0, max: 2.4, about: 'Width and brightness of the thin glowing seam where the two halves meet; 0 for none.' },
    folds: { default: 0.65, min: 0, max: 1, about: 'Depth of the vertical drapery pleats across each panel: 0 for flat sliding doors, 1 for deep pleated theatre curtains.' },
    trim: { default: 0.03, min: 0, max: 0.1, about: 'Width of the accented border strip along the inner edge of each panel; 0 for none.' },
    tilt: { default: 0, min: -0.35, max: 0.35, about: 'Diagonal slant of the parting line in radians: 0 is vertical, positive or negative angles the split.' },
    tint: { default: 0.55, min: 0.15, max: 1, about: 'How strongly the theme\'s colour tints the curtain panels when not recoloured: low is deep dark ink, 1 is rich coloured curtains.' },
  },
  variants: {
    theatre: {
      about: 'Classic crimson velvet theatre curtains with gold inner trim, deep pleats and a warm closing seam.',
      colors: ['#9b1428', '#33050e', '#ffd25a'], params: { folds: 1, trim: 0.06, overshoot: 0.25, seamGlow: 1.2 },
    },
    blastDoor: {
      about: 'Heavy steel blast doors: flat slate halves slamming shut fast with a sharp rebound, wide bevel trim and a bright cyan seam.',
      colors: ['#4b5e73', '#19222e', '#4cf2ff'], params: { folds: 0, overshoot: 0.85, trim: 0.09, seamGlow: 1.8, closing: 0.32 },
    },
    diagonal: {
      about: 'An angled split wipe: sharply slanted panels snapping together quickly with a bold glowing seam.',
      speed: 1.4, params: { tilt: 0.3, folds: 0.15, overshoot: 0.55, seamGlow: 1.6, hold: 0.18 },
    },
    quick: {
      about: 'A brisk scene cut at nearly twice the speed, with a brief hold, minimal bounce and fine trim.',
      speed: 1.8, params: { hold: 0.12, overshoot: 0.1, trim: 0.02, seamGlow: 0.7 },
    },
    velvet: {
      about: 'A calm dark curtain: slow, deeply pleated panels with no inner trim or centre seam flash.',
      speed: 0.75, params: { folds: 0.95, overshoot: 0, tint: 0.2 }, parts: { trim: { off: true }, seam: { off: true } },
    },
  },
  source: 'transitions/barn-door-split',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
