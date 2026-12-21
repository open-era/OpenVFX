import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { chevronIrisCover, chevronIrisFrame, chevronIrisRim } from '../../shapes/chevron-iris.ts';

type Param = 'hold' | 'closing' | 'snap' | 'count' | 'height' | 'weight' | 'gap' | 'spread' | 'twist' | 'rim' | 'soft' | 'tint' | 'seal';

const EXTENT = 4;
/**
 * The rim and chevron lengths are in screen halves at the effect's own preview framing (extent with an 8% margin),
 * which this many effect units fill; UNIT times UNITS is 1 there. In a game they are tied to the effect unit, so
 * `scale` and a part's size grow the gold frame.
 */
const UNITS = EXTENT * 1.08;
/** The least share of the duration the circle takes to close, and to open, so a stepped theme always shows the move. */
const MOVE = 0.16;
/** In reduced motion a still gold chevron emblem sits at the screen's centre while the cover fades. */
const CALM_OPEN = 0.34;
const CALM_SPAN = 1.25;

/**
 * The transition. The screen is covered from share `a` to share `b` of the duration, and 'covered' fires halfway
 * through that stretch. `calm` is the reduced-motion version: the same coverage over time as a plain fade with a
 * still chevron emblem at the centre, and no spinning or moving edge.
 *
 * Colours. In the theme's own colours the cover is the theme's dark ink tinted toward the effect's deep colour
 * (`secondary`), the chevrons and rim are gold (`gold`), the chevron highlights are the hot `core` and their inner
 * shade the deep `secondary`. A recolour (one colour, a list or colour stops: fx.recoloured) puts the given colours on
 * the cover and the frame: the first is the cover body and the chevron body, the second deepens the cover's edges and
 * shades the chevrons, the third lights the cover's edge, the chevrons' bright edge and the rim. A rim or frame
 * recoloured on its own is drawn in its own first colour.
 */
