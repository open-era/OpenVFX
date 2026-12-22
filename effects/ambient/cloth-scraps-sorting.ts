import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'count' | 'size' | 'dropHeight' | 'pileGap' | 'flutter' | 'fall' | 'spin';

const DURATION = 3.6;
const PART_NAMES = ['leftScraps', 'midScraps', 'rightScraps'] as const;
const PILE_ROLES: readonly Role[] = ['primary', 'secondary', 'accent'];

/** A falling cloth scrap flutters in, then leaves as its pile takes over. */
const scrapGrow = keys([0, 0.55], [0.06, 1], [0.8, 1], [0.94, 0]);
const scrapFade = keys([0, 0], [0.05, 1], [0.8, 1], [0.94, 0]);
/** How far each scrap is gathered toward its colour heap over its fall. */
const gather = keys([0, 0], [0.08, 0.03], [0.4, 0.66], [0.62, 0.92], [0.78, 0.95], [1, 0.95]);
/** Resting heap scraps fade in as they arrive and leave together at the end. */
const heapFade = keys([0, 0], [0.12, 1], [0.84, 1], [1, 0]);
const heapSize = keys([0, 0.45], [0.12, 1], [0.84, 1], [1, 0.35]);
/** Sort trails sweep out ahead of the scraps and close. */
const trailWidth = keys([0, 0], [0.12, 1], [0.68, 1], [1, 0]);
const lintFade = keys([0, 0], [0.1, 1], [0.7, 0.9], [1, 0]);
const lintSize = keys([0, 0.5], [0.1, 1], [0.7, 1], [1, 0.35]);
const poolSize = keys([0, 0], [0.22, 1], [0.78, 1], [0.95, 0]);

/**
 * A mixed cloud of coloured cloth scraps tumbles down through the air and separates by colour into three heaps on
 * the floor: primary on the left, secondary in the middle and accent on the right. Each heap has its own swept
 * sort trail and a soft woven pool on the ground; fine lint drifts around the fall.
 */
