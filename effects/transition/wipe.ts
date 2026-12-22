import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wipeBand, wipeCover, wipeEdge } from '../../shapes/wipe.ts';

type Param = 'angle' | 'soft' | 'hold' | 'closing' | 'snap' | 'edge' | 'band' | 'tint';

const EXTENT = 4;
/** Half-screen height in effect units at the preview framing (extent + 8% margin), so `edge` tracks scale & part size. */
const UNITS = EXTENT * 1.08;
// Brief clean air cushion at the exact first and last moments so every speed/variant starts and ends empty.
const START_PAD = 0.004;
const END_PAD = 0.99;

/**
 * Shared builder for normal and reduced-motion (`calm`) modes.
 * Sweeps a straight edge across the screen to cover it (0..a), holds at full cover (a..b, firing 'covered' at the
 * midpoint), then sweeps the same edge onward in the same direction to reveal the new scene (b..1).
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { angle, soft, hold, closing, snap, edge, band, tint } = fx.p;
  const span = END_PAD - START_PAD;
  const a = START_PAD + span * (1 - hold) * closing;
  const b = a + span * hold;
  const rad = (angle * Math.PI) / 180;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const px = fx.look.theme.pixel;
  const edgeW = edge * fx.look.chunk;
  const phase = fx.rand.next();
  // Tight margin past screen corners so the wipe stays visible across almost the entire sweep while still clearing
  // completely at prog = 0, 1 (hold) and 2 (end).
  const margin = Math.max(soft * 0.58, edgeW * 2.4 + 0.04) + 0.04;

  const move = snap === 2
    ? ease.inOut
    : (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** snap : 1 - 0.5 * (2 * (1 - x)) ** snap);

  /** Unified sweep progress: 0..1 covering, 1 held full cover, 1..2 uncovering in the same direction. */
  const prog = (u: number): number => {
    if (u <= START_PAD) return 0;
    if (u < a) return move((u - START_PAD) / (a - START_PAD));
    if (u <= b) return 1;
    if (u < END_PAD) return 1 + move((u - b) / (END_PAD - b));
    return 2;
  };

  /** Reduced-motion coverage curve: plain fade with the exact same timing, no sweeping edge motion. */
  const calmAlpha = (u: number): number => {
    if (u <= START_PAD || u >= END_PAD) return 0;
    if (u < a) return move((u - START_PAD) / (a - START_PAD));
    if (u <= b) return 1;
    return 1 - move((u - b) / (END_PAD - b));
  };

  const coverRecol = fx.recoloured() || fx.recoloured('cover') ? 1 : 0;
  const wholeRecol = fx.recoloured() && !fx.recoloured('edge') ? 1 : 0;

  if (calm) {
    fx.post(wipeCover, {
      name: 'cover',
      color: 'dark', color2: 'primary', color3: 'secondary',
      alpha: calmAlpha,
      p: { prog: 1, angle: rad, soft, margin, tint, recol: coverRecol, flat, px, calm: 1 },
    });
  } else {
    fx.post(wipeCover, {
      name: 'cover', anchored: true,
      color: 'dark', color2: 'primary', color3: 'secondary',
      p: { prog, angle: rad, soft, margin, tint, recol: coverRecol, flat, px, calm: 0 },
    });
    fx.post(wipeBand, {
      name: 'band', anchored: true, flash: true,
      color: 'secondary', color2: 'accent', color3: 'primary',
      p: { prog, angle: rad, band, soft, margin, phase, flat, px },
    });
    fx.post(wipeEdge, {
      name: 'edge', anchored: true, flash: true,
      color: 'primary', color2: 'core', color3: 'accent',
      p: { prog, angle: rad, edge: edgeW, units: UNITS, margin, phase, whole: wholeRecol, flat, px },
    });
  }

  fx.signal('covered', fx.duration * ((a + b) / 2));
  fx.sound('sweep', { volume: 0.72, pitch: 0.96 });
  fx.sound('sweep', { at: fx.duration * b, volume: 0.64, pitch: 1.2 });
}

