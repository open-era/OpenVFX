import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { cowrieHeap, hessianTear, pearlGlint } from '../../shapes/pickup-cowrie-shell-shower.ts';

type Params =
  | 'pourRate'
  | 'shellCount'
  | 'glossShine'
  | 'heapSize'
  | 'dropHeight'
  | 'bounce'
  | 'clatterReach'
  | 'sackWidth';

// 1.55 s total: torn hessian seam, streaming cowries, clattering bounces, settling glossy mound and pale lamplight glints.
const DURATION = 1.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
const RING_ROOM = 1.16;

/** Shared builder for standard and reduced-motion (`calm`) modes so both stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const pour = fx.p.pourRate;
  const shells = fx.p.shellCount;
  const gloss = fx.p.glossShine;
  const heapS = fx.p.heapSize * (0.86 + 0.14 * k);
  const dropH = fx.p.dropHeight;
  const bounce = fx.p.bounce;
  const clatterR = fx.p.clatterReach * (0.86 + 0.14 * k);
  const sackW = fx.p.sackWidth * (0.88 + 0.12 * k);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const boardY = -dropH * 0.46;
  // Keep clean vertical pour clearance between the torn sack seam and the crown of large cowrie mounds.
  const sackY = Math.max(dropH * 0.54, boardY + 0.62 * heapS + 0.38 * sackW);
  const pourWindow = Math.min(0.62, Math.max(0.24, 0.46 / pour));

  // ---- 1. Ground board clatter rings (`clatter`, space: 'ground'): pulse on the boards right as shells land and bounce.
  const clatterTimes = [0.22, 0.4];
  for (let c = 0; c < clatterTimes.length; c += 1) {
    const start = clatterTimes[c] ?? 0.16;
    const scale = c === 0 ? 1 : 0.72;
    const dur = calm ? 0.34 : 0.4;
    if (flat) {
      fx.shape(solidRing, {
        name: 'clatter',
        at: start,
        dur,
        space: 'ground',
        pos: [0, boardY - 0.04],
        size: clatterR * scale,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: calm ? ramp(0.45, 0.76, ease.out) : ramp(0.18, 0.92, ease.outCubic),
          width: ramp(0.13 * Math.sqrt(chunk) * scale, 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'clatter',
        at: start,
        dur,
        space: 'ground',
        pos: [0, boardY - 0.04],
        size: clatterR * scale * RING_ROOM,
        color: 'accent',
        color2: 'core',
        alpha: keys([0, 0.3], [0.18, 0.85 * scale], [1, 0]),
        glow: 0.85 * scale,
        p: {
          radius: (u) => (calm ? 0.45 + 0.31 * ease.out(u) : 0.18 + 0.74 * ease.outCubic(u)) / RING_ROOM,
          width: ramp((0.125 * scale) / RING_ROOM, 0.022 / RING_ROOM, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 2. Loose settled heap of glossy cowrie shells on the boards (`heap`): mounds up right as shells land.
  const heapDur = flat ? 1.1 : 1.2;
  fx.shape(cowrieHeap, {
    name: 'heap',
    at: 0.21,
    dur: heapDur,
    pos: [0, boardY + 0.34 * heapS],
    size: [heapS * 0.96, heapS * 0.74],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.25], [0.14, 1], [0.78, 0.95], [1, 0]),
    glow: 0.52 * Math.min(1.3, gloss),
    p: {
      fill: (u) => {
        const rise = u < 0.36 ? 0.25 + 0.75 * ease.outCubic(u / 0.36) : u > 0.84 ? 1 - ease.in((u - 0.84) / 0.16) : 1;
        return flat && rise < 0.32 ? 0 : rise;
      },
      gloss,
      shimmer: calm ? 0.25 : ramp(0, 1.5),
      bloom: 0.85 * Math.min(1.4, gloss),
    },
  });
  fx.light({
    name: 'heap',
    at: 0.16,
    dur: 1.2,
    pos: [0, boardY + 0.2],
    color: 'primary',
    intensity: keys([0, 0.4], [0.25, 0.95 * Math.min(1.4, gloss)], [0.78, 0.65], [1, 0]),
    radius: heapS * 2.6,
  });

  // ---- 3. Torn hessian trade sack seam (`sack`): splits at the top, pours out shells, and retracts cleanly.
  const sackDur = flat ? Math.min(0.92, pourWindow + 0.34) : Math.min(1.02, pourWindow + 0.42);
  fx.shape(hessianTear, {
    name: 'sack',
    dur: sackDur,
    pos: [0, sackY],
    size: [sackW, sackW * 0.82],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.72], [0.1, 1], [0.76, 0.9], [1, 0]),
    glow: 0.42,
    p: {
      rip: keys([0, 0.2], [0.16, 1], [0.85, 1], [1, 0.6]),
      open: (u) => {
        const s = u < 0.1 ? 0.72 + 0.28 * ease.out(u / 0.1) : u > 0.8 ? 1 - ease.in((u - 0.8) / 0.2) : 1;
        return flat && s < 0.34 ? 0 : s;
      },
      bloom: 0.75,
    },
  });

  // ---- 4. Pouring stream and clattering bouncing cowrie shells (`shells`): real gravity & bounce off the market boards.
  if (shells >= 1) {
    const pourN = Math.max(2, Math.round(shells * 0.58 * fx.intensity));
    const bounceN = Math.max(2, Math.round(shells * 0.42 * fx.intensity));
    const pixSize = keys([0, 0.65], [0.12, 1], [0.76, 0.88], [1, 0]);

    // Streaming oval cowrie shells pouring downward from the split hessian seam under real gravity.
    fx.sprites({
      name: 'shells',
      at: 0.04,
      sprite: 'disc',
      count: pourN,
      emit: pourWindow,
      life: [0.36, 0.56],
      from: { shape: 'line', from: [-sackW * 0.34, sackY - 0.18 * sackW], to: [sackW * 0.34, sackY - 0.18 * sackW] },
      dir: DOWN,
      spread: calm ? 0.32 : 0.55,
      speed: calm ? [0.7 * pour, 1.3 * pour] : [1.1 * pour, 2.3 * pour],
      gravity: 7.8,
      drag: 0.6,
      size: [0.068, 0.105],
      aspect: [1.35, 1.65],
      rot: 'velocity',
      sizeOver: pix ? pixSize : keys([0, 0.72], [0.1, 1], [0.82, 0.95], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'primary', 'accent'],
      glow: 0.58 * Math.min(1.3, gloss),
    });

    // Clattering shells bouncing and skittering off the boards under strong real gravity.
    fx.sprites({
      name: 'shells',
      at: 0.16,
      sprite: 'disc',
      count: bounceN,
      emit: pourWindow * 0.95,
      life: [0.34, 0.56],
      from: { shape: 'line', from: [-heapS * 0.42, boardY + 0.08], to: [heapS * 0.42, boardY + 0.08] },
      dir: UP,
      spread: calm ? 1.2 : 2.1,
      speed: calm ? [0.8 * bounce, 1.5 * bounce] : [1.6 * bounce, 3.3 * bounce],
      gravity: 8.5,
      drag: 1.5,
      size: [0.062, 0.098],
      aspect: [1.3, 1.6],
      rot: [0, 6.28],
      spin: calm ? [-2, 2] : [-10, 10],
      sizeOver: pix ? pixSize : keys([0, 0.85], [0.12, 1], [0.78, 0.9], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.04, 0.3),
      color: ['primary', 'accent', 'secondary'],
      glow: 0.52 * Math.min(1.3, gloss),
    });
  }

  // ---- 5. Pale lamplight pearl glints (`glints`): crisp star twinkles catching the lamplight across the settled cowrie mound.
  const glintSpecs: readonly (readonly [number, number, number, number])[] = [
    [-0.36 * heapS, boardY + 0.26 * heapS, 0.42, 0.44],
    [0.02 * heapS, boardY + 0.48 * heapS, 0.66, 0.46],
    [0.38 * heapS, boardY + 0.25 * heapS, 0.9, 0.44],
  ];
  const glintBase = (0.24 + 0.22 * gloss) * Math.sqrt(chunk) * (0.88 + 0.12 * k);
  for (let g = 0; g < glintSpecs.length; g += 1) {
    const spec = glintSpecs[g];
    if (spec) {
      const [gx, gy, gAt, gDur] = spec;
      fx.shape(pearlGlint, {
        name: 'glints',
        at: gAt,
        dur: gDur,
        pos: [gx, gy],
        size: (u) => {
          const env = u < 0.32 ? ease.outCubic(u / 0.32) : 1 - ease.in((u - 0.32) / 0.68);
          return flat && env < 0.3 ? 0 : glintBase * env;
        },
        rot: calm ? 0 : ramp(0, 0.35),
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: flat ? 1 : keys([0, 0.25], [0.28, 1], [0.7, 0.85], [1, 0]),
        glow: 0.95 * Math.min(1.4, gloss),
        p: { radius: 0.82, inner: 0.2, bloom: 1 },
      });
    }
  }

  // ---- 6. Tactile feel and clattering treasure-shell audio.
  fx.feel({ at: 0.04, shake: 0.07, zoom: 0.015 });
  fx.sound('whoosh', { at: 0.02, pitch: 1.35, volume: 0.38 });
  fx.sound('coin', { at: 0.18, pitch: 1.28, volume: 0.52 });
  fx.sound('coin', { at: 0.34, pitch: 1.12, volume: 0.42 });
  fx.sound('sparkle', { at: 0.54, pitch: 1.2, volume: 0.45 });
}

export default defineEffect({
  id: 'pickup.cowrie-shell-shower',
  title: 'Cowrie Shell Shower',
  category: 'pickup',
  kind: 'debris',
  objects: ['sack'],
  use: 'A market reward or trade payout spills out: a hessian sack tears open, pouring glossy cowrie shells onto the boards where they clatter, bounce into a loose heap and catch pale lamplight glints.',
  source: 'cowrie-shell-shower/cowrie-sack-split-pour',
  find: {
    en: ['cowrie shell', 'shell shower', 'trade sack', 'treasure spill', 'coin shower', 'market payout', 'pearl glints', 'shell heap'],
    zh: ['贝壳雨', '玛瑙贝掉落', '麻袋倾泻', '市场赏金', '珍珠微光', '贝壳堆'],
  },
  events: ['pickup.item', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [0, -0.1],
  // At max clatterReach=2.0, dropHeight=1.95, bounce=1.65, clatter ring reaches y=-3.22 and shells bounce to x=±2.35.
  extentMax: 3.35,
  elemental: true,
  params: {
    pourRate: { default: 1.0, min: 0.55, max: 1.75, about: 'How briskly the stream of cowrie shells pours from the torn hessian seam.' },
    shellCount: { default: 26, min: 0, max: 52, about: 'Number of pouring and bouncing cowrie shells spilled onto the boards; 0 for none.' },
    glossShine: { default: 0.9, min: 0.25, max: 1.6, about: 'Strength of the lamplight specular gloss across the heap and size of its pale twinkle glints.' },
    heapSize: { default: 1.15, min: 0.65, max: 1.65, about: 'Width and fullness of the loose cowrie shell mound settled on the boards, in units.' },
    dropHeight: { default: 1.35, min: 0.85, max: 1.95, about: 'Distance the torn sack seam sits above the boards where the shells land, in units.' },
    bounce: { default: 1.0, min: 0.45, max: 1.65, about: 'How livelily the cowrie shells hop and skitter as they clatter onto the wood.' },
    clatterReach: { default: 1.35, min: 0.75, max: 2.0, about: 'Outer reach of the clatter ripple rings spreading across the boards, in units.' },
    sackWidth: { default: 0.88, min: 0.52, max: 1.32, about: 'Width of the torn hessian trade sack above the spill, in units.' },
  },
  variants: {
    ivoryTrade: {
      about: 'Classic sunlit market cowries: warm pearl-cream shells spilling from a woven ochre sack with bright golden glints.',
      colors: ['#f5e6c8', '#8c5a2b', '#ffd166'],
      params: { shellCount: 34, glossShine: 1.35, heapSize: 1.3, pourRate: 1.15 },
    },
    reefPearl: {
      about: 'Iridescent lagoon cowries: cool aqua-pearl shells tumbling in a lively high-bounce shower with wide ripples.',
      colors: ['#67e8f9', '#1e3a8a', '#f472b6'],
      params: { bounce: 1.55, clatterReach: 1.85, glossShine: 1.5, shellCount: 40 },
    },
    jackpotSpill: {
      about: 'A burst merchant treasure hoard: wide torn sack, rapid dense torrent of shells and a broad brimming mound.',
      colors: ['#fde047', '#92400e', '#fb923c'],
      params: { pourRate: 1.65, shellCount: 48, heapSize: 1.58, sackWidth: 1.25, dropHeight: 1.7 },
    },
    smallHandful: {
      about: 'A modest payment of a few shells: narrow sack tear, slow trickle, compact mound and no clatter rings.',
      scale: 0.78,
      params: { pourRate: 0.65, shellCount: 12, heapSize: 0.78, glossShine: 0.65 },
      parts: { clatter: { off: true } },
    },
    obsidianShells: {
      about: 'Rare volcanic cowries: deep plum-amber shells with sharp metallic glints and heavy low-bounce clatter.',
      colors: ['#c084fc', '#3b0764', '#fbbf24'],
      params: { bounce: 0.55, glossShine: 1.45, heapSize: 1.25, shellCount: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
