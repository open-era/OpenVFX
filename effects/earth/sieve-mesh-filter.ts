import { clamp01, defineEffect, keys } from '../../core/index.ts';
import { grainMound, pebble, sieveMesh } from '../../shapes/sieve-mesh.ts';

type Knob = 'width' | 'depth' | 'height' | 'mesh' | 'grains' | 'grainSize' | 'chunks' | 'chunkSize' | 'drop';

const DURATION = 2.8;
const POUR_AT = 0.1;
const POUR_LEN = 0.85;
const FALL_G = 7.2;
const COLUMNS = 7;
const DUST_COLUMNS = 3;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'earth.sieve-mesh-filter',
  title: 'Mesh sieve filtering large particles',
  category: 'earth',
  use: 'Place on the floor under a mesh sieve or screen when a mixed load is poured: fine grains pass through the openings while the large pieces stay on top.',
  find: {
    en: ['mesh sieve filtering large particles', 'fine grains sifting through a screen', 'large particles stay on top of mesh',
      'sand and gravel sieve', 'flour sifting through a riddle'],
    zh: ['筛网过滤大颗粒', '细沙穿网落下', '筛网拦住大石子', '筛沙子', '面粉过筛'],
  },
  events: ['item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 1.48,
  extentMax: 2.2,
  center: [0, 0.68],
  kind: 'grains',
  objects: ['sieve'],
  params: {
    width: { default: 1.32, min: 1.02, max: 1.62, about: 'Half width of the framed mesh screen.' },
    depth: { default: 0.62, min: 0.44, max: 0.82, about: 'Half depth of the mesh screen into the scene.' },
    height: { default: 1.02, min: 0.7, max: 1.3, about: 'Height of the mesh screen above the floor.' },
    mesh: { default: 11, min: 7, max: 16, about: 'How many mesh openings span the screen width.' },
    grains: { default: 280, min: 140, max: 440, about: 'Number of fine grains in the poured load.' },
    grainSize: { default: 0.04, min: 0.028, max: 0.058, about: 'Half width of a fine grain.' },
    chunks: { default: 6, min: 3, max: 9, about: 'How many large pieces are held on the mesh.' },
    chunkSize: { default: 0.16, min: 0.115, max: 0.215, about: 'Half size of a large piece.' },
    drop: { default: 0.85, min: 0.45, max: 1.25, about: 'How high above the mesh the load is poured from.' },
  },
  variants: {
    fineFlour: {
      about: 'A wide fine-mesh screen sifts a dense shower of white flour through tiny openings.',
      colors: ['#fff2d6', '#a88a66', '#ffe3a8', '#fffaf2'],
      params: { grains: 420, grainSize: 0.028, chunks: 4, chunkSize: 0.135, width: 1.5, depth: 0.68, mesh: 14 },
    },
    coarseGravel: {
      about: 'Heavy gravel chunks pile on a coarse screen while grit trickles through.',
      colors: ['#aab4be', '#3c434d', '#d9e2ea', '#f6f9fc'],
      speed: 0.9,
      params: { chunks: 9, chunkSize: 0.212, grains: 170, grainSize: 0.046, mesh: 9, width: 1.44, depth: 0.78 },
    },
    mini: {
      about: 'A small hand sieve with a short drop, for a close-up prop.',
      scale: 0.66,
      params: { width: 1.08, depth: 0.5, height: 0.8, grains: 170, chunks: 4, chunkSize: 0.14, drop: 0.6 },
    },
    slowTrickle: {
      about: 'A slow gentle trickle from a low screen, for a calm background.',
      speed: 0.55,
      params: { drop: 0.55, height: 0.86, grains: 200, chunks: 5, chunkSize: 0.15, depth: 0.56 },
    },
  },
  build(fx) {
    const { width, depth, height, mesh, grains, grainSize, chunks, chunkSize, drop } = fx.p as Record<Knob, number>;
    const calm = fx.reduced ? 0.55 : 1;
    const tAt = (u: number): number => u * DURATION;
    const vanish = (u: number): number => 1 - smooth((u - 0.88) / 0.065);
    const show = (u: number): number => smooth(u / 0.06) * vanish(u);
    const settle = (t: number): number => smooth((t - 0.3) / 0.85);
    const grow = (t: number): number => smooth((t - 0.52) / 1.22);
    const heapX = 0.7 * width;
    const heapZ = 0.85 * depth;
    const chunkY = height + chunkSize * 0.95;
    const ringR = Math.max(0.05, Math.min(0.42, depth - 1.55 * chunkSize - 0.04));
    const dyMid = height + drop + 0.07 - 0.12;
    const tFast = (-1 + Math.sqrt(1 + 2 * FALL_G * Math.max(0.12, dyMid - 0.07))) / FALL_G;
    const tSlow = (-0.3 + Math.sqrt(0.09 + 2 * FALL_G * (dyMid + 0.07))) / FALL_G;

    // 1. The fine grains that passed through the mesh settle into a low heap on the floor beneath it.
    fx.shape(grainMound, {
      name: 'heap', space: 'ground', dur: DURATION, pos: [0, 0],
      size: [(u: number): number => heapX * grow(tAt(u)) * vanish(u), (u: number): number => heapZ * grow(tAt(u)) * vanish(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { radius: 0.88, speckle: 11 },
    });

    // 2. Dust kicked up where the fine grains land, filling the floor volume around the heap in 3D.
    //    Emitted in columns so the flat 2D fallback also shows it across the heap, not from one point.
    for (let c = 0; c < DUST_COLUMNS; c++) {
      const dx = DUST_COLUMNS > 1 ? (c / (DUST_COLUMNS - 1) - 0.5) * width * 0.9 : 0;
      fx.field({
        name: 'dust', sprite: 'mote', at: POUR_AT + 0.26, emit: POUR_LEN + 0.08,
        count: Math.max(3, Math.round(96 * fx.intensity * calm / DUST_COLUMNS)),
        from3d: { shape: 'box', at: [dx, 0.1, 0], w: width * 0.72, h: 0.1, d: depth * 1.25 },
        dir: Math.PI / 2, spread: 1.8, speed: [0.12 * calm, 0.5 * calm], gravity: -0.42, drag: 1.6,
        life: [0.55, 0.95], size: [grainSize * 0.85, grainSize * 1.6], sizeOver: (u: number): number => 0.7 + 0.6 * u,
        color: ['accent', 'primary', 'secondary'],
        alphaOver: keys([0, 0.1], [0.18, 1], [1, 0]), glow: 0.18,
      });
    }

    // 3. The poured load: fine grains fall from a box above the screen under real gravity, pass straight
    //    through the mesh openings and end at the heap. Seven overlapping columns fill the screen volume
    //    in 3D, and in the flat 2D fallback each column fans into a stream so the sheet spans the screen.
    const loadSpan = width * 1.25;
    for (let c = 0; c < COLUMNS; c++) {
      const gx = COLUMNS > 1 ? (c / (COLUMNS - 1) - 0.5) * loadSpan : 0;
      const tilt = (c % 2 === 0 ? 1 : -1) * 0.16;
      fx.field({
        name: 'grains', sprite: 'mote', at: POUR_AT, emit: POUR_LEN,
        count: Math.max(4, Math.round(grains * fx.intensity * calm / COLUMNS)),
        from3d: { shape: 'box', at: [gx, height + drop + 0.07, 0], w: loadSpan / COLUMNS * 1.35, h: 0.14, d: depth * 1.15 },
        dir: -Math.PI / 2 + tilt, spread: 0.72, speed: [0.3 * calm, 1.0 * calm], gravity: FALL_G, drag: 0,
        life: [tFast * 0.98, tSlow * 1.05],
        size: [grainSize * 0.72, grainSize * 1.24], spin: [-7, 7],
        color: ['core', 'accent', 'primary'],
        alphaOver: keys([0, 1], [0.84, 1], [1, 0]), glow: 0.18,
      });
    }

    // 4. The framed mesh screen, lying flat above the floor in 3D and a foreshortened band in the 2D view.
    fx.shape(sieveMesh, {
      name: 'sieve', dur: DURATION, pos: [0, height, 0], facing: 'floor',
      size: [(u: number): number => width * show(u), (u: number): number => depth * show(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { cells: mesh, rim: 0.075, wire: 0.022 },
    });

    // 5. The large pieces the mesh holds back: solid tumbling chunks clustered on top of the screen.
    //    They jostle outward a little as the fine load lands, but never fall through.
    const chunkPos = (): [number, number, number] => [0.18 * width, 0.05, chunkY];
    const settleAt = (u: number): number => settle(tAt(u));
    fx.mesh({
      name: 'stones', geometry: 'chunks', dur: DURATION,
      count: Math.max(1, Math.round(chunks * fx.intensity)),
      pos: chunkPos,
      radius: (u: number): number => ringR * (0.88 + 0.12 * settleAt(u)) * show(u),
      size: (u: number): number => chunkSize * (0.85 + 0.15 * settleAt(u)) * show(u),
      variation: 0.4, rot: (u: number): number => 0.45 + 0.2 * settleAt(u),
      spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.28, emissive: 0.02,
      fallback: {
        shape: pebble, spec: {
          name: 'stones', dur: DURATION,
          pos: (): [number, number] => [0.18 * width, chunkY * 0.9], facing: 'floor',
          size: (u: number): number => chunkSize * 1.65 * (0.85 + 0.15 * settleAt(u)) * show(u),
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.1,
        },
      },
    });

    fx.sound('hiss', { at: POUR_AT, volume: 0.32, pitch: 1.12 });
  },
});
