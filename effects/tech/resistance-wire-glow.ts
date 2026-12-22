import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { coilHeatHalo, coilMount, resistanceCoil } from '../../shapes/tech-resistance-wire-glow.ts';

type Param = 'blushRate' | 'coilLoops' | 'peakRed' | 'coilSpan' | 'wireGauge' | 'shimmer' | 'dustCount' | 'terminalSparks';

const DURATION = 1.4;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * `calm` keeps the loop-by-loop thermal blush, coil geometry and sounds intact while holding the rising thermal
 * shimmer still and omitting camera feel.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.coilSpan;
  const loops = Math.round(fx.p.coilLoops);
  const blushRate = fx.p.blushRate;
  const peakRed = fx.p.peakRed;
  const gauge = fx.p.wireGauge;
  const shimmer = fx.p.shimmer;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const px = fx.look.theme.pixel;

  const sparkColors: readonly Role[] = fx.look.backdrop === 'light' ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'];
  const dustColors: readonly Role[] = ['accent', 'primary', 'secondary'];

  // Quad half-width maps coil's halfSpan (0.70) onto L units
  const coilQuadX = L / 0.7;
  const coilQuadY = L * 0.68;

  // Enter & clean exit scale so flat themes shrink solidly to 0 well before the last stepped drawing
  const bodyScale = (u: number): number => {
    if (u < 0.08) return 0.4 + 0.6 * ease.outCubic(u / 0.08);
    if (u < 0.72) return 1;
    const sc = 1 - ease.in(Math.min(1, (u - 0.72) / 0.14));
    return flat && sc < 0.22 ? 0 : sc;
  };
  const shapeAlpha = flat ? keys([0, 1], [0.85, 1], [0.86, 0]) : keys([0, 0.3], [0.06, 1], [0.74, 1], [0.9, 0]);

  // Thermal blush wave spreading outward from the middle loop (0 = cold dull grey, 1.25 = all loops glowing)
  const spreadDur = Math.max(0.24, Math.min(0.62, 0.46 / Math.sqrt(blushRate)));
  const blushSpread = (u: number): number => {
    if (u < 0.1) return 0; // sits briefly cold and dull grey before current catches
    if (u < 0.1 + spreadDur) return 1.28 * ease.inOut((u - 0.1) / spreadDur);
    if (u < 0.72) return 1.28;
    return 1.28 * (1 - ease.in(Math.min(1, (u - 0.72) / 0.18)));
  };

  const wholeMount = fx.recoloured('mount') ? 1 : 0;
  const wholeCoil = fx.recoloured('coil') ? 1 : 0;

  // ---- 1. Ceramic insulator core & twin brass binding terminals ----
  fx.shape(coilMount, {
    name: 'mount',
    dur: DURATION,
    pos: [0, -0.1 * L],
    size: [(u) => coilQuadX * bodyScale(u), (u) => coilQuadY * bodyScale(u)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0.08 : 0.25,
    alpha: shapeAlpha,
    p: {
      spread: blushSpread,
      peak: peakRed,
      whole: wholeMount,
      px,
    },
  });

  // ---- 2. Helical resistance wire coil blushing outward one loop at a time from the middle ----
  fx.shape(resistanceCoil, {
    name: 'coil',
    dur: DURATION,
    pos: [0, -0.1 * L],
    size: [(u) => coilQuadX * bodyScale(u), (u) => coilQuadY * bodyScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.15 : 0.75,
    alpha: shapeAlpha,
    p: {
      loops,
      spread: blushSpread,
      peak: peakRed,
      gauge,
      whole: wholeCoil,
      px,
    },
  });

  // ---- 3. Radiant heat aura & rising convection shimmer above the heated wire loops ----
  fx.shape(coilHeatHalo, {
    name: 'heatShimmer',
    at: 0.1,
    dur: DURATION - 0.14,
    pos: [0, 0.24 * L],
    size: [(u) => coilQuadX * 1.05 * bodyScale(u), (u) => coilQuadY * 1.38 * bodyScale(u)],
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0.18 : 0.8,
    alpha: flat ? keys([0, 1], [0.83, 1], [0.85, 0]) : keys([0, 0], [0.16, 1], [0.7, 1], [0.9, 0]),
    p: {
      spread: (u) => blushSpread(0.1 + u * 0.9),
      peak: peakRed,
      shimmer,
      phase,
      calm: calm ? 1 : 0,
      px,
    },
  });

  // ---- 4. Warm bench dust specks lifting buoyantly off the heated coil (real negative gravity) ----
  const moteSize = pix ? keys([0, 0.5], [0.18, 1], [0.72, 0.7], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.75, 0.55], [1, 0]);
  fx.sprites({
    name: 'dustMotes',
    sprite: 'mote',
    at: 0.18,
    count: fx.p.dustCount * k,
    emit: 0.45,
    life: [0.34, 0.56],
    from: { shape: 'box', w: 1.7 * L, h: 0.35 * L, at: [0, -0.05 * L] },
    dir: UP,
    spread: 0.55,
    speed: [0.32, 0.72],
    gravity: -1.15,
    drag: 0.55,
    size: [0.068, 0.115],
    sizeOver: moteSize,
    alphaOver: pix ? undefined : fade(0.14, 0.38),
    wobble: calm ? undefined : { amp: 0.12, freq: 1.8 },
    color: dustColors,
    glow: flat ? 0.2 : 0.8,
  });

  // ---- 5. Crisp power-on contact sparks snapping off both brass terminal posts (real downward gravity) ----
  const sparkSize = pix ? keys([0, 0.6], [0.18, 1], [0.7, 0.65], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.72, 0.5], [1, 0]);
  const halfSparks = fx.p.terminalSparks * 0.5 * k;
  fx.sprites({
    name: 'terminalSparks',
    sprite: 'spark',
    at: 0.08,
    count: halfSparks,
    emit: 0.06,
    life: [0.22, 0.38],
    from: { shape: 'point', at: [-L * 1.06, -0.06 * L] },
    dir: Math.PI * 0.72,
    spread: 1.2,
    speed: [0.9, 2.2],
    gravity: 3.2,
    drag: 1.8,
    size: [0.055, 0.095],
    aspect: [1.8, 3.0],
    rot: 'velocity',
    sizeOver: sparkSize,
    alphaOver: pix ? undefined : fade(0.06, 0.34),
    color: sparkColors,
    glow: flat ? 0.25 : 0.95,
  });
  fx.sprites({
    name: 'terminalSparks',
    sprite: 'spark',
    at: 0.08,
    count: halfSparks,
    emit: 0.06,
    life: [0.22, 0.38],
    from: { shape: 'point', at: [L * 1.06, -0.06 * L] },
    dir: Math.PI * 0.28,
    spread: 1.2,
    speed: [0.9, 2.2],
    gravity: 3.2,
    drag: 1.8,
    size: [0.055, 0.095],
    aspect: [1.8, 3.0],
    rot: 'velocity',
    sizeOver: sparkSize,
    alphaOver: pix ? undefined : fade(0.06, 0.34),
    color: sparkColors,
    glow: flat ? 0.25 : 0.95,
  });

  // ---- 6. Warm coil thermal point light growing outward with the blush ----
  fx.light({
    name: 'light',
    at: 0.1,
    dur: DURATION - 0.16,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.1], [0.4, 1.2 * Math.sqrt(peakRed)], [0.72, 1.05 * Math.sqrt(peakRed)], [1, 0]),
    radius: L * 3.2,
  });

  // ---- Tactile electrical switch-on & thermal hum sounds ----
  if (!calm) {
    fx.feel({ at: 0.1, shake: 0.08, zoom: 0.02 });
  }
  fx.sound('zap', { at: 0.06, pitch: 1.35, volume: 0.45 });
  fx.sound('charge', { at: 0.12, pitch: 0.72 * Math.pow(blushRate, 0.25), volume: 0.6 });
  fx.sound('whoosh', { at: DURATION * 0.72, pitch: 0.82, volume: 0.32 });
}

