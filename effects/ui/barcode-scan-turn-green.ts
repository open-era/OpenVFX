import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { burst, ring } from '../../shapes/basic.ts';
import { barcodePanel } from '../../shapes/barcode-scan-turn-green.ts';

/** One play: the label stands, the beam sweeps, the beam turns green on reading the code, then it clears. */
const D = 1.9;
const INTRO = 0.16;
const GOLD = 0.6180339887498949;
const RING_DUR = 0.58;
const FLASH_DUR = 0.34;

type Control =
  | 'bars'
  | 'labelWidth'
  | 'barHeight'
  | 'barFill'
  | 'scanTime'
  | 'beamWidth'
  | 'trail'
  | 'hold'
  | 'ringSize'
  | 'flashSize'
  | 'sparks';

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

/** The barcode plaque as one closed solid of axis-aligned boxes: local x right, y up, z toward the viewer. */
function solidOf(boxes: readonly Box[]) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const b of boxes) {
    const base = positions.length / 3;
    positions.push(
      b.x0, b.y0, b.z0, b.x1, b.y0, b.z0, b.x1, b.y1, b.z0, b.x0, b.y1, b.z0,
      b.x0, b.y0, b.z1, b.x1, b.y0, b.z1, b.x1, b.y1, b.z1, b.x0, b.y1, b.z1,
    );
    indices.push(
      base + 4, base + 5, base + 6, base + 4, base + 6, base + 7,
      base + 0, base + 3, base + 2, base + 0, base + 2, base + 1,
      base + 0, base + 4, base + 7, base + 0, base + 7, base + 3,
      base + 1, base + 2, base + 6, base + 1, base + 6, base + 5,
      base + 0, base + 1, base + 5, base + 0, base + 5, base + 4,
      base + 3, base + 7, base + 6, base + 3, base + 6, base + 2,
    );
  }
  return { kind: 'custom' as const, positions, indices };
}

/** Bar width pattern: the same golden-ratio sequence in the solid and in the flat shape. */
const barWidth = (i: number, seed: number): number => 0.55 + 0.45 * (((i + 1) * GOLD + seed) % 1);

