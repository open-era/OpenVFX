import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glyphSlice } from '../../shapes/glyph-slices.ts';
import { ring } from '../../shapes/basic.ts';

type Params = 'lanes' | 'spread' | 'reach' | 'glyphSize' | 'stroke' | 'splitTime' | 'trail' | 'sparks';

/** Whole play, seconds. */
const DUR = 1.5;
/** Seconds the intact glyph takes to grow in. */
const ENTER = 0.18;
/** Seconds a strip takes to slide from the intact glyph into its lane. */
const SLIDE = 0.24;
/** Seconds a lane rail takes to draw out from the centre. */
const RAIL_DRAW = 0.34;
/** Share of the play by which the strips reach the ends of their lanes. */
const RUN_END = 0.8;
/** Share of the play over which everything shrinks away at the end. */
const EXIT_FROM = 0.8;
const EXIT_SPAN = 0.185;
/** The slice quad's height over its band: it carries a transparent margin above and below the fragment. */
const SLICE_BOX = 1.5;
/** Share of the reach a light streak trails behind its strip. */
const STREAK = 0.52;
/** Seconds a strip waits behind the one before it as the glyph tears open, and how much of that is seeded. */
const STEP = 0.02;
const STEP_SEED = 0.03;

/** Progress of t between a and b, clamped to 0..1. */
const seg = (t: number, a: number, b: number): number => clamp01((t - a) / Math.max(1e-4, b - a));

