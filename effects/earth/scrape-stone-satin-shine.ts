import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { scrapeLane, scrapeStone } from '../../shapes/stone-scrape.ts';

type Control = 'length' | 'width' | 'scrape' | 'softness' | 'shine' | 'grain' | 'grit' | 'toss';

const D = 2.4;
const T0 = 0.03;

function dragging(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, width, scrape, softness, shine, grain, grit, toss } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 9);
    const spanX = length * k;
    const laneY = width * k;
    const quadH = laneY / 0.78;
    const quad = [spanX, quadH] as const;
    const t1 = T0 + scrape;
    // The scraper front runs from the tail of the track to its end, then holds.
    const front = (u: number) => -0.86 + 1.70 * ease.smooth(clamp01((u - T0) / scrape));
    // A soft satin reflection travels across the fresh polish just behind the scraper.
    const sweep = (u: number) => calm
      ? -0.45 + 0.95 * ease.smooth(clamp01(u))
      : -1.15 + 2.30 * ease.inOut(clamp01((u - 0.10) / 0.70));
    const laneAlpha = keys([0, 1], [0.84, 1], [0.97, 0], [1, 0]);
    const face = { front, softness, shine, grain, sweep, phase };

    // 1. The fresh satin lane itself, chipped at its edges and revealed behind the scraper.
    fx.shape(scrapeLane, {
      name: 'lane', space: 'ground', dur: D, size: quad, alpha: laneAlpha, glow: 0.06,
      color: 'primary', color2: 'secondary', color3: 'accent', p: { ...face, layer: 0 },
    });
    // 2. The soft polished reflection sliding over the lane, and its bright core line.
    fx.shape(scrapeLane, {
      name: 'sheen', space: 'ground', dur: D, size: quad, alpha: laneAlpha, glow: 0.16,
      color: 'core', color2: 'accent', color3: 'primary', p: { ...face, layer: 1 },
    });
    // 3. Fine scrape striations in the fresh polish, strongest just behind the stone.
    fx.shape(scrapeLane, {
      name: 'grooves', space: 'ground', dur: D, size: quad, alpha: laneAlpha, glow: 0.12,
      color: 'core', color2: 'accent', color3: 'primary', p: { ...face, layer: 2 },
    });

    // 4. The stone tool dragging along the front. It rides the front itself, never the particles.
    const stoneHalfX = laneY * 1.1;
    const stoneHalfY = laneY * 1.3;
    const stonePos = (u: number): [number, number] => [front(u) * spanX + laneY * 0.02, 0];
    const stoneAlpha = keys([0, 0], [0.02, 0], [0.05, 1], [t1 + 0.01, 1], [t1 + 0.12, 0], [1, 0]);
    fx.shape(scrapeStone, {
      name: 'stone', space: 'ground', dur: D, pos: stonePos, alpha: stoneAlpha,
      size: [(u: number) => stoneHalfX * (1 - 0.18 * ease.smooth(clamp01((u - t1) / 0.12))), stoneHalfY] as const,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { wear: 0.35 + 0.55 * fx.rand.next() },
    });

    // 5. Dust rolled out of the chipped edges and little stone chips kicked back along the drag.
    const bursts = 6;
    for (let i = 0; i < bursts; i += 1) {
      const ub = T0 + scrape * ((i + 0.5) / bursts);
      const side = i % 2 === 0 ? 1 : -1;
      const at = ub * D;
      const x0 = front(ub) * spanX;
      const y0 = side * laneY * 0.68;
      const from = { shape: 'disc' as const, at: [x0, y0] as [number, number], r: laneY * 0.18 };
      fx.sprites({
        name: 'dust', space: 'ground', at, sprite: 'puff',
        count: Math.max(1, Math.round((grit * 0.58 * fx.intensity) / bursts)),
        from, life: [0.36, 0.70], dir: side * 1.26, spread: 0.9,
        speed: calm ? [laneY * 0.16, laneY * 0.48] : [laneY * toss * 0.70, laneY * toss * 1.70],
        gravity: laneY * 0.72, drag: 2.6,
        size: [laneY * 0.20, laneY * 0.42],
        sizeOver: (u: number) => (0.55 + 0.72 * ease.outCubic(u)) * (1 - ease.smooth(clamp01((u - 0.38) / 0.62))),
        color: ['accent', 'primary', 'secondary'], glow: 0.05,
      });
      fx.sprites({
        name: 'chips', space: 'ground', at, sprite: 'shard',
        count: Math.max(1, Math.round((grit * 0.42 * fx.intensity) / bursts)),
        from, life: [0.26, 0.50], dir: side * 1.10, spread: 1.05,
        speed: calm ? [laneY * 0.40, laneY * 0.95] : [laneY * toss * 1.70, laneY * toss * 3.60],
        gravity: laneY * 3.6, drag: 1.8, rot: [0, 6.28], spin: [-12, 12],
        size: [0.06 * k, 0.13 * k], aspect: [1.4, 2.6], sizeOver: fall(0.38, ease.out),
        color: ['accent', 'primary', 'secondary'], glow: 0.07,
      });
    }

    fx.sound('whoosh', { at: T0 * D, volume: 0.38, pitch: 0.72 });
    fx.sound('sparkle', { at: 0.62 * D, volume: 0.12, pitch: 0.95 });
  };
}

