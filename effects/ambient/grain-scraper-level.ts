import { defineEffect, ease, fade, keys, type Fx } from '../../core/index.ts';
import { grainBasket, grainBed, grainScraper } from '../../shapes/grain-scraper-level.ts';

type Param =
  | 'heap'
  | 'fill'
  | 'count'
  | 'grainSize'
  | 'sweep'
  | 'scraperSize'
  | 'spread'
  | 'gravity'
  | 'basketSize'
  | 'dust';

const DURATION = 1.85;
const T_START = 0.12;
const SWEEP_START_X = 1.27;

const clamp = (x: number, a = 0, b = 1): number => (x < a ? a : x > b ? b : x);

/** Shared builder for the standard and reduced-motion (`calm`) versions so both keep the same idea. */
function scrape(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const D = fx.duration;
  const S = p.basketSize * (0.86 + 0.14 * k);
  const sc = p.scraperSize * (0.86 + 0.14 * k);
  const sweepDur = p.sweep;
  const tEnd = T_START + sweepDur;

  // Scraper sweep progress 0..1 over whole effect seconds.
  const progress = (t: number): number => ease.inOut(clamp((t - T_START) / sweepDur));
  const cutAt = (u: number): number => progress(u * D);

  // Level top height inside the basket and the kernel density of the speckled bed.
  const levelY = 0.02 + 0.20 * p.fill;
  const speckle = (0.40 * p.basketSize) / p.grainSize;

  // Ending: the whole scene lifts and fades out cleanly before the effect ends.
  const endAlpha = keys([0, 1], [0.86, 1], [0.985, 0], [1, 0]);
  const hoopWidth = (w: number) => () => w * S;

  // ---- 1. Woven grain basket (`basket`) with layered depth, rear/front rim arcs, and curved rope hoops.
  fx.ribbon({
    name: 'basket', dur: D, segments: 13, alpha: endAlpha, width: hoopWidth(0.036), glow: 0.04,
    color: ['accent', 'secondary', 'accent'],
    path: (s) => {
      const a = Math.PI + Math.PI * s;
      return [0.59 * S * Math.cos(a), (0.22 - 0.145 * Math.sin(a)) * S, 0.30 * S * Math.sin(a)];
    },
  });
  for (const bz of [-0.11, 0, 0.11] as const) {
    fx.shape(grainBasket, {
      name: 'basket', facing: 'upright', pos: [0, 0, bz * S],
      dur: D, size: S,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: endAlpha, glow: bz === 0 ? 0.05 : 0,
    });
  }

  // ---- 2. Granular grain bed (`grain`): rounded 3D mound sitting inside the mouth, shaved flat behind the scraper.
  for (const gz of [-0.085, 0, 0.085] as const) {
    fx.shape(grainBed, {
      name: 'grain', facing: 'upright', pos: [0, 0, gz * S],
      dur: D, size: S,
      color: 'primary', color2: 'secondary', color3: 'core',
      alpha: endAlpha, glow: gz === 0 ? 0.04 : 0,
      p: {
        heap: p.heap * (gz === 0 ? 1 : 0.84),
        level: levelY,
        cut: cutAt,
        grain: speckle,
      },
    });
  }
  fx.ribbon({
    name: 'basket', dur: D, segments: 13, alpha: endAlpha, width: hoopWidth(0.038), glow: 0.04,
    color: ['accent', 'core', 'accent'],
    path: (s) => {
      const a = Math.PI * s;
      return [0.59 * S * Math.cos(a), (0.22 - 0.145 * Math.sin(a)) * S, 0.30 * S * Math.sin(a)];
    },
  });
  for (const [hy, dip, rx, rz, w] of [[0.055, 0.075, 0.60, 0.28, 0.048], [-0.33, 0.055, 0.51, 0.23, 0.044]] as const) {
    fx.ribbon({
      name: 'basket', dur: D, segments: 13, alpha: endAlpha, width: hoopWidth(w), glow: 0,
      color: ['accent', 'secondary', 'accent'],
      path: (s) => {
        const a = Math.PI * s;
        const sa = Math.sin(a);
        return [rx * S * Math.cos(a), (hy - dip * sa * sa) * S, rz * S * sa];
      },
    });
  }

  // ---- 3. Wooden scraper board (`scraper`): thick 3-layer plank sweeps across the rim, then lifts off.
  const sx = 0.726 * S * sc;
  const sy = 0.616 * S * sc;
  const baseY = 0.59 * S;
  const liftY = (t: number): number => {
    const q = clamp((t - tEnd - 0.04) / 0.26);
    return 0.10 * S * ease.out(q);
  };
  const lean = (t: number): number => {
    const p0 = progress(t);
    const liftQ = clamp((t - tEnd - 0.04) / 0.26);
    const tilt = calm ? 0.02 : 0.045;
    return tilt * Math.sin(p0 * Math.PI) - 0.03 * ease.out(liftQ);
  };
  for (const sz of [-0.055, 0, 0.055] as const) {
    fx.shape(grainScraper, {
      name: 'scraper', facing: 'upright',
      dur: D,
      pos: (u) => {
        const t = u * D;
        return [(progress(t) * 2 - 1) * SWEEP_START_X * S, baseY + liftY(t), sz * S];
      },
      size: [sx, sy],
      rot: (u) => lean(u * D),
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: endAlpha, glow: sz === 0 ? 0.06 : 0,
    });
  }

  // ---- 4. Surplus kernels (`kernels`): dribbling off the heap, then shoved in a 3D surge over the right rim.
  const gs = p.grainSize * (0.86 + 0.14 * k);
  const calmK = calm ? 0.62 : 1;
  const spillLine = {
    shape: 'line' as const,
    from: [0.26 * S, 0.115 * S] as [number, number],
    to: [0.60 * S, 0.24 * S] as [number, number],
  };
  const kernelFlight = {
    from3d: { shape: 'sphere' as const, at: [0.43 * S, 0.18 * S, 0] as [number, number, number], r: 0.22 * S },
    tilt: 0.24, dragZ: 0.8, flowZ: 0.08,
  };
  const total = Math.max(2, Math.round(p.count * fx.intensity));
  const trickle = Math.max(1, Math.round(total * 0.34));
  const surge = Math.max(1, total - trickle);

  fx.sprites({
    name: 'kernels',
    sprite: 'mote',
    from: spillLine,
    flight: kernelFlight,
    at: 0,
    emit: Math.max(0.1, tEnd),
    count: trickle,
    gravity: p.gravity,
    dir: -0.85,
    spread: p.spread * 0.9,
    speed: [0.22 * calmK, 0.85 * calmK],
    drag: 0.22,
    life: [0.34, 0.54],
    size: [gs * 0.96, gs * 1.40],
    sizeOver: fade(0.08, 0.26),
    aspect: [0.74, 1.24],
    rot: [0, 6.28],
    spin: [-4.5 * calmK, 4.5 * calmK],
    alphaOver: fade(0.06, 0.24),
    color: ['core', 'primary', 'secondary'],
    glow: 0.36,
  });

  fx.sprites({
    name: 'kernels',
    sprite: 'mote',
    from: spillLine,
    flight: kernelFlight,
    at: T_START + sweepDur * 0.42,
    emit: Math.max(0.1, sweepDur * 0.58),
    count: surge,
    gravity: p.gravity,
    dir: -0.22,
    spread: p.spread * 1.15,
    speed: [0.48 * calmK, 1.54 * calmK],
    drag: 0.2,
    life: [0.38, 0.56],
    size: [gs * 0.98, gs * 1.42],
    sizeOver: fade(0.08, 0.26),
    aspect: [0.72, 1.22],
    rot: [0, 6.28],
    spin: [-5 * calmK, 5 * calmK],
    alphaOver: fade(0.06, 0.24),
    color: ['core', 'primary', 'secondary'],
    glow: 0.38,
  });

  // ---- 5. Fine chaff dust (`dust`): light motes lifting off the rim in 3D as the grain is levelled.
  if (p.dust >= 1) {
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      from: { shape: 'line', from: [0.08 * S, 0.29 * S], to: [0.56 * S, 0.235 * S] },
      flight: {
        from3d: { shape: 'sphere', at: [0.32 * S, 0.26 * S, 0], r: 0.22 * S },
        tilt: 0.32, dragZ: 1.4, flowZ: 0.14,
      },
      at: T_START + 0.05,
      emit: Math.max(0.1, sweepDur + 0.1),
      count: Math.max(1, Math.round(p.dust * fx.intensity)),
      gravity: 1.5,
      dir: 0.92,
      spread: 1.15,
      speed: [0.24 * calmK, 0.88 * calmK],
      drag: 1.9,
      life: [0.35, 0.55],
      size: [0.055, 0.10],
      sizeOver: fade(0.12, 0.32),
      alphaOver: fade(0.1, 0.34),
      color: ['accent', 'secondary', 'core'],
      glow: 0.24,
    });
  }

  // ---- 6. Tactile scrape sounds: the board dragging the rim, kernels pattering, then a soft settle.
  fx.feel({ at: T_START + 0.1, shake: calm ? 0 : 0.03 });
  fx.sound('sweep', { at: T_START, volume: 0.36, pitch: 1.12 });
  fx.sound('rain', { at: T_START + 0.12, volume: 0.34, pitch: 1.35 });
  fx.sound('pop', { at: tEnd + 0.22, volume: 0.18, pitch: 0.9 });
}

