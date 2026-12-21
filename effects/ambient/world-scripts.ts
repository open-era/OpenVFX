import { defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

/** Length of the whole play in seconds: the eight strokes, a held moment with the finished character, the lift-off. */
const DURATION = 3.7;
/** Seconds the ink takes to lift off, from the start of the first stroke's wipe to the end of the last. */
const WIPE_AT = DURATION - 0.7;
const WIPE_LEN = 0.3;
const WIPE_STAGGER = 0.03;
/** Radians the scroll sheet leans back from upright: it faces the reader's eye above. */
const SHEET_TILT = 0.44;
/** Sideways curl of the sheet at the edge of the character box, in units: the ends wrap away from the reader. */
const SHEET_BOW = 0.5;
/** Gentle horizontal bow of the sheet: the top and bottom rollers sit nearer the reader than its middle. */
const SHEET_BOW_Y = 0.12;
/** Units the dried ink rises off the paper as it lifts away. */
const LIFT_HEIGHT = 0.32;
/** Normal of the leaning sheet, pointing toward the reader. */
const SHEET_NORMAL: Vec3 = [0, Math.sin(SHEET_TILT), Math.cos(SHEET_TILT)];
/** A point at the origin of the sheet, where a missing stroke or hand phase falls back. */
const SHEET_ORIGIN: Vec3 = [0, 0, 0];

type Cubic = readonly [Vec2, Vec2, Vec2, Vec2];

interface Stroke {
  /** The brush's route as a cubic curve, in a box from -1 to 1 with y up. */
  curve: Cubic;
  /** Width of the stroke against the brush's, at full pressure. */
  weight: number;
  /** Where in the first quarter the brush starts, as a share of full width: a low number presses in thin. */
  press: number;
  /** How much of the width is lost at the lift, 0 to 1. */
  lift: number;
  /** How much of the stroke's length the lift takes up. */
  liftLen: number;
}

/** The eight strokes of yong, in the traditional order: dot, horizontal, vertical, hook, rising, two left sweeps, right sweep. */
const STROKES: readonly Stroke[] = [
  { curve: [[-0.12, 0.97], [-0.04, 0.96], [0.06, 0.9], [0.1, 0.8]], weight: 1.3, press: 0.5, lift: 0.65, liftLen: 0.5 },
  { curve: [[-0.62, 0.58], [-0.25, 0.6], [0.25, 0.61], [0.62, 0.62]], weight: 0.85, press: 0.6, lift: 0.85, liftLen: 0.35 },
  { curve: [[0, 0.6], [0, 0.1], [0, -0.4], [0, -0.7]], weight: 1, press: 0.8, lift: 0.8, liftLen: 0.25 },
  { curve: [[0, -0.6], [0, -0.8], [-0.06, -0.85], [-0.26, -0.7]], weight: 0.8, press: 0.9, lift: 0.95, liftLen: 0.6 },
  { curve: [[-0.8, -0.22], [-0.65, -0.15], [-0.5, -0.06], [-0.3, 0.1]], weight: 0.8, press: 0.8, lift: 0.95, liftLen: 0.6 },
  { curve: [[0, 0.28], [-0.12, 0.05], [-0.38, -0.25], [-0.78, -0.52]], weight: 1, press: 0.7, lift: 0.97, liftLen: 0.6 },
  { curve: [[0.22, 0.3], [0.2, 0.12], [0.14, -0.02], [0.04, -0.14]], weight: 0.8, press: 0.7, lift: 0.95, liftLen: 0.55 },
  { curve: [[0.05, 0.1], [0.2, -0.08], [0.45, -0.4], [0.86, -0.72]], weight: 1.3, press: 0.35, lift: 0.2, liftLen: 0.2 },
];

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** A point on a cubic curve. */
function cubic(c: Cubic, t: number): Vec2 {
  const m = 1 - t;
  const a = m * m * m;
  const b = 3 * m * m * t;
  const d = 3 * m * t * t;
  const e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
}

export default defineEffect({
  id: 'ambient.world-scripts',
  title: 'Eight strokes of Yong',
  category: 'ambient',
  use: 'A loaded brush writes the eight strokes of the character yong in their traditional order, each stroke drying paler before the next begins. Play it on a title card, a calligraphy lesson or a scroll; it lifts off by itself.',
  find: {
    en: ['calligraphy', 'brush writing', 'ink brush strokes', 'chinese character', 'yong', 'eight principles of yong', 'stroke order', 'ink writing', 'brush script'],
    zh: ['永字八法', '毛笔书法', '笔画顺序', '书法', '墨迹', '写字', '汉字笔顺'],
  },
  events: ['level.start', 'checkpoint', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.6,
  source: 'world-scripts/eight-strokes-of-yong',
  params: {
    strokeTime: { default: 0.19, min: 0.12, max: 0.26, about: 'Seconds the brush takes to write each stroke; lower is a quicker hand.' },
    gap: { default: 0.07, min: 0.02, max: 0.14, about: 'Seconds the brush rests between one stroke and the next.' },
    inkLoad: { default: 1, min: 0.5, max: 1.8, about: 'How much ink the brush carries: 0.5 a dry, fine line, 1.8 a fat, wet one.' },
    dryTime: { default: 0.3, min: 0.08, max: 0.7, about: 'Seconds a stroke takes to dry from wet ink to its paler tone.' },
    size: { default: 1, min: 0.6, max: 1.5, about: 'Size of the character, as a share of the usual size.' },
    spatter: { default: 4, min: 0, max: 10, about: 'Drops of ink flicked off the brush as each stroke lifts; 0 for none.' },
    tremble: { default: 0.5, min: 0, max: 1.5, about: 'Unsteadiness of the writer\'s hand along each stroke; 0 is a ruled line.' },
    slant: { default: 0.06, min: -0.3, max: 0.4, about: 'How far the character leans to the right (negative leans left), as a shear.' },
    pressure: { default: 1, min: 0, max: 1.5, about: 'How much the brush swells and thins along a stroke; 0 draws every stroke an even width.' },
  },
  variants: {
    gold: {
      about: 'Gilt writing: bright gold strokes on a warm glow, dripping a few extra flecks.',
      colors: ['#ffcf4a', '#b8741a', '#fff2b0', '#ff9a3c'], params: { spatter: 8, inkLoad: 1.2 },
    },
    swift: {
      about: 'A quick, light hand: thin strokes written in a rush with no ink flicked off.',
      speed: 1.5, params: { strokeTime: 0.12, gap: 0.03, inkLoad: 0.6, spatter: 0, dryTime: 0.1 },
    },
    bold: {
      about: 'A big wet brush: a large, heavy character that takes its time drying.',
      scale: 1.25, params: { inkLoad: 1.7, dryTime: 0.65, tremble: 1.1, spatter: 9, pressure: 1.4 },
    },
    jade: {
      about: 'Cool green-blue ink with a slow, steady hand and a leaning script.',
      colors: ['#2fd6a2', '#0c6a66', '#d9fff2', '#6ab4ff'], params: { tremble: 0, slant: 0.3, strokeTime: 0.24, spatter: 2 },
    },
    seal: {
      about: 'Red seal ink: stiff upright strokes with no brush light and an even width.',
      colors: ['#e0332e', '#7c0f12', '#ffb2a0', '#ff7a45'], params: { pressure: 0, slant: 0, tremble: 0.15 }, parts: { brush: { off: true } },
    },
  },
  build(fx) {
    const ts = fx.p.strokeTime;
    const gap = fx.p.gap;
    const dry = fx.p.dryTime;
    const ink = fx.p.inkLoad;
    const lean = fx.p.slant;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    // Half-size of the character in units, and the brush's width at weight 1.
    const half = 1.2 * fx.p.size;
    const brush = 0.19 * half * ink * (flat ? Math.sqrt(chunk) : 1);
    const minWidth = pix ? 0.11 : 0;
    const trembleAmp = 0.03 * half * fx.p.tremble;
    // Each stroke wobbles on its own phases, fixed for the whole play.
    const phases = STROKES.map(() => [fx.rand.range(0, 6.28), fx.rand.range(0, 6.28), fx.rand.range(4, 9)] as const);
    const pace = ts + gap;
    const begin = (i: number): number => i * pace;
    const writingEnd = begin(STROKES.length - 1) + ts;
    // Seconds into the play at which stroke i starts being wiped off, and when it is gone.
    const wipeFrom = (i: number): number => WIPE_AT + WIPE_STAGGER * i;

    /** Depth of the leaning, curled scroll sheet at a planar point on it. */
    const sheetZ = (x: number, y: number): number =>
      -Math.tan(SHEET_TILT) * y - SHEET_BOW * half * (x / half) ** 2 + SHEET_BOW_Y * half * (y / half) ** 2;
    /** A point on stroke i at place t along it, in space: the cubic on the sheet, leaned, scaled and shaken by the hand. */
    const point = (i: number, t: number): Vec3 => {
      const stroke = STROKES[i];
      const ph = phases[i];
      if (!stroke || !ph) return SHEET_ORIGIN;
      const c = cubic(stroke.curve, t);
      const shake = trembleAmp * Math.sin(Math.PI * t) ** 0.5;
      const x = half * (c[0] + lean * c[1]) + shake * Math.sin(t * ph[2] + ph[0]);
      const y = half * c[1] + shake * Math.sin(t * ph[2] * 0.8 + ph[1]);
      return [x, y, sheetZ(x, y)];
    };
    const widthOf = (i: number): number => brush * (STROKES[i]?.weight ?? 1);

    /** Taper along the visible band: pressed in at the start, thick through the middle, a lift at the end. */
    const taperOf = (i: number) => {
      const stroke = STROKES[i];
      const pr = fx.p.pressure;
      const press = stroke ? 1 - (1 - stroke.press) * pr : 1;
      const lift = stroke ? Math.min(0.97, stroke.lift * pr) : 0;
      const liftLen = stroke?.liftLen ?? 0.3;
      return (q: number): number => lerp(Math.max(0.12, press), 1, smooth(q / 0.28)) * (1 - lift * smooth((q - (1 - liftLen)) / liftLen) ** 1.3);
    };

    // The soft light behind the writing grows with the ink on the page and goes out as it lifts. Flat themes draw
    // no soft light.
    if (soft) {
      fx.shape(glow, {
        name: 'glow', size: 1.25 * half, color: 'secondary', color2: 'primary', glow: 1,
        pos: [0, 0, -0.55 * half],
        alpha: (u) => {
          const t = u * DURATION;
          return 0.28 * smooth(t / writingEnd) * (1 - smooth((t - WIPE_AT) / (DURATION - WIPE_AT - 0.1)));
        },
        p: { power: 1.7 },
      });
    }

    STROKES.forEach((stroke, i) => {
      const t0 = begin(i);
      const w = Math.max(widthOf(i), minWidth);
      const route = (s: number): Vec3 => point(i, s);
      // The brush's progress along the stroke at layer time (seconds): eased, so it presses, runs, and lifts.
      const along = (t: number): number => ease.smooth(Math.min(1, Math.max(0, t / ts)));
      const taper = taperOf(i);

      // The stroke once dry: the paler tone it settles into, written with the brush and held until it lifts off.
      const dryDur = wipeFrom(i) + WIPE_LEN - t0;
      const ends = wipeFrom(i) + WIPE_LEN * 0.15;
      // As the stroke lifts off, the ink still on the paper peels up toward the reader.
      const liftOff = (u: number): number => LIFT_HEIGHT * smooth((u * dryDur + t0 - wipeFrom(i)) / WIPE_LEN);
      const onSheet = (s: number, dz: number): Vec3 => {
        const p = route(s);
        return [p[0], p[1], p[2] + dz];
      };
      // The ink bleeding into the paper round the stroke: a broader, fainter band under it that dries with it.
      fx.ribbon({
        name: 'bleed', at: t0, dur: dryDur, path: (s, u) => onSheet(s, -0.02 + liftOff(u)), taper,
        head: (u) => along(u * dryDur),
        tail: (u) => smooth((u * dryDur + t0 - wipeFrom(i)) / WIPE_LEN),
        width: (u) => 1.55 * w * (1 - smooth((u * dryDur + t0 - ends) / (wipeFrom(i) + WIPE_LEN - ends))),
        color: 'accent', alpha: soft ? 0.4 : 1, glow: 0.5, segments: 18,
      });
      fx.ribbon({
        name: 'stroke', at: t0, dur: dryDur, path: (s, u) => onSheet(s, liftOff(u)), taper,
        head: (u) => along(u * dryDur),
        tail: (u) => smooth((u * dryDur + t0 - wipeFrom(i)) / WIPE_LEN),
        width: (u) => w * (1 - smooth((u * dryDur + t0 - ends) / (wipeFrom(i) + WIPE_LEN - ends))),
        color: ['secondary', 'primary', 'primary', 'core'], alpha: soft ? 0.86 : 1, glow: 0.6, segments: 18,
      });

      // The wet ink on top: deep and shining while the brush writes, then it dries away, uncovering the paler stroke.
      const wetDur = ts + dry;
      fx.ribbon({
        name: 'ink', at: t0, dur: wetDur, path: (s) => onSheet(s, 0.02), taper,
        head: (u) => along(u * wetDur),
        width: (u) => w * (1 - 0.1 * (1 - smooth((u * wetDur) / ts))) * (1 - smooth((u * wetDur - ts * 0.8) / (dry + ts * 0.2))),
        color: 'secondary', alpha: 1, glow: 0.35, segments: 18,
      });

      // The brush itself, its hot tip riding the head of the stroke while it writes.
      fx.shape(disc, {
        name: 'brush', at: t0, dur: ts + 0.08,
        pos: (u) => {
          const p = route(along(u * (ts + 0.08)));
          return [p[0], p[1], p[2] + 0.06];
        },
        facing: SHEET_NORMAL,
        size: (u) => {
          const t = u * (ts + 0.08);
          const press = 0.6 + 0.4 * smooth(t / (ts * 0.25));
          return Math.max(0.0001, 2 * (flat ? 0.38 : 0.55) * w * press * (1 - smooth((t - ts * 0.85) / (0.08 + ts * 0.15))));
        },
        color: 'core', color2: 'primary', glow: 0.8, p: { radius: 0.5, bloom: 0.5 },
      });

      // Ink flicked off the bristles as the brush lifts: it throws on along the stroke and falls.
      const end = route(1);
      const before = route(0.92);
      const aim = Math.atan2(end[1] - before[1], end[0] - before[0]);
      const drops = Math.round(fx.p.spatter * (0.4 + 0.6 * (stroke.weight / 1.7)) * 1.4 * fx.intensity);
      fx.sprites({
        name: 'spatter', sprite: 'mote', at: t0 + ts * 0.88, count: drops, emit: 0.05, life: [0.3, 0.55],
        from: { shape: 'point', at: [end[0], end[1]] }, dir: aim, spread: 1.3, speed: [1.2, 3.4], gravity: 6, drag: 1.6,
        depthOffset: (p) => end[2] + (0.06 + 0.28 * p.r[3]) * p.u,
        size: [0.05 * (0.8 + 0.4 * ink), 0.095 * (0.8 + 0.4 * ink)],
        sizeOver: keys([0, 1], [0.7, 0.8], [1, 0]), color: 'accent', glow: 0.5,
      });

      fx.sound('sweep', { at: t0, volume: 0.45, pitch: 0.85 + 0.04 * i });
    });

    fx.light({
      name: 'glow', pos: [0, 0], color: 'primary', radius: 3 * half,
      intensity: (u) => {
        const t = u * DURATION;
        return 0.7 * smooth(t / writingEnd) * (1 - smooth((t - WIPE_AT) / (DURATION - WIPE_AT - 0.1)));
      },
    });
    fx.sound('sparkle', { at: writingEnd, volume: 0.35, pitch: 1.1 });
  },
});
