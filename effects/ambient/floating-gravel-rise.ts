import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

type P = 'count' | 'spread' | 'size' | 'lift' | 'buoyancy' | 'tumble' | 'grit' | 'dust';

const DUR = 3.2;

// Loose gravel trembles and breaks free of the ground: faceted pebbles tumble up in space,
// fine grit and dust lift with them in a three-dimensional volume, and contact rings mark the
// loosened soil on the floor.
function floatGravel(fx: Fx<P>, calm: boolean): void {
  const { count, spread, size, lift, buoyancy, tumble, grit, dust } = fx.p as Record<P, number>;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = Math.max(1, fx.look.chunk);
  const calmK = calm ? 0.5 : 1;
  const patch = spread * k;
  const stoneCount = Math.max(1, Math.round(count * fx.intensity * calmK));
  const stoneBase = 0.15 * size * k;
  const spin = tumble * (calm ? 0.16 : 1);
  const phase = fx.rand.angle();

  // 1. The pebbles: solid faceted chunks in three staggered rings filling the patch, tumbling upward.
  // The lift ripples outward from the centre; buoyancy is a real upward acceleration (negative
  // gravity), scaled by the game's gravity option. Rings alternate their main shade between
  // secondary and accent so both roles carry a real share of the lifted stone.
  const rings = [
    { frac: 0.34, at: 0, radius: 0.28, fallback: true, body: 'secondary' as const },
    { frac: 0.36, at: 0.15, radius: 0.63, fallback: false, body: 'accent' as const },
    { frac: 0.3, at: 0.3, radius: 0.96, fallback: false, body: 'secondary' as const },
  ];
  for (const g of rings) {
    fx.mesh({
      name: 'stones',
      geometry: 'chunks',
      at: g.at,
      dur: DUR - g.at,
      count: Math.max(1, Math.round(stoneCount * g.frac)),
      radius: patch * g.radius,
      rot: phase + g.radius,
      pos: [0, 0, 0.02],
      size: (u) => stoneBase * keys([0, 0.45], [0.09, 1], [0.8, 0.94], [0.97, 0], [1, 0])(u),
      variation: 0.42,
      speed: 0.24 * k,
      lift: lift * k,
      gravity: -buoyancy * k,
      drag: 1.6,
      spin,
      tilt: 0.24,
      color: 'primary',
      color2: g.body,
      color3: g.body === 'accent' ? 'secondary' : 'accent',
      rim: 0.62,
      emissive: flat ? 0.1 : soft ? 0.24 : 0.16,
      erode: keys([0, 0], [0.7, 0], [0.96, 1], [1, 1]),
      fallback: g.fallback
        ? {
            shape: disc,
            spec: {
              dur: DUR,
              pos: [0, 0.04],
              size: patch * 0.95,
              color: 'primary',
              color2: 'secondary',
              alpha: keys([0, 0], [0.12, 0.5], [0.7, 0.36], [0.95, 0], [1, 0]),
              p: { radius: 0.62, hole: -0.1, bloom: 0 },
            },
          }
        : 'none',
    });
  }

  // 2. Fine grit shaken loose from the soil: a spatial slab across the whole patch with real
  // depth (`depth`), depth drag and depth curl, lifting in a fan through the air above it.
  fx.field({
    name: 'grit',
    sprite: 'mote',
    count: Math.max(1, Math.round(440 * grit * fx.intensity * calmK * (flat ? 0.5 : 1))),
    emit: 0.85,
    life: [0.8, 1.7],
    from: { shape: 'box', w: patch * 1.85, h: 0.12, at: [0, 0.07] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.18 * k, 0.7 * k],
    gravity: -buoyancy * 0.85 * k,
    drag: 2.5,
    depth: patch * 1.85,
    dragZ: 2.5,
    flow: { strength: 0.16 * k, scale: 0.6, scroll: 0.8, z: 0.14 },
    size: [0.03 * size * k / Math.sqrt(chunk), 0.07 * size * k / Math.sqrt(chunk)],
    sizeOver: keys([0, 0.28], [0.16, 1], [0.74, 0.84], [1, 0]),
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.08, 0.26),
    glow: 0.13,
  });

  // 3. Dust puffs swelling up with the stones, then thinning away.
  fx.field({
    name: 'dust',
    sprite: 'puff',
    count: Math.max(1, Math.round(74 * fx.intensity * calmK * (flat ? 0.55 : 1))),
    at: 0.02,
    emit: 1,
    life: [0.8, 1.6],
    from: { shape: 'box', w: patch * 1.7, h: 0.16, at: [0, 0.1] },
    dir: Math.PI / 2,
    spread: 0.95,
    speed: [0.12 * k, 0.48 * k],
    gravity: -buoyancy * 0.7 * k,
    drag: 2.2,
    depth: patch * 1.7,
    dragZ: 2.2,
    flow: { strength: 0.2 * k, scale: 0.75, scroll: 0.5, z: 0.1 },
    size: [0.13 * dust * k / chunk, 0.3 * dust * k / chunk],
    sizeOver: keys([0, 0.22], [0.22, 1], [0.72, 0.94], [1, 0]),
    color: ['secondary', 'accent', 'primary'],
    alphaOver: fade(0.1, 0.3),
    glow: 0.04,
  });

  // 4. Contact marks on the floor: rings where pebbles pull free, and one spreading ground ring
  // as the lifting field engages. They are shapes, so wind and lift never move them off the floor.
  const spots = Math.min(5, Math.max(3, Math.round(count * 0.3 * calmK)));
  const radials = [0.28, 0.63, 0.96];
  for (let i = 0; i < spots; i++) {
    const band = i % 3;
    const ang = fx.rand.range(0, Math.PI * 2);
    const rad = patch * (radials[band] ?? 0.63) * fx.rand.range(0.88, 1.06);
    const base = fx.rand.range(0.15, 0.25) * k;
    fx.shape(ring, {
      name: 'marks',
      space: 'ground',
      at: (band === 0 ? 0 : band === 1 ? 0.15 : 0.3) + fx.rand.range(0, 0.05),
      dur: 0.9,
      pos: [Math.cos(ang) * rad, Math.sin(ang) * rad],
      size: keys([0, base * 0.35], [0.18, base], [1, base * 1.2]),
      color: 'accent',
      color2: 'secondary',
      alpha: keys([0, 0], [0.12, 0.9], [0.5, 0.62], [1, 0]),
      glow: soft ? 0.16 : 0.06,
      p: { radius: 0.6, width: keys([0, 0.2], [0.35, 0.14], [1, 0.05]), bloom: 0.5 },
    });
  }
  fx.shape(ring, {
    name: 'marks',
    space: 'ground',
    dur: 1.55,
    size: (u) => patch * (0.74 + 0.4 * ease.outCubic(u)),
    pos: [0, 0],
    color: 'secondary',
    color2: 'accent',
    alpha: keys([0, 0], [0.1, 0.9], [0.55, 0.55], [1, 0]),
    glow: soft ? 0.36 : 0.12,
    p: { radius: 0.73, width: keys([0, 0.16], [0.3, 0.13], [1, 0.02]), bloom: 0.7 },
  });

  fx.sound('rise', { volume: 0.42, pitch: 0.85 });
  fx.sound('pop', { at: 0.06, volume: 0.2, pitch: 0.78 });
}

