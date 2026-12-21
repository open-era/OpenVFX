import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { foilScratchCard, foilScratchSheet, foilScratchSymbols } from '../../shapes/foil-scratch.ts';

type Control = 'width' | 'height' | 'strokes' | 'strokeWidth' | 'wobble' | 'scrapeTime' | 'symbolSize' | 'flakes' | 'glints';

/** Total length of the play in seconds: pop-in, scrape passes, revealed shine and a quick shrink away. */
const DURATION = 1.9;

function make(fx: Fx<Control>): void {
  const { width, height, strokes, strokeWidth, wobble, scrapeTime, symbolSize, flakes, glints } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const start = 0.10;
  const reveal = start + scrapeTime;
  const exitStart = Math.min(DURATION - 0.30, reveal + 0.36);
  const exitEnd = DURATION - 0.04;
  const gleamStart = Math.min(reveal - 0.04, exitStart - 0.14);
  const tOf = (u: number): number => u * DURATION;

  const sizeAt = (u: number): number => {
    const t = tOf(u);
    const enter = 0.58 + 0.42 * ease.outCubic(clamp01(t / 0.14));
    const leave = 1 - ease.inCubic(clamp01((t - exitStart) / Math.max(0.12, exitEnd - exitStart)));
    return enter * leave;
  };
  const scaleAt = (u: number): number => {
    const pop = clamp01((tOf(u) - (reveal - 0.08)) / 0.26);
    return symbolSize * (1 + 0.10 * Math.sin(pop * Math.PI));
  };
  const gleamAt = (u: number): number => clamp01((tOf(u) - gleamStart) / 0.30);
  const haloAt = (u: number): number => clamp01((tOf(u) - (reveal - 0.06)) / 0.18);
  const progressAt = (u: number): number => clamp01((tOf(u) - start) / Math.max(0.1, scrapeTime));
  const sheenAt = (u: number): number => 0.25 + 2.1 * clamp01(tOf(u) / Math.max(0.5, reveal));
  const wx = (u: number): number => width * k * sizeAt(u);
  const hy = (u: number): number => height * k * sizeAt(u);

  // The card panel and its printed symbols lie under the foil; the holes scraped in the foil expose them.
  fx.shape(foilScratchCard, {
    name: 'card', dur: DURATION, size: [wx, hy],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { scale: scaleAt, gleam: gleamAt },
  });
  fx.shape(foilScratchSymbols, {
    name: 'symbols', dur: DURATION, size: [wx, hy],
    color: 'accent', color2: 'core', color3: 'primary',
    glow: flat ? 0 : 0.25,
    p: { scale: scaleAt, gleam: gleamAt, halo: haloAt },
  });
  fx.shape(foilScratchSheet, {
    name: 'foil', dur: DURATION, size: [wx, hy],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { progress: progressAt, strokes, width: strokeWidth, wobble, sheen: sheenAt, lip: 0.07 },
  });

  // Foil flecks scraped off the card pop upward and fall away under the game's gravity and wind.
  const flakeCount = Math.max(2, Math.round(flakes * fx.intensity));
  fx.sprites({
    name: 'flakes', sprite: 'shard', at: 0.08, count: flakeCount, emit: Math.max(0.15, scrapeTime * 0.92),
    life: [0.30, 0.55], from: { shape: 'box', w: width * 1.5, h: height * 1.35 },
    dir: Math.PI / 2, spread: 2.3, speed: [0.8, 2.0], gravity: 5.4, drag: 1.5,
    size: [0.055, 0.105], aspect: [1.5, 2.8], rot: [0, 6.2831853], spin: [-7, 7],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.72, 0.8], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.2], [0.12, 1], [1, 0.08]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.55,
  });

  // Shine glints twinkle on the foil while it is scraped, then burst around the uncovered symbols.
  const glintCount = Math.max(2, Math.round(glints * fx.intensity));
  fx.sprites({
    name: 'glints', sprite: 'flare', at: 0.06, count: Math.max(2, Math.round(glintCount * 0.6)),
    emit: Math.max(0.1, scrapeTime * 0.8), life: [0.22, 0.42],
    from: { shape: 'box', w: width * 1.5, h: height * 1.35 }, speed: 0,
    size: [0.03, 0.07], sizeOver: keys([0, 0.25], [0.2, 1], [0.68, 0.8], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.15], [0.14, 1], [1, 0]),
    color: ['core', 'accent'], glow: flat ? 0 : 0.75,
  });
  const glintLife = Math.max(0.16, Math.min(0.46, DURATION - (reveal + 0.14) - 0.06));
  fx.sprites({
    name: 'glints', sprite: 'flare', at: Math.max(0, reveal - 0.02),
    count: Math.max(2, Math.round(glintCount * 0.75)), emit: 0.14,
    life: [glintLife * 0.62, glintLife],
    from: { shape: 'ring', r: Math.max(0.5, Math.min(width * 0.72, height * 1.05)) },
    speed: [0.08, 0.55], drag: 1.2,
    size: [0.035, 0.085], sizeOver: keys([0, 0.3], [0.22, 1], [0.7, 0.85], [1, 0]),
    alphaOver: flat ? 1 : keys([0, 0.12], [0.12, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.75,
  });

  fx.sound('sweep', { at: 0.06, volume: 0.42, pitch: 1.12 });
  fx.sound('sparkle', { at: reveal, volume: 0.8, pitch: 1.06 });
  fx.sound('chime', { at: Math.min(reveal + 0.06, DURATION - 0.1), volume: 0.5, pitch: 1.1 });
  fx.signal('reveal', reveal);
}

export default defineEffect({
  id: 'reward.scratch-foil-reveal',
  title: 'Scratch-off foil symbols',
  category: 'reward',
  use: 'Play centred on a scratch card or foil sticker when the player scrapes the coating away in strokes to uncover three printed prize symbols.',
  find: {
    en: ['scratch off foil revealing symbols', 'scratch card reveal', 'lottery ticket scratch', 'scrape foil off sticker', 'foil scratch prize', 'reveal symbols under foil'],
    zh: ['刮开铝箔显出图案', '刮刮卡中奖', '刮开涂层见符号', '刮掉锡箔', '刮奖卡', '揭开贴纸符号'],
  },
  events: ['reward.big', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  extentMax: 3.4,
  kind: 'peel',
  objects: ['card', 'symbols'],
  params: {
    width: { default: 1.75, min: 1.35, max: 2.2, about: 'Half-width of the scratch card in effect units.' },
    height: { default: 1.15, min: 0.9, max: 1.45, about: 'Half-height of the scratch card in effect units.' },
    strokes: { default: 4, min: 2, max: 6, about: 'Number of zigzag scrape passes across the foil, rounded to a whole number.' },
    strokeWidth: { default: 1.25, min: 1.0, max: 1.6, about: 'Width of each scrape pass relative to one row; 1 makes neighbouring passes just meet.' },
    wobble: { default: 0.45, min: 0, max: 0.8, about: 'Waviness of the scrape paths; 0 for straight ruled passes.' },
    scrapeTime: { default: 0.95, min: 0.55, max: 1.3, about: 'Seconds the scraping strokes take to clear the foil.' },
    symbolSize: { default: 1, min: 0.75, max: 1.15, about: 'Size of the three prize symbols printed on the card.' },
    flakes: { default: 20, min: 6, max: 42, about: 'Number of foil flecks scraped off the card.' },
    glints: { default: 10, min: 3, max: 20, about: 'Number of shine glints twinkling on the foil and revealed symbols.' },
  },
  variants: {
    goldFoil: {
      about: 'Bright gold foil peeled back in five overlapping passes to uncover warm golden prize symbols.',
      colors: ['#ffd45a', '#b86414', '#fff4b0'],
      params: { strokes: 5, strokeWidth: 1.38, scrapeTime: 0.85, symbolSize: 1.06 },
    },
    silverQuick: {
      about: 'A fast, clean silver scrub: two straight passes strip the foil in a hurry.',
      colors: ['#eaf7ff', '#54708c', '#ffffff'],
      speed: 1.12,
      params: { strokes: 2, strokeWidth: 1.12, wobble: 0.12, scrapeTime: 0.6 },
    },
    tallTicket: {
      about: 'A taller prize ticket with bigger symbols, more sparkle and a slower, wider scrape.',
      speed: 0.9,
      params: { width: 1.5, height: 1.42, symbolSize: 1.12, glints: 18, flakes: 30, scrapeTime: 1.1 },
    },
  },
  build(fx) {
    make(fx);
  },
});
