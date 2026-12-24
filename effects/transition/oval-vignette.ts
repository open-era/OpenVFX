import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ovalHalo, ovalRim, ovalVignette } from '../../shapes/oval-vignette.ts';

type Param = 'hold' | 'closing' | 'snap' | 'oval' | 'tilt' | 'feather' | 'shiftX' | 'shiftY' | 'edgeGlow' | 'tint';

const EXTENT = 4;
/**
 * The preview framing reference (extent with an 8% margin): one effect unit is 1/UNITS of half the screen height in
 * the effect's own previews, which is the scale the shapes' `units` parameter converts the play's scale and each
 * part's size with.
 */
const UNITS = EXTENT * 1.08;
/**
 * The least share of the duration the oval takes to close, and to open: at 1.4 s, 0.22 s, over three drawings in a
 * theme that draws 15 a second, so a stepped theme never shows a single drawing of a move. A long hold gives way.
 */
const MOVE = 0.16;
/**
 * A short clear lead-in and lead-out, 2% of the duration, so the exact first and last frames are always empty even at
 * the smoothest timing and the fastest variant; the scene is shown whole before and after the transition.
 */
const PAD = 0.02;
/** Half-width of the bright rim in the shapes' round coordinates at scale 1: about 1% of the screen height. */
const RIM = 0.022;

/**
 * The transition. The scene is covered from share `a` to share `b` of the duration, and 'covered' fires halfway
 * through that stretch. An oval vignette closes around the effect point (the middle of the screen, or any subject
 * the game places it on), holds the whole screen dark, then reopens. `calm` is the reduced-motion version: the same
 * coverage over time as a soft plain fade with no moving oval edge.
 *
 * Colours. In the theme's own colours, and under exact roles, the cover is the theme's dark ink tinted a quarter of
 * the way (`tint`) toward the effect's deep colour (`secondary`), lit along the oval edge in the main colour
 * (`primary`), with a glow in `accent` and a bright rim in `primary` with a `core` heart. A recolour (one colour, a
 * list or colour stops: fx.recoloured) lands on the cover outright, because the cover is the transition's substance,
 * so asking for white gives a white oval. Each colour of a list has its own job: the first is the cover, the second
 * the deeper colour the cover takes toward the screen's edges and the rim, and the third the glow along the oval edge
 * (the halo, and the edge light of the cover).
 */
function transition(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p as Record<Param, number>;
  const { hold, closing, snap, oval, tilt, feather, shiftX, shiftY, edgeGlow, tint } = p;
  // A small seeded hand on the oval's proportions, so two plays are not the same mask; it stays tiny enough that
  // the transition always covers the whole screen and never leaves the scene showing at its ends.
  const lean = (fx.rand.next() - 0.5) * 0.03;
  const stretch = 1 + (fx.rand.next() - 0.5) * 0.04;
  const softness = 1 + (fx.rand.next() - 0.5) * 0.06;
  const moveTotal = Math.max(0.05, 1 - 2 * PAD - hold);
  let closeSpan = Math.max(MOVE, moveTotal * closing);
  let openSpan = Math.max(MOVE, moveTotal * (1 - closing));
  if (closeSpan + openSpan > moveTotal) {
    const k = moveTotal / (closeSpan + openSpan);
    closeSpan *= k;
    openSpan *= k;
  }
  const a = PAD + closeSpan;
  const b = 1 - PAD - openSpan;
  /** Ease in and out; `snap` 2 is the plain quadratic. */
  const move = snap === 2 ? ease.inOut : (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** snap : 1 - 0.5 * (2 * (1 - x)) ** snap);
  /** How much of the screen still shows: 1 open, 0 covered, with clear margins at both ends. */
  const openAt = (u: number): number => {
    if (u <= PAD || u >= 1 - PAD) return 1;
    if (u < a) return 1 - move((u - PAD) / (a - PAD));
    if (u <= b) return 0;
    return move((u - b) / (1 - PAD - b));
  };

  const flat = fx.look.solid > 0 ? 1 : 0;
  const whole = fx.recoloured('vignette') ? 1 : 0;
  // A harder play (intensity) draws the glow and rim bolder, as for any mark (fx.look.chunk); widths stay positive.
  const hard = Math.sqrt(fx.intensity);
  const shape = {
    open: openAt,
    oval: oval * stretch,
    tilt: tilt + lean,
    feather: Math.max(0.02, Math.min(0.85, feather * softness)),
    shiftX,
    shiftY,
    flat,
  } as const;

  if (calm) {
    fx.post(ovalVignette, {
      name: 'vignette',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: (u) => 1 - openAt(u),
      p: { ...shape, open: 0, tint, whole, glow: edgeGlow * hard },
    });
  } else {
    fx.post(ovalVignette, {
      name: 'vignette',
      anchored: true,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      p: { ...shape, tint, whole, glow: edgeGlow * hard },
    });
    fx.post(ovalHalo, {
      name: 'halo',
      anchored: true,
      color: 'accent',
      color2: 'core',
      p: { ...shape, glow: edgeGlow * hard, units: UNITS },
    });
    fx.post(ovalRim, {
      name: 'rim',
      anchored: true,
      color: 'primary',
      color2: 'core',
      p: { ...shape, glow: edgeGlow * hard, rimw: RIM * hard, units: UNITS },
    });
  }

  fx.signal('covered', fx.duration * (a + b) / 2);
  fx.sound('sweep', { volume: 0.5, pitch: 0.82 });
  fx.sound('sweep', { at: fx.duration * b, volume: 0.42, pitch: 1.24 });
}

