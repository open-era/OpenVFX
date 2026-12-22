import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { wallKickWave, wallScuff } from '../../shapes/wall-jump.ts';

type Params = 'dust' | 'scuffLength' | 'scuffGap' | 'wallSpread' | 'kickReach' | 'grit' | 'specks' | 'waveSize';

const DURATION = 0.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Both normal and reduced-motion versions share one builder so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const dustCount = fx.p.dust * fx.intensity;
  const gritCount = fx.p.grit * fx.intensity;
  const speckCount = fx.p.specks * fx.intensity;
  const spread = fx.p.wallSpread * (calm ? 0.6 : 1);
  const reach = fx.p.kickReach * (calm ? 0.65 : 1);
  const scuffLen = fx.p.scuffLength;
  const scuffGap = fx.p.scuffGap;
  const waveSize = fx.p.waveSize;

  // In flat themes (toon/pixel), particles and shapes leave by shrinking/thinning rather than fading alpha,
  // so no grey ghosts or pixel checkerboards appear.
  const dustSizeOver = pix
    ? keys([0, 0.55], [0.16, 1], [0.62, 0.72], [1, 0])
    : keys([0, 0.4], [0.16, 1], [0.65, 0.78], [1, 0]);
  const dustAlphaOver = flat ? undefined : fade(0.05, 0.42);
  const chipSizeOver = pix
    ? keys([0, 0.75], [0.15, 1], [0.68, 0.72], [1, 0])
    : keys([0, 0.55], [0.15, 1], [0.7, 0.72], [1, 0]);
  const chipAlphaOver = flat ? undefined : fade(0.04, 0.35);

  // ---- 1. Two thin scuff marks on the vertical wall (-x side), scraping in fast and gone by 0.4 s.
  const scuffQuadW = Math.max(0.28, scuffGap * 1.45 + 0.16) * k;
  const scuffQuadH = (scuffLen * 0.78 + 0.12) * k;
  const scuffGapUv = Math.min(0.62, (scuffGap * k) / scuffQuadW);
  const scuffBaseW = flat ? 0.115 : 0.082;
  fx.shape(wallScuff, {
    name: 'scuffs',
    at: 0,
    dur: 0.4,
    pos: [0.02, 0, -0.05 * k],
    facing: 'upright',
    size: [scuffQuadW, scuffQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.55,
    alpha: flat ? 1 : keys([0, 0.95], [0.52, 0.9], [1, 0]),
    p: {
      len: flat ? keys([0, 0.78], [0.6, 0.78], [1, 0]) : 0.78,
      width: keys([0, scuffBaseW * 0.92], [0.15, scuffBaseW], [0.58, scuffBaseW * 0.85], [1, 0]),
      gap: scuffGapUv,
      draw: calm ? 1 : keys([0, 0.38], [0.15, 1], [1, 1]),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- 2. Soft kick-contact glow right on the wall (soft themes only).
  if (soft && waveSize > 0.05) {
    fx.shape(glow, {
      name: 'kickWave',
      at: 0,
      dur: 0.14,
      pos: [0.1 * waveSize, 0, 0],
      facing: 'camera',
      size: [0.36 * waveSize * k, 0.62 * waveSize * k],
      color: 'primary',
      color2: 'accent',
      glow: 0.9,
      alpha: fall(0.1, ease.out),
      p: { radius: 0.88, power: 2.1 },
    });
  }

  // ---- 3. Vertical rebound crescent arc pressed against the -x wall plane, expanding into +x.
  if (waveSize > 0.05) {
    const waveQuad = waveSize * k * (0.95 + 0.25 * reach);
    const waveBow = Math.min(0.95, 0.58 + 0.24 * reach);
    fx.shape(wallKickWave, {
      name: 'kickWave',
      at: 0.01,
      dur: calm ? 0.28 : 0.22,
      pos: [0.52 * waveQuad, 0, 0.04 * k],
      facing: 'upright',
      size: waveQuad,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat ? 0 : 0.85,
      alpha: flat ? 1 : keys([0, 0.98], [0.45, 0.88], [1, 0]),
      p: {
        radius: calm ? ramp(0.26, 0.68, ease.outCubic) : ramp(0.18, 0.76, ease.outCubic),
        width: keys([0, 0.22], [0.2, 0.17], [1, 0]),
        bow: waveBow,
        bloom: soft ? 1 : 0,
      },
    });
  }

  // ---- 4. Vertical wall-fan dust plumes: two overlapping opposing fans spreading up (+y) and down (-y) along the wall.
  const halfDust = dustCount * 0.5;
  fx.sprites({
    name: 'wallDust',
    at: 0.01,
    sprite: 'puff',
    count: halfDust,
    emit: 0.06,
    life: [0.22, 0.46],
    from: { shape: 'line', from: [0.04, -0.08], to: [0.09, 0.24] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * spread * p.u,
    dir: UP - 0.24,
    spread: 0.74,
    speed: [0.75 * spread, 4.4 * spread],
    drag: 3.8,
    gravity: 2.0,
    size: [0.095, 0.215],
    sizeOver: dustSizeOver,
    alphaOver: dustAlphaOver,
    rot: [0, 6.28],
    spin: calm ? [-0.6, 0.6] : [-2.4, 2.4],
    color: ['primary', 'primary', 'secondary'],
    glow: flat ? 0 : 0.4,
  });

  fx.sprites({
    name: 'wallDust',
    at: 0.01,
    sprite: 'puff',
    count: halfDust,
    emit: 0.06,
    life: [0.22, 0.46],
    from: { shape: 'line', from: [0.04, 0.08], to: [0.09, -0.24] },
    depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * spread * p.u,
    dir: DOWN + 0.28,
    spread: 0.76,
    speed: [0.7 * spread, 4.1 * spread],
    drag: 3.8,
    gravity: 2.6,
    size: [0.095, 0.215],
    sizeOver: dustSizeOver,
    alphaOver: dustAlphaOver,
    rot: [0, 6.28],
    spin: calm ? [-0.6, 0.6] : [-2.4, 2.4],
    color: ['secondary', 'primary', 'secondary'],
    glow: flat ? 0 : 0.4,
  });

  // ---- 5. Wall grit and chipped debris spraying along the wall and arcing down under real gravity.
  if (gritCount >= 1) {
    fx.sprites({
      name: 'grit',
      at: 0.01,
      sprite: 'shard',
      count: gritCount * 0.55,
      emit: 0.04,
      life: [0.24, 0.48],
      from: { shape: 'line', from: [0.04, -0.16], to: [0.08, 0.2] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * spread * p.u,
      dir: UP - 0.4,
      spread: 0.74,
      speed: [1.8 * spread, 4.6 * spread],
      drag: 3.4,
      gravity: 7.5,
      size: [0.055, 0.095],
      aspect: [1.1, 1.75],
      sizeOver: chipSizeOver,
      alphaOver: chipAlphaOver,
      rot: [0, 6.28],
      spin: calm ? [-1.5, 1.5] : [-8, 8],
      color: ['secondary', 'secondary', 'primary'],
      glow: flat ? 0 : 0.45,
    });

    fx.sprites({
      name: 'grit',
      at: 0.02,
      sprite: 'shard',
      count: gritCount * 0.45,
      emit: 0.04,
      life: [0.22, 0.45],
      from: { shape: 'line', from: [0.04, -0.2], to: [0.08, 0.1] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * spread * p.u,
      dir: DOWN + 0.46,
      spread: 0.66,
      speed: [1.4 * spread, 3.4 * spread],
      drag: 3.6,
      gravity: 7.5,
      size: [0.055, 0.09],
      aspect: [1.1, 1.65],
      sizeOver: chipSizeOver,
      alphaOver: chipAlphaOver,
      rot: [0, 6.28],
      spin: calm ? [-1.5, 1.5] : [-7, 7],
      color: ['secondary', 'accent'],
      glow: flat ? 0 : 0.5,
    });
  }

  // ---- 6. Follow-through specks thrown outward along +x after the jumper (carries the accent colour).
  if (speckCount >= 1) {
    fx.sprites({
      name: 'kickSpecks',
      at: 0.015,
      sprite: 'spark',
      count: speckCount * 0.65,
      emit: 0.04,
      life: [0.2, 0.4],
      from: { shape: 'line', from: [0.06, -0.14], to: [0.1, 0.16] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * reach * p.u,
      dir: 0.22,
      spread: 0.62,
      speed: [3.2 * reach, 6.2 * reach],
      drag: 4.1,
      gravity: 5.5,
      size: [0.058, 0.088],
      aspect: calm ? [1.5, 2.4] : [2.3, 4.1],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.72], [0.15, 1], [0.68, 0.74], [1, 0]) : keys([0, 0.6], [0.15, 1], [0.7, 0.65], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.35),
      color: 'accent',
      glow: flat ? 0 : 0.9,
    });

    fx.sprites({
      name: 'kickSpecks',
      at: 0.025,
      sprite: 'mote',
      count: Math.max(2, speckCount * 0.35),
      emit: 0.05,
      life: [0.24, 0.44],
      from: { shape: 'line', from: [0.08, -0.16], to: [0.12, 0.18] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.2 * reach * p.u,
      dir: 0.16,
      spread: 0.76,
      speed: [2.2 * reach, 4.5 * reach],
      drag: 3.9,
      gravity: 6.0,
      size: [0.062, 0.098],
      sizeOver: chipSizeOver,
      alphaOver: chipAlphaOver,
      color: ['accent', 'accent', 'core'],
      glow: flat ? 0 : 0.85,
    });
  }

  // ---- 7. Subtle wall-kick light, camera feel and crisp kick-off sound.
  fx.light({
    name: 'light',
    dur: 0.2,
    pos: [0.12, 0],
    color: 'primary',
    intensity: ramp(0.95, 0, ease.out),
    radius: 2.2 * k,
  });

  if (!calm) {
    fx.feel({ shake: 0.12, zoom: 0.012 });
  }
  fx.sound('pop', { at: 0, volume: 0.45, pitch: 1.15 });
  fx.sound('whoosh', { at: 0.02, volume: 0.55, pitch: 1.25 });
}

export default defineEffect({
  id: 'jump.wall-jump',
  title: 'Wall jump',
  category: 'jump',
  use: 'A character kicks off a vertical wall on the -x side: place it at the foot contact point on the wall, with +x pointing away into the jump.',
  find: {
    en: ['wall jump', 'wall kick', 'wall bounce', 'parkour kick', 'vertical dust', 'wall scuff', 'kick off'],
    zh: ['蹬墙跳', '墙跳', '踏墙', '飞檐走壁', '蹬墙尘土', '墙面擦痕'],
  },
  events: ['jump'],
  timing: 'once',
  duration: DURATION,
  extent: 1.38,
  center: [0.32, 0],
  extentMax: 2.55,
  elemental: true,
  params: {
    dust: { default: 14, min: 4, max: 32, about: 'Number of dust puffs spraying up and down along the vertical wall.' },
    scuffLength: { default: 0.95, min: 0.35, max: 1.75, about: 'Height of the two thin scuff marks on the wall in units.' },
    scuffGap: { default: 0.16, min: 0.06, max: 0.34, about: 'Horizontal spacing between the two wall scuff marks in units.' },
    wallSpread: { default: 1, min: 0.5, max: 1.7, about: 'How far the dust and grit fan sprays up and down along the wall.' },
    kickReach: { default: 1, min: 0.5, max: 1.7, about: 'How far the follow-through specks and rebound arc launch along +x after the jumper.' },
    grit: { default: 10, min: 0, max: 26, about: 'Number of chipped grit pieces kicked off the wall under gravity; 0 for none.' },
    specks: { default: 8, min: 0, max: 20, about: 'Number of fast specks thrown along +x after the jumper; 0 for none.' },
    waveSize: { default: 0.95, min: 0, max: 1.5, about: 'Size of the vertical rebound arc pressed against the wall in units; 0 for none.' },
  },
  variants: {
    masonry: {
      about: 'A gritty stone-wall kick: warm sandstone dust fanning thick along the wall with long scuffs and no rebound arc.',
      colors: ['#c9a476', '#6b533b', '#f2cf8d'],
      params: { dust: 28, grit: 20, scuffLength: 1.45, waveSize: 0, specks: 5 },
    },
    cyber: {
      about: 'A neon parkour kick: electric cyan and magenta rebound arc with long follow-through streaks and light dust.',
      colors: ['#00e5ff', '#7b2fff', '#ff2d95'],
      params: { dust: 6, grit: 0, specks: 18, kickReach: 1.5, waveSize: 1.35 },
    },
    heavy: {
      about: 'A heavy boot kick: dense wall fan, big grit shower, wide twin scuffs and stronger camera punch.',
      scale: 1.15,
      shake: 2,
      params: { dust: 24, grit: 24, scuffLength: 1.5, scuffGap: 0.28, wallSpread: 1.4, waveSize: 1.25 },
    },
    nimble: {
      about: 'A quick agile tap off the wall: compact, brisk dust puff, short scuffs and a tight handful of specks.',
      scale: 0.72,
      speed: 1.25,
      params: { dust: 8, grit: 4, specks: 5, scuffLength: 0.55, waveSize: 0.65 },
    },
    frost: {
      about: 'An icy wall kick: crisp blue-white shards and bright specks snapping off a slick wall with faint scuffs.',
      colors: ['#38b6ff', '#1b5ec7', '#b8f4ff'],
      shapes: { puff: 'diamond', spark: 'star' },
      params: { dust: 10, grit: 18, specks: 14, scuffLength: 0.65, wallSpread: 1.25 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
