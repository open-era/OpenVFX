import { clamp01, defineEffect, ease, fall, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { finishChecker, finishFlag, finishPost } from '../../shapes/celebration-finish-line-flags.ts';

type Params =
  | 'flagCount'
  | 'rowSpan'
  | 'flagDrop'
  | 'flutter'
  | 'flashWaves'
  | 'bandHeight'
  | 'checkerSize'
  | 'sparkCount';

const DURATION = 1.6;
const GROUND_Y = -1.4;
const START = 0.18;
const END = 0.74;

interface WaveTiming {
  period: number;
  travel: number;
  width: number;
  offset: number;
}

/** Timing of the colour waves sweeping along the flag row, in normalised layer time u (0..1). */
function waveTiming(waves: number): WaveTiming {
  const span = END - START;
  const period = span / waves;
  const travel = Math.min(0.3, period * 0.62);
  const width = Math.min(0.095, period * 0.34);
  const offset = waves === 1 ? (span - travel) * 0.5 : 0;
  return { period, travel, width, offset };
}

/** Flash envelope (0..1) of the flag at x along the row (0 at the left post, 1 at the right). */
function pulseAt(u: number, x: number, waves: number): number {
  const { period, travel, width, offset } = waveTiming(waves);
  let best = 0;
  for (let k = 0; k < waves; k += 1) {
    const t = START + offset + k * period + x * travel;
    const d = (u - t) / width;
    if (Math.abs(d) < 1) {
      const p = 1 - d * d;
      best = Math.max(best, p * p);
    }
  }
  return best;
}

function make(calm: boolean) {
  return function build(fx: Fx<Params>): void {
    const { flagCount, rowSpan, flagDrop, flutter, flashWaves, bandHeight, checkerSize, sparkCount } = fx.p;
    const n = Math.max(3, Math.min(9, Math.round(flagCount)));
    const waves = calm ? 1 : Math.max(1, Math.min(3, Math.round(flashWaves)));
    const flat = fx.look.solid > 0;
    const soft = !flat;
    const duration = fx.duration;

    const fallOut = (u: number): number => 1 - ease.in(clamp01((u - 0.84) / 0.12));
    const rise = (u: number, delay: number, len: number): number => ease.outCubic(clamp01((u - delay) / len));

    // Layout: posts stand on the ground at either end of the line; the rope and flags hang between them.
    const ground = GROUND_Y;
    const ropeY = 0.36 + flagDrop * 0.58;
    const sag = 0.15 * (rowSpan / 3.6);
    const ropeYAt = (x: number): number => ropeY - sag * (1 - (2 * x / rowSpan) ** 2);
    const lineY = ground + bandHeight / 2;
    const lineHalfLen = rowSpan / 2 + 0.26;
    const stripH = bandHeight / 2;
    const quadW = lineHalfLen / 0.93;
    const quadH = stripH / 0.84;
    const cols = Math.max(4, Math.round((2 * lineHalfLen) / Math.max(0.08, checkerSize)));
    const cellXWorld = (2 * lineHalfLen) / cols;
    const rows = Math.max(2, Math.round(bandHeight / cellXWorld));
    const cellX = (2 * 0.93) / cols;
    const cellY = (2 * 0.84) / rows;

    const postTop = ropeY + 0.18;
    const postS = (postTop - ground) / 1.82;
    const postY = ground + 0.91 * postS;
    const poleR = 0.075 * (rowSpan / 3.6);
    const postHalfW = Math.max(0.02, poleR / postS);

    const pitch = rowSpan / (n + 0.5);
    const flagWidth = pitch * 0.88;
    const flagH = flagDrop / 1.62;
    const flagW = flagWidth / 1.2;
    const ropeThick = 0.055 * (rowSpan / 3.6);

    // The checkered finish strip unrolls from its centre.
    const showLine = (u: number): number => rise(u, 0, 0.16) * fallOut(u);
    const sweep = (u: number): number => {
      const a = clamp01((u - START) / (END - START));
      const f = (a * waves) % 1;
      return -1.55 + 3.1 * f;
    };
    fx.shape(finishChecker, {
      name: 'line',
      pos: [0, lineY],
      size: [(u) => quadW * showLine(u), (u) => quadH * showLine(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: soft ? 0.3 : 0,
      p: {
        halfLen: 0.93,
        halfH: 0.84,
        cellX,
        cellY,
        sweep,
      },
    });

    // Two flagpoles grow up from the ground at the ends of the line and catch the colour wave as it passes.
    const showPost = (u: number): number => rise(u, 0, 0.12) * fallOut(u);
    for (const side of [-1, 1] as const) {
      const xn = side < 0 ? 0 : 1;
      fx.shape(finishPost, {
        name: 'posts',
        pos: [side * rowSpan / 2, postY],
        size: [(u) => postS * 0.3 * showPost(u), (u) => postS * showPost(u)],
        color: 'secondary',
        color2: 'primary',
        color3: 'accent',
        glow: soft ? 0.22 : 0,
        p: {
          halfW: postHalfW,
          grow: (u) => ease.outCubic(clamp01((u - 0.02) / 0.16)),
          flash: (u) => pulseAt(u, xn, waves),
        },
      });
    }

    // The rope strings across from the left pole to the right pole, then vanishes with the rest.
    fx.ribbon({
      name: 'rope',
      path: (s) => {
        const x = lerp(-rowSpan / 2 - 0.03, rowSpan / 2 + 0.03, s);
        return [x, ropeYAt(x)];
      },
      head: (u) => ease.outCubic(clamp01((u - 0.04) / 0.18)),
      tail: 0,
      width: (u) => ropeThick * fallOut(u),
      taper: () => 1,
      color: ['secondary', 'primary', 'secondary'],
      alpha: (u) => fallOut(u),
      glow: soft ? 0.18 : 0,
      segments: 20,
    });

    // Each hanging pennant gets its own colour triple so the row flashes different colours in a wave.
    const fallback: readonly [Role, Role, Role] = ['primary', 'accent', 'core'];
    const triples: readonly (readonly [Role, Role, Role])[] = [
      ['primary', 'accent', 'core'],
      ['accent', 'secondary', 'core'],
      ['secondary', 'primary', 'core'],
      ['primary', 'core', 'accent'],
    ];
    for (let i = 0; i < n; i += 1) {
      const x = (i - (n - 1) / 2) * pitch;
      const xn = clamp01((x + rowSpan / 2) / rowSpan);
      const phase = fx.rand.range(0, TAU) + i * 1.7;
      const triple: readonly [Role, Role, Role] = triples[i % triples.length] ?? fallback;
      const top = ropeYAt(x) - 0.82 * flagH + 0.012;
      const showFlag = (u: number): number => rise(u, 0.03 + xn * 0.06, 0.13) * fallOut(u);
      const flash = (u: number): number => pulseAt(u, xn, waves);
      fx.shape(finishFlag, {
        name: 'flags',
        pos: [x, top],
        size: [
          (u) => flagW * showFlag(u) * (1 + 0.12 * flash(u)),
          (u) => flagH * showFlag(u) * (1 + 0.12 * flash(u)),
        ],
        color: triple[0],
        color2: triple[1],
        color3: triple[2],
        glow: soft ? 0.3 : 0,
        p: {
          flutter: calm ? flutter * 0.3 : flutter,
          phase: (u) => phase + u * (calm ? 2.2 : TAU * 1.7),
          flash,
        },
      });
    }

    // Coloured sparks burst up from the line as the colour wave passes the middle.
    const { offset, travel } = waveTiming(waves);
    const crossingSec = duration * (START + offset + 0.5 * travel);
    fx.sprites({
      name: 'sparks',
      at: Math.max(0.12, crossingSec - 0.05),
      emit: 0.12,
      sprite: 'spark',
      count: Math.round(sparkCount * fx.intensity),
      life: [0.38, 0.7],
      from: {
        shape: 'line',
        from: [-rowSpan * 0.3, lineY + bandHeight * 0.5],
        to: [rowSpan * 0.3, lineY + bandHeight * 0.5],
      },
      dir: Math.PI / 2,
      spread: calm ? 0.4 : 0.55,
      speed: [1.2 * (calm ? 0.7 : 1), 2.4 * (calm ? 0.7 : 1)],
      drag: 2.1,
      gravity: 2.8,
      size: [0.065, 0.11],
      aspect: [1.7, 2.6],
      sizeOver: fall(0.2),
      alphaOver: fall(0.4),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.85 : 0.2,
    });

    fx.feel({ zoom: 0.03 });
    fx.sound('whoosh', { at: 0.02, volume: calm ? 0.35 : 0.45, pitch: 1.25 });
    fx.sound('sparkle', { at: crossingSec, volume: calm ? 0.65 : 0.8 });
    fx.sound('chime', { at: crossingSec + 0.03, volume: 0.45, pitch: 1.12 });
  };
}

export default defineEffect({
  id: 'celebration.finish-line-flags',
  title: 'Finish line flags',
  category: 'celebration',
  use: 'Place across the finish line as a racer crosses, so the hanging flags flash different colours along the row.',
  find: {
    en: [
      'finish line flags flash colours',
      'race finish flag row',
      'checkered finish line bunting',
      'flags flashing different colours',
      'crossing line pennants',
    ],
    zh: ['终点线彩旗变色', '冲线彩旗闪烁', '终点横线彩旗', '赛跑终点旗'],
  },
  events: ['level.complete', 'victory'],
  timing: 'once',
  duration: DURATION,
  extent: 2.2,
  extentMax: 2.85,
  center: [0, -0.1],
  kind: 'wave',
  objects: ['line', 'posts', 'rope'],
  params: {
    flagCount: { default: 5, min: 3, max: 9, about: 'How many flags hang along the finish line.' },
    rowSpan: { default: 3.6, min: 2.6, max: 4.8, about: 'Distance between the two finish-line posts.' },
    flagDrop: { default: 0.86, min: 0.5, max: 1.2, about: 'How far each pennant hangs below the rope.' },
    flutter: { default: 0.14, min: 0.05, max: 0.3, about: 'Sideways ripple depth of the cloth as a share of a flag half-width.' },
    flashWaves: { default: 2, min: 1, max: 3, about: 'How many colour-flash waves sweep along the flags.' },
    bandHeight: { default: 0.5, min: 0.24, max: 0.7, about: 'Height of the checkered finish strip.' },
    checkerSize: { default: 0.24, min: 0.12, max: 0.3, about: 'Size of each checker square on the finish strip.' },
    sparkCount: { default: 20, min: 0, max: 36, about: 'Sparks thrown up at the crossing, 0 for none.' },
  },
  variants: {
    sprintFinish: {
      about: 'Three bold flags flash once in a big blue-and-yellow finish burst.',
      params: { flagCount: 3, rowSpan: 3.0, flagDrop: 1.12, flutter: 0.09, flashWaves: 1, bandHeight: 0.62, checkerSize: 0.3, sparkCount: 28 },
      colors: ['#1b6ef3', '#ffd23f', '#ffffff'],
      speed: 1.12,
    },
    paradeWave: {
      about: 'Nine narrow flags ripple three colour waves across a long finish banner.',
      params: { flagCount: 9, rowSpan: 4.6, flagDrop: 0.68, flutter: 0.26, flashWaves: 3, bandHeight: 0.34, checkerSize: 0.16, sparkCount: 14 },
      colors: ['#ff2d95', '#7a00ff', '#fff36b'],
      speed: 0.9,
    },
    quickCheck: {
      about: 'Four flags flash through one fast colour wave over big checkers for a short race.',
      params: { flagCount: 4, rowSpan: 3.2, flagDrop: 0.86, flutter: 0.16, flashWaves: 1, bandHeight: 0.44, checkerSize: 0.28, sparkCount: 8 },
      colors: ['#3cf0ff', '#0f3d6e', '#ffef5c'],
      speed: 1.25,
    },
  },
  build: make(false),
  reduced: make(true),
});
