import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mudLump, siltCloud } from '../../shapes/mud-lump.ts';

type Param =
  | 'lump'
  | 'spread'
  | 'breakup'
  | 'silt'
  | 'grain'
  | 'crumbs'
  | 'crumbSize'
  | 'bubbles'
  | 'sink'
  | 'cloud';

/** Three seconds: 45 drawings in toon (15 fps) and 36 in pixel (12 fps), so both stepped themes end cleanly. */
const DURATION = 3;
/** Silhouette edge of the clod in shape uv; the quad is sized so the clod reaches `lump` units. */
const LUMP_UV = 0.77;
/** Plume edge of the cloud in shape uv; the quad is sized so the plume reaches `spread` units. */
const PLUME_UV = 0.86;

function dissolving(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  // A soft theme (no solid paint) draws the plume see-through; flat themes keep it solid with crisp ink.
  const soft = fx.look.solid === 0;
  const softEdge = fx.look.edge > 0.2;
  const lumpR = p.lump * k;
  const spreadF = p.spread / 1.55;
  const clodHalf = lumpR / LUMP_UV;
  const plumeHalf = (p.spread * k) / PLUME_UV;
  const phase = fx.rand.next() * TAU;
  const turn = fx.rand.range(-0.2, 0.2);
  // The clod's layer ends when it has fully eroded, so no shape lingers as an empty quad after the play's look is gone.
  const clodDur = Math.max(0.35, p.breakup * DURATION - 0.05);
  const erodeStart = Math.min(0.4, 0.15 / clodDur);
  const erodeAt = (u: number) => clamp01((u - erodeStart) / (1 - erodeStart));

  // 1. The suspended silt plume: a ragged noise cloud that grows around the clod and scatters to nothing.
  const grow = (u: number) => ease.out(clamp01(u / 0.55));
  const cloudErode = (u: number) => ease.inOut(clamp01((u - 0.3) / 0.7));
  fx.shape(siltCloud, {
    name: 'silt',
    at: 0.08,
    dur: DURATION - 0.24,
    pos: [0, -0.06],
    size: u => {
      const start = lumpR * 0.5;
      return start + (plumeHalf - start) * grow(u);
    },
    color: 'accent',
    color2: 'primary',
    color3: 'secondary',
    glow: softEdge ? 0.04 : 0,
    p: { erode: cloudErode, density: p.cloud, soft: soft ? 1 : 0, phase },
  });

  // 2. Fine silt lifting off the clod and hanging in the water: thousands of tiny specks in one draw.
  const siltEmit = Math.min(1.1, Math.max(0.4, p.breakup * 1.75));
  fx.field({
    name: 'silt',
    sprite: 'mote',
    at: 0.2,
    emit: siltEmit,
    count: Math.max(80, Math.round(p.silt * fx.intensity)),
    from: { shape: 'disc', r: lumpR * 0.68 },
    dir: Math.PI / 2,
    spread: 2.5,
    speed: [0.16, 1.15 * spreadF * (calm ? 0.5 : 1)],
    gravity: p.sink,
    drag: 1.5,
    life: [0.9, 1.55],
    size: [p.grain * 0.5, p.grain * 1.15],
    sizeOver: keys([0, 0.45], [0.1, 1], [0.62, 0.8], [1, 0]),
    alphaOver: keys([0, 0], [0.06, 1], [0.55, 0.85], [0.96, 0]),
    color: ['accent', 'primary', 'primary', 'secondary'],
    glow: softEdge ? 0.03 : 0,
    flow: { strength: calm ? 0.05 : 0.16, scale: 0.72, scroll: calm ? 0.2 : 0.85 },
  });

  // 3. The mud clod itself: slowly sinks and turns while its surface breaks into ragged pockets.
  fx.shape(mudLump, {
    name: 'clod',
    dur: clodDur,
    pos: u => [0, -0.16 * u * u],
    rot: u => phase * 0.4 + turn * u,
    size: clodHalf,
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: 0,
    p: { erode: erodeAt, rough: 0.5, phase },
  });

  // 4. Mud crumbs and flakes peeling off the clod and sinking slowly through the water.
  const crumbEmit = Math.min(1.5, Math.max(0.5, p.breakup * 2.2));
  fx.sprites({
    name: 'crumbs',
    sprite: 'shard',
    at: 0.16,
    emit: crumbEmit,
    count: Math.max(3, Math.round(p.crumbs * fx.intensity)),
    from: { shape: 'disc', r: lumpR * 0.7 },
    speed: [0.1, 0.85 * spreadF * (calm ? 0.45 : 1)],
    gravity: p.sink * 1.55,
    drag: 1.45,
    life: [0.7, 1.15],
    size: [p.crumbSize * 0.45 * k, p.crumbSize * k],
    sizeOver: keys([0, 0.35], [0.1, 1], [0.55, 0.88], [1, 0]),
    aspect: [1, 1.35],
    rot: [0, TAU],
    spin: calm ? 0 : [-1.6, 1.6],
    color: ['accent', 'primary', 'secondary'],
    glow: softEdge ? 0.06 : 0,
  });

  // 5. A few trapped air bubbles escaping the clod and rising through the water.
  const bubbleEmit = Math.min(1.1, Math.max(0.4, p.breakup * 1.6));
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    at: 0.22,
    emit: bubbleEmit,
    count: Math.max(1, Math.round(p.bubbles * fx.intensity)),
    from: { shape: 'disc', r: lumpR * 0.66 },
    speed: [0.04, 0.24],
    gravity: -0.9,
    drag: 1,
    life: [0.9, 1.5],
    size: [0.05, 0.1],
    sizeOver: keys([0, 0.55], [0.1, 1], [0.75, 0.92], [1, 0]),
    aspect: [1, 1.12],
    wobble: { amp: calm ? 0.02 : 0.055, freq: calm ? 3 : 7 },
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.55 : 0.25,
  });

  fx.sound('splash', { at: 0.04, volume: 0.32, pitch: 0.72 });
  fx.sound('bubble', { at: 0.55, volume: 0.22, pitch: 0.82 });
}

