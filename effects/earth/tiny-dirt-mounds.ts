import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dirtMoundsFlat, dirtScuff } from '../../shapes/dirt-mounds-emerge.ts';

type Params =
  | 'mounds'
  | 'spread'
  | 'moundSize'
  | 'rise'
  | 'sink'
  | 'crumbs'
  | 'crumbSize'
  | 'dust'
  | 'puffSize';

const DURATION = 1.9;
const OUTER_AT = 0.12;
const TAIL = 0.04;

const unit = clamp01;

/** Shared builder for the full-motion and reduced-motion (`calm`) plays. */
function buildMounds(fx: Fx<Params>, calm: boolean): void {
  const { mounds, spread, moundSize, rise, sink, crumbs, crumbSize, dust, puffSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const R = spread * k;
  const S = moundSize * k;
  const sinkAt = DURATION - sink - TAIL;
  const turnA = fx.rand.angle();
  const turnB = fx.rand.angle();
  const phase = fx.rand.range(0, TAU);

  // Split the heaps into a few rounded domes and many smaller clod clumps, all scattered over the patch.
  const total = Math.max(2, Math.round(mounds));
  const domeCount = Math.min(4, Math.max(1, Math.round(total * 0.28)));
  const clumpCount = Math.max(1, total - domeCount);

  // How a heap pushes up over time: a quick pop with a small overshoot, easing to rest.
  const growAt = (t: number): number =>
    calm ? ease.outCubic(unit(t / rise)) : ease.outBack(unit(t / rise));
  const sinkAtT = (t: number): number => ease.in(unit((t - sinkAt) / sink));

  // One mesh layer's timing, shared by the mesh and its 2D fallback so the two projections stay in step.
  const meshTime = (at: number) => {
    const dur = DURATION - at;
    return {
      dur,
      size: (u: number): number => S * growAt(u * dur) * (1 - 0.85 * sinkAtT(at + u * dur)),
      erode: (u: number): number => sinkAtT(at + u * dur),
      open: (u: number): number => 1.4 * unit((u * dur) / (rise + 0.06)),
      close: (u: number): number => 1.5 * unit((at + u * dur - sinkAt) / (sink + 0.06)),
    };
  };

  // Ground geometry shared by the two flat fallbacks.
  const flatSpec = (marks: number, size: number, phaseOff: number) => {
    const Rf = R * 1.02;
    const depth = Rf * 0.42;
    const bottom = -depth * 0.92 - 0.08 * size;
    const top = depth * 0.92 + 1.18 * size;
    const qy = 0.5 * (top - bottom);
    const cy = 0.5 * (top + bottom);
    return {
      size: [Rf * 0.92 + size * 1.4, qy] as [number, number],
      pos: [0, cy] as [number, number],
      params: {
        radius: Rf,
        depth,
        marks,
        size,
        phase: phase + phaseOff,
        base: cy,
        lit: 1,
      },
    };
  };

  // 1. Scuffed soil marks on the ground where the heaps break through, drawn first so the heaps stand on them.
  fx.shape(dirtScuff, {
    name: 'scuffs',
    space: 'ground',
    dur: DURATION,
    size: R * 1.28,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: keys([0, 0], [0.06, 1], [0.9, 1], [0.96, 0], [1, 0]),
    glow: soft ? 0.1 : 0.02,
    p: {
      radius: R,
      marks: Math.min(8, Math.max(1, Math.round(total * 0.5))),
      open: (u: number) => 1.35 * unit((u * DURATION) / (rise + 0.08)),
      close: (u: number) => 1.6 * unit((u * DURATION - sinkAt) / (sink + 0.05)),
      phase: phase * 0.7,
      lit: 1,
    },
  });

  // 2. The little dirt heaps themselves: rounded domes for the main heaps.
  const inner = meshTime(0);
  const innerFlat = flatSpec(domeCount, S, 0.4);
  fx.mesh({
    name: 'mounds',
    geometry: 'dome',
    dur: inner.dur,
    count: domeCount,
    size: inner.size,
    radius: R * 0.62,
    rot: turnA,
    variation: 0.82,
    erode: inner.erode,
    rim: 0.72,
    emissive: 0.18,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    fallback: {
      shape: dirtMoundsFlat,
      spec: {
        name: 'mounds',
        dur: inner.dur,
        pos: innerFlat.pos,
        size: innerFlat.size,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: keys([0, 0], [0.06, 1], [0.9, 1], [0.96, 0], [1, 0]),
        glow: soft ? 0.12 : 0.03,
        p: { ...innerFlat.params, open: inner.open, close: inner.close },
      },
    },
  });

  // 3. Many smaller clod heaps scattered further out, pushing up a beat later.
  const outer = meshTime(OUTER_AT);
  const outerFlat = flatSpec(Math.min(8, clumpCount), S * 0.62, 2.7);
  fx.mesh({
    name: 'mounds',
    geometry: 'chunks',
    at: OUTER_AT,
    dur: outer.dur,
    count: clumpCount,
    pos: [0, 0, 0.06 * S],
    size: (u: number) => outer.size(u) * 0.62,
    radius: R * 0.86,
    rot: turnB,
    variation: 0.92,
    speed: 0,
    lift: 0,
    gravity: 0,
    spin: 0,
    erode: outer.erode,
    rim: 0.55,
    emissive: 0.15,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    fallback: {
      shape: dirtMoundsFlat,
      spec: {
        name: 'mounds',
        at: OUTER_AT,
        dur: outer.dur,
        pos: outerFlat.pos,
        size: outerFlat.size,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        alpha: keys([0, 0], [0.06, 1], [0.9, 1], [0.96, 0], [1, 0]),
        glow: soft ? 0.12 : 0.03,
        p: { ...outerFlat.params, open: outer.open, close: outer.close },
      },
    },
  });

  // 4. Loose dirt crumbs and grit kicked up across the patch in 3D, falling back under gravity.
  const speedK = (calm ? 0.72 : 1) * k;
  fx.field({
    name: 'crumbs',
    sprite: 'shard',
    at: 0.03,
    emit: Math.min(0.8, rise * 1.6 + 0.2),
    count: Math.max(2, Math.round(crumbs * fx.intensity)),
    life: [0.42, 0.72],
    from3d: { shape: 'box', w: R * 1.7, h: 0.14, d: R * 1.7, at: [0, 0.06, 0] },
    dir: Math.PI / 2,
    spread: 1.4,
    tilt: 0.55,
    speed: [0.9 * speedK, 2.6 * speedK],
    gravity: 5.4,
    drag: 0.9,
    dragZ: 0.9,
    size: [crumbSize * k * 0.55, crumbSize * k],
    aspect: [1.0, 1.5],
    rot: [0, TAU],
    spin: [-5, 5],
    sizeOver: keys([0, 0.55], [0.12, 1], [0.6, 0.85], [0.85, 0], [1, 0]),
    color: ['primary', 'accent', 'secondary'],
    glow: soft ? 0.12 : 0.03,
  });

  // 5. Low dust puffs lifting off the disturbed soil across the whole patch.
  fx.field({
    name: 'dust',
    sprite: 'puff',
    at: 0.05,
    emit: Math.min(0.8, rise * 1.7 + 0.2),
    count: Math.max(0, Math.round(dust * fx.intensity)),
    life: [0.5, 0.85],
    from3d: { shape: 'box', w: R * 1.7, h: 0.16, d: R * 1.7, at: [0, 0.1, 0] },
    dir: Math.PI / 2,
    spread: 1.6,
    tilt: 0.5,
    speed: [0.12 * speedK, 0.5 * speedK],
    gravity: -0.35,
    drag: 1.3,
    dragZ: 1.4,
    size: [puffSize * k * 0.6, puffSize * k],
    sizeOver: keys([0, 0.45], [0.3, 1], [0.7, 0.95], [1, 0.05]),
    alphaOver: keys([0, 0], [0.16, 0.85], [0.62, 0.6], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    glow: soft ? 0.14 : 0.03,
  });

  fx.feel({ at: 0.1, shake: calm ? 0.03 : 0.1 });
  fx.sound('hum', { at: 0.02, pitch: 0.5, volume: 0.28 });
  fx.sound('pop', { at: 0.08, pitch: 0.7, volume: 0.3 });
}

export default defineEffect({
  id: 'earth.tiny-dirt-mounds',
  title: 'Tiny dirt mounds emerge',
  category: 'earth',
  use: 'Play on open ground when little dirt heaps push up across an area, such as buried creatures stirring or a scattered summon, so clusters of tiny soil mounds rise, toss crumbs and settle back.',
  find: {
    en: [
      'tiny dirt mounds emerging everywhere',
      'tiny dirt mounds',
      'dirt mounds popping up',
      'little earth heaps rising',
      'soil mounds emerging',
      'ground heaps appearing',
      'scattered dirt clods pop up',
    ],
    zh: ['小土堆冒出', '土包冒出来', '泥土小丘', '地面冒出小土堆', '到处冒土堆'],
  },
  events: ['spawn', 'land.heavy'],
  timing: 'once',
  duration: DURATION,
  extent: 2.4,
  extentMax: 3.4,
  kind: 'growth',
  objects: [],
  params: {
    mounds: { default: 14, min: 5, max: 24, about: 'Number of little dirt heaps pushing up across the patch; rounded to a whole number.' },
    spread: { default: 1.55, min: 1.0, max: 2.1, about: 'Radius of the patch the heaps push up in.' },
    moundSize: { default: 0.26, min: 0.16, max: 0.42, about: 'Size of the largest dirt heap.' },
    rise: { default: 0.34, min: 0.18, max: 0.55, about: 'Seconds a heap takes to push up out of the ground.' },
    sink: { default: 0.5, min: 0.28, max: 0.7, about: 'Seconds the heaps take to crumble and sink away at the end.' },
    crumbs: { default: 90, min: 30, max: 160, about: 'Number of loose dirt crumbs thrown up from the patch.' },
    crumbSize: { default: 0.085, min: 0.05, max: 0.11, about: 'Half-width of the largest dirt crumb.' },
    dust: { default: 24, min: 0, max: 44, about: 'Number of dust puffs lifted off the patch; 0 for none.' },
    puffSize: { default: 0.3, min: 0.18, max: 0.42, about: 'Half-width of the largest dust puff.' },
  },
  variants: {
    gardenSprouts: {
      about: 'Pale garden soil pushes up many small heaps with lighter crumbs and a thin dust.',
      colors: ['#b7834c', '#5e3d1f', '#ffe0a3'],
      params: { mounds: 20, moundSize: 0.22, spread: 1.65, rise: 0.28, crumbs: 130, dust: 16 },
    },
    mudGeysers: {
      about: 'Fewer, bigger wet mud heaps rise slowly and throw heavy clods with thick dust.',
      colors: ['#5b4630', '#2b1e12', '#c79b62'],
      params: { mounds: 9, moundSize: 0.42, spread: 1.75, rise: 0.52, sink: 0.68, crumbs: 150, crumbSize: 0.1, dust: 42, puffSize: 0.4 },
    },
    quickTiny: {
      about: 'A quick flutter of many tiny heaps that pop up and vanish fast with light crumbs.',
      colors: ['#9c7b4d', '#4a3418', '#ffe9b8'],
      params: { mounds: 24, moundSize: 0.17, spread: 1.9, rise: 0.18, sink: 0.3, crumbs: 70, crumbSize: 0.05, dust: 12 },
    },
    dustyHaze: {
      about: 'Dry sandy heaps barely rise under a wide drifting haze of pale dust and few crumbs.',
      colors: ['#d8c08f', '#8a6a3d', '#fff2cc'],
      params: { mounds: 14, moundSize: 0.24, spread: 1.9, rise: 0.32, crumbs: 40, crumbSize: 0.05, dust: 44, puffSize: 0.42 },
    },
  },
  build(fx) {
    buildMounds(fx, false);
  },
  reduced(fx) {
    buildMounds(fx, true);
  },
});