export default defineEffect({
  id: 'transition.oval-vignette',
  title: 'Oval vignette',
  category: 'transition',
  use: 'Change scene or level with a soft-edged oval vignette that closes around the centre, the game swaps scenes on the "covered" signal, and it reopens.',
  find: {
    en: ['oval vignette', 'soft oval transition', 'closing oval vignette', 'oval iris wipe', 'elliptical vignette close', 'soft oval iris', 'oval mask close', 'old film oval close'],
    zh: ['椭圆暗角', '椭圆收拢转场', '柔边椭圆过渡', '椭圆黑幕', '椭圆转场', '软边椭圆收拢', '椭圆收缩'],
  },
  events: ['scene.change', 'level.complete', 'level.start', 'player.death'],
  timing: 'transition',
  duration: 1.4,
  extent: EXTENT,
  kind: 'transition',
  objects: [],
  params: {
    hold: { default: 0.2, min: 0.05, max: 0.6, about: 'Share of the time the screen stays fully covered while the scene swaps. The oval always keeps at least a sixth of the time to close and a sixth to open, so a long hold with a lopsided closing gives way a little.' },
    closing: { default: 0.5, min: 0.2, max: 0.8, about: 'Share of the moving time spent closing rather than opening: low snaps shut and opens slowly, high closes slowly and snaps open.' },
    snap: { default: 2, min: 1, max: 5, about: 'How sharply the oval speeds up and slows down: 1 moves at an even pace, 5 lingers on the open scene and rushes through the middle.' },
    oval: { default: 1.45, min: 0.55, max: 2, about: 'Width-to-height ratio of the opening oval: below 1 stands tall and narrow, 1 is a circle, 2 is wide and flat.' },
    tilt: { default: 0, min: -0.9, max: 0.9, about: 'Angle the oval leans to in radians: 0 stands upright, positive and negative tilt it to either side, up to about 50 degrees.' },
    feather: { default: 0.32, min: 0.05, max: 0.7, about: 'Width of the soft edge as a share of the opening oval radius: low is a crisper edge, high a wide gradual fade; in flat styles it widens the solid edge band.' },
    shiftX: { default: 0, min: -0.35, max: 0.35, about: 'Sideways shift of the oval centre from the effect point, in half screen heights: negative left, positive right, 0 centred.' },
    shiftY: { default: 0, min: -0.35, max: 0.35, about: 'Upward shift of the oval centre from the effect point, in half screen heights: negative down, positive up, 0 centred.' },
    edgeGlow: { default: 0.6, min: 0, max: 1.2, about: 'Strength of the soft glow and bright rim lining the oval edge: 0 for none, 1.2 a bright luminous border.' },
    tint: { default: 0.25, min: 0, max: 1, about: 'How much the cover blends from the theme\'s dark ink toward its deep colour (the role secondary) when the effect is not recoloured: 0 is plain ink, 1 that colour at full strength. A recolour of the effect or of its vignette part (one colour, a list or stops) draws the cover in the given colours instead, and tint is not used.' },
  },
  variants: {
    cinema: { about: 'A classic old-film oval: a wide sepia-dark cover with a warm cream glow that closes gently around the scene and lingers before reopening.', colors: ['#2a1a10', '#0d0704', '#ffd9a0'], speed: 0.85, params: { oval: 1.7, feather: 0.42, edgeGlow: 0.75, hold: 0.3, snap: 2.4 } },
    blink: { about: 'A quick blink: a tall narrow oval snaps shut to a brief blackout and pops open again.', colors: ['#101018', '#05050a', '#a0c8ff'], speed: 1.6, params: { oval: 0.72, feather: 0.18, snap: 4, closing: 0.42, hold: 0.08 } },
    spotlight: { about: 'A soft warm spotlight vignette: a wide glowing oval that closes slowly with a broad feather and a long covered beat.', colors: ['#3c1a08', '#120602', '#ffcf7a'], speed: 0.9, params: { oval: 1.85, feather: 0.62, edgeGlow: 1, hold: 0.36, closing: 0.55, snap: 2.8 } },
    nightfall: { about: 'A deep blue nightfall: a tall leaning oval closes slowly and lingers on an indigo cover.', colors: ['#0d1230', '#03040d', '#6fa8ff'], speed: 0.78, params: { oval: 0.85, tilt: 0.18, feather: 0.5, hold: 0.42, closing: 0.6, snap: 3 } },
    offCentre: { about: 'An off-centre oval that closes around a subject to the left of the screen with a crisp bright rim.', colors: ['#1a1410', '#060403', '#ffb36b'], speed: 1.15, params: { shiftX: -0.24, shiftY: 0.1, oval: 1.3, feather: 0.2, edgeGlow: 0.9, snap: 3.2 } },
    sunset: { about: 'A warm sunset fade: a round plum-and-violet oval closes gently around a ball with a glowing amber rim, like the sun sinking over the horizon.', colors: ['#5a2024', '#1b0a1a', '#ffa23f'], speed: 0.95, params: { oval: 1, feather: 0.4, edgeGlow: 1.0, hold: 0.26, closing: 0.55, snap: 2.6 } },
  },
  build(fx) {
    transition(fx, false);
  },
  // Reduced motion: a soft plain fade with the same timing and coverage, no moving oval edge.
  reduced(fx) {
    transition(fx, true);
  },
});