export default defineEffect({
  id: 'ambient.floating-gravel-rise',
  title: 'Floating gravel',
  category: 'ambient',
  use: 'Place over loose gravel or a rubble patch when a lifting field or earth spell draws the pebbles gently into the air.',
  find: {
    en: ['floating gravel rising upward', 'pebbles lifting off the ground', 'gravel floating up', 'stones drifting upward', 'levitating pebbles'],
    zh: ['碎石向上漂浮', '石子缓缓升起', '沙砾悬浮上升', '地面碎石飘起', '悬浮浮石'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DUR,
  extent: 2,
  extentMax: 3.5,
  center: [0, 0.95],
  kind: 'debris',
  objects: [],
  elemental: true,
  params: {
    count: { default: 15, min: 8, max: 28, about: 'Number of pebbles lifted from the gravel patch.' },
    spread: { default: 1.15, min: 0.8, max: 1.55, about: 'Half width of the gravel patch on the ground.' },
    size: { default: 1, min: 0.7, max: 1.45, about: 'Scale of each tumbling pebble.' },
    lift: { default: 1.35, min: 0.75, max: 2, about: 'Initial upward speed of the pebbles in units per second.' },
    buoyancy: { default: 1.15, min: 0.45, max: 1.95, about: 'Upward acceleration of the lifting field.' },
    tumble: { default: 3.2, min: 0.6, max: 6.5, about: 'Spin rate of the tumbling pebbles.' },
    grit: { default: 1, min: 0.4, max: 2, about: 'Density of the fine grit shaken loose.' },
    dust: { default: 1, min: 0.5, max: 1.65, about: 'Size of the dust puffs rising with the stones.' },
  },
  variants: {
    boulderDrift: {
      about: 'A few heavy slate boulders drift slowly up out of a wide patch of dust.',
      colors: ['#8b98ad', '#3c4763', '#e6d3ab'],
      speed: 0.85,
      params: { count: 8, size: 1.45, lift: 0.85, buoyancy: 0.7, tumble: 1.2, spread: 1.35, grit: 0.55, dust: 0.85 },
    },
    dustyGust: {
      about: 'Ochre grit and thick dust blow up around quick small pebbles in a warm breeze.',
      colors: ['#e0a15a', '#8a4a2c', '#ffecb0', '#fff7d4'],
      speed: 1.1,
      params: { count: 13, size: 0.82, lift: 1.75, buoyancy: 1.5, tumble: 5.4, spread: 1.42, grit: 1.9, dust: 1.6 },
    },
    brightSpark: {
      about: 'A tight cluster of small bright pebbles pops upward fast and scatters.',
      colors: ['#8ef0d0', '#23808c', '#f4ffe8', '#ffffff'],
      speed: 1.2,
      params: { count: 26, size: 0.72, lift: 2, buoyancy: 1.7, tumble: 6.2, spread: 0.86, grit: 1.15, dust: 0.6 },
    },
  },
  build(fx) { floatGravel(fx, false); },
  reduced(fx) { floatGravel(fx, true); },
});
