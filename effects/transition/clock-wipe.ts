import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clockCover, clockDial, clockHand, clockHub } from '../../shapes/clock-wipe.ts';

type Param = 'hold' | 'closing' | 'startAngle' | 'direction' | 'snap' | 'hand' | 'wake' | 'ticks' | 'blades' | 'soft' | 'tint';

const EXTENT = 4;
/**
 * Screen-height scaling reference matching the effect's preview framing (extent with an 8% margin), so hand width,
 * dial proportions and hub radius scale cleanly with the play's `scale` and each part's `size`.
 */
const UNITS = EXTENT * 1.08;
/**
 * Minimum share of total duration kept for each sweep (closing and opening): about 0.19 s at 1.2 s, ensuring stepped
 * themes (12–15 fps) always show several drawings of the turn even under a long hold.
 */
const MOVE = 0.16;
/**
 * Tiny clear lead-in and lead-out margin (1.2% = ~14 ms at 1.2 s) so the exact first frame and final 2 ms are always
 * completely empty even at linear easing (`snap: 1`) and high `speed`.
 */
const PAD = 0.012;

/**
 * Clock wipe transition. A cover wedge sweeps around the pivot like a clock hand from `startAngle` (default 12 o'clock)
 * in `direction` (default clockwise), fires 'covered' halfway through the full-cover hold, then sweeps around a second
 * time in the same direction to uncover the new scene behind it.
 *
 * `calm` is the reduced-motion version: a gentle fade of the cover with the same timing and sounds, no spinning edge.
 */
