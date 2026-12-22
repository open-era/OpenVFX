import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { horizonScan, oceanScan, scanBeam } from '../../shapes/ocean-horizon-scan.ts';

const duration = 2.4;

type P = 'span' | 'beam' | 'trail' | 'rows' | 'swell' | 'glints' | 'sheen';

function smooth(a: number, b: number, u: number): number {
  const t = clamp01((u - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function oceanHorizon(fx: Fx, calm: boolean): void {
  const { span, beam, trail, rows, swell, glints, sheen } = fx.p as Record<P, number>;
  const radius = span * Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0.6, 6.2);
  const offset = fx.rand.range(-0.06, 0.06);

  // Envelope over the play: the scan arrives, crosses the rim, and everything sinks back to the horizon.
  // Reduced motion holds the scan where it is and fades the whole glow gently instead.
  const open = (u: number): number => (calm
    ? 1 - smooth(0.55, 0.985, u)
    : smooth(0, 0.06, u) * (1 - smooth(0.9, 0.99, u)));
  const travel = (u: number): number => ease.inOut(clamp01((u - 0.05) / 0.78));
  const front = (u: number): number => (calm ? 0.08 + offset : -0.82 + 1.64 * travel(u));
  const sink = (u: number): number => (calm ? 1 : 1 - smooth(0.89, 0.99, u));
  const motion = calm ? 0 : 1;
  const k = radius / 3.2;

  // 1. Sea surface lying on the floor: rolling wave rows, lit crests and a broken reflection under the scan.
  fx.shape(oceanScan, {
    name: 'ocean', space: 'ground',
    pos: (u) => [0, -0.47 * radius * sink(u), 0.02 * radius],
    size: [(u) => 0.99 * radius, (u) => 0.53 * radius * sink(u)],
    alpha: calm ? open : 1,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { front, rows: Math.round(rows), swell, phase, trail, glow: sheen, open, motion },
  });

  // 2. Far rim on the floor: faint horizon line, a glowing trail behind the scan head and the hot head flare.
  fx.shape(horizonScan, {
    name: 'horizon', space: 'ground',
    pos: [0, 0, 0.05 * radius],
    size: [0.99 * radius, 0.30 * radius],
    alpha: open,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { front, trail, beam, glow: sheen, open, phase, motion },
  });

  // 3. Upright flare standing at the head on the far horizon, rising off the floor.
  fx.shape(scanBeam, {
    name: 'scanHead', facing: 'upright',
    pos: (u) => [front(u) * 0.99 * radius, 0.16 * radius * (calm ? 1 : open(u)), -0.02 * radius],
    size: [0.09 * radius, (u) => 0.21 * radius * (calm ? 1 : open(u))],
    alpha: calm ? open : 1,
    color: 'core', color2: 'accent', color3: 'primary',
    p: { spread: clamp01(beam / 0.16), phase, open, glow: sheen, motion },
  });

  // 4. Spray glints thrown up along the rim, filling real space above the horizon.
  fx.field({
    name: 'glints', sprite: 'mote',
    count: Math.round(glints * fx.intensity), emit: duration * (calm ? 0.34 : 0.72), life: calm ? [0.55, 0.85] : [0.34, 0.55],
    from3d: { shape: 'box', w: 1.78 * radius, h: 0.05 * radius, d: 0.18 * radius, at: [0, 0.03 * radius, 0.01 * radius] },
    dir: Math.PI / 2, spread: 0.55,
    speed: calm ? [0.16, 0.4] : [0.5, 1.2], gravity: 1.5, drag: 0.6,
    size: [0.045 * k, 0.095 * k],
    sizeOver: keys([0, 0.55], [0.16, 1], [0.7, 0.72], [1, 0.1]),
    alphaOver: calm ? keys([0, 0], [0.3, 0.8], [0.65, 0.8], [1, 0]) : keys([0, 0], [0.12, 1], [0.62, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.sound('sweep', { at: 0.1, volume: 0.32, pitch: 0.78 });
  fx.sound('sparkle', { at: duration * 0.3, volume: 0.2, pitch: 1.06 });
}

export default defineEffect({
  id: 'light.ocean-horizon-scan',
  title: 'Bright scan across ocean horizon',
  category: 'light',
  use: 'Place on the ocean at dusk or night when a bright scanner beam sweeps along the waterline and lights the far rim.',
  find: {
    en: ['bright scan across ocean horizon', 'scanner beam sweeping the sea horizon', 'light sweep along the waterline', 'lidar scan over the ocean', 'glowing horizon scan line'],
    zh: ['海平线亮光扫描', '光束扫过海平线', '海面扫描光束', '地平线扫光', '海岸线亮扫描'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once',
  duration,
  extent: 3.2,
  extentMax: 4.3,
  kind: 'sweep',
  objects: ['ocean'],
  elemental: true,
  params: {
    span: { default: 3.2, min: 2, max: 4.2, about: 'Half-width of the ocean view in units.' },
    beam: { default: 0.09, min: 0.045, max: 0.16, about: 'Thickness of the bright scan band along the rim and its head flare.' },
    trail: { default: 0.55, min: 0.12, max: 1.2, about: 'Length of the glow trailing behind the scan head as a share of the half-width.' },
    rows: { default: 11, min: 6, max: 18, about: 'Number of wave rows across the sea.' },
    swell: { default: 0.03, min: 0.008, max: 0.06, about: 'How far the wave rows bend and roll.' },
    glints: { default: 60, min: 10, max: 90, about: 'Number of spray glints thrown up from the rim.' },
    sheen: { default: 0.85, min: 0.35, max: 1.25, about: 'Brightness of the scan reflection and rim light on the water.' },
  },
  variants: {
    amberTide: {
      about: 'A warm amber scan leaves a long golden glow on the water at sunset.',
      colors: ['#ff9a3c', '#5b2436', '#ffd166', '#fff6da'],
      params: { beam: 0.13, trail: 0.95, sheen: 1.05, rows: 8, swell: 0.042, glints: 30 },
      speed: 0.85,
    },
    coldScan: {
      about: 'A thin cold blue beam darts fast across the horizon with many sharp glints.',
      colors: ['#67c7ff', '#133a68', '#b8f3ff', '#ffffff'],
      params: { beam: 0.05, trail: 0.3, glints: 78, rows: 15, swell: 0.018 },
      speed: 1.3,
    },
    slowGlow: {
      about: 'A broad slow wash with a long afterglow and only a few spray glints.',
      params: { beam: 0.155, trail: 1.15, sheen: 1.15, glints: 14, rows: 7, swell: 0.05 },
      speed: 0.7,
    },
  },
  build: (fx) => oceanHorizon(fx, false),
  reduced: (fx) => oceanHorizon(fx, true),
});
