import { bump, clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { confluenceNode, datastreamBand, gridChannelFloor, springSeamWell } from '../../shapes/tech-datastream-river-merge.ts';

type Params =
  | 'springGlow'
  | 'bandSpeed'
  | 'channelLength'
  | 'bandWidth'
  | 'gridScale'
  | 'nodeSize'
  | 'dataSparks';

/** 2 s period is an exact whole number of drawings in both 12 fps (24) and 15 fps (30) stepped themes. */
const PERIOD = 2;
const RELEASE = 0.55;
const ATTACK = 0.05;

function compose(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light' ? 1 : 0;
  const k = Math.sqrt(fx.intensity);

  const glowAmt = fx.p.springGlow;
  const cycles = Math.max(1, Math.min(4, Math.round(fx.p.bandSpeed)));
  const len = fx.p.channelLength * k;
  const widthScale = fx.p.bandWidth;
  const gridDens = fx.p.gridScale * 2.8;
  const nodeScale = fx.p.nodeSize;

  // Channel runs along +x from the spring seam at (0, 0) to the meeting point at (len, 0).
  const midX = len * 0.5;
  const chanW = 0.28 * widthScale * k;
  const bandH = 0.16 * widthScale * k;

  // Clean release shrink finishing well inside RELEASE (0.55 s) so flat & pixel themes end spotless.
  const closeSize = (e: number): number => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    return 1.04 * Math.max(0, 1 - ease.in(clamp01((e - 0.12) / 0.36)));
  };
  const closeAlpha = keys([0, 1], [0.46, 0]);
  const flatCutAlpha = keys([0, 1], [0.48, 1], [0.50, 0]);
  const closeBand = flat ? { size: closeSize } : { size: closeSize, alpha: closeAlpha };
  // Floor & band narrow in-place via `open` so their endpoints stay locked to the spring (0,0) and confluence (len,0).
  const closeChannel = {
    p: { open: closeSize },
    alpha: flat ? flatCutAlpha : closeAlpha,
  };

  const hot: Role = lightBg > 0.5 ? 'primary' : 'core';

  // Quad dimensions: snug around each feature with generous halo padding so quad-clipped never fires.
  const floorQuadH = Math.max(0.88 * k, chanW * 2.4 + 0.34 * k);
  const floorQuadW = midX + 0.72 * k;

  const bandQuadH = Math.max(0.54 * k, bandH * (2.6 + 0.7 * glowAmt));
  const bandQuadW = midX + 0.38 * k;

  const springQuad = (0.72 + 0.16 * glowAmt) * k;
  const nodeQuad = (0.64 + 0.14 * glowAmt) * nodeScale * k;

  // 1. Cybernetic grid floor with dark seam slit, recessed tributary channel groove, and bank chevrons.
  fx.shape(gridChannelFloor, {
    name: 'gridFloor',
    space: 'ground',
    pos: [midX, 0],
    size: [floorQuadW, floorQuadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : 0.38,
    close: closeChannel,
    p: {
      len: len / floorQuadH,
      chanW: chanW / floorQuadH,
      gridDens: gridDens * floorQuadH,
      glowAmt,
      phase: (u) => (calm ? 0 : u),
      cycles,
      open: 1,
      lightBg,
    },
  });

  // 2. Thin glowing band spreading out from the spring seam and sliding outward along the channel.
  fx.shape(datastreamBand, {
    name: 'flowBand',
    space: 'ground',
    pos: [midX, 0],
    size: [bandQuadW, bandQuadH],
    color: 'primary',
    color2: 'accent',
    color3: hot,
    alpha: 1,
    glow: flat ? 0 : 0.85,
    close: closeChannel,
    p: {
      len: len / bandQuadH,
      bandH: bandH / bandQuadH,
      phase: (u) => (calm ? 0.2 : u),
      cycles,
      glowAmt,
      open: 1,
      lightBg,
    },
  });

  // Sleek flowing core ribbon riding the channel centreline from seam to confluence.
  fx.ribbon({
    name: 'flowBand',
    space: 'ground',
    segments: 20,
    path: (s, u) => {
      const x = lerp(0.06 * k, len - 0.06 * k, s);
      const sway = calm ? 0 : Math.sin((s * 2 - u * cycles) * TAU) * bandH * 0.14;
      return [x, sway];
    },
    head: 1,
    tail: 0,
    width: Math.max(0.04 * k, bandH * 0.34),
    taper: (s) => 0.45 + 0.55 * Math.sin(s * Math.PI),
    color: [hot, 'primary', 'accent'],
    alpha: flat ? 1 : 0.9,
    glow: flat ? 0 : 0.95,
    close: { size: closeSize, alpha: flat ? flatCutAlpha : closeAlpha },
  });

  // 3. Point of cyan light welling up from the dark seam at (0, 0) with rhythmic expanding ripples.
  fx.shape(springSeamWell, {
    name: 'springWell',
    space: 'ground',
    pos: [0, 0],
    size: springQuad,
    color: 'primary',
    color2: 'accent',
    color3: hot,
    alpha: 1,
    glow: flat ? 0 : 0.92,
    close: closeBand,
    p: {
      glowAmt,
      phase: (u) => (calm ? 0.25 : u),
      cycles,
      widthScale,
      lightBg,
    },
  });

  // Brief closing seal ring at the spring seam on stop().
  if (flat) {
    fx.shape(solidRing, {
      name: 'springWell',
      space: 'ground',
      when: 'stop',
      at: 0,
      dur: 0.26,
      pos: [0, 0],
      size: springQuad * 0.92,
      color: 'primary',
      color2: 'accent',
      glow: 0,
      p: { radius: (u) => lerp(0.62, 0.14, ease.in(u)), width: (u) => lerp(0.14, 0, u) },
    });
  } else {
    fx.shape(ring, {
      name: 'springWell',
      space: 'ground',
      when: 'stop',
      at: 0,
      dur: 0.28,
      pos: [0, 0],
      size: springQuad * 0.96,
      color: 'primary',
      color2: hot,
      alpha: keys([0, 0.9], [0.55, 0.7], [1, 0]),
      glow: 0.9,
      p: { radius: (u) => lerp(0.65, 0.12, ease.inCubic(u)), width: (u) => lerp(0.11, 0.02, u), bloom: 0.8 },
    });
  }

  // 4. Swirling confluence meeting node at the far end of the channel (len, 0).
  fx.shape(confluenceNode, {
    name: 'confluenceGlow',
    space: 'ground',
    pos: [len, 0],
    size: nodeQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: flat ? 0 : 0.85,
    close: closeBand,
    p: {
      glowAmt,
      phase: (u) => (calm ? 0.1 : u),
      cycles,
      spin: calm ? 0 : 1,
      lightBg,
    },
  });

  // 5. Buoyant data sparks welling up from the seam and skimming outward along the channel (real negative gravity).
  // Max life 1.0 divides PERIOD (2.0) cleanly so the continuous stream loops seamlessly.
  const sparkRate = fx.p.dataSparks * fx.intensity * (calm ? 0.45 : 1);
  if (sparkRate > 0) {
    const sparkSize = pixel ? [0.068 * k, 0.10 * k] as const : [0.055 * k, 0.095 * k] as const;

    fx.sprites({
      name: 'dataMotes',
      sprite: 'spark',
      rate: sparkRate,
      life: [0.5, 1],
      from: { shape: 'line', from: [0, 0], to: [len * 0.92, 0] },
      dir: 0.35,
      spread: calm ? 0.35 : 0.72,
      speed: calm ? [0.35 * k, 0.75 * k] : [0.55 * k, 1.25 * k],
      gravity: -1.7,
      drag: 1.5,
      size: sparkSize,
      aspect: pixel ? 1 : [1.4, 2.5],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.74, 0.55], [0.741, 0]) : bump(0.28),
      color: [hot, 'accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.38),
      glow: flat ? 0.1 : 0.95,
      close: { size: keys([0, 1], [0.30, 0]) },
    });

    // Brief upward pop of residual sparks when stopped.
    fx.sprites({
      name: 'dataMotes',
      when: 'stop',
      at: 0,
      count: Math.max(4, Math.round(fx.p.dataSparks * 0.35 * fx.intensity)),
      sprite: 'mote',
      life: [0.16, 0.28],
      from: { shape: 'line', from: [0, 0], to: [len * 0.9, 0] },
      dir: Math.PI / 2,
      spread: 0.9,
      speed: [0.5 * k, 1.2 * k],
      gravity: -1.8,
      drag: 2.2,
      size: sparkSize,
      sizeOver: flat ? keys([0, 0.5], [0.25, 1], [0.72, 0.5], [0.721, 0]) : bump(0.25),
      color: [hot, 'accent', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.4),
      glow: flat ? 0.1 : 0.9,
    });
  }

  // Host light pulsing at the spring and confluence.
  fx.light({
    name: 'confluenceGlow',
    pos: [midX, 0],
    color: 'primary',
    intensity: (u) => (0.7 + 0.55 * glowAmt) * (0.86 + 0.14 * Math.cos(u * cycles * TAU)),
    radius: len * 1.15,
    close: { alpha: closeAlpha },
  });

  // Subtle flowing data hum while sustained and clean seal tone on stop.
  fx.sound('portal', { loop: true, volume: 0.24, pitch: 1.0 + 0.1 * cycles });
  fx.sound('sweep', { when: 'stop', at: 0, volume: 0.38, pitch: 0.92 });
}

