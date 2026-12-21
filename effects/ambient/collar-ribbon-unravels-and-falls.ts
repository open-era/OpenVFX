import { defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bowKnot, collarBand } from '../../shapes/collar-ribbon-tie.ts';

type Params = 'length' | 'width' | 'bow' | 'drop' | 'flutter' | 'untie' | 'glints' | 'span';

const DURATION = 2.4;
const TAU = Math.PI * 2;
const LOOP_FRAC = 0.4;
const HOLD = 0.1;
const CLOSE_START = 0.66;
const CLOSE_END = 0.84;

const clamp01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t);
const smooth = (t: number): number => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};

/** Shared builder for the full and reduced-motion versions. */
function tiedRibbon(fx: Fx<Params>, calm: boolean): void {
  const { length, width, bow, drop, flutter, untie, glints, span } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const calmMul = calm ? 0.5 : 1;
  const phase = fx.rand.angle();
  const phaseB = fx.rand.angle();
  const skew = fx.rand.range(-0.08, 0.08);

  const t0 = HOLD;
  const untieDur = untie;
  const detachT = t0 + untieDur * 0.55;
  const fallK = 0.5 * drop * (calm ? 0.55 : 1);
  const waveFreq = 4.2 * (calm ? 0.35 : 1);
  const swayRate = 3.1 * (calm ? 0.35 : 1);
  const flutterAmp = flutter * (calm ? 0.3 : 1);
  const loopH = 0.24 + bow * 0.16;
  const tailLen = length * (1 - LOOP_FRAC);
  const ribClose = (u: number): number => 1 - smooth((u - CLOSE_START) / (CLOSE_END - CLOSE_START));
  const ribTail = (u: number): number => smooth((u - CLOSE_START) / (CLOSE_END - CLOSE_START));
  const tailTaper = (s: number): number => 0.74 + 0.26 * Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.35);
  const sheenTaper = (s: number): number => 0.4 + 0.6 * Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45);

  /** Point on the ribbon at s (0 knot end .. 1 free end) for one side, blended from tied bow to falling strip. */
  const stripPoint = (side: number, s: number, u: number, phaseS: number): [number, number] => {
    const t = u * DURATION;
    const open = smooth((t - t0) / untieDur);
    const tf = Math.max(0, t - detachT);
    let tx: number;
    let ty: number;
    if (s <= LOOP_FRAC) {
      const a = (s / LOOP_FRAC) * TAU;
      const rise = 0.10 * 0.5 * (1 - Math.cos(a));
      tx = side * bow * 0.5 * (1 - Math.cos(a));
      ty = loopH * Math.sin(a) + rise;
    } else {
      const q = (s - LOOP_FRAC) / (1 - LOOP_FRAC);
      tx = side * (0.06 * q + 0.1 * q * q) + 0.05 * Math.sin(q * Math.PI * 1.3 + side) * q;
      ty = -tailLen * q + 0.03 * Math.sin(q * Math.PI * 1.7) * (1 - q);
    }
    const fallDrop = fallK * tf * tf;
    const sidePhase = side * 0.45;
    const sway = (0.08 + 0.2 * flutterAmp) * Math.sin(tf * swayRate + phaseB + sidePhase) * Math.min(1, tf / 0.55);
    const waveAmp = flutterAmp * (0.35 + 0.65 * Math.min(1, tf / 0.7));
    const wave = Math.sin(s * Math.PI * 2.1 + phaseS + sidePhase * 0.7 - tf * waveFreq) * (0.35 + 0.65 * s);
    const baseSpread = 0.17 + 0.08 * flutterAmp + skew * 0.6;
    const looseX = side * (baseSpread + 0.16 * s + sway * (0.35 + 0.65 * s) + waveAmp * wave);
    const looseY = -(fallDrop + s * length) + 0.06 * flutterAmp * Math.sin(s * Math.PI * 1.6 + phaseS + tf * swayRate * 0.8);
    return [tx + (looseX - tx) * open, ty + (looseY - ty) * open];
  };

  for (const side of [-1, 1]) {
    const phaseS = side < 0 ? phase : phase + 0.55;
    const path = (s: number, u: number): [number, number] => stripPoint(side, s, u, phaseS);
    const bandWidth = (u: number): number => width * ribClose(u);
    fx.ribbon({
      name: 'ribbonTails', dur: DURATION, segments: 46, path,
      head: 1, tail: ribTail, width: bandWidth, taper: tailTaper,
      color: ['accent', 'primary', 'secondary', 'core'],
      alpha: 1, glow: soft ? 0.6 : 0,
    });
    fx.ribbon({
      name: 'ribbonTails', dur: DURATION, segments: 46, path,
      head: 1, tail: ribTail, width: (u: number) => bandWidth(u) * (flat ? 0.5 : 0.42), taper: sheenTaper,
      color: ['core', 'accent', 'primary'],
      alpha: 1, glow: soft ? 0.95 : 0,
    });
  }

  // The collar the ribbon was tied to, closing cleanly near the end of the play.
  const collarCloseAt = 0.34;
  const collarCloseSpan = 0.16;
  const collarScale = (u: number): number => (flat ? 1 - smooth((u - collarCloseAt) / collarCloseSpan) : 1);
  const collarAlpha = (u: number): number => (flat ? 1 : 1 - smooth((u - collarCloseAt) / collarCloseSpan));
  const collarW = 0.94 * span * k;
  const collarH = 0.6 * span * k;
  fx.shape(collarBand, {
    name: 'collar', dur: DURATION, pos: [0, 0.16 * span * k],
    size: [(u: number) => collarW * collarScale(u), (u: number) => collarH * collarScale(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: collarAlpha, glow: soft ? 0.25 : 0,
    p: { spread: 0.94, dip: 0.68 },
  });

  // The centre knot comes undone as the loops open.
  const knotOpen = (t: number): number => smooth((t - (t0 + untieDur * 0.22)) / (untieDur * 0.72));
  const knotSize = (u: number): number => Math.max(0, 1 - knotOpen(u * DURATION));
  const knotW = width * 0.95 * k;
  const knotH = width * 0.8 * k;
  fx.shape(bowKnot, {
    name: 'bowKnot', dur: DURATION, pos: (u: number) => [0, 0.012 - 0.03 * (1 - knotSize(u))],
    size: [(u: number) => knotW * knotSize(u), (u: number) => knotH * knotSize(u)],
    rot: (u: number) => 0.42 * (1 - knotSize(u)),
    color: 'accent', color2: 'primary', color3: 'core',
    glow: soft ? 0.5 : 0,
    p: { pinch: 0.14, band: 0.22 },
  });

  const sparkCount = Math.max(1, Math.round(glints * fx.intensity * calmMul));
  fx.sprites({
    name: 'glints', at: t0 + 0.02, sprite: 'flare', count: sparkCount,
    from: { shape: 'point', at: [0, 0.02] },
    dir: Math.PI / 2, spread: 1.45, speed: [0.7, 1.9], gravity: 3.2, drag: 1.8,
    life: [0.32, 0.56], size: [0.05, 0.095], aspect: [1.3, 2.4],
    sizeOver: (u: number) => 1 - u * u,
    alphaOver: (u: number) => (1 - u) * (1 - u),
    color: ['core', 'accent', 'primary'], glow: soft ? 1.1 : 0.45,
  });

  fx.sound('pop', { at: t0, volume: 0.35, pitch: 1.25 });
  fx.sound('sparkle', { at: t0 + 0.02, volume: 0.25, pitch: 1.1 });
}

export default defineEffect({
  id: 'ambient.collar-ribbon-unravels-and-falls',
  title: 'Collar ribbon unravels and falls',
  category: 'ambient',
  use: 'Play at the collar of a garment when a tied ribbon bow loosens by itself, opens and drops intact below the neck.',
  find: {
    en: ['collar ribbon unravels and falls', 'collar ribbon unties', 'bow unties and drops', 'necktie ribbon falls off', 'loose silk ribbon dropping from collar'],
    zh: ['领口丝带散开落下', '蝴蝶结散开掉落', '衣领丝带滑落'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  extentMax: 3.3,
  center: [0, -1.25],
  kind: 'strips',
  objects: ['collar'],
  params: {
    length: { default: 1.55, min: 1.05, max: 2.05, about: 'Length of each ribbon strip once the bow opens.' },
    width: { default: 0.23, min: 0.15, max: 0.34, about: 'Width of the ribbon band.' },
    bow: { default: 0.62, min: 0.34, max: 0.82, about: 'How far the tied bow loops reach from the knot.' },
    drop: { default: 1.1, min: 0.65, max: 1.4, about: 'Downward pull as the loose ribbon falls.' },
    flutter: { default: 0.24, min: 0.08, max: 0.42, about: 'Depth of the waves rippling down the falling ribbon.' },
    untie: { default: 0.34, min: 0.2, max: 0.55, about: 'Seconds the bow takes to open before the ribbon drops.' },
    glints: { default: 6, min: 1, max: 9, about: 'Small sparkles thrown off the knot as it releases.' },
    span: { default: 1, min: 0.72, max: 1.26, about: 'Breadth of the collar the ribbon was tied to.' },
  },
  variants: {
    gala: {
      about: 'A long broad ceremonial ribbon that opens slowly and drifts down in wide glossy waves.',
      colors: ['#b0354f', '#6d1f3a', '#ffd27a', '#fff3d6'],
      speed: 0.88,
      params: { length: 1.95, width: 0.32, bow: 0.8, drop: 0.85, flutter: 0.38, untie: 0.5, glints: 8, span: 1.2 },
    },
    brisk: {
      about: 'A short narrow ribbon that snaps open at once and drops fast with tight little waves.',
      colors: ['#3fa8d8', '#1f5f9e', '#c9f4ff', '#ffffff'],
      speed: 1.15,
      params: { length: 1.2, width: 0.16, bow: 0.44, drop: 1.4, flutter: 0.12, untie: 0.22, glints: 3, span: 0.8 },
    },
    heavy: {
      about: 'A broad heavy wool ribbon that opens slowly with stiff shallow folds and drops at once.',
      colors: ['#8c5a3c', '#4a2f22', '#d9b382', '#f2e2c4'],
      speed: 0.95,
      params: { length: 1.45, width: 0.34, bow: 0.7, drop: 1.35, flutter: 0.09, untie: 0.48, glints: 2, span: 1.12 },
    },
  },
  build(fx) { tiedRibbon(fx, false); },
  reduced(fx) { tiedRibbon(fx, true); },
});