export default defineEffect({
  id: 'transition.wipe',
  title: 'Wipe',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene or level: a straight soft-edged cover with a bright leading line sweeps across the screen, fires "covered" while held, and carries on in the same direction to reveal the new scene.',
  find: {
    en: ['wipe', 'screen wipe', 'linear wipe', 'scene transition', 'level transition', 'sweep transition', 'cut transition', 'curtain wipe'],
    zh: ['擦除转场', '划像转场', '直线转场', '场景切换', '关卡过渡', '扫屏转场'],
  },
  events: ['scene.change', 'level.start'],
  timing: 'transition',
  duration: 1,
  extent: EXTENT,
  params: {
    angle: {
      default: 0, min: -180, max: 180,
      about: 'Direction the straight edge sweeps across the screen, in degrees: 0 sweeps left to right, 90 bottom to top, 45 diagonally.',
    },
    soft: {
      default: 0.14, min: 0, max: 0.45,
      about: 'Softness of the cover edge in soft-edged themes: 0 is a razor-sharp cut, 0.45 a wide feathered gradient.',
    },
    hold: {
      default: 0.2, min: 0.05, max: 0.55,
      about: 'Share of the total transition time the screen stays fully covered while the game swaps scenes.',
    },
    closing: {
      default: 0.5, min: 0.25, max: 0.75,
      about: 'Share of the moving time spent covering rather than uncovering: low covers fast and reveals slowly, high covers slowly and reveals fast.',
    },
    snap: {
      default: 2.2, min: 1, max: 4.5,
      about: 'How sharply the sweep eases in and out: 1 moves at a steady pace, 4.5 lingers at the edges and whips across the middle.',
    },
    edge: {
      default: 0.028, min: 0.008, max: 0.06,
      about: 'Width of the bright leading line riding the wipe edge, as a share of screen height; scales with play scale and edge part size.',
    },
    band: {
      default: 0.46, min: 0.14, max: 0.72,
      about: 'Width of the soft-edged coloured trailing band sweeping behind the leading edge, as a share of screen height.',
    },
    tint: {
      default: 0.24, min: 0, max: 1,
      about: 'How much the dark cover in theme colours takes the secondary colour: 0 is plain dark, 1 is full secondary. Recolouring the effect or cover paints it outright.',
    },
  },
  variants: {
    diagonal: {
      about: 'A sleek 35-degree diagonal slash wipe with a bold leading edge and snappy pace.',
      params: { angle: 35, edge: 0.038, band: 0.48, snap: 2.8 },
    },
    curtain: {
      about: 'A theatrical crimson curtain dropping smoothly from top to bottom with a soft velvet edge and longer hold.',
      colors: ['#2a0b1e', '#8c1d40', '#ffd27a'],
      params: { angle: -90, soft: 0.3, hold: 0.32, snap: 2.5 },
      speed: 0.85,
      pitch: 0.85,
    },
    flash: {
      about: 'A bright white-and-gold screen sweep with a wide feathered edge for a dream or teleport cut.',
      colors: ['#ffffff', '#ffe08a', '#70e8ff'],
      params: { soft: 0.38, band: 0.52, edge: 0.032 },
    },
    quick: {
      about: 'A crisp, ultra-fast room cut with a razor-sharp edge and brief hold.',
      speed: 1.75,
      params: { soft: 0.02, hold: 0.1, edge: 0.018, band: 0.2, snap: 2.8 },
      pitch: 1.25,
    },
    laser: {
      about: 'A scorching crimson-and-amber scanner bar with a thick blazing leading beam sweeping right to left.',
      colors: ['#180814', '#c9184a', '#ffbe0b'],
      params: { angle: 180, soft: 0.06, edge: 0.052, band: 0.44, snap: 1.4 },
      pitch: 1.15,
    },
    minimal: {
      about: 'A quiet, classic untinted dark wipe with no trailing colour band and a slender leading line.',
      params: { tint: 0, soft: 0.08, edge: 0.016 },
      parts: { band: { off: true } },
      volume: 0.6,
    },
    blueprint: {
      about: 'A crisp blueprint-style schematic wipe sweeping straight in from the left with thin drafting lines and a steady pace.',
      colors: ['#0a2438', '#1b5e8a', '#a8e8ff'],
      params: { angle: 0, soft: 0.04, hold: 0.18, closing: 0.5, snap: 1.2, edge: 0.014, band: 0.26, tint: 0.3 },
      pitch: 1.05,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