function transition(fx: Fx<Param>, calm: boolean): void {
  const { hold, closing, snap, count, height, weight, gap, spread, twist, rim, soft, tint, seal } = fx.p;
  const a = Math.max(MOVE, (1 - hold) * closing);
  const b = Math.max(a, 1 - Math.max(MOVE, (1 - hold) * (1 - closing)));
  /** Ease in and out; `snap` 2 is the plain quadratic. */
  const move = snap === 2 ? ease.inOut : (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** snap : 1 - 0.5 * (2 * (1 - x)) ** snap);
  /** How much of the screen still shows: 1 open, 0 covered. */
  const open = (u: number): number => (u < a ? 1 - move(u / a) : u > b ? move((u - b) / (1 - b)) : 0);
  const px = fx.look.theme.pixel;
  // Seeded orientation so two plays do not draw the same chevron ring.
  const phase = fx.rand.angle();
  const chevrons = Math.max(3, Math.round(count));
  const frameColor = fx.recoloured('frame') ? 'primary' : 'gold';
  const highlight = fx.recoloured('frame') ? 'accent' : 'core';
  const rimColor = fx.recoloured('rim') ? 'accent' : 'gold';
  const cover = { name: 'cover', color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  if (calm) {
    const alpha = (u: number): number => 1 - open(u);
    fx.post(chevronIrisCover, { ...cover, anchored: true, alpha, p: { open: 0, soft: 0, tint, whole: fx.recoloured('cover') ? 1 : 0, px } });
    fx.post(chevronIrisFrame, {
      name: 'frame', anchored: true, color: frameColor, color2: highlight, color3: 'secondary', alpha,
      p: { open: CALM_OPEN, count: chevrons, height, weight, gap, spread, rot: phase, units: UNITS, px, span: CALM_SPAN, seal },
    });
    fx.post(chevronIrisRim, {
      name: 'rim', anchored: true, color: rimColor, color2: 'core', alpha,
      p: { open: CALM_OPEN, rim, units: UNITS, px, span: CALM_SPAN, seal },
    });
  } else {
    const rot = (u: number): number => phase + twist * Math.PI * 2 * u;
    fx.post(chevronIrisCover, { ...cover, anchored: true, p: { open, soft, tint, whole: fx.recoloured('cover') ? 1 : 0, px } });
    fx.post(chevronIrisFrame, {
      name: 'frame', anchored: true, color: frameColor, color2: highlight, color3: 'secondary',
      p: { open, count: chevrons, height, weight, gap, spread, rot, units: UNITS, px, seal },
    });
    fx.post(chevronIrisRim, {
      name: 'rim', anchored: true, color: rimColor, color2: 'core',
      p: { open, rim, units: UNITS, px, seal },
    });
  }
  fx.signal('covered', fx.duration * (a + b) / 2);
  fx.sound('sweep');
  fx.sound('shimmer', { at: fx.duration * (a + b) / 2, volume: 0.7 });
  fx.sound('sweep', { at: fx.duration * b, pitch: 1.25 });
}

export default defineEffect({
  id: 'transition.chevron-iris-wipe',
  title: 'Gold chevron iris wipe',
  category: 'transition',
  use: 'Change scene or level: a circular iris framed by gold chevrons closes on the player, the game swaps the scene on the "covered" signal, and it opens again.',
  find: {
    en: ['gold chevron iris wipe', 'chevron iris transition', 'gold chevrons framing iris wipe', 'ornate circle wipe', 'chevron frame scene change', 'gold iris wipe'],
    zh: ['金色人字纹圆形转场', '人字纹虹膜擦除', '金色V形边框转场', '圆形转场', '场景切换'],
  },
  events: ['scene.change', 'level.complete', 'level.start', 'player.death'],
  timing: 'transition',
  duration: 1.2,
  extent: EXTENT,
  kind: 'transition',
  objects: [],
  params: {
    hold: { default: 0.22, min: 0.05, max: 0.6, about: 'Share of the time the screen stays covered. The circle and its chevron frame keep at least a sixth of the time to close and a sixth to open, so a long hold gives way a little.' },
    closing: { default: 0.5, min: 0.2, max: 0.8, about: 'Share of the moving time spent closing rather than opening: low snaps shut and unwinds slowly, high closes slowly and snaps open.' },
    snap: { default: 2, min: 1, max: 5, about: 'How sharply the circle and its chevrons speed up and slow down: 1 moves at an even pace, 5 lingers at the ends and rushes through the middle.' },
    count: { default: 10, min: 6, max: 24, about: 'How many chevrons ring the iris frame.' },
    height: { default: 0.19, min: 0.07, max: 0.28, about: 'How far each chevron arm rises outward from the hole, in screen halves.' },
    weight: { default: 0.07, min: 0.02, max: 0.12, about: 'Thickness of each chevron stroke, in screen halves.' },
    gap: { default: 0.055, min: 0.012, max: 0.16, about: 'Dark space between the rim and the inner points of the chevrons, in screen halves.' },
    spread: { default: 0.78, min: 0.45, max: 0.96, about: 'Share of its sector each chevron fills: low leaves narrow separated chevrons, high nearly joins them into a band.' },
    seal: { default: 0.3, min: 0.08, max: 0.45, about: 'Radius of the gold seal the rim and chevron frame hold around the centre while the iris is shut, in screen halves.' },
    twist: { default: 0.35, min: 0, max: 1, about: 'Turns the chevron frame makes as the iris closes and opens again: 0 keeps it still, 1 spins it once.' },
    rim: { default: 0.055, min: 0.02, max: 0.12, about: 'Width of the gold rim round the hole as a share of the screen half-height at the effect\'s own size; it grows with scale, intensity and the rim part\'s size.' },
    soft: { default: 1, min: 0, max: 4, about: 'Softness of the cover\'s edge in themes with soft edges: 0 is a crisp cut, 4 a wide feather. Flat themes keep a hard edge.' },
    tint: { default: 0.42, min: 0, max: 1, about: 'Colour of the cover in the theme\'s own colours: 0 is the theme\'s plain dark ink, 1 the effect\'s deep colour (the role secondary) at full strength. A recolour of the effect or of its cover part draws the cover in the given colours instead.' },
  },
  variants: {
    heraldic: { about: 'A stately heraldic wipe: fewer, bigger chevrons around a wide gold rim that stays covered a little longer.', params: { count: 8, height: 0.24, weight: 0.085, gap: 0.06, rim: 0.09, soft: 0.7, hold: 0.28 }, speed: 0.85 },
    swift: { about: 'A quick, finely chased wipe: many slender chevrons spin once around the hole as it snaps shut and opens.', params: { count: 24, height: 0.1, weight: 0.03, gap: 0.03, spread: 0.7, twist: 1, snap: 3, hold: 0.1, rim: 0.035 }, speed: 1.65 },
    royal: { about: 'A wine-dark cover framed in bright gold, for a ceremonial or royal scene change.', colors: { gold: '#ffd84a', secondary: '#6a1030', accent: '#ffb347', core: '#fff3c4' }, params: { count: 10, height: 0.2, weight: 0.07, rim: 0.07, hold: 0.3 }, speed: 0.9 },
    sparse: { about: 'A bold emblem-like frame: six tall thin chevrons with wide gaps, a hairline rim and no spin, closing evenly.', params: { count: 6, height: 0.28, weight: 0.03, gap: 0.16, spread: 0.5, twist: 0, snap: 3, rim: 0.02, hold: 0.1 } },
  },
  build(fx) {
    transition(fx, false);
  },
  // Reduced motion: the cover fades with the same timing, with a still gold chevron emblem at its centre.
  reduced(fx) {
    transition(fx, true);
  },
});