export default defineEffect({
  id: 'ambient.grain-scraper-level',
  title: 'Grain scraper level',
  category: 'ambient',
  use: 'Play over a full woven grain basket when a scraper board sweeps the surplus heap off the rim and leaves a level top.',
  find: {
    en: [
      'scraper levels overflowing grain basket',
      'level a heaped grain measure with a scraper',
      'sweep surplus grain off basket rim',
      'grain basket levelled flat',
      'strike off overflowing grain',
    ],
    zh: ['刮平溢出的谷篮', '刮板刮平谷堆', '刮去多余谷粒留下平顶', '量斗刮平谷面'],
  },
  events: ['item.drop', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  center: [0, -0.05],
  extent: 2,
  extentMax: 2.45,
  kind: 'grains',
  objects: ['basket', 'scraper'],
  params: {
    heap: { default: 0.6, min: 0.25, max: 0.85, about: 'Height of the heaped grain mound above the rim before scraping.' },
    fill: { default: 0.85, min: 0.45, max: 1, about: 'How high the scraped level top sits inside the basket.' },
    count: { default: 84, min: 24, max: 140, about: 'Number of surplus kernels spilled over the rim.' },
    grainSize: { default: 0.062, min: 0.05, max: 0.085, about: 'Size of each kernel in effect units.' },
    sweep: { default: 0.8, min: 0.45, max: 1.15, about: 'Seconds the scraper takes to sweep across the rim.' },
    scraperSize: { default: 1, min: 0.82, max: 1.16, about: 'Size of the scraper board and its handle.' },
    spread: { default: 0.55, min: 0.22, max: 1.05, about: 'Fan angle of the surplus kernels tumbling off the rim, in radians.' },
    gravity: { default: 5.2, min: 3, max: 6.8, about: 'Downward acceleration of the spilled kernels.' },
    basketSize: { default: 1, min: 0.85, max: 1.14, about: 'Size of the woven grain basket.' },
    dust: { default: 22, min: 0, max: 54, about: 'Number of fine chaff motes drifting off the rim; 0 for none.' },
  },
  variants: {
    brimming: {
      about: 'A brimming golden basket heaped high pours a broad fast surge of kernels as the scraper sweeps across.',
      colors: ['#e8b23f', '#7c4d1c', '#fff1ad', '#fffae6'],
      params: { heap: 0.82, fill: 0.92, count: 132, spread: 0.82, sweep: 0.58, grainSize: 0.064 },
    },
    gentle: {
      about: 'A shallow heap and a slow careful sweep leave a neat level top with only a few kernels rolling off.',
      params: { heap: 0.28, count: 30, spread: 0.27, sweep: 1.1, dust: 8 },
      speed: 0.85,
    },
    coarse: {
      about: 'Chunky kernels scatter far from a large scraper board and drop heavily over the rim.',
      colors: ['#b9773a', '#59341a', '#ffd98a', '#fff4d8'],
      params: { grainSize: 0.084, spread: 1, gravity: 6.6, scraperSize: 1.14, count: 96, dust: 6 },
    },
    tidy: {
      about: 'A clean quick scrape of fine pale grain up to the rim with no chaff dust at all.',
      params: { fill: 0.97, heap: 0.42, dust: 0, count: 46, grainSize: 0.051, sweep: 0.68 },
    },
  },
  build(fx) {
    scrape(fx, false);
  },
  reduced(fx) {
    scrape(fx, true);
  },
});