function transition(fx: Fx<Param>, calm: boolean): void {
  const { hold, closing, startAngle, direction, snap, hand, wake, ticks, blades, soft, tint } = fx.p;
  const moveTotal = 1 - 2 * PAD - hold;
  const closeSpan = Math.max(MOVE, moveTotal * closing);
  const openSpan = Math.max(MOVE, moveTotal * (1 - closing));
  const scaleSpan = closeSpan + openSpan > 1 - 2 * PAD ? (1 - 2 * PAD) / (closeSpan + openSpan) : 1;
  const a = PAD + closeSpan * scaleSpan;
  const b = Math.max(a, 1 - PAD - openSpan * scaleSpan);
  const midHold = (a + b) * 0.5;

  const move = snap === 2
    ? ease.inOut
    : (x: number): number => (x < 0.5 ? 0.5 * (2 * x) ** snap : 1 - 0.5 * (2 * (1 - x)) ** snap);

  // Closing runs [PAD, a] -> sweep 0..1 with phase 0; hold [a, b] stays at sweep 1, phase 0;
  // opening runs [b, 1 - PAD] -> sweep 0..1 with phase 1.
  const sweep = (u: number): number => {
    if (u <= PAD) return 0;
    if (u < a) return move((u - PAD) / Math.max(1e-5, a - PAD));
    if (u <= b) return 1;
    if (u < 1 - PAD) return move((u - b) / Math.max(1e-5, 1 - PAD - b));
    return 1;
  };
  const phase = (u: number): number => (u > b ? 1 : 0);

  // Reduced-motion fade curve: 0 at edges, 1 across [a, b].
  const calmAlpha = (u: number): number => {
    if (u <= PAD || u >= 1 - PAD) return 0;
    if (u < a) return move((u - PAD) / Math.max(1e-5, a - PAD));
    if (u <= b) return 1;
    return 1 - move((u - b) / Math.max(1e-5, 1 - PAD - b));
  };

  const startRad = (startAngle / 360) * TAU;
  const dirSign = direction < 0 ? -1 : 1;
  const bladeCount = Math.round(blades);
  const tickCount = Math.round(ticks);
  const px = fx.look.theme.pixel;
  const whole = fx.recoloured('cover') ? 1 : 0;
  const hi = fx.recoloured() ? 1 : 0;

  const cover = { name: 'cover', color: 'primary', color2: 'secondary', color3: 'accent' } as const;
  if (calm) {
    fx.post(clockCover, {
      ...cover,
      alpha: calmAlpha,
      p: { sweep: 1, phase: 0, start: startRad, dir: dirSign, blades: 1, soft: 0, tint, wake: 0, whole, px },
    });
    if (tickCount > 0) {
      fx.post(clockDial, {
        name: 'dial',
        anchored: true,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: calmAlpha,
        p: { sweep: 1, phase: 0, start: startRad, dir: dirSign, blades: 1, ticks: tickCount, units: UNITS, wake: 0, soft: 0, hi, px },
      });
    }
  } else {
    const shared = { sweep, phase, start: startRad, dir: dirSign, blades: bladeCount, px };
    fx.post(clockCover, {
      ...cover,
      anchored: true,
      p: { ...shared, soft, tint, wake, whole },
    });

    if (tickCount > 0) {
      fx.post(clockDial, {
        name: 'dial',
        anchored: true,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        p: { ...shared, ticks: tickCount, units: UNITS, wake, soft, hi },
      });
    }

    const handWidth = hand * fx.look.chunk * Math.sqrt(fx.intensity);
    fx.post(clockHand, {
      name: 'hand',
      anchored: true,
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      p: { ...shared, width: handWidth, units: UNITS, hi },
    });

    // Tie hub growth and shrink directly to the wedge coverage so it never appears alone as an orphan dot at the
    // very start or end of a sweep on stepped themes.
    const hubBase = Math.max(0.048, hand * 2.4) * Math.sqrt(fx.look.chunk) * Math.sqrt(fx.intensity);
    const hubSize = (u: number): number => {
      if (u <= PAD || u >= 1 - PAD) return 0;
      const covered = phase(u) < 0.5 ? sweep(u) : 1 - sweep(u);
      if (covered <= 0.015) return 0;
      const env = ease.outCubic(Math.min(1, (covered - 0.015) / 0.085));
      const holdBump = u >= a && u <= b ? 1 + 0.16 * Math.sin(((u - a) / Math.max(1e-5, b - a)) * Math.PI) : 1;
      return hubBase * env * holdBump;
    };
    fx.post(clockHub, {
      name: 'hub',
      anchored: true,
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      p: { size: hubSize, units: UNITS, hi, px },
    });
  }

  fx.signal('covered', fx.duration * midHold);
  fx.feel({ at: fx.duration * a, zoom: 0.016 });
  fx.sound('sweep');
  fx.sound('pop', { at: fx.duration * a, volume: 0.45, pitch: 1.25 });
  fx.sound('sweep', { at: fx.duration * b, pitch: 1.3 });
}