export default defineEffect({
  id: 'tech.datastream-river-merge',
  title: 'Datastream river merge',
  category: 'tech',
  kind: 'pathpulse',
  objects: ['gridFloor'],
  use: 'A glowing point of light wells up from a dark floor seam and slides outward along a recessed grid channel toward a swirling confluence node. Play for cybernetic conduits, data transfers or power-routing floor channels.',
  find: {
    en: ['datastream', 'river merge', 'cyber floor', 'glow seam', 'data channel', 'circuit conduit', 'tributary stream', 'grid flow'],
    zh: ['数据流', '河道汇流', '赛博网格', '发光缝隙', '数据通道', '汇流节点'],
  },
  events: ['charge.gather', 'portal.open'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [1.1, 0],
  extent: 2.35,
  extentMax: 4.1,
  elemental: true,
  source: 'datastream-river-merge/tributary-spring-glow-seam',
  params: {
    springGlow: { default: 1, min: 0.25, max: 2.2, about: 'Brightness and reach of the cyan light welling up from the dark floor seam.' },
    bandSpeed: { default: 2, min: 1, max: 4, about: 'How many glowing data bands slide down the channel each 2 s cycle; rounded to a whole number for seamless loops.' },
    channelLength: { default: 2.2, min: 1.45, max: 3, about: 'Length of the recessed floor channel from the spring seam to the meeting point, in units.' },
    bandWidth: { default: 1, min: 0.45, max: 2, about: 'Thickness of the sliding data band and channel groove; 2 makes a wide river conduit.' },
    gridScale: { default: 1, min: 0.5, max: 2, about: 'Density of the floor grid lines etched around the seam and channel.' },
    nodeSize: { default: 1, min: 0.5, max: 1.8, about: 'Size of the swirling confluence meeting node at the far end of the channel.' },
    dataSparks: { default: 16, min: 0, max: 36, about: 'Buoyant data sparks welling up along the channel per second; 0 for none.' },
  },
  variants: {
    amberConduit: {
      about: 'A warm amber-gold tributary feed flowing swiftly across a dark bronze circuit floor.',
      colors: ['#ffb627', '#8c3b14', '#fff08a'],
      params: { bandSpeed: 3, bandWidth: 1.3, springGlow: 1.5, dataSparks: 24 },
    },
    violetSurge: {
      about: 'A high-energy violet-magenta surge with a wide conduit, large confluence node and dense sparks.',
      colors: ['#d946ef', '#4c1d95', '#67e8f9'],
      params: { bandSpeed: 4, bandWidth: 1.75, nodeSize: 1.5, springGlow: 1.8, dataSparks: 32 },
    },
    quietTrickle: {
      about: 'A slow hairline mint-cyan trickle along a short channel with no floating sparks.',
      scale: 0.85,
      colors: ['#34d399', '#0f766e', '#a7f3d0'],
      params: { bandSpeed: 1, bandWidth: 0.55, channelLength: 1.45, dataSparks: 0 },
      parts: { dataMotes: { off: true } },
    },
    wideEstuary: {
      about: 'A long broad ice-blue river conduit with fine etched floor grid and lush welling glow.',
      colors: ['#38bdf8', '#1e3a8a', '#f0abfc'],
      params: { channelLength: 2.8, bandWidth: 1.65, gridScale: 1.7, nodeSize: 1.4, springGlow: 1.6 },
    },
  },
  build(fx) {
    compose(fx, false);
  },
  reduced(fx) {
    compose(fx, true);
  },
});