function assemble(fx: Fx<Controls>, calm: boolean): void {
  const { count, size, dropHeight, pileGap, flutter, fall, spin } = fx.p as Record<Controls, number>;
  const k = Math.sqrt(fx.intensity);
  const pace = calm ? 0.5 : 1;
  const seedX = fx.rand.range(-0.16, 0.16);
  const seedZ = fx.rand.range(-0.14, 0.14);
  const seedPhase = fx.rand.angle();
  const cloudW = 1.6 + 0.2 * pileGap;
  const topY = dropHeight;
  const pileY = 0.1 + size;
  const heapW = Math.min(0.42, pileGap * 0.4);
  const pileXs = [-pileGap, 0, pileGap];

  for (let index = 0; index < pileXs.length; index += 1) {
    const pileX = pileXs[index] as number;
    const part = PART_NAMES[index] ?? 'leftScraps';
    const role = PILE_ROLES[index] ?? 'primary';

    // Falling scraps: one mixed cloud high above the floor, each colour gathered toward its own heap in space.
    fx.sprites({
      name: part, sprite: 'shard',
      count: Math.round(count * fx.intensity),
      life: calm ? [2.65, 2.9] : [2.6, 3.0],
      emit: 0.1,
      from: { shape: 'box', w: cloudW, h: 0.5, at: [seedX, topY] },
      dir: -Math.PI / 2, spread: 2.5,
      speed: calm ? [0.08, 0.22] : [0.18, 0.55],
      gravity: fall * (calm ? 0.65 : 1),
      drag: 2.2,
      pull: { to: [pileX, pileY], over: gather },
      wobble: calm ? { amp: 0.02, freq: 2 } : { amp: flutter * 0.7, freq: 3.2 },
      size: [size * 0.85, size * 1.18],
      aspect: [1.15, 1.8],
      sizeOver: scrapGrow,
      alphaOver: scrapFade,
      color: role,
      glow: 0.22,
      depthOffset: (p) => {
        const settle = ease.inOut(clamp01((p.u - 0.45) / 0.32));
        const cloudZ = (p.r[3] - 0.5) * 1.15 + seedZ;
        const restZ = (p.r[2] - 0.5) * 0.6 + seedZ * 0.4;
        const flutterZ = Math.sin(p.age * 2.8 + p.r[0] * TAU + seedPhase) * (0.1 + 0.55 * flutter) * (1 - settle) * pace;
        return cloudZ * (1 - settle) + restZ * settle + flutterZ;
      },
      each: (p) => {
        const settle = ease.inOut(clamp01((p.u - 0.45) / 0.32));
        const spinNow = spin * (calm ? 0.12 : 1);
        const rockAmp = calm ? 0.06 : (0.6 + 0.4 * p.r[1]) * (0.55 + 8.5 * flutter);
        const rock = rockAmp * Math.sin(p.age * (4.2 + 1.4 * p.r[2]) + p.r[0] * TAU) * (1 - settle);
        const tumble = p.r[0] * TAU + spinNow * (0.45 + 0.9 * p.r[1]) * p.age * (1 - 0.45 * settle) + rock;
        const rest = p.r[2] * TAU + (p.r[1] - 0.5) * 0.6;
        p.rot = tumble * (1 - settle) + rest * settle;
      },
    });

    // Resting heap: tumbled scraps settle into the colour heap as the falling ones arrive.
    fx.field({
      name: part, sprite: 'shard',
      count: Math.max(10, Math.round(count * 2.5 * fx.intensity)),
      at: 1.4, emit: 1,
      life: calm ? [1.05, 1.12] : [1.05, 1.15],
      from3d: {
        shape: 'box',
        at: [pileX, 0.08 + size * 0.6, seedZ * 0.4],
        w: heapW, h: 0.1 + 0.7 * size, d: 0.38 + 0.8 * size,
      },
      rot: [0, TAU],
      size: [size * 0.9, size * 1.25],
      aspect: [1.15, 1.75],
      sizeOver: heapSize,
      alphaOver: heapFade,
      color: role,
      glow: 0.42,
    });

    // Soft colour pool on the floor beneath the heap, the sorting station's contact mark.
    fx.shape(disc, {
      name: 'floor', space: 'ground', at: 0.45, dur: 3.05,
      pos: [pileX, 0, 0.02],
      size: [(u) => (0.4 + 1.2 * size) * k * poolSize(u), (u) => (0.3 + 0.9 * size) * k * poolSize(u)],
      color: role, color2: role,
      alpha: 0.38, glow: 0.1,
      p: { radius: 0.86, hole: -0.1, bloom: 0.5 },
    });

    // Swept sort trail in space: a curved band from the mixed cloud to this colour's heap.
    const dirZ = index === 0 ? -0.42 : index === 1 ? 0.3 : 0.42;
    const phase = seedPhase + index * 2.1;
    const topX = seedX * 0.7;
    const topRibY = topY + 0.35 + 0.1 * size;
    const botX = pileX * 0.97;
    const botY = 0.24 + size * 0.7;
    const path = (s: number, _u: number): Vec3 => {
      const q = clamp01(s);
      const reach = Math.pow(q, 1.25);
      const x = topX + (botX - topX) * reach + Math.sin(Math.PI * q) * 0.16 * Math.sin(phase + q * 3.1);
      const y = topRibY + (botY - topRibY) * Math.pow(q, 1.15) + Math.sin(Math.PI * q) * (0.14 + 0.4 * size);
      const z = dirZ * Math.sin(Math.PI * q) + Math.sin(TAU * q + phase) * (0.1 + 0.5 * seedZ);
      return [x, y, z];
    };
    fx.ribbon({
      name: 'sortTrails', at: 0.1, dur: 1.8, segments: 26,
      path,
      head: (u) => ease.outCubic(clamp01(u / 0.58)),
      tail: (u) => ease.inOut(clamp01((u - 0.2) / 0.68)),
      width: (u) => (0.11 + 0.04 * size) * trailWidth(u) * Math.min(1.35, k),
      taper: (s) => Math.pow(Math.sin(Math.PI * clamp01(s)), 0.65),
      color: ['core', role], alpha: 1, glow: 0.55,
    });
  }

  // Fine lint and fluff loosened from the scraps drifts down through the fall.
  fx.field({
    name: 'lint', sprite: 'mote',
    count: Math.max(24, Math.round(90 * fx.intensity)),
    at: 0.08, emit: 1.3,
    life: calm ? [1.2, 1.45] : [1.3, 1.7],
    from3d: { shape: 'box', at: [seedX, topY * 0.92, 0], w: 2.1, h: 0.75, d: 1.0 },
    dir: -Math.PI / 2, spread: 2.5, tilt: 0.35,
    speed: calm ? [0.06, 0.2] : [0.15, 0.55],
    gravity: calm ? 0.25 : 0.65, drag: 1.6,
    flow: { strength: calm ? 0.04 : 0.15, scale: 0.55, scroll: 1.2, z: calm ? 0.02 : 0.08 },
    size: [0.016, 0.04], sizeOver: lintSize, alphaOver: lintFade,
    color: ['core', 'accent', 'primary'], glow: 0.75,
  });

  fx.sound('sweep', { at: 0.12, volume: calm ? 0.16 : 0.22, pitch: 0.95 });
  fx.sound('pop', { at: 1.65, volume: calm ? 0.1 : 0.14, pitch: 1.15 });
}