export default defineEffect({
  id: 'transition.clock-wipe',
  title: 'Clock wipe',
  category: 'transition',
  kind: 'transition',
  objects: [],
  use: 'Change scene, round or turn: a dark wedge sweeps around the screen centre like a clock hand, fires "covered" while full, and sweeps round again to uncover the new scene.',
  find: {
    en: ['clock wipe', 'radial wipe', 'screen transition', 'turn change', 'timer wipe', 'clock hand transition', 'scene change'],
    zh: ['时钟转场', '扇形转场', '旋转转场', '场景切换', '回合切换'],
  },
  events: ['scene.change', 'level.complete', 'level.start'],
  timing: 'transition',
  duration: 1.2,
  extent: EXTENT,
  params: {
    hold: { default: 0.2, min: 0.05, max: 0.55, about: 'Share of the time the screen stays fully covered before the hand sweeps round again to uncover it.' },
    closing: { default: 0.5, min: 0.2, max: 0.8, about: 'Share of the sweeping time spent covering rather than uncovering: low snaps shut and uncovers slowly, high closes slowly and snaps open.' },
    startAngle: { default: 0, min: -180, max: 180, about: 'Clock angle in degrees where the sweep begins: 0 is twelve o\'clock, 90 three o\'clock, 180 or -180 six o\'clock, -90 nine o\'clock.' },
    direction: { default: 1, min: -1, max: 1, about: 'Sweep direction around the pivot: positive turns clockwise, negative turns counter-clockwise.' },
    snap: { default: 2, min: 1, max: 4.5, about: 'How sharply the hand speeds up and slows down: 1 sweeps evenly, 4.5 eases gently at twelve and whips through the middle.' },
    hand: { default: 0.022, min: 0.008, max: 0.055, about: 'Width of the bright sweeping clock hand as a share of the screen height: 0.008 is a fine needle, 0.055 a bold bar.' },
    wake: { default: 0.28, min: 0.06, max: 0.5, about: 'Angular length of the bright trailing wake behind the sweeping hand, as a share of a full turn.' },
    ticks: { default: 12, min: 0, max: 24, about: 'Hour tick marks around the clock dial on the covered face: 0 for none, 12 a classic clock face, 24 a fine stopwatch dial. Rounded to a whole number.' },
    blades: { default: 1, min: 1, max: 4, about: 'Number of sweeping hands dividing the circle: 1 is a classic clock hand, 2 opposing halves, 4 a four-blade shutter. Rounded to a whole number.' },
    soft: { default: 0.6, min: 0, max: 3, about: 'Softness of the sweeping cover edge in soft-edged themes: 0 is a razor-sharp cut, 3 a wide feathered sweep. Flat themes keep a hard edge.' },
    tint: { default: 0.28, min: 0, max: 1, about: 'Colour of the cover in the theme\'s own colours: 0 is plain dark ink, 1 the effect\'s deep colour at full strength. Unused when recoloured.' },
  },
  variants: {
    classic: {
      about: 'A minimal dark-ink clock wipe with a fine needle and no dial ticks, untinted by the theme colour.',
      params: { tint: 0, ticks: 0, hand: 0.014, wake: 0.08 },
    },
    countdown: {
      about: 'An urgent crimson-and-amber timer wipe with twenty-four stopwatch ticks, a bold hand and a snappy turn.',
      colors: ['#4a0812', '#170208', '#ff9d2e'],
      params: { ticks: 24, snap: 3.2, hold: 0.25, hand: 0.034, wake: 0.36 },
    },
    shutter: {
      about: 'A brisk four-blade mechanical camera shutter sweeping from the diagonals with no dial ticks.',
      speed: 1.35,
      params: { blades: 4, startAngle: 45, snap: 3, ticks: 0, hand: 0.018 },
    },
    rewind: {
      about: 'A cool cyan-indigo counter-clockwise rewind sweep starting from six o\'clock with a wide feathered wake.',
      colors: ['#163b6e', '#081430', '#4df0ff'],
      params: { direction: -1, startAngle: 180, wake: 0.44, soft: 2.2, closing: 0.6 },
    },
    quick: {
      about: 'A brisk turn-change sweep at nearly twice the speed with a bold hand and brief hold.',
      speed: 1.75,
      params: { hold: 0.1, snap: 2.6, hand: 0.04 },
    },
    whiteout: {
      about: 'A warm daylight sweep fading through cream and amber with a soft feathered edge.',
      colors: ['#fffaf0', '#ffe4b5', '#ffae33'],
      params: { soft: 2.2, wake: 0.34, ticks: 12 },
    },
    timerFade: {
      about: 'A plain twelve-tick wall-timer sweep that only faintly dims the screen through a soft translucent dark veil.',
      opacity: 0.34,
      speed: 0.85,
      params: { tint: 0.5, ticks: 12, hand: 0.024, wake: 0.2, soft: 2.4, hold: 0.15 },
    },
  },
  source: 'transitions/clock-hand-wipe',
  build(fx) {
    transition(fx, false);
  },
  reduced(fx) {
    transition(fx, true);
  },
});
