import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { gardenRail, harvestFlower, seedlingPair } from '../../shapes/plant-progress-bar.ts';

type Param = 'length' | 'thickness' | 'count' | 'height' | 'spread' | 'fillTime' | 'bloom';

export default defineEffect({
  id: 'ui.plant-progress-bar',
  title: 'Plant progress bar',
  category: 'ui',
  use: 'Center the bar beneath a crop or in a garden HUD to show growth from the first sprout to flowering.',
  find: {
    en: ['plant progress bar filling', 'sprouting progress meter', 'leaves growing along a loading bar', 'crop growth gauge', 'flowering refill bar'],
    zh: ['植物进度条填充', '发芽进度条', '长出叶子的加载条', '农作物生长进度', '开花进度条'],
  },
  events: ['pickup.powerup', 'pickup.health'],
  timing: 'once', duration: 2.4, extent: 2.8, extentMax: 3.55,
  kind: 'hud', objects: [],
  params: {
    length: { default: 2.16, min: 1.65, max: 2.75, about: 'Distance from the middle of the bar to either end cap.' },
    thickness: { default: 0.32, min: 0.23, max: 0.44, about: 'Radius of the rounded progress track.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of seedlings that mark the filling stages.' },
    height: { default: 0.59, min: 0.38, max: 0.78, about: 'Half-height of a mature shoot before spacing adjustments.' },
    spread: { default: 0.74, min: 0.49, max: 0.85, about: 'How far the leaf tips reach to either side of each stem.' },
    fillTime: { default: 1.37, min: 0.82, max: 1.53, about: 'Seconds from first growth to the full signal.' },
    bloom: { default: 0.41, min: 0.29, max: 0.55, about: 'Radius of the flower that opens at the moving tip.' },
  },
  variants: {
    orchard: { about: 'Three tall green seedlings with a warm peach blossom mark a short harvest.',
      colors: ['#8ddf50', '#186447', '#ff9068', '#ffeda6'], params: { count: 3, height: 0.78, bloom: 0.54, length: 1.86 } },
    meadow: { about: 'A long row of tiny mint leaves grows along a thin blue rail.',
      colors: ['#63efae', '#20639a', '#a1dfff', '#fffbd2'], params: { count: 7, height: 0.42, thickness: 0.23, length: 2.68, fillTime: 1.52 } },
    autumn: { about: 'A quick, thick refill with broad copper leaves and a golden flower.',
      colors: ['#ffba3d', '#a1352b', '#ff7457', '#fff5ad'], params: { fillTime: 0.89, spread: 0.85, thickness: 0.43, count: 4 } },
    dayLength: { about: 'A long blue sky rail fills with golden light past four season marks and opens into a wide sun.',
      colors: ['#ffd45c', '#1e5a8a', '#ff9f2e', '#fff6c4'],
      parts: { flower: { size: 1.55 } },
      params: { count: 4, length: 2.72, thickness: 0.27, height: 0.58, spread: 0.64, fillTime: 1.53, bloom: 0.55 } },
  },
  build(fx) {
    const { length, thickness, count, height, spread, fillTime, bloom } = fx.p as Record<Param, number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const start = 0.075;
    const duration = fillTime / fx.duration;
    const full = start + duration;
    const vigor = Math.pow(fx.intensity, 0.22);
    const radius = thickness * vigor;
    const opening = (u: number) => ease.outCubic(clamp01(u / start));
    const close = (u: number) => ease.smooth(clamp01((0.965 - u) / 0.135));
    const progress = (u: number) => {
      const t = clamp01((u - start) / duration);
      return 0.72 * t + 0.28 * ease.smooth(t);
    };
    const scaleX = (u: number) => (0.82 + 0.18 * opening(u)) * close(u);
    const size = [(u: number) => (length + 1.65 * radius) * scaleX(u),
      (u: number) => 1.65 * radius * opening(u) * close(u)] as const;
    const span = length / radius;
    const green = fx.recoloured('leaves') ? 'primary' : 'good';
    for (let i = 0; i < n; i++) {
      const place = (i + 0.5) / n;
      const x = length * (2 * place - 1);
      const lean = fx.rand.range(-0.25, 0.25);
      const h = height * vigor * fx.rand.range(0.84, 1.09);
      const w = Math.min(h, length / n * 0.98);
      const age = (u: number) => clamp01((progress(u) - place) * duration / 0.11 + Math.max(0, u - full) / 0.11);
      const grow = (u: number) => (calm ? ease.smooth(age(u)) : ease.outBack(age(u))) * close(u);
      fx.shape(seedlingPair, {
        name: 'leaves', color: green, color2: fx.recoloured('leaves') ? 'secondary' : 'good', color3: 'core', glow: 0,
        pos: u => [x * scaleX(u), 0.69 * radius * close(u) + 0.9 * h * grow(u)],
        size: [u => 1.28 * w * grow(u), u => 1.28 * h * grow(u)],
        p: { spread: u => spread * (0.5 + 0.5 * ease.smooth(age(u))), lean, flip: i % 2 ? -1 : 1 },
      });
    }
    fx.shape(gardenRail, { name: 'track', size, color: 'secondary', color2: 'accent', color3: 'core',
      glow: 0, p: { span, steps: n } });
    fx.shape(gardenRail, { name: 'sap', size, color: 'primary', color2: 'secondary', color3: 'core',
      glow: 0, p: { span, steps: n, progress, inset: 1 } });
    const unfurl = (u: number) => ease.smooth(clamp01((u - full) / 0.095));
    const turn = fx.rand.range(-0.35, 0.35);
    fx.shape(harvestFlower, {
      name: 'flower', color: 'accent', color2: 'core', color3: fx.recoloured('flower') ? 'primary' : 'gold',
      pos: u => [length * (2 * progress(u) - 1) * scaleX(u), 0],
      size: u => 1.25 * bloom * vigor * opening(u) * close(u) * (0.79 + 0.21 * unfurl(u)),
      rot: u => turn + (calm ? 0 : 0.6 * unfurl(u)), glow: 0.08,
      p: { open: u => 0.28 + 0.72 * unfurl(u) },
    });
    fx.sound('sweep', { at: start * fx.duration, volume: 0.2 });
    fx.sound('sparkle', { at: full * fx.duration, volume: 0.35, pitch: 1.18 });
    fx.signal('full', full * fx.duration);
  },
});