function scanner(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { bars, labelWidth, barHeight, barFill, scanTime, beamWidth, trail, hold, ringSize, flashSize, sparks } = fx.p;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const n = Math.max(6, Math.round(bars));
    const W = labelWidth * k;
    const H = barHeight * k;
    const baseY = 0.16 * k;
    const padX = 0.16 * k;
    const padTop = 0.2 * k;
    const plateH = baseY + H + padTop;
    const plateHalf = W / 2 + padX;
    const pitch = W / n;
    const seed = fx.rand.range(0, 1);
    const thick = 0.16 * k;
    const plateBack = thick / 2 + 0.14 * k;

    // Time: the label pops up, the beam sweeps, the read turns it green, then everything clears.
    const readAt = INTRO + scanTime;
    const exitStart = readAt + hold;
    const exitDur = Math.max(0.12, Math.min(0.45, D - exitStart));
    const tm = (u: number): number => u * D;
    const exitK = (u: number): number => 1 - ease.in(clamp01((tm(u) - exitStart) / exitDur));
    const intro = (u: number): number => {
      const x = clamp01(tm(u) / INTRO);
      return Math.max(0, calm ? ease.out(x) : ease.outBack(x));
    };
    const scl = (u: number): number => intro(u) * exitK(u);

    // 3D-first: a solid barcode plaque stands on the floor in two parts — a backing plate and the bars in front of
    // it — both cut in the view plane, each a rounded silhouette in the flat view through the same shape shader.
    const plate = solidOf([{ x0: -plateHalf, x1: plateHalf, y0: 0, y1: plateH, z0: -plateBack, z1: -thick / 2 - 0.01 * k }]);
    const barBoxes: Box[] = [];
    for (let i = 0; i < n; i++) {
      const w = pitch * barFill * barWidth(i, seed);
      const cx = (i + 0.5) * pitch - W / 2;
      barBoxes.push({ x0: cx - w / 2, x1: cx + w / 2, y0: baseY, y1: baseY + H, z0: -thick / 2, z1: thick / 2 });
    }
    const panelP = {
      hw: plateHalf, hh: plateH / 2, base: baseY, barH: H, pitch, barFill, seed,
      corner: 0.13 * k, border: 0.06 * k,
    };
    const halfH = (u: number): number => (plateH / 2) * scl(u);
    const fallback = (backing: number, count: number) => ({
      shape: barcodePanel,
      spec: {
        at: 0, dur: D,
        pos: (u: number): [number, number] => [0, halfH(u)],
        size: [(u: number): number => plateHalf * scl(u), (u: number): number => halfH(u)] as const,
        color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
        glow: 0,
        p: { ...panelP, bars: count, backing },
      },
    });
    fx.mesh({
      name: 'bars', space: 'view', geometry: plate, size: scl, count: 1, pos: [0, 0, 0], variation: 0,
      color: 'secondary', color2: 'accent', color3: 'accent', rim: 0.55, emissive: 0.16,
      fallback: fallback(1, 0),
    });
    fx.mesh({
      name: 'bars', space: 'view', geometry: solidOf(barBoxes), size: scl, count: 1, pos: [0, 0, 0], variation: 0,
      color: 'primary', color2: 'accent', color3: 'accent', rim: 0.62, emissive: 0.24,
      fallback: fallback(0, n),
    });

    // The beam is a bowed vertical curtain of light standing just in front of the plaque, so depth reads at 45°.
    const topY = plateH + 0.14 * k;
    const x0 = -(plateHalf - 0.02 * k);
    const x1 = plateHalf - 0.02 * k;
    const bw = beamWidth * k;
    const prog = (u: number): number => clamp01((tm(u) - INTRO) / scanTime);
    const xScan = (u: number): number => (calm ? 0 : x0 + (x1 - x0) * prog(u));
    const xEnd = calm ? 0 : x1;
    const yAt = (s: number, u: number): number => topY * s * scl(u);
    const zBow = (s: number): number => k * (0.16 + 0.1 * Math.sin(Math.PI * s));
    const preOn = (u: number): number =>
      ease.out(clamp01((tm(u) - INTRO) / 0.07)) * (1 - clamp01((tm(u) - readAt) / 0.05));
    const greenOn = (u: number): number => {
      const x = clamp01((tm(u) - readAt) / 0.14);
      return Math.max(0, calm ? ease.out(x) : ease.outBack(x)) * exitK(u);
    };

    fx.ribbon({
      name: 'scanline', dur: D, segments: 6,
      path: (s, u) => [xScan(u) - trail * k * (0.25 + 0.75 * ease.out(prog(u))), yAt(s, u), (zBow(s) - 0.02 * k) * scl(u)],
      taper: (s) => 0.5 + 0.5 * Math.sin(Math.PI * s),
      width: (u) => bw * 0.7 * preOn(u) * (calm ? 0 : 1),
      color: 'accent', alpha: (u) => (flat ? 1 : 0.75) * preOn(u), glow: 0.5,
    });
    fx.ribbon({
      name: 'scanline', dur: D, segments: 6,
      path: (s, u) => [xScan(u), yAt(s, u), zBow(s) * scl(u)],
      taper: (s) => 0.58 + 0.42 * Math.pow(Math.sin(Math.PI * s), 0.5),
      width: (u) => bw * (flat ? 1.9 : 3.4) * preOn(u),
      color: 'accent', alpha: (u) => (flat ? 1 : 0.6) * preOn(u), glow: 0.6,
    });
    fx.ribbon({
      name: 'scanline', dur: D, segments: 6,
      path: (s, u) => [xScan(u), yAt(s, u), zBow(s) * scl(u)],
      taper: (s) => 0.62 + 0.38 * Math.pow(Math.sin(Math.PI * s), 0.5),
      width: (u) => bw * preOn(u),
      color: ['primary', 'core', 'accent'], alpha: (u) => preOn(u), glow: 0.85,
    });
    // The read: the beam changes colour in place from the scanner's light to green.
    fx.ribbon({
      name: 'scanline', dur: D, segments: 6,
      path: (s, u) => [xEnd * scl(u), yAt(s, u), zBow(s) * scl(u)],
      taper: (s) => 0.7 + 0.3 * Math.pow(Math.sin(Math.PI * s), 0.5),
      width: (u) => bw * 2.0 * greenOn(u),
      color: 'good', alpha: (u) => clamp01(greenOn(u)), glow: 0.9,
    });

    // A green confirmation ring spreads over the floor around the foot of the plaque.
    fx.shape(ring, {
      name: 'readRing', space: 'ground', at: readAt, dur: RING_DUR,
      pos: [0, 0], size: ringSize * k,
      color: 'good', color2: 'good', color3: 'accent', glow: 0.55,
      p: {
        radius: (u) => 0.22 + 0.68 * ease.outCubic(u),
        width: (u) => 0.17 * Math.pow(1 - u, 1.35),
        bloom: 1,
      },
    });

    // A green read burst pops where the beam finishes reading the code.
    fx.shape(burst, {
      name: 'readFlash', at: readAt, dur: FLASH_DUR,
      pos: (u) => {
        const follow = scl((readAt + u * FLASH_DUR) / D);
        return [xEnd * follow, (baseY + H * 0.52) * follow, 0.22 * k * follow];
      },
      size: (u) => flashSize * k * Math.sin(Math.PI * Math.pow(clamp01(u), 0.45)),
      color: 'good', color2: 'core', color3: 'accent', glow: 0.58,
      p: { radius: 0.86, spikes: 8, sharp: 1.55, inner: 0.2, jitter: 0.55 },
    });

    // Green sparks fly off the plaque in space, with depth spread.
    fx.sprites({
      name: 'sparks', sprite: 'spark',
      at: readAt, dur: D - readAt,
      count: Math.max(1, Math.round(sparks * fx.intensity)),
      life: [0.26, 0.56],
      from: { shape: 'box', w: W * 0.92, h: H * 0.5, at: [0, baseY + H * 0.6] },
      flight: { from3d: { shape: 'sphere', at: [0, baseY + H * 0.6, 0.08 * k], r: 0.55 * k }, dragZ: 1.4 },
      dir: Math.PI / 2, spread: 2.3,
      speed: [0.7 * k, 1.9 * k],
      gravity: 3.0, drag: 1.9,
      size: [0.035 * k, 0.075 * k], aspect: [1.8, 2.9], rot: 'velocity',
      color: ['good', 'good', 'core'],
      alphaOver: (u) => 1 - u * u,
      glow: 0.62,
      velocityStretch: 0.4,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.42 * p.u,
    });

    fx.signal('scanned', readAt);
    fx.sound('sweep', { at: INTRO, volume: 0.28, pitch: 1.1 });
    fx.sound('chime', { at: readAt, volume: 0.34, pitch: 1.15 });
    fx.sound('pop', { at: readAt, volume: 0.22, pitch: 1.4 });
  };
}

