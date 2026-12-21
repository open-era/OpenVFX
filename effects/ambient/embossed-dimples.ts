import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { embossedHideDimples, embossedHidePanel, embossedHideRims, embossedHideSheen } from '../../shapes/embossed-dimples.ts';

const DURATION = 2.6;
const APPEAR = 0.16;
const PRESS_START = 0.24;
const SHRINK = 0.62;
const SHEEN_FROM = 0.34;
// The hide quad is two half-widths wide and PH times that tall; its panel sits HALF of the way out to each edge.
const PH = 0.68;
const HALF = 0.94;
const GRID_MARGIN = 0.3;
const G_HALF_X = HALF / PH - GRID_MARGIN;
const G_HALF_Y = HALF - GRID_MARGIN;

type Params =
  | 'span' | 'rows' | 'cols' | 'dimple' | 'depth' | 'lip'
  | 'pressTime' | 'stagger' | 'gloss' | 'grain' | 'stitch' | 'motes';

/** Shared builder for the full motion and the calm reduced-motion version. */
function make(fx: Fx, calm: boolean): void {
  const { span, rows, cols, dimple, depth, lip, pressTime, stagger, gloss, grain, stitch, motes } = fx.p as Record<Params, number>;
  const nRows = Math.max(2, Math.round(rows));
  const nCols = Math.max(2, Math.round(cols));
  const k = Math.sqrt(fx.intensity);
  const salt = fx.rand.next();
  const sx = span * k;
  const sy = span * PH * k;
  const duration = fx.duration;
  const pressStart = calm ? 0.16 : PRESS_START;
  const pressTimeNow = calm ? Math.min(pressTime, 0.55) : pressTime;
  const pressDur = calm ? 0.3 : 0.2;
  const pressStagger = calm ? 0 : stagger;
  const shrinkStart = duration - SHRINK;
  const shrinkEnd = duration - 0.07;
  const flat = fx.look.solid > 0;
  const t = (u: number) => u * duration;
  const env = (u: number) => {
    const tm = t(u);
    const inAmt = ease.outCubic(clamp01(tm / APPEAR));
    const outAmt = 1 - ease.smooth(clamp01((tm - shrinkStart) / (shrinkEnd - shrinkStart)));
    return inAmt * outAmt;
  };
  const grow = (u: number) => (flat ? env(u) : 1);
  const alpha = (u: number) => (flat ? 1 : env(u));
  const size: [number | ((u: number) => number), number | ((u: number) => number)] = [(u: number) => sx * grow(u), (u: number) => sy * grow(u)];
  const sweep = (u: number) => clamp01((t(u) - pressStart) / Math.max(pressTimeNow, 0.05));
  const sheenSweep = (u: number) => calm ? 0.46 : clamp01((t(u) - SHEEN_FROM) / Math.max(shrinkStart - SHEEN_FROM - 0.04, 0.1));
  const common = { space: 'ground' as const, dur: duration, size, alpha, glow: 0 };
  const press = { rows: nRows, cols: nCols, dimple, depth, lip, gloss, grain, salt, sweep, pressDur, stagger: pressStagger };

  // 1. The leather swatch itself, lying flat on the ground.
  fx.shape(embossedHidePanel, {
    ...common, name: 'leather',
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { grain, salt, stitch },
  });

  // 2. Rows of pressed dimples with their raised embossed lips and puffed surrounds.
  fx.shape(embossedHideDimples, {
    ...common, name: 'dimples',
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: press,
  });

  // 3. Glossy highlights on the lips and inner walls, winking as each dimple presses in.
  fx.shape(embossedHideRims, {
    ...common, name: 'rims',
    color: 'accent', color2: 'core', color3: 'primary',
    p: press,
  });

  // 4. A diagonal waxed sheen sweeping across the hide and its grain.
  fx.shape(embossedHideSheen, {
    ...common, name: 'sheen',
    color: 'accent', color2: 'core', color3: 'primary',
    p: { grain, salt, sweep: sheenSweep, gloss },
  });

  // 5. Fine leather dust lifted off the hide in a shallow volume while the rows press in.
  const gridW = 2 * G_HALF_X * sy;
  const gridH = 2 * G_HALF_Y * sy;
  fx.field({
    name: 'motes', space: 'ground',
    at: pressStart + 0.02, dur: pressTimeNow + 0.67,
    count: Math.max(0, Math.round(motes * fx.intensity)),
    emit: pressTimeNow,
    life: [0.3, 0.6],
    sprite: 'mote',
    from3d: { shape: 'box', w: gridW, h: gridH, d: 0.05 * sy + 0.02, at: [0, 0, 0.04] },
    from: { shape: 'box', w: gridW, h: gridH },
    speed: [0.05, calm ? 0.14 : 0.22],
    tilt: 1.15,
    drag: 1.3,
    gravityZ: calm ? -0.36 : -0.55,
    size: [0.05 * k, 0.09 * k],
    sizeOver: fall(0.18),
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.14, 0.42),
    glow: 0.3,
  });

  fx.sound('hit', { at: pressStart, volume: 0.36, pitch: 0.72 });
  fx.sound('tick', { at: pressStart + pressTimeNow * 0.5, volume: 0.16, pitch: 0.86 });
}

