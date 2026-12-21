import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { dyeCurl, dyePlume, impactRing, tapSpout } from '../../shapes/faucet-dye-plumes.ts';

type Params = 'drop' | 'flow' | 'reach' | 'depth' | 'curl' | 'lobes' | 'bubbles' | 'ripple';

interface CurlSpot {
  x: number;
  y: number;
  r: number;
  side: number;
  big: boolean;
}

function build(fx: Fx<Params>, calm: boolean): void {
  const { drop, flow, reach, depth, curl, lobes, bubbles, ripple } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const phase = fx.rand.next() * TAU;
  const seedShift = fx.rand.next() * TAU;
  const motion = calm ? 0.3 : 1;

  const nozzleY = drop * k;
  const reachW = reach * k;
  const depthH = depth * k;

  // ---- 1. The dye plumes: a deep back cloud and a smaller, brighter front cloud.
  const plumeClose = flat
    ? { size: keys([0, 1], [0.35, 0.9], [0.72, 0]) }
    : { size: keys([0, 1], [0.35, 0.9], [0.72, 0]), alpha: keys([0, 1], [0.4, 1], [0.8, 0]) };
  fx.shape(dyePlume, {
    name: 'plumes',
    pos: [0, -depthH * 0.5],
    size: [reachW, depthH * 0.5],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.1 : 0.32,
    p: { lobes, curl, time: (u) => u, spread: 1, shift: seedShift, motion },
    close: plumeClose,
  });
  fx.shape(dyePlume, {
    name: 'plumes',
    pos: [0, -depthH * 0.46],
    size: [reachW * 0.84, depthH * 0.46],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0.12 : 0.34,
    p: { lobes: Math.max(3, lobes - 1), curl, time: (u) => u, spread: 0.95, shift: seedShift + 2.2, motion },
    close: plumeClose,
  });

  // ---- 2. Curling rolls of pigment winding inward on both sides of the plume.
  const spots: CurlSpot[] = [
    { x: -0.45, y: -0.52, r: 0.40, side: -1, big: true },
    { x: 0.45, y: -0.52, r: 0.40, side: 1, big: true },
    { x: -0.18, y: -0.68, r: 0.22, side: -1, big: false },
    { x: 0.18, y: -0.68, r: 0.22, side: 1, big: false },
  ];
  const curlClose = flat
    ? { size: keys([0, 1], [0.3, 0.9], [0.68, 0]) }
    : { size: keys([0, 1], [0.3, 0.9], [0.68, 0]), alpha: keys([0, 1], [0.35, 1], [0.76, 0]) };
  for (const c of spots) {
    const R = c.r * depthH;
    fx.shape(dyeCurl, {
      name: 'curls',
      pos: [c.x * reachW, c.y * depthH],
      size: R,
      color: c.big ? 'accent' : 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: flat ? 0.12 : 0.5,
      p: {
        spin: (u) => c.side * phase + c.side * (calm ? 0 : TAU * u),
        turns: (u) => Math.min(1.6, Math.max(0.4, 0.52 + 0.30 * curl + 0.05 * motion * Math.sin(TAU * u + c.side))),
        root: c.big ? 0.68 : 0.68,
        tip: c.big ? 0.12 : 0.14,
        width: c.big ? 0.21 : 0.25,
      },
      close: curlClose,
    });
  }

  // ---- 3. Bubbles dragged down into the plume, then rising back up through it.
  const bubbleCount = Math.max(2, Math.round(bubbles * fx.intensity));
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    rate: bubbleCount * 1.2,
    life: [0.5, 1.0],
    from: { shape: 'line', from: [-reachW * 0.22, -depthH * 0.65], to: [reachW * 0.22, -depthH * 0.38] },
    dir: -Math.PI / 2,
    spread: 0.9,
    speed: [0.1 * k, 0.4 * k],
    gravity: -0.35 * depthH,
    drag: 2.6,
    wobble: { amp: 0.04 * k, freq: 5 },
    size: [0.04 * k, 0.075 * k],
    sizeOver: keys([0, 0.6], [0.2, 1], [0.72, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.12, 1], [0.68, 0.9], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.2 : 0.6,
    close: { size: keys([0, 1], [0.25, 0.85], [0.52, 0]) },
  });

  // ---- 4. Surface ripples and a few splashed droplets where the stream lands.
  const ringX = ripple * 0.48 * reachW;
  for (let i = 0; i < 2; i++) {
    fx.shape(impactRing, {
      name: 'splash',
      at: i * 0.75,
      dur: 1.5,
      pos: [0, 0],
      size: [ringX, ringX],
      color: 'primary',
      color2: 'core',
      color3: 'accent',
      glow: flat ? 0.08 : 0.32,
      p: {
        radius: ramp(0.10, 0.84, ease.out),
        width: (u) => keys([0, 0.20], [0.35, 0.13], [0.75, 0.05], [1, 0])(u) * (0.7 + 0.3 * ripple),
        aspect: 0.25,
        wobble: 0.06,
        phase: (u) => u + i * 0.37,
      },
      alpha: keys([0, 0], [0.1, 0.85], [0.6, 0.6], [1, 0]),
      close: { size: keys([0, 1], [0.3, 0.85], [0.65, 0]) },
    });
  }
  const dropCount = Math.max(2, Math.round(6 * fx.intensity * (calm ? 0.5 : 1)));
  fx.sprites({
    name: 'splash',
    sprite: 'mote',
    count: dropCount,
    emit: 2.5,
    life: [0.5, 0.75],
    from: { shape: 'point', at: [0, 0.02] },
    dir: Math.PI / 2,
    spread: 1.5,
    speed: [0.8 * k, 1.7 * k],
    gravity: 3.2,
    drag: 0.4,
    size: [0.045 * k, 0.075 * k],
    aspect: [1, 1.4],
    sizeOver: keys([0, 0.7], [0.15, 1], [0.85, 0.6], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0.15 : 0.55,
    close: { size: keys([0, 1], [0.25, 0.8], [0.5, 0]) },
  });

  // ---- 5. The falling tap stream: a wide band and a narrow bright core down the centre.
  const streamTop = nozzleY + 0.04;
  const streamW = 0.24 * flow * k;
  const wob = calm ? 0 : 1;
  const streamX = (s: number, u: number): number =>
    0.016 * k * flow * wob * Math.sin(TAU * u + s * 6.5 + phase) * s * s + 0.008 * k * wob * Math.sin(s * 11 + phase);
  const streamClose = { size: keys([0, 1], [0.4, 0.8], [0.72, 0]), alpha: keys([0, 1], [0.42, 1], [0.72, 0]) };
  fx.ribbon({
    name: 'stream',
    path: (s, u): Vec2 => [streamX(s, u), streamTop + (0 - streamTop) * s],
    width: (u) => streamW * (1 + 0.08 * wob * Math.sin(TAU * 2 * u + phase)),
    taper: (s) => 0.62 + 0.48 * s,
    color: ['primary', 'core', 'primary'],
    glow: flat ? 0.25 : 0.6,
    close: streamClose,
  });
  fx.ribbon({
    name: 'stream',
    path: (s, u): Vec2 => [streamX(s, u), streamTop + (0 - streamTop) * s],
    width: (u) => streamW * 0.32 * (1 + 0.1 * wob * Math.sin(TAU * 2 * u + phase + 1.4)),
    taper: (s) => 0.70 + 0.42 * s,
    color: ['core', 'core', 'primary'],
    glow: flat ? 0.15 : 0.8,
    close: { size: keys([0, 1], [0.35, 0.8], [0.68, 0]), alpha: keys([0, 1], [0.38, 1], [0.68, 0]) },
  });

  // ---- 6. The faucet itself, drawn last so its nozzle rim hides where the stream emerges.
  const spoutSize = 0.62 * k;
  const spoutClose = flat
    ? { size: keys([0, 1], [0.4, 0.95], [0.78, 0]) }
    : { size: keys([0, 1], [0.4, 0.95], [0.78, 0]), alpha: keys([0, 1], [0.35, 1], [0.75, 0]) };
  fx.shape(tapSpout, {
    name: 'faucet',
    pos: [0, nozzleY + 0.692 * spoutSize],
    size: spoutSize,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: flat ? 0.08 : 0.16,
    close: spoutClose,
  });

  fx.sound('water', { loop: true, volume: 0.2, pitch: 0.92 });
  fx.sound('bubble', { at: 0.35, volume: 0.12, pitch: 1.15 });
}

