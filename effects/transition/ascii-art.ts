import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { asciiGlint, asciiGlyphs, asciiPictureBase, asciiPictureSun } from '../../shapes/ascii-art.ts';

type Param = 'columns' | 'hold' | 'closing' | 'sweep' | 'angle' | 'flip' | 'contrast' | 'weight';

const EXTENT = 4;
/** Clean margins at both ends so a transition draws zero pixels at age 0 and just before it ends. */
const START_PAD = 0.008;
const END_PAD = 0.012;
const ACTIVE_SPAN = 1 - START_PAD - END_PAD;
/** Width of the quick fade in and out at the clean margins, in normalised play time. */
const FADE_SPAN = 0.02;

/** A plain smoothed ramp: 0 at 0, 1 at 1, flat at both ends. */
const smooth = (x: number): number => ease.smooth(clamp01(x));

/**
 * Shared builder for normal and reduced-motion plays.
 * Normal: the picture shows, cells flip to shading glyphs in a seeded sweep (or scatter) as the cover phase runs,
 * full ASCII art holds ("covered" at its midpoint), then the cells clear in a new order to reveal the new scene.
 * Reduced motion ("calm"): the picture cross-fades smoothly into ASCII art, holds, then the art fades away.
 */
function transition(fx: Fx<Param>, calm: boolean): void {
  const { columns, hold, closing, sweep, angle, flip, contrast, weight } = fx.p;
  const D = fx.duration;
  const seed = fx.rand.next();
  const timeline = (u: number): number => clamp01((u - START_PAD) / ACTIVE_SPAN);
  // Share of the active span spent in each phase: cover, hold, reveal.
  const a = (1 - hold) * closing;
  const b = a + hold;
  const coverAt = D * (START_PAD + ACTIVE_SPAN * a);
  const coveredAt = D * (START_PAD + ACTIVE_SPAN * ((a + b) * 0.5));
  const revealAt = D * (START_PAD + ACTIVE_SPAN * b);

  // Normal play: cover progress runs 0..1 over [pad, a], holds at 1, then the reveal progress runs 0..1 over [b, 1].
  const prog = (u: number): number => {
    const t = timeline(u);
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    if (t < a) return smooth(t / a);
    if (t <= b) return 1;
    return smooth((t - b) / (1 - b));
  };
  const phase = (u: number): number => (calm ? 0 : timeline(u) < b ? 1 : -1);

  // Reduced motion: the conversion runs once over the cover and holds; the art then fades away over the reveal.
  const calmProg = (u: number): number => {
    const t = timeline(u);
    if (t <= 0) return 0;
    if (t >= a) return 1;
    return smooth(t / a);
  };
  const calmFade = (u: number): number => {
    const t = timeline(u);
    if (t <= b) return 1;
    if (t >= 1) return 0;
    return 1 - smooth((t - b) / (1 - b));
  };

  // Clean envelope: zero at the exact start and end, fully open through the active span.
  const show = (u: number): number => smooth((u - START_PAD) / FADE_SPAN) * smooth((1 - END_PAD - u) / FADE_SPAN);

  const p = calm ? calmProg : prog;
  const twilight = calm ? 1 : 0;

  // 1. The source picture, in two layers under the shared part name `picture`: landscape base, then sun and halo.
  fx.post(asciiPictureBase, {
    name: 'picture',
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: show,
    p: { prog: p, phase, cols: columns, sweep, angle, flip, seed, calm: twilight },
  });
  fx.post(asciiPictureSun, {
    name: 'picture',
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: show,
    p: { prog: p, phase, cols: columns, sweep, angle, flip, seed, calm: twilight },
  });

  // 2. The ASCII art grid: characters chosen from the picture tone on dark tinted paper.
  fx.post(asciiGlyphs, {
    name: 'glyphs',
    color: 'core',
    color2: 'accent',
    color3: 'secondary',
    alpha: calm ? (u: number) => show(u) * calmFade(u) : show,
    p: { prog: p, phase, cols: columns, sweep, angle, flip, contrast, weight, seed, calm: twilight },
  });

  // 3. Bright flashes on the cells while they flip (calm reduced motion keeps the glint out).
  if (!calm) {
    fx.post(asciiGlint, {
      name: 'glint',
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: show,
      p: { prog, phase, cols: columns, sweep, angle, flip, seed },
    });
  }

  fx.signal('covered', coveredAt);
  fx.feel({ at: coverAt, shake: 0.04, zoom: 0.012 });
  fx.sound('sweep', { volume: 0.65, pitch: 0.92 });
  fx.sound('pop', { at: coverAt * 0.45, volume: 0.5, pitch: 1.05 });
  fx.sound('sweep', { at: revealAt, volume: 0.6, pitch: 1.25 });
  fx.sound('pop', { at: revealAt + (D - revealAt) * 0.3, volume: 0.45, pitch: 1.32 });
}

