import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { dyeCurl, dyePlume, impactRing, tapSpout } from '../../shapes/faucet-dye-plumes.ts';

type Params = 'drop' | 'flow' | 'reach' | 'depth' | 'curl' | 'lobes' | 'bubbles' | 'ripple';

// Flat 2D hosts show solids on a floor plane tilted up by 30 degrees: vertical axes scale by sqrt(0.75).
// The faucet's solid coordinates are divided by this so its 2D silhouette sits exactly where the drawing did.
const FLAT = Math.sqrt(0.75);
// The effect's 2D coordinates centred their origin on the waterline, with the dye below it. The 3D host stands a
// solid prop's effect on the floor, so every height and the declared centre move down by the plume depth: the 2D
// drawing stays exactly where it was (its framing follows `center`), and the underwater cloud now hangs above the floor.
const BASE = 1.15;

// The faucet solid parts, traced from the drawing's own outline (local units before `size` scales them).
const FAUCET_PIPE_OUTLINE: readonly Vec2[] = [
  [-0.1321, -0.4893], [-0.1354, -0.1753], [-0.091, 0.1134], [0.0137, 0.3773], [0.0357, 0.4145],
  [0.2321, 0.5596], [0.2679, 0.5771], [0.5143, 0.5928], [0.6964, 0.5928], [0.7091, 0.6454],
  [0.7393, 0.6782], [0.7857, 0.6849], [0.8214, 0.6659], [0.8429, 0.6207], [0.8438, 0.4928],
  [0.8527, 0.4351], [0.8438, 0.3732], [0.8429, 0.2454], [0.825, 0.2041], [0.7893, 0.1818],
  [0.7393, 0.1878], [0.7091, 0.2206], [0.6964, 0.2732], [0.5214, 0.2732], [0.3357, 0.2643],
  [0.2357, 0.1986], [0.1696, 0.0392], [0.1357, -0.1876], [0.1354, -0.4639], [0.1165, -0.534],
  [0.0898, -0.5712], [0.0571, -0.5958], [0.0179, -0.609], [-0.0214, -0.6084], [-0.0607, -0.5938],
  [-0.0929, -0.5679], [-0.1179, -0.5313],
];
const FAUCET_LEVER_OUTLINE: readonly Vec2[] = [
  [0.1321, 0.7517], [0.1314, 0.7918], [0.1465, 0.8248], [0.175, 0.8465], [0.2107, 0.8488],
  [0.2393, 0.8326], [0.263, 0.7959], [0.4357, 0.6809], [0.4679, 0.6766], [0.4937, 0.6598],
  [0.5102, 0.6351], [0.5178, 0.6021], [0.5175, 0.4248], [0.5, 0.3785], [0.4786, 0.3594],
  [0.45, 0.3506], [0.4214, 0.3558], [0.3992, 0.3712], [0.3846, 0.3918], [0.3758, 0.4206],
  [0.375, 0.5897], [0.2143, 0.6975], [0.1857, 0.6969], [0.1643, 0.7054], [0.1435, 0.7258],
];
const FAUCET_NOZZLE_PROFILE: readonly Vec2[] = [
  [0, 0], [0.0314, 0.0034], [0.0538, 0.0101], [0.0808, 0.0236], [0.1052, 0.0422],
  [0.1256, 0.0642], [0.1434, 0.0912], [0.1563, 0.1199], [0.1653, 0.1519], [0.1693, 0.184],
  [0.1694, 0.2262], [0.1663, 0.2549], [0.1595, 0.2836], [0.172, 0.3208], [0.178, 0.3596],
  [0.1781, 0.5554], [0.174, 0.5875], [0.1652, 0.6196], [0.1526, 0.6483], [0.1357, 0.6753],
];
const FAUCET_PIPE = { kind: 'extrude', outline: FAUCET_PIPE_OUTLINE, depth: 0.26, bevel: 0.02 } as const;
const FAUCET_LEVER = { kind: 'extrude', outline: FAUCET_LEVER_OUTLINE, depth: 0.2, bevel: 0.015 } as const;
const FAUCET_NOZZLE = { kind: 'lathe', profile: FAUCET_NOZZLE_PROFILE, segments: 12 } as const;
// Nozzle bottom sits at p.y -0.965 of the shape drawing; its lathe profile starts there.
const NOZZLE_BOTTOM = -0.965 / (1.12 * FLAT);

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

  // The faucet solid's 2D silhouette is drawn on the flat host's 30-degree floor plane, which shortens vertical
  // axes by FLAT. Its coordinates are stretched by 1/FLAT so the 2D silhouette matches the drawing's place;
  // the extra height in 3D is taken back at the nozzle (aligned with the stream top) and the 2D shift from its
  // wall-side depth offset cancels that drop exactly.
  const spoutSize = 0.62 * k;
  const spoutY = nozzleY + 0.692 * spoutSize;
  const spoutDrop = (BASE + spoutY + spoutSize * NOZZLE_BOTTOM * FLAT) * (1 / FLAT - 1);
  const spoutBack = 2 * FLAT * spoutDrop;
  const spoutPos = (BASE + spoutY) / FLAT - spoutDrop;

  // ---- 1. The dye plumes: a deep back cloud and a smaller, brighter front cloud.
  //      Each is a ray-marched volume in space, with the original drawn cloud as its 2D fallback.
  const plumeClose = flat
    ? { size: keys([0, 1], [0.35, 0.9], [0.72, 0]) }
    : { size: keys([0, 1], [0.35, 0.9], [0.72, 0]), alpha: keys([0, 1], [0.4, 1], [0.8, 0]) };
  fx.volume({
    name: 'plumes',
    material: 'water',
    fallback: dyePlume,
    pos: [0, BASE - depthH * 0.5, -0.18 * k],
    size: [reachW, depthH * 0.5],
    thickness: 0.5,
    density: 1.1,
    turbulence: 1.1,
    flow: 0.35,
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.1 : 0.32,
    p: { lobes, curl, time: (u) => u, spread: 1, shift: seedShift, motion },
    close: plumeClose,
  });
  fx.volume({
    name: 'plumes',
    material: 'water',
    fallback: dyePlume,
    pos: [0, BASE - depthH * 0.46, 0.14 * k],
    size: [reachW * 0.84, depthH * 0.46],
    thickness: 0.45,
    density: 1.15,
    turbulence: 1.15,
    flow: 0.4,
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
      pos: [c.x * reachW, BASE + c.y * depthH, (c.big ? 0.13 : 0.07) * c.side * k],
      facing: 'upright',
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
    from: { shape: 'line', from: [-reachW * 0.22, BASE - depthH * 0.65], to: [reachW * 0.22, BASE - depthH * 0.38] },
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
    depthOffset: p => (p.r[3] - 0.5) * 0.46 * k,
    close: { size: keys([0, 1], [0.25, 0.85], [0.52, 0]) },
  });

  // ---- 4. Surface ripples and a few splashed droplets where the stream lands.
  const ringX = ripple * 0.48 * reachW;
  for (let i = 0; i < 2; i++) {
    fx.shape(impactRing, {
      name: 'splash',
      at: i * 0.75,
      dur: 1.5,
      pos: [0, BASE, 0],
      facing: 'floor',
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
    from: { shape: 'point', at: [0, BASE + 0.02] },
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
    depthOffset: p => (p.r[3] - 0.5) * 0.26 * k,
    close: { size: keys([0, 1], [0.25, 0.8], [0.5, 0]) },
  });

  // ---- 5. The falling tap stream: a wide band and a narrow bright core down the centre.
  const streamTop = nozzleY + 0.04;
  const streamW = 0.24 * flow * k;
  const wob = calm ? 0 : 1;
  const streamX = (s: number, u: number): number =>
    0.016 * k * flow * wob * Math.sin(TAU * u + s * 6.5 + phase) * s * s + 0.008 * k * wob * Math.sin(s * 11 + phase);
  const streamZ = (s: number, u: number): number =>
    -spoutBack * (1 - s) + 0.035 * k * flow * wob * Math.sin(TAU * u + s * 7.3 + phase) * Math.sin(Math.PI * s);
  const streamClose = { size: keys([0, 1], [0.4, 0.8], [0.72, 0]), alpha: keys([0, 1], [0.42, 1], [0.72, 0]) };
  fx.ribbon({
    name: 'stream',
    path: (s, u): Vec3 => [streamX(s, u), BASE + streamTop * (1 - s), streamZ(s, u)],
    width: (u) => streamW * (1 + 0.08 * wob * Math.sin(TAU * 2 * u + phase)),
    taper: (s) => 0.62 + 0.48 * s,
    color: ['primary', 'core', 'primary'],
    glow: flat ? 0.25 : 0.6,
    close: streamClose,
  });
  fx.ribbon({
    name: 'stream',
    path: (s, u): Vec3 => [streamX(s, u), BASE + streamTop * (1 - s), streamZ(s, u)],
    width: (u) => streamW * 0.32 * (1 + 0.1 * wob * Math.sin(TAU * 2 * u + phase + 1.4)),
    taper: (s) => 0.70 + 0.42 * s,
    color: ['core', 'core', 'primary'],
    glow: flat ? 0.15 : 0.8,
    close: { size: keys([0, 1], [0.35, 0.8], [0.68, 0]), alpha: keys([0, 1], [0.38, 1], [0.68, 0]) },
  });

  // ---- 6. The faucet itself, a solid in space, drawn last so its nozzle rim hides where the stream emerges:
  //      the bent gooseneck and wall flange as one extruded solid, the lever assembly as a second, and a
  //      lathe-turned bell, nozzle and rim. Its positions are divided by FLAT so the 2D silhouette keeps the
  //      original drawing's place and proportions.
  const spoutClose = flat
    ? { size: keys([0, 1], [0.4, 0.95], [0.78, 0]) }
    : { size: keys([0, 1], [0.4, 0.95], [0.78, 0]), alpha: keys([0, 1], [0.35, 1], [0.75, 0]) };
  const spoutLook = {
    name: 'faucet',
    size: spoutSize,
    pos: [0, spoutBack, spoutPos] as Vec3,
    color: 'primary' as const,
    color2: 'secondary' as const,
    color3: 'core' as const,
    rim: 0.55,
    emissive: 0.08,
    close: spoutClose,
  };
  fx.mesh({
    ...spoutLook,
    geometry: FAUCET_PIPE,
    fallback: {
      shape: tapSpout,
      spec: {
        pos: [0, BASE + spoutY],
        size: spoutSize,
        color: 'secondary',
        color2: 'primary',
        color3: 'core',
        glow: flat ? 0.08 : 0.16,
        close: spoutClose,
      },
    },
  });
  fx.mesh({
    ...spoutLook,
    geometry: FAUCET_LEVER,
    color: 'primary',
    color2: 'secondary',
    rim: 0.45,
    emissive: 0.06,
    fallback: 'none',
  });
  fx.mesh({
    ...spoutLook,
    geometry: FAUCET_NOZZLE,
    pos: [0, spoutBack, spoutPos + spoutSize * NOZZLE_BOTTOM] as Vec3,
    color: 'secondary',
    color2: 'primary',
    fallback: 'none',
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
  center: [0, 0.62 + BASE],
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