export default defineEffect({
  id: 'tech.resistance-wire-glow',
  title: 'Resistance Wire Glow',
  category: 'tech',
  kind: 'lamprow',
  objects: ['mount', 'coil'],
  use: 'Show a heating coil, resistor or electrical element powering up: a dull grey helical wire blushes warm red from its middle loop outward, one turn at a time, with rising convection shimmer.',
  find: {
    en: ['resistance wire', 'heating coil', 'coil glow', 'filament warmup', 'toaster coil', 'nichrome wire', 'heater element', 'red hot coil'],
    zh: ['电阻丝', '发热线圈', '电热丝发光', '灯丝预热', '电热管', '赤热线圈'],
  },
  events: ['charge.release', 'ui.ready', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 0.25],
  extentMax: 4.1,
  elemental: true,
  source: 'resistance-wire-glow/resistance-wire-first-blush',
  params: {
    blushRate: {
      default: 1,
      min: 0.45,
      max: 2.2,
      about: 'How briskly the thermal blush spreads outward from the middle loop to the terminals.',
    },
    coilLoops: {
      default: 7,
      min: 4,
      max: 11,
      about: 'Number of helical wire turns wound along the resistance coil; rounded to a whole number.',
    },
    peakRed: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Peak incandescence and radiant glow intensity reached by the heated loops.',
    },
    coilSpan: {
      default: 1.45,
      min: 0.85,
      max: 2.15,
      about: 'Half-length of the horizontal resistance coil assembly in units; 1.45 frames a bench heater element.',
    },
    wireGauge: {
      default: 1,
      min: 0.6,
      max: 1.75,
      about: 'Thickness of the coiled resistance wire strand.',
    },
    shimmer: {
      default: 1,
      min: 0.25,
      max: 2,
      about: 'Strength of the warm rising convection haze lifting above the heated wire loops.',
    },
    dustCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Heated dust specks rising buoyantly off the warming coil; 0 for none.',
    },
    terminalSparks: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Crisp power-on contact sparks snapping off the brass binding terminals; 0 for none.',
    },
  },
  variants: {
    toasterElement: {
      about: 'A classic red-orange heater coil: nine tight loops blushing swiftly from the centre with bright glowing heat haze.',
      colors: ['#ff3b14', '#4d464a', '#ff9e2c'],
      params: { coilLoops: 9, blushRate: 1.5, peakRed: 1.65, shimmer: 1.5 },
    },
    kilnHeavy: {
      about: 'A thick industrial furnace wire: broad span, heavy gauge, slow deep crimson warm-up and rich buoyant dust.',
      colors: ['#e82e1a', '#3b3338', '#ff6e2b'],
      speed: 0.78,
      params: { coilSpan: 1.95, wireGauge: 1.6, blushRate: 0.65, coilLoops: 6, dustCount: 30 },
    },
    arcFilament: {
      about: 'An overdriven blue-white lab filament: fast high-voltage surge snapping bright sparks off both terminals.',
      colors: ['#3ce8ff', '#2a3554', '#fff07c'],
      speed: 1.55,
      params: { blushRate: 2, peakRed: 1.9, terminalSparks: 24, coilLoops: 10 },
    },
    lowCurrent: {
      about: 'A gentle first-blush bench test: only the centre loops warm softly to dull cherry with no terminal sparks.',
      colors: ['#c9302c', '#504b52', '#ff7a4d'],
      params: { peakRed: 0.65, blushRate: 0.55, coilLoops: 5, terminalSparks: 0 },
      parts: { terminalSparks: { off: true } },
    },
    compactFuse: {
      about: 'A short, fine-gauge resistor coil warming quickly without rising convection haze, suited to small electronics.',
      colors: ['#ff6a2b', '#444854', '#ffd84a'],
      params: { coilSpan: 0.9, wireGauge: 0.72, coilLoops: 5, blushRate: 1.65, dustCount: 6 },
      parts: { heatShimmer: { off: true } },
    },
    coolingSpring: {
      about: 'A hot spring wire that starts glowing red-orange and cools loop by loop back to dull grey; pick it when a heated coil should lose its glow.',
      colors: ['#ff5a30', '#888888', '#ffd08a'],
      reverse: true,
      speed: 0.88,
      params: { terminalSparks: 0 },
      parts: { terminalSparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