export default defineEffect({
  id: 'transition.ascii-art',
  title: 'ASCII art',
  category: 'transition',
  use: 'Change scene or switch the view into a text mode where the picture gradually turns into a grid of shading characters, firing "covered" at full ASCII art before the characters clear away.',
  find: {
    en: ['ascii art', 'image to ascii', 'picture becomes text', 'text character transition', 'character grid wipe', 'ascii conversion', 'terminal text screen', 'scene change'],
    zh: ['ASCII艺术', '图片变字符画', '字符画转场', '文字网格转场', '图像转字符', '场景切换'],
  },
  events: ['scene.change', 'level.complete', 'level.start'],
  timing: 'transition',
  duration: 1.8,
  extent: EXTENT,
  kind: 'transition',
  objects: [],
  params: {
    columns: {
      default: 16, min: 8, max: 30,
      about: 'Number of character columns across the screen: 8 for large chunky letters, 30 for fine dense ASCII art.',
    },
    hold: {
      default: 0.16, min: 0.05, max: 0.5,
      about: 'Share of the transition the screen holds full ASCII art before it clears; "covered" fires at its midpoint.',
    },
    closing: {
      default: 0.62, min: 0.25, max: 0.8,
      about: 'Share of the moving time spent turning the picture into characters rather than clearing the characters away.',
    },
    sweep: {
      default: 0.55, min: 0, max: 1,
      about: 'How orderly the conversion is: 0 flips cells at random, 1 sweeps a clean wave across the screen in the angle direction.',
    },
    angle: {
      default: 0, min: -1.57, max: 3.14,
      about: 'Direction the conversion wave travels, in radians: 0 sweeps left to right, 1.57 bottom to top, 3.14 right to left, -1.57 top to bottom.',
    },
    flip: {
      default: 0.24, min: 0.04, max: 0.7,
      about: 'Share of the cover phase each cell takes to change from picture to glyph: low snaps cells one at a time in a tight front, high converts a broad interleaved band at once.',
    },
    contrast: {
      default: 1, min: 0.45, max: 1.8,
      about: 'Contrast of the picture tones fed into the glyph ramp: low spreads them into mid-weight characters, high pushes dark areas to blanks and bright areas to @.',
    },
    weight: {
      default: 0.68, min: 0.35, max: 0.92,
      about: 'Boldness of the glyph ink, as the share of each glyph pixel it fills: low draws thin airy characters, high draws heavy blocky ones.',
    },
  },
  variants: {
    terminal: {
      about: 'A green-phosphor terminal look where characters scan top to bottom in fine type on dark green paper.',
      colors: ['#3dff8a', '#0c4024', '#d6ffe4'],
      params: { columns: 18, sweep: 1, angle: -1.57, flip: 0.1, weight: 0.7, contrast: 1.05 },
    },
    quick: {
      about: 'A brisk, chunky conversion with bold oversized characters snapping diagonally across the screen at nearly double speed.',
      speed: 1.75,
      params: { columns: 12, hold: 0.08, flip: 0.14, sweep: 0.85, angle: 0.79, weight: 0.75, contrast: 1.1 },
    },
    scatter: {
      about: 'A scattered dissolve with fine dense glyphs flipping at random across a long-held full art screen.',
      params: { columns: 24, sweep: 0, flip: 0.35, hold: 0.28, weight: 0.55, contrast: 1.25 },
    },
    poster: {
      about: 'Bold high-contrast warm poster glyphs in orange and gold, sweeping slowly from the left.',
      colors: ['#ff8a2a', '#3a1230', '#ffe27a'],
      params: { columns: 14, contrast: 1.7, weight: 0.8, sweep: 0.9, flip: 0.28, hold: 0.2 },
    },
  },
  source: 'ascii-art/ten-glyph-brightness-ladder',
  build(fx) {
    transition(fx, false);
  },
  reduced(fx) {
    transition(fx, true);
  },
});
