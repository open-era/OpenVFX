import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { slidingFloor, tileBorder, tileBoss } from '../../shapes/sliding-tiles.ts';

const D = 1.75;

type P = 'radius' | 'tiles' | 'slide' | 'gap' | 'inlay' | 'turn' | 'relief' | 'ringTiles' | 'glow' | 'grit';

function tiledFloor(fx: Fx<P>, calm: boolean): void {
  const p = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const R = p.radius * k;
  const size = R;
  const n = Math.max(2, Math.round(p.tiles));
  const slide = p.slide * (calm ? 0.3 : 1);
  const turn = p.turn * (calm ? 0.22 : 1);
  const ringCount = Math.max(3, Math.round(p.ringTiles));
  const floorTile = (2 * R) / n;
  const cap = Math.min(0.9 * floorTile, 0.3 * R);
  const ringInner = R * 0.8;
  const spacing = (TAU * (ringInner + 0.5 * cap)) / ringCount;
  const ringSize = Math.min(cap, 0.94 * spacing);
  const ringR = ringInner + 0.5 * ringSize;
  const medSize = 0.62 * R;
  const thickness = p.relief * k;
  const medThick = thickness * 1.3;

  const dir = fx.rand.sign();
  const startRing = fx.rand.angle();
  const startMed = fx.rand.angle();

  const travel = calm
    ? keys([0, 0], [0.1, 0], [0.55, 1], [1, 1])
    : keys([0, 0], [0.08, 0], [0.5, 1.045], [0.61, 0.985], [0.68, 1], [1, 1]);
  const env = keys([0, 0], [0.07, 1], [0.86, 1], [0.94, 0], [1, 0]);
  const floorEnv = keys([0, 0.55], [0.09, 1], [0.88, 1], [0.98, 0], [1, 0]);
  const lock = calm
    ? keys([0, 0], [0.5, 0], [0.64, 0.55], [0.82, 0.25], [1, 0])
    : keys([0, 0], [0.48, 0], [0.6, 1], [0.74, 0.55], [0.88, 0.2], [1, 0]);
  const glow = keys([0, 0.3], [0.12, 0.55], [0.5, 0.9], [0.62, 1], [0.78, 0.72], [0.94, 0.42], [1, 0]);
  const open = keys([0, 1], [0.86, 1], [0.92, 0], [1, 0]);
  const hover = calm
    ? keys([0, 0], [1, 0])
    : keys([0, 0], [0.1, 0.35], [0.3, 0.85], [0.55, 0.75], [0.66, 0], [0.73, 0.2], [0.8, 0], [1, 0]);
  const medHover = calm
    ? keys([0, 0], [1, 0])
    : keys([0, 0], [0.1, 0.25], [0.3, 0.6], [0.55, 0.55], [0.66, 0], [0.74, 0.18], [0.82, 0], [1, 0]);

  const floorSize = (u: number): number => size * floorEnv(u);
  const shared = {
    tiles: n, gap: p.gap, slide, inlay: p.inlay,
    travel: (u: number): number => travel(u),
    glow: (u: number): number => p.glow * glow(u),
    open: (u: number): number => open(u),
  };

  // The recessed channel under the tiles, glowing through the open joints and edge slots.
  fx.shape(slidingFloor, {
    name: 'groove', space: 'ground',
    size: floorSize,
    color: 'secondary', color2: 'core', color3: 'primary',
    glow: calm ? 0.1 : 0.14,
    p: { ...shared, lock: (u: number): number => lock(u) * 0.9, layer: 0 },
  });
  // The moving mosaic faces.
  fx.shape(slidingFloor, {
    name: 'mosaic', space: 'ground',
    size: floorSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: calm ? 0.05 : 0.08,
    p: { ...shared, lock: (u: number): number => lock(u), layer: 1 },
  });

  // Solid raised border ring of chamfered diamond tiles: lifts while sliding, lands on the lock.
  const ringH = thickness / ringSize;
  const ringOuter = ringR + 0.5 * ringSize;
  const ringTurn = (u: number): number => startRing + dir * turn * (1 - travel(u));
  fx.mesh({
    name: 'ring',
    geometry: { kind: 'lathe', profile: [[0.5, 0], [0.5, 0.78 * ringH], [0.45, ringH]], segments: 8 },
    size: (u: number): number => ringSize * env(u),
    count: ringCount,
    radius: ringR,
    rot: ringTurn,
    pos: (u: number): Vec3 => [0, 0, env(u) * hover(u) * thickness * 0.75],
    variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.08,
    fallback: {
      shape: tileBorder,
      spec: {
        name: 'ring', space: 'ground', size: ringOuter,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
        p: {
          count: ringCount, r: ringR / ringOuter, tile: (0.5 * ringSize) / ringOuter,
          turn: ringTurn, open: (u: number): number => env(u), lock: (u: number): number => lock(u),
        },
      },
    },
  });

  // Solid stepped central medallion: turns a quarter turn into alignment as the rows lock.
  const medH = medThick / medSize;
  const medTurn = (u: number): number => startMed + dir * turn * 1.5 * (1 - travel(u));
  fx.mesh({
    name: 'medallion',
    geometry: {
      kind: 'lathe', segments: 4,
      profile: [[0.5, 0], [0.5, 0.34 * medH], [0.44, 0.44 * medH], [0.44, 0.7 * medH], [0.3, 0.82 * medH], [0.3, medH]],
    },
    size: (u: number): number => medSize * env(u),
    count: 1,
    radius: 0, variation: 0, speed: 0, lift: 0, gravity: 0, drag: 0, spin: 0,
    rot: medTurn,
    pos: (u: number): Vec3 => [0, 0, env(u) * medHover(u) * thickness * 1.1],
    color: 'accent', color2: 'secondary', color3: 'core', rim: 0.65, emissive: 0.12,
    fallback: {
      shape: tileBoss,
      spec: {
        name: 'medallion', space: 'ground', size: (u: number): number => 0.5 * medSize * env(u), rot: medTurn,
        color: 'accent', color2: 'secondary', color3: 'core', glow: 0.12,
        p: { open: (u: number): number => env(u), lock: (u: number): number => lock(u) },
      },
    },
  });

  // Dust lifted from the moving rows: a ground-space box volume, rising and settling under gravity.
  const gritCount = Math.max(1, Math.round(p.grit * fx.intensity));
  fx.field({
    name: 'dust', sprite: 'mote', space: 'ground',
    count: Math.round(gritCount * 5),
    at: D * 0.07, emit: D * 0.4, life: [0.4, 0.8],
    from3d: { shape: 'box', at: [0, 0, 0.03], w: 1.45 * R, h: 1.45 * R, d: 0.04 },
    tilt: Math.PI / 2, speed: [0.3 * k, 1.0 * k], gravityZ: -1.7, dragZ: 1.25, drag: 0.5,
    flow: { strength: 0.22, scale: 0.75, scroll: 0.85, z: 0.1 },
    size: [0.025 * k, 0.06 * k], sizeOver: keys([0, 0.6], [0.18, 1], [0.7, 0.8], [1, 0.1]),
    alphaOver: keys([0, 0], [0.12, 0.85], [0.55, 0.6], [1, 0]),
    color: ['core', 'primary', 'secondary'], glow: 0.2,
  });

  // Sparks and glints flung up from the seams when the rows lock.
  fx.field({
    name: 'sparks', sprite: 'spark', space: 'ground',
    count: Math.round(gritCount * 1.5),
    at: D * 0.56, emit: D * 0.1, life: [0.28, 0.5],
    from3d: { shape: 'box', at: [0, 0, 0.05], w: 1.4 * R, h: 1.4 * R, d: 0.04 },
    tilt: Math.PI / 2 - 0.5, speed: [0.9 * k, 2.2 * k], gravityZ: -6.5, dragZ: 0.9, drag: 0.5,
    aspect: [1.5, 3.0], size: [0.025 * k, 0.065 * k],
    sizeOver: keys([0, 0.85], [0.2, 1], [1, 0.15]),
    alphaOver: keys([0, 1], [0.5, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.9,
  });

  fx.feel({ at: D * 0.6, shake: calm ? 0.05 : 0.16 });
  fx.sound('whoosh', { at: D * 0.08, volume: 0.32, pitch: 0.62 });
  fx.sound('heavy', { at: D * 0.6, volume: 0.42, pitch: 0.86 });
  fx.sound('click', { at: D * 0.64, volume: 0.22, pitch: 0.7 });
}

export default defineEffect({
  id: 'earth.sliding-geometric-tiles',
  title: 'Sliding geometric floor tiles',
  category: 'earth',
  use: 'Place at the centre of a patterned stone floor when hidden counterweighted tiles slide into a locked geometric mosaic.',
  find: {
    en: ['sliding geometric floor tiles', 'sliding tile floor', 'geometric floor tiles shifting', 'shifting mosaic pavement', 'moving geometric tiles'],
    zh: ['滑动的几何地砖', '几何地砖滑动', '拼花地板移动', '地砖机关启动', '滑动几何地板'],
  },
  events: ['land.heavy'],
  timing: 'once',
  duration: D,
  extent: 2.7,
  extentMax: 3.7,
  kind: 'wave',
  objects: [],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.2, about: 'Half-width of the tiled floor in units.' },
    tiles: { default: 5, min: 3, max: 7, about: 'Number of tiles along each edge of the floor.' },
    slide: { default: 0.68, min: 0.35, max: 1.15, about: 'How far the rows start offset before sliding home, in tile widths.' },
    gap: { default: 0.1, min: 0.045, max: 0.22, about: 'Share of each tile left open as a glowing joint.' },
    inlay: { default: 0.44, min: 0.2, max: 0.66, about: 'Size of the diamond inlay on each tile.' },
    turn: { default: 0.34, min: 0.08, max: 1.1, about: 'How far the raised border and medallion turn as they settle, in radians.' },
    relief: { default: 0.16, min: 0.07, max: 0.3, about: 'Thickness of the raised solid border tiles and medallion.' },
    ringTiles: { default: 16, min: 8, max: 20, about: 'Number of raised solid tiles around the border.' },
    glow: { default: 0.55, min: 0.25, max: 1.0, about: 'Brightness of the glowing channels in the joints.' },
    grit: { default: 28, min: 8, max: 48, about: 'Dust motes and sparks lifted from the sliding floor.' },
  },
  variants: {
    parquet: {
      about: 'Fine dark parquet blocks slide a short way into a close-set geometric inlay.',
      colors: ['#c98d4a', '#4a2a15', '#ffe0a3', '#fff3d0'],
      params: { tiles: 7, slide: 0.48, gap: 0.07, inlay: 0.5, turn: 0.55, ringTiles: 20 },
    },
    mandala: {
      about: 'Bold few-tile mandala with wide glowing joints and a thick carved rim.',
      colors: ['#39b7ff', '#123a7a', '#a6f6ff', '#ffffff'],
      params: { tiles: 3, gap: 0.18, inlay: 0.62, glow: 0.95, relief: 0.26, ringTiles: 8 },
    },
    quickShift: {
      about: 'A compact fast floor that snaps into its mosaic in one sharp shift.',
      scale: 0.78, speed: 1.45,
      params: { radius: 2.1, slide: 0.85, turn: 0.12, ringTiles: 10, relief: 0.1, grit: 14 },
    },
    heavyStone: {
      about: 'Thick slow stone slabs grind home with a deep pulse of light.',
      colors: ['#9aa0a8', '#3d4148', '#ffb347', '#fff0c8'], speed: 0.72,
      params: { relief: 0.3, gap: 0.16, slide: 0.4, turn: 0.5, glow: 0.55, tiles: 4 },
    },
  },
  build(fx) { tiledFloor(fx, false); },
  reduced(fx) { tiledFloor(fx, true); },
});