export default defineEffect({
  id: 'ambient.embossed-dimples',
  title: 'Embossed dimples appearing on leather',
  category: 'ambient',
  use: 'Place over a swatch of leather when rows of round embossed dimples press into the hide and catch the light across its grain.',
  find: {
    en: [
      'embossed dimples appearing on leather', 'rows of embossed dimples in leather', 'pressed dimple rows on a hide',
      'tooled leather swatch embossing', 'quilting dimples pressing into leather', 'embossed leather dots appearing',
    ],
    zh: ['皮革上浮现压花凹点', '皮革一排排压出的凹窝', '压花皮革圆点浮现', '皮面绗缝凹点', '皮革压印凹坑成排出现'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.2,
  kind: 'deform',
  objects: ['leather'],
  params: {
    span: { default: 1.8, min: 1.35, max: 2.25, about: 'Half-width of the leather swatch in effect units.' },
    rows: { default: 3, min: 2, max: 5, about: 'Number of rows of embossed dimples down the hide.' },
    cols: { default: 5, min: 3, max: 7, about: 'Number of dimples in each row.' },
    dimple: { default: 0.6, min: 0.36, max: 0.74, about: 'Radius of each pressed dimple as a share of its cell.' },
    depth: { default: 0.85, min: 0.4, max: 1.15, about: 'Depth of the pressed bowls and strength of their shadow.' },
    lip: { default: 0.75, min: 0.2, max: 1.15, about: 'Height and highlight of the raised lip around each dimple.' },
    pressTime: { default: 1.15, min: 0.6, max: 1.55, about: 'Seconds the rows of dimples take to press across the hide.' },
    stagger: { default: 0.45, min: 0, max: 0.85, about: 'How far each dimple lags the one before it across a row; 0 presses a whole row at once.' },
    gloss: { default: 0.8, min: 0.2, max: 1.4, about: 'Strength of the waxed sheen and the highlights on the lips.' },
    grain: { default: 1, min: 0.25, max: 1.6, about: 'Roughness and depth of the pebbled hide grain.' },
    stitch: { default: 16, min: 8, max: 26, about: 'Number of saddle stitches across the leather border.' },
    motes: { default: 70, min: 0, max: 160, about: 'Number of fine leather dust motes lifted as the rows press; 0 for none.' },
  },
  variants: {
    saddlery: {
      about: 'A broad warm chestnut tooling hide with deep wide dimples and a strong waxed gloss.',
      colors: ['#b36a3b', '#4a2416', '#f0b473', '#fff0d0'],
      params: { span: 1.95, rows: 3, cols: 4, dimple: 0.72, depth: 1.02, lip: 0.98, gloss: 1, grain: 1.15, stitch: 14, motes: 60 },
      speed: 0.9,
    },
    quilted: {
      about: 'A dense grid of tight oxblood patent dimples presses in fast under a fierce gloss.',
      colors: ['#7a2438', '#240b15', '#e07a86', '#ffeef0'],
      params: { rows: 4, cols: 6, dimple: 0.52, depth: 0.95, lip: 0.92, gloss: 1.32, grain: 0.45, pressTime: 0.82, stagger: 0.3, motes: 34, stitch: 22 },
      speed: 1.1,
    },
    suede: {
      about: 'A soft matte pale suede with low shallow dimples, big fuzzy grain and plenty of lifted dust.',
      colors: ['#c7a585', '#7c5a45', '#efd9bf', '#fff6e8'],
      params: { rows: 2, cols: 4, dimple: 0.72, depth: 0.55, lip: 0.32, gloss: 0.22, grain: 1.55, pressTime: 1.42, stagger: 0.7, motes: 130, stitch: 10 },
      speed: 0.85,
    },
    patent: {
      about: 'Glossy midnight patent leather with crisp bright rims and shallow quick dimples.',
      colors: ['#2a2f4a', '#0b0e1c', '#8fa4ff', '#ffffff'],
      params: { rows: 3, cols: 5, dimple: 0.66, depth: 1.1, lip: 1.05, gloss: 1.4, grain: 0.35, pressTime: 0.9, stagger: 0.15, motes: 22, stitch: 18 },
      speed: 1.05,
    },
  },
  build(fx) {
    make(fx, fx.reduced === true);
  },
  reduced(fx) {
    make(fx, true);
  },
});