export default defineEffect({
  id: 'ambient.cloth-scraps-sorting',
  title: 'Coloured cloth scraps sorting',
  category: 'ambient',
  use: 'Play over a work surface when a mixed heap of coloured cloth scraps flutters down and sorts itself into three heaps by colour.',
  find: {
    en: ['coloured cloth scraps sorting', 'sorting fabric scraps', 'cloth offcuts sorting into piles', 'coloured rags separating by colour', 'fabric scraps tumbling into heaps'],
    zh: ['彩色碎布分类', '碎布分拣', '布片按颜色分开', '彩色布条整理入堆'],
  },
  events: ['pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 1.5,
  extentMax: 2.25,
  center: [0, 1.25],
  kind: 'debris',
  objects: [],
  params: {
    count: { default: 14, min: 8, max: 22, about: 'Cloth scraps in each of the three colours.' },
    size: { default: 0.11, min: 0.07, max: 0.15, about: 'Half-width of a cloth scrap.' },
    dropHeight: { default: 2, min: 1.3, max: 2.7, about: 'Height the mixed scraps tumble down from.' },
    pileGap: { default: 1.05, min: 0.8, max: 1.45, about: 'Distance of the outer heaps from the middle one.' },
    flutter: { default: 0.13, min: 0.05, max: 0.22, about: 'Sideways sway and rocking of each falling scrap.' },
    fall: { default: 2.6, min: 1.6, max: 4, about: 'How heavily the scraps drop before they sort.' },
    spin: { default: 4.5, min: 2, max: 8, about: 'Tumbling speed of falling scraps in radians per second.' },
  },
  variants: {
    pastel: {
      about: 'Small soft scraps drift down slowly into pale heaps with a wide, lazy sway.',
      colors: ['#ff9ec4', '#84c8ff', '#ffe27a'],
      params: { count: 18, size: 0.08, dropHeight: 2.25, flutter: 0.21, fall: 1.9, spin: 3.2 },
    },
    heavy: {
      about: 'A thick armful of broad heavy scraps drops fast and slaps into wide heaps.',
      colors: ['#c9542c', '#7a2d5e', '#e8b04a'],
      params: { count: 22, size: 0.14, dropHeight: 2.4, pileGap: 1.15, flutter: 0.06, fall: 3.8, spin: 5.5 },
      speed: 1.05,
    },
    brisk: {
      about: 'Tiny scraps tumble quickly and snap into tight, widely spaced heaps.',
      colors: ['#2ec4b6', '#3d6bff', '#f7f06d'],
      params: { count: 10, size: 0.07, dropHeight: 1.6, pileGap: 1.3, flutter: 0.2, fall: 3.4, spin: 8 },
      speed: 1.15,
    },
    gentle: {
      about: 'A slow, nearly windless fall drops a few scraps into three narrow close heaps.',
      params: { count: 9, size: 0.11, dropHeight: 1.5, pileGap: 0.82, flutter: 0.05, fall: 1.7, spin: 2.2 },
      speed: 0.85,
    },
  },
  build(fx) { assemble(fx, false); },
  reduced(fx) { assemble(fx, true); },
});