export default defineEffect({
  id: 'water.faucet-dye-plumes',
  title: 'Dye plumes under running faucet',
  category: 'water',
  use: "Place at a basin's waterline below a tap to show dye billowing and curling underwater beneath the falling stream while the faucet runs.",
  find: {
    en: [
      'dye plumes under running faucet',
      'running tap dye cloud',
      'ink billowing under faucet',
      'faucet stream dye swirl',
      'underwater pigment plume',
    ],
    zh: ['水龙头下染料羽流', '水流冲开的染料水下扩散', '水龙头流水中的墨云', '水下颜料翻滚'],
  },
  events: ['water.splash'],
  timing: 'loop',
  duration: 3,
  release: 0.65,
  attack: 0.22,
  center: [0, 0.62],
  extent: 1.72,
  extentMax: 2.12,
  kind: 'vapour',
  objects: ['faucet'],
  elemental: true,
  params: {
    drop: { default: 1.3, min: 0.85, max: 1.65, about: 'How high the faucet nozzle hangs above the water surface.' },
    flow: { default: 1, min: 0.55, max: 1.5, about: 'Thickness of the falling tap stream.' },
    reach: { default: 1.15, min: 0.8, max: 1.65, about: 'How far the dye plumes billow out to either side.' },
    depth: { default: 1.05, min: 0.72, max: 1.45, about: 'How deep the dye billows below the water surface.' },
    curl: { default: 1, min: 0.45, max: 1.55, about: 'How tightly the dye rolls into curling lobes and spirals.' },
    lobes: { default: 5, min: 3, max: 8, about: 'Number of billowing dye lobes in the cloud.' },
    bubbles: { default: 10, min: 4, max: 20, about: 'Number of air bubbles dragged down and rising through the plume.' },
    ripple: { default: 1, min: 0.5, max: 1.5, about: 'Size of the surface ripples spreading from the falling stream.' },
  },
  variants: {
    deepIndigo: {
      about: 'Heavy indigo ink rolls out in broad slow curls with only a few bubbles.',
      colors: ['#4c5cff', '#171d6e', '#b06bff', '#f2f4ff'],
      speed: 0.8,
      params: { curl: 1.4, lobes: 4, reach: 1.28, bubbles: 6 },
    },
    crimsonBloom: {
      about: 'A hot crimson dye billows wide and fast under a strong stream.',
      colors: ['#ff4767', '#8c1239', '#ffd166', '#fff2df'],
      speed: 1.25,
      params: { reach: 1.45, depth: 1.2, lobes: 7, curl: 1.15, flow: 1.2 },
    },
    mintFizz: {
      about: 'A short cool tap fizzes with many bright bubbles in pale mint dye.',
      colors: ['#47e6c2', '#166a86', '#ffe66b', '#f6fffb'],
      speed: 1.1,
      params: { drop: 0.95, depth: 0.86, reach: 0.98, flow: 0.8, bubbles: 18, lobes: 4, curl: 0.7 },
    },
    goldenBloom: {
      about: 'A tall gold tap pours deep amber plumes that fill the basin.',
      colors: ['#ffc53d', '#9a3416', '#ff8a5c', '#fff7d6'],
      speed: 0.9,
      params: { drop: 1.5, reach: 1.5, depth: 1.3, curl: 1.45, lobes: 8, ripple: 1.35 },
    },
  },
  build(fx) { build(fx, false); },
  reduced(fx) { build(fx, true); },
});
