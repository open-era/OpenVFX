import { clamp01, defineEffect, ease, fade, TAU } from '../../core/index.ts';
import type { Fx, MeshSpec } from '../../core/index.ts';
import { islandChart, islandCoast, islandFill, islandRipple } from '../../shapes/map-islands-pulse.ts';

type Params = 'islands' | 'mapSize' | 'pulseRate' | 'spread' | 'thickness' | 'pulseDepth' | 'echoes' | 'glints' | 'cells';

const DURATION = 3;
const RELEASE = 0.6;
// Chart card half-size in effect units at mapSize 1.
const CHART = 1.85;
// Every island shape (fill, coast, ripple) uses a quad 2.9 times the island's radius, so the outline sits at
// R_uv = 0.3448 * (1 + harmonics) and maps onto the solid's radius radius * (1 + harmonics).
const QUAD_K = 2.9;
// Solid island tiers, in island radii: base tier to BASE_H, inner plateau from BASE_H to TOP_H.
const BASE_H = 0.36;
const TOP_H = 0.7;
const PEAK = 0.55;
// Island slots on the chart: centre (map units), radius (map units), outline phase and whether it gets a plateau.
const SLOTS: readonly { x: number; y: number; r: number; phase: number; peak: boolean }[] = [
  { x: -0.6, y: 0.3, r: 0.46, phase: 0.7, peak: true },
  { x: 0.55, y: -0.3, r: 0.36, phase: 2.6, peak: true },
  { x: 0.3, y: 0.68, r: 0.26, phase: 4.4, peak: false },
  { x: -0.58, y: -0.74, r: 0.31, phase: 5.6, peak: false },
];

/** The outline radius (1 + harmonics) shared with shapes/map-islands-pulse.ts. */
const outlineR = (th: number, ph: number): number =>
  1 + 0.2 * Math.cos(2 * th + ph) + 0.14 * Math.cos(3 * th - 1.7 * ph)
  + 0.075 * Math.cos(4 * th + 0.9 * ph) + 0.05 * Math.cos(6 * th - 2.3 * ph);

/**
 * One island's solid: a base prism from the floor up to BASE_H, and, when `peak` is set, an inner plateau prism
 * of the same outline family from BASE_H to TOP_H. Coordinates are local [right, away, up] in island radii.
 */
function islandSolid(ph: number, peak: boolean, n = 26): MeshSpec['geometry'] {
  const positions: number[] = [];
  const indices: number[] = [];
  const tier = (scale: number, z0: number, z1: number): void => {
    const topCentre = positions.length / 3;
    positions.push(0, 0, z1);
    const bottomCentre = positions.length / 3;
    positions.push(0, 0, z0);
    const bottomStart = positions.length / 3;
    for (let i = 0; i < n; i += 1) {
      const th = (i / n) * TAU;
      const r = scale * outlineR(th, ph);
      positions.push(Math.cos(th) * r, Math.sin(th) * r, z0);
    }
    const topStart = positions.length / 3;
    for (let i = 0; i < n; i += 1) {
      const th = (i / n) * TAU;
      const r = scale * outlineR(th, ph);
      positions.push(Math.cos(th) * r, Math.sin(th) * r, z1);
    }
    for (let i = 0; i < n; i += 1) {
      indices.push(topCentre, topStart + i, topStart + (i + 1) % n);
      indices.push(bottomCentre, bottomStart + (i + 1) % n, bottomStart + i);
      indices.push(bottomStart + i, bottomStart + (i + 1) % n, topStart + (i + 1) % n);
      indices.push(bottomStart + i, topStart + (i + 1) % n, topStart + i);
    }
  };
  tier(1, 0, BASE_H);
  if (peak) tier(PEAK, BASE_H, TOP_H);
  return { kind: 'custom', positions, indices };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const P = p as Record<Params, number>;
  const pulses = Math.max(1, Math.round(P.pulseRate));
  const echoes = calm ? 1 : Math.max(1, Math.min(3, Math.round(P.echoes)));
  const cells = Math.max(2, Math.round(P.cells));
  const count = Math.max(1, Math.min(SLOTS.length, Math.round(P.islands)));
  const K = P.mapSize;
  // Nothing is left at the stop: every standing layer shrinks shut by the end of the release.
  const shrink = (e: number): number => 1 - ease.inOut(clamp01(e));
  const glintShrink = (e: number): number => 1 - ease.in(clamp01(e * 2));

  // ---- The chart card on the floor: the map the islands sit on.
  fx.shape(islandChart, {
    name: 'chart', space: 'ground', pos: [0, 0, 0.015], size: CHART * K,
    color: 'secondary', color2: 'accent', color3: 'accent', glow: 0.04,
    close: { size: shrink },
    p: { cells, frame: 0.09, grid: 0.04, trim: 0.03 },
  });

  for (let i = 0; i < count; i += 1) {
    const slot = SLOTS[i] as { x: number; y: number; r: number; phase: number; peak: boolean };
    const ph = slot.phase + fx.rand.range(-0.3, 0.3);
    const offset = fx.rand.next();
    const x = slot.x * K + fx.rand.range(-0.02, 0.02);
    const y = slot.y * K + fx.rand.range(-0.02, 0.02);
    const radius = slot.r * K;
    const beat = (u: number): number => (calm ? 0.38 : ((u * pulses + offset) % 1 + 1) % 1);
    // How bright the pulse is at this moment: 1 as a ripple is let go, fading to 0 before the next.
    const pulse = (u: number): number => (1 - beat(u)) ** 1.4;
    const depth = 0.25 + 0.75 * P.pulseDepth;
    const crest = (u: number): number => (calm ? 0.9 : u * TAU);

    // The solid island: green landmass with a raised plateau, standing on the chart.
    fx.mesh({
      name: 'islands', geometry: islandSolid(ph, slot.peak), size: radius, pos: [x, y, 0],
      color: 'good', color2: 'good', color3: 'gold', rim: 0.55, emissive: 0.12,
      close: { size: shrink },
      fallback: {
        shape: islandFill,
        spec: {
          name: 'islands', space: 'ground', pos: [x, y], size: radius * QUAD_K,
          color: 'good', color2: 'gold', color3: 'core', glow: 0.16,
          close: { size: shrink }, p: { phase: ph },
        },
      },
    });

    // The pulsing coastline that follows the island outline: steady green, flashing amber and hot with each beat.
    fx.shape(islandCoast, {
      name: 'coast', space: 'ground', pos: [x, y, 0.06], size: radius * QUAD_K,
      color: 'good', color2: 'gold', color3: 'core', glow: 0.28,
      close: { size: shrink },
      p: {
        phase: ph,
        width: (u: number): number => 0.075 * P.thickness * (0.85 + 0.35 * P.pulseDepth * pulse(u)),
        pulse: (u: number): number => depth * pulse(u),
        crest,
      },
    });

    // Ripples that leave the outline on each beat and thin away as they travel out.
    fx.shape(islandRipple, {
      name: 'ripples', space: 'ground', pos: [x, y, 0.05], size: radius * QUAD_K,
      color: 'gold', color2: 'core', glow: 0.3,
      close: { size: shrink },
      p: {
        phase: ph,
        beat: (u: number): number => (calm ? 0.45 : beat(u)),
        spread: P.spread * (calm ? 0.9 : 1),
        width: 0.095 * P.thickness,
        echoes,
      },
    });
  }

  // Glints lifting off the map over the islands: spatial motes above the floor in 3D, a shimmer across the chart in 2D.
  fx.sprites({
    name: 'glints', sprite: 'mote', space: 'ground',
    rate: P.glints * fx.intensity * (calm ? 0.5 : 1), life: [0.75, 1.5],
    from: { shape: 'box', w: 2.3 * K, h: 1.6 * K, at: [0, 0] },
    speed: [0.02, 0.08],
    size: [0.04, 0.075], sizeOver: fade(0.18, 0.4),
    alphaOver: fade(0.15, 0.35),
    color: ['core', 'gold', 'good'], glow: 0.6,
    depthOffset: (part) => 0.06 + 0.3 * part.u + 0.12 * part.r[3],
    close: { size: glintShrink },
  });

  fx.sound('hum', { loop: true, volume: 0.34, pitch: 0.9 + 0.06 * pulses });
}