/** One builder for the full-motion and reduced-motion versions: `calm` keeps every part, moving slowly into the lanes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { lanes, spread, reach, glyphSize: G, stroke, splitTime, trail, sparks } = fx.p;
  const N = Math.max(2, Math.min(8, Math.round(lanes)));
  const glyph = Math.floor(fx.rand.next() * 4);
  const flip = fx.rand.next() < 0.5 ? 1 : -1;
  const wave = fx.rand.next() < 0.5 ? 1 : -1;
  const glintPhase = fx.rand.next();
  const weightFine = 0.94 + 0.12 * fx.rand.next();
  const laneSeed = Array.from({ length: N }, () => ({ delay: fx.rand.next(), span: fx.rand.next() }));

  const at = (u: number): number => u * DUR;
  const exitAt = (u: number): number => 1 - ease.in(seg(at(u), DUR * EXIT_FROM, DUR * (EXIT_FROM + EXIT_SPAN)));
  const enterAt = (u: number): number => ease.outCubic(seg(at(u), 0, calm ? 0.28 : ENTER));
  const breathAt = (u: number): number => 1 + 0.02 * Math.sin(at(u) * 8.5);
  const glintAt = (u: number): number => {
    const phase = ((at(u) / 0.55 + glintPhase) % 1 + 1) % 1;
    return -1.35 + 2.7 * phase;
  };

  const lanesInfo = Array.from({ length: N }, (_, i) => {
    const seed = laneSeed[i]!;
    const dir = (i % 2 === 0 ? 1 : -1) * flip;
    const order = wave > 0 ? i : N - 1 - i;
    const yIntact = G * (-1 + (2 * i + 1) / N);
    const yLane = N > 1 ? spread * ((2 * i) / (N - 1) - 1) : 0;
    const vStart = calm
      ? 0.26 + 0.45 * (splitTime - 0.3) + 0.015 * order
      : splitTime + STEP * order + STEP_SEED * seed.delay;
    const vDur = calm ? 0.45 : SLIDE;
    const runStart = calm ? 0.5 : splitTime + 0.08 + STEP * order + STEP_SEED * seed.delay;
    const runEnd = DUR * RUN_END * (calm ? 1 : 0.94 + 0.06 * seed.span);
    const runSpan = Math.max(0.28, runEnd - runStart);
    const v = (u: number): number => ease.outCubic(seg(at(u), vStart, vStart + vDur));
    const r = (u: number): number => seg(at(u), runStart, runStart + runSpan);
    const prog = (u: number): number => {
      const p = ease.outCubic(r(u));
      return calm ? 0.22 * p : p;
    };
    return {
      dir, v, r, prog,
      y: (u: number): number => lerp(yIntact, yLane, v(u)),
      x: (u: number): number => dir * reach * prog(u),
      yLane,
    };
  });

  const railHead = (u: number): number => {
    const start = calm ? 0.3 + 0.4 * (splitTime - 0.3) : splitTime + 0.02;
    const dur = calm ? 0.5 : RAIL_DRAW;
    return ease.outCubic(seg(at(u), start, start + dur));
  };

  // ---- lane rails: thin light tracks that draw outward from the centre as the glyph tears open.
  const railW = 0.14 * G;
  const railLen = reach + 0.7 * G;
  for (const info of lanesInfo) {
    fx.ribbon({
      name: 'lanes',
      path: (s) => [info.dir * s * railLen, info.yLane],
      head: railHead,
      tail: 0,
      alpha: exitAt,
      width: (u) => railW * exitAt(u) * (0.8 + 0.2 * railHead(u)),
      taper: (s) => 0.6 + 0.4 * s,
      color: ['secondary', 'accent'],
      glow: 0.4,
      segments: 12,
    });
  }

  // ---- speed streaks: a pointed light trail riding behind each strip along its lane.
  for (const info of lanesInfo) {
    fx.ribbon({
      name: 'streaks',
      path: (s, u) => {
        const p = info.prog(u);
        const back = Math.max(0, p - STREAK);
        return [info.dir * reach * lerp(back, p, s), info.yLane];
      },
      head: 1,
      tail: 0,
      alpha: exitAt,
      width: (u) => trail * seg(info.r(u), 0, calm ? 0.5 : 0.12) * exitAt(u),
      taper: (s) => s * (2 - s),
      color: ['secondary', 'accent', 'core'],
      glow: 0.7,
      segments: 16,
    });
  }

  // ---- glyph strips: the horizontal bands of the glyph, sliding into their lanes and running out along them.
  for (const [i, info] of lanesInfo.entries()) {
    fx.shape(glyphSlice, {
      name: 'glyphs',
      pos: (u) => [info.x(u), info.y(u)],
      size: [
        (u) => {
          const stretch = calm ? 1 : 1 + 0.32 * Math.sin(Math.PI * info.r(u));
          return G * stretch * breathAt(u) * enterAt(u) * exitAt(u);
        },
        (u) => (G / N) * SLICE_BOX * enterAt(u) * exitAt(u),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: 0.35,
      p: {
        slice: i,
        slices: N,
        glyph,
        weight: stroke * weightFine,
        inset: (u) => 0.26 * ease.out(info.v(u)),
        glint: glintAt,
      },
    });
  }

  // ---- a quick shock ring where the glyph tears itself apart.
  fx.shape(ring, {
    name: 'ring',
    at: splitTime,
    dur: 0.26,
    size: (u) => G * (calm ? 0.55 + 0.35 * ease.outCubic(u) : 0.6 + 0.65 * ease.outCubic(u)),
    color: 'accent',
    color2: 'core',
    glow: 0.6,
    p: { radius: 0.8, width: keys([0, 0.09], [0.55, 0.06], [1, 0]) },
  });

  // ---- sparks thrown along the lanes as the glyph splits.
  const sparkAt = splitTime + 0.03;
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: sparkAt,
    count: Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.5 : 1))),
    emit: calm ? 0.18 : 0.08,
    life: calm ? [0.32, 0.55] : [0.26, 0.52],
    from: { shape: 'box', w: 2 * G, h: 0.7 * G },
    speed: calm ? [reach * 0.22, reach * 0.6] : [reach * 0.45, reach * 1.25],
    drag: 2.4,
    gravity: calm ? 1.2 : 1.8,
    size: [0.05, 0.09],
    aspect: [1.8, 3.4],
    sizeOver: keys([0, 1], [0.2, 1], [0.65, 0.75], [1, 0]),
    alphaOver: keys([0, 1], [0.15, 1], [0.6, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('sweep', { at: splitTime });
  fx.sound('shimmer', { at: splitTime + 0.16, volume: 0.6 });
  fx.feel({ at: splitTime, shake: 0.1 });
}

export default defineEffect({
  id: 'arcane.glyph-lanes',
  title: 'Glyph splitting into lanes',
  category: 'arcane',
  use: 'A rune glyph tears into horizontal strips that slide apart into glowing lanes and streak out along them: play it over a spell sigil, a decoding panel or a lane-based puzzle as it unlocks.',
  find: {
    en: ['glyph splitting into lanes', 'rune splits into lanes', 'glyph split streaks', 'sigil lanes', 'character breaks into tracks', 'runes race along lanes'],
    zh: ['符文分裂成轨道', '字形分成泳道', '符文分道飞散', '字形裂成横条', '符文轨道'],
  },
  events: ['spell.cast', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 3.5,
  extentMax: 4.85,
  kind: 'glyph',
  objects: [],
  params: {
    lanes: { default: 4, min: 2, max: 6, about: 'How many horizontal lanes the glyph splits into; rounded to a whole number.' },
    spread: { default: 1.85, min: 1.1, max: 2.4, about: 'Half the height between the outer lanes, in units.' },
    reach: { default: 2.1, min: 1.2, max: 3.2, about: 'How far each strip runs along its lane from the centre, in units.' },
    glyphSize: { default: 1.15, min: 0.85, max: 1.35, about: 'Half-size of the intact glyph and of the wide strip box, in units.' },
    stroke: { default: 0.26, min: 0.18, max: 0.33, about: 'Thickness of the rune strokes as a share of the glyph width.' },
    splitTime: { default: 0.42, min: 0.28, max: 0.6, about: 'Seconds the glyph holds together and shimmers before it splits.' },
    trail: { default: 0.26, min: 0.14, max: 0.42, about: 'Width of each light streak behind a strip, in units.' },
    sparks: { default: 20, min: 6, max: 32, about: 'How many sparks fly out along the lanes as the glyph splits.' },
  },
  variants: {
    dataStream: {
      about: 'Electric cyan data lanes: six narrow lanes, quick split and long thin streaks.',
      colors: ['#35e7ff', '#1b6bff', '#c4fbff'], speed: 1.35,
      params: { lanes: 6, spread: 1.5, reach: 2.75, stroke: 0.2, trail: 0.16, sparks: 28, splitTime: 0.3 },
    },
    royalSeal: {
      about: 'A heavy gold and red seal: three wide lanes, a big bold glyph that lingers before splitting slowly.',
      colors: ['#ffcf5a', '#b0281c', '#fff2b8'], speed: 0.85,
      params: { lanes: 3, spread: 1.55, glyphSize: 1.3, stroke: 0.32, reach: 1.9, trail: 0.36, sparks: 10, splitTime: 0.56 },
    },
    quiet: {
      about: 'A calm pale blue two-lane split with thin streaks and no sparks, for a subtle interface moment.',
      colors: ['#cfd8ff', '#5b6ad0', '#ffffff'],
      params: { lanes: 2, spread: 1.25, reach: 1.7, trail: 0.15, sparks: 6, splitTime: 0.48 },
      parts: { sparks: { off: true } },
    },
    overdrive: {
      about: 'A hot magenta rush: five wide lanes, thick strokes, broad streaks and a burst of sparks.',
      colors: ['#ff4fb0', '#7a1fd0', '#ffe27a'], speed: 1.55,
      params: { lanes: 5, spread: 2.1, reach: 2.9, glyphSize: 1.2, stroke: 0.3, trail: 0.42, sparks: 30, splitTime: 0.28 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