export default defineEffect({
  id: 'earth.scrape-stone-satin-shine',
  title: 'Scraping stone leaves satin shine',
  category: 'earth',
  use: 'Place at the left end of a dusty stone floor as a heavy stone drags toward +x and leaves a softly polished satin lane with a rolling shine behind it.',
  find: {
    en: ['scraping stone leaves satin shine', 'stone scrape polish', 'stone slab drags satin sheen', 'polished lane behind a scrape', 'buffing stone across floor'],
    zh: ['石头刮擦留下缎面光泽', '石块拖过地面抛光', '刮出光滑反光痕迹', '打磨石板留下光泽', '石头刮过留下柔亮反光'],
  },
  events: ['dash', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 2.6,
  extentMax: 3.4,
  kind: 'sweep',
  objects: ['stone'],
  params: {
    length: { default: 2.15, min: 1.5, max: 2.8, about: 'Half-length of the track the stone scrapes; a longer track leaves a longer lane.' },
    width: { default: 0.66, min: 0.45, max: 0.85, about: 'Half-breadth of the polished satin lane in effect units.' },
    scrape: { default: 0.52, min: 0.36, max: 0.70, about: 'Fraction of the play the stone spends dragging across the floor.' },
    softness: { default: 0.5, min: 0.22, max: 0.85, about: 'Breadth of the soft satin reflection bands; higher spreads the sheen wider.' },
    shine: { default: 0.75, min: 0.35, max: 1, about: 'Strength of the polished reflection and its bright sheen.' },
    grain: { default: 16, min: 9, max: 26, about: 'Number of fine scrape striations across the lane and roughness of its chipped edges.' },
    grit: { default: 44, min: 12, max: 72, about: 'How many dust puffs and stone chips the stone kicks out along the drag.' },
    toss: { default: 1, min: 0.5, max: 1.7, about: 'How fast and far dust and chips are thrown sideways from the drag.' },
  },
  variants: {
    wetPolish: {
      about: 'A cool glassy wash leaves a broad blue-white satin reflection behind a slow drag.',
      colors: ['#9fd8ff', '#3c6fa8', '#eaf9ff', '#ffffff'], speed: 0.9,
      params: { length: 2.3, width: 0.78, scrape: 0.62, softness: 0.78, shine: 1, grit: 20, toss: 0.8 },
    },
    basaltScrape: {
      about: 'A rough grey basalt drags a narrow heavy track through dense grit with only a faint sheen.',
      colors: ['#8d97a6', '#3f4756', '#c9d3df', '#e8eef5'],
      params: { length: 1.75, width: 0.5, scrape: 0.48, softness: 0.28, shine: 0.42, grain: 26, grit: 66, toss: 1.45 },
    },
    quickBuff: {
      about: 'A brisk short pass buffs a narrow lane to a brilliant hard highlight with a few chips.',
      colors: ['#ffb84d', '#a8561f', '#fff2c4', '#ffffff'], speed: 1.15,
      params: { length: 1.7, width: 0.52, scrape: 0.36, softness: 0.32, shine: 1, grit: 18, toss: 0.85 },
    },
    wideSlab: {
      about: 'A broad slow slab polishes a long wide lane with a gentle rolling gleam.',
      colors: ['#c7f6e8', '#3d8f7c', '#f4fff9', '#ffffff'], speed: 0.85,
      params: { length: 2.65, width: 0.85, scrape: 0.68, softness: 0.72, shine: 0.9, grit: 44, toss: 1.1 },
    },
  },
  build: dragging(false),
  reduced: dragging(true),
});