export default defineEffect({
  id: 'ui.map-islands-pulse',
  title: 'Pulsing map islands',
  category: 'ui',
  use: 'Lay this pulsing archipelago on a tactical or world map to mark separate islands that are an objective or need attention.',
  find: {
    en: ['map islands pulsing green amber', 'pulsing islands on a map', 'archipelago map pulse', 'island outlines pulsing', 'tactical map island warning', 'objective islands pulse'],
    zh: ['地图岛屿脉冲', '绿色琥珀群岛地图', '岛屿轮廓脉动', '地图目标岛屿闪烁'],
  },
  events: ['objective', 'ui.target'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.5,
  kind: 'rings',
  objects: ['chart', 'islands'],
  params: {
    islands: { default: 3, min: 2, max: 4, about: 'Number of separate islands on the chart.' },
    mapSize: { default: 1, min: 0.75, max: 1.2, about: 'Overall size of the chart and its islands.' },
    pulseRate: { default: 3, min: 1, max: 5, about: 'Pulses each island sends out in three seconds, rounded to a whole number.' },
    spread: { default: 0.9, min: 0.5, max: 1.3, about: 'How far each ripple travels out from its island outline.' },
    thickness: { default: 1, min: 0.5, max: 2, about: 'Thickness of the glowing coast band and the ripples.' },
    pulseDepth: { default: 0.8, min: 0.25, max: 1, about: 'How strongly each pulse shifts the coast toward amber and swells it.' },
    echoes: { default: 2, min: 1, max: 3, about: 'Ripple rings visible at once around each island, rounded to a whole number.' },
    glints: { default: 22, min: 6, max: 40, about: 'Glints per second lifting off the map.' },
    cells: { default: 6, min: 4, max: 10, about: 'Grid cells across the chart, rounded to a whole number.' },
  },
  variants: {
    alert: {
      about: 'Rapid amber-red pulses across every island for an urgent map warning.',
      colors: ['#ff7a1a', '#ff2d55', '#ffe066'],
      params: { pulseRate: 5, pulseDepth: 1, spread: 1.15 },
    },
    radar: {
      about: 'A slow teal sweep with three trailing ripples around each island.',
      colors: ['#22e0ff', '#1e6bff', '#d6fbff'],
      params: { pulseRate: 1, echoes: 3, spread: 0.65, thickness: 0.85 },
    },
    archipelago: {
      about: 'Four larger islands with a denser chart and more glints for a wide map.',
      params: { islands: 4, mapSize: 1.15, thickness: 1.3, glints: 34, cells: 9 },
    },
    outlines: {
      about: 'Only the pulsing island outlines and ripples, with the chart and glints hidden.',
      params: { thickness: 1.4, pulseDepth: 0.95, spread: 1.1 },
      parts: { chart: { off: true }, glints: { off: true } },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