export default defineEffect({
  id: 'water.mud-lump-dissolve',
  title: 'Mud lump dissolving',
  category: 'water',
  use: 'Place on a dropped or submerged mud clod in water to show it softening, breaking apart and clouding into suspended silt.',
  find: {
    en: ['mud lump dissolving in water', 'mud clod dissolving', 'dirt clod in water', 'submerged mud breaking up', 'silt cloud', 'clod crumbling in water'],
    zh: ['泥块在水中溶解', '泥团化开', '水中泥沙扩散', '泥块崩解', '悬浮泥沙'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.3,
  extentMax: 2.6,
  elemental: true,
  kind: 'vapour',
  objects: [],
  params: {
    lump: { default: 1, min: 0.6, max: 1.3, about: 'Radius of the mud clod before it breaks up.' },
    spread: { default: 1.55, min: 0.95, max: 2.15, about: 'Half-span the suspended silt plume billows out to.' },
    breakup: { default: 0.62, min: 0.38, max: 0.84, about: 'Share of the play before the clod has fully eroded.' },
    silt: { default: 2400, min: 1000, max: 6500, about: 'Count of suspended silt specks clouding the water.' },
    grain: { default: 0.04, min: 0.022, max: 0.062, about: 'Half width of a suspended silt speck.' },
    crumbs: { default: 26, min: 6, max: 40, about: 'Number of mud crumbs breaking off the clod.' },
    crumbSize: { default: 0.13, min: 0.07, max: 0.18, about: 'Half width of the largest crumb.' },
    bubbles: { default: 12, min: 3, max: 18, about: 'Number of air bubbles released as the clod breaks up.' },
    sink: { default: 0.7, min: 0.15, max: 1.5, about: 'Downward pull on the crumbs and silt in units per second squared.' },
    cloud: { default: 1, min: 0.55, max: 1.4, about: 'Density of the cloudy silt plume around the clod.' },
  },
  variants: {
    muddyDrop: {
      about: 'A small dense brown clod drops into water and quickly clouds a tight patch of silt.',
      colors: ['#8d5a34', '#4a2c1a', '#c99a62', '#f2ddb8'],
      params: { lump: 0.66, spread: 1.1, breakup: 0.46, crumbs: 12, bubbles: 5 },
    },
    siltPlume: {
      about: 'A pale clay clod spreads a wide, fine cloud of silt through clear water.',
      colors: ['#b9a88f', '#6e6355', '#e4d8c2', '#fff7e8'],
      params: { lump: 1.05, spread: 2.05, silt: 5600, grain: 0.03, breakup: 0.72, cloud: 1.25, bubbles: 14 },
      speed: 0.85,
    },
    quickBreak: {
      about: 'A small dry clod snaps apart fast, shedding many little flakes and only a thin puff of silt.',
      colors: ['#a27748', '#58361c', '#d9b27a', '#fff1d4'],
      params: { lump: 0.62, breakup: 0.4, spread: 1.25, crumbs: 34, crumbSize: 0.075, silt: 1200, cloud: 0.65 },
      speed: 1.25,
    },
    peatCloud: {
      about: 'A heavy dark peaty clod dissolves slowly into a thick black silt cloud with lazy bubbles.',
      colors: ['#5a4a3a', '#231a12', '#8a745c', '#c9b699'],
      params: { breakup: 0.82, spread: 1.35, cloud: 1.35, crumbs: 9, sink: 0.5, silt: 2100 },
      speed: 0.7,
    },
  },
  build(fx) { dissolving(fx, false); },
  reduced(fx) { dissolving(fx, true); },
});