export default defineEffect({
  id: 'ui.barcode-scan-turn-green',
  title: 'Barcode scan line turns green',
  category: 'ui',
  use: 'Play at a checkout scanner or label reader when a beam sweeps across a barcode and turns green as the code is read.',
  find: {
    en: ['barcode scan line turns green', 'barcode scanner read confirm', 'scan line turning green on a barcode', 'checkout barcode scan', 'scanner beam green read'],
    zh: ['条形码扫描线变绿', '扫码线变绿', '扫描条码确认', '条形码读取成功', '扫码枪变绿'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: D,
  center: [0, 0.55], extent: 2.1, extentMax: 2.5,
  kind: 'sweep', objects: ['bars'],
  params: {
    bars: { default: 12, min: 8, max: 18, about: 'Number of bars in the barcode.' },
    labelWidth: { default: 2.2, min: 1.7, max: 2.7, about: 'Width of the barcode label in units.' },
    barHeight: { default: 1.3, min: 0.9, max: 1.5, about: 'Height of the barcode bars in units.' },
    barFill: { default: 0.6, min: 0.42, max: 0.78, about: 'Share of each bar slot filled by its bar.' },
    scanTime: { default: 0.78, min: 0.5, max: 0.9, about: 'Seconds the beam takes to cross the label.' },
    beamWidth: { default: 0.16, min: 0.09, max: 0.26, about: 'Width of the scan beam in units.' },
    trail: { default: 0.42, min: 0.15, max: 0.8, about: 'Distance the dim wake trails behind the beam in units.' },
    hold: { default: 0.4, min: 0.22, max: 0.5, about: 'Seconds the green line stays after the code is read.' },
    ringSize: { default: 1.05, min: 0.7, max: 1.45, about: 'Size of the green confirmation ring on the floor in units.' },
    flashSize: { default: 0.4, min: 0.28, max: 0.56, about: 'Size of the green read flash in units.' },
    sparks: { default: 18, min: 8, max: 32, about: 'Number of green sparks flung off when the code is read.' },
  },
  variants: {
    rapid: {
      about: 'A quick compact scan: a short label, a fast sweep and a short green hold.',
      scale: 0.8, speed: 1.25,
      params: { labelWidth: 1.8, barHeight: 1.05, scanTime: 0.5, hold: 0.24, beamWidth: 0.12, trail: 0.3, sparks: 12, ringSize: 0.9, flashSize: 0.36 },
    },
    checkout: {
      about: 'A broad supermarket checkout sweep with a wide beam, a long green hold and a big floor ring.',
      scale: 1.08, speed: 0.88,
      params: { labelWidth: 2.65, barHeight: 1.48, beamWidth: 0.24, trail: 0.75, hold: 0.48, ringSize: 1.4, flashSize: 0.54, sparks: 32 },
    },
    quiet: {
      about: 'A slim pale scanner whose confirm is only a small ring and a short green hold, with no read flash.',
      colors: ['#b9c8dc', '#4a5c7a', '#e6f2ff', '#ffffff'],
      scale: 0.92,
      params: { beamWidth: 0.1, trail: 0.2, hold: 0.28, ringSize: 0.78, flashSize: 0.3, sparks: 8 },
      parts: { readFlash: { off: true } },
    },
    amber: {
      about: 'An amber-tinted scanner whose beam sweeps in warm gold before the read turns it green.',
      colors: ['#ffb03a', '#7a3d0a', '#ffe28a', '#fff6dc'],
      params: { beamWidth: 0.2, trail: 0.62, hold: 0.34, sparks: 26, barFill: 0.66 },
    },
  },
  build: scanner(false),
  reduced: scanner(true),
});
