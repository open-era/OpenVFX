import { clamp01, defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { soilRidgeRelief } from '../../shapes/soil-ridge-relief.ts';

type Params =
  | 'ridges'
  | 'length'
  | 'reach'
  | 'breadth'
  | 'relief'
  | 'rise'
  | 'warp'
  | 'cracks'
  | 'clods'
  | 'clodSize'
  | 'dust'
  | 'dustSize';

const DURATION = 1.5;
const GROUPS = 4;

function smooth(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

/** Builds the full and reduced-motion (`calm`) plays from the same layers. */
function buildHeave(fx: Fx<Params>, calm: boolean): void {
  const { ridges, length, reach, breadth, relief, rise, warp, cracks, clods, clodSize, dust, dustSize } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;

  // The soil swells up over `rise` seconds, holds, then sinks back and is gone before the end.
  const heave = (u: number): number => {
    const t = u * DURATION;
    const tSettle = rise + 0.42;
    const settleSpan = DURATION - 0.24 - tSettle;
    return smooth(t / rise) * (1 - smooth((t - tSettle) / settleSpan));
  };

  const ridgeCount = Math.max(1, Math.round(ridges));
  const spacing = (2 * reach) / ridgeCount;
  const offset = fx.rand.range(0, TAU);
  const phaseOff = fx.rand.range(0, TAU);

  // 1. The parallel ridges themselves, swelling out of the ground plane.
  fx.shape(soilRidgeRelief, {
    name: 'ridges',
    space: 'ground',
    dur: DURATION,
    size: [length * 1.06, reach * 1.08],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: (u) => (heave(u) > 0.02 ? 1 : 0),
    glow: soft ? 0.08 : 0,
    p: {
      halfX: length,
      halfY: reach,
      ridges: ridgeCount,
      breadth,
      relief,
      heave,
      warp,
      phase: (u) => phaseOff + 1.55 * u * DURATION,
      crack: cracks,
      offset,
    },
  });

  // Emitters sit along the ridge crests; the heave wave reaches them from left to right.
  const emitters: { x: number; y: number; t: number }[] = [];
  for (let g = 0; g < GROUPS; g += 1) {
    const row = ridgeCount > 1 ? g % ridgeCount : 0;
    const ridgeY = -reach + (row + 0.5) * spacing;
    const frac = (g + 0.5) / GROUPS;
    const x = (frac * 1.62 - 0.81) * length + fx.rand.range(-0.08, 0.08);
    const t = 0.04 + frac * rise * 0.9 + fx.rand.range(0, 0.03);
    emitters.push({ x, y: ridgeY + fx.rand.range(-0.08, 0.08), t });
  }

  const clodCount = Math.max(1, Math.round((clods * n) / GROUPS));
  const crumbCount = Math.max(2, Math.round((clods * 1.8 * n) / GROUPS));
  const puffCount = Math.max(1, Math.round((dust * n) / GROUPS));
  const bounce = calm ? 0.72 : 1;
  const clodSpeed = 1.55 * k * bounce;
  const crumbSpeed = 0.9 * k * bounce;
  const puffSpeed = 0.24 * k * bounce;

  for (const e of emitters) {
    // 2. Heavy soil clods thrown up and falling back under gravity.
    fx.sprites({
      name: 'clods',
      sprite: 'shard',
      at: e.t,
      emit: 0.03,
      count: clodCount,
      life: [0.36, 0.56],
      from: { shape: 'box', w: spacing * 0.55, h: spacing * 0.42, at: [e.x, e.y] },
      flight: { from3d: { shape: 'sphere', at: [e.x, e.y, 0.06], r: spacing * 0.3 }, tilt: 0.9, dragZ: 0.8 },
      dir: Math.PI / 2,
      spread: 1.25,
      speed: [clodSpeed, clodSpeed * 2.1],
      gravity: 8,
      drag: 0.5,
      size: [clodSize * k * 0.55, clodSize * k],
      aspect: [1.05, 1.6],
      rot: [0, TAU],
      spin: [-4, 4],
      sizeOver: keys([0, 0.55], [0.1, 1], [0.62, 0.86], [0.84, 0], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.12 : 0,
    });

    // 3. Fine soil crumbs and grit kicked up with the clods.
    fx.sprites({
      name: 'crumbs',
      sprite: 'shard',
      at: e.t + 0.01,
      emit: 0.06,
      count: crumbCount,
      life: [0.28, 0.44],
      from: { shape: 'box', w: spacing * 0.95, h: spacing * 0.62, at: [e.x, e.y] },
      flight: { from3d: { shape: 'sphere', at: [e.x, e.y, 0.04], r: spacing * 0.42 }, tilt: 1.0, dragZ: 0.9 },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [crumbSpeed, crumbSpeed * 2.7],
      gravity: 4.5,
      drag: 1.6,
      size: [clodSize * k * 0.22, clodSize * k * 0.42],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.6, 0.82], [0.82, 0], [1, 0]),
      color: ['primary', 'accent', 'secondary'],
      glow: soft ? 0.12 : 0,
    });

    // 4. Low dust puffs that lift off the heaving soil.
    fx.sprites({
      name: 'dust',
      sprite: 'puff',
      at: e.t + 0.05,
      emit: 0.08,
      count: puffCount,
      life: [0.36, 0.55],
      from: { shape: 'box', w: spacing * 0.95, h: spacing * 0.55, at: [e.x, e.y] },
      flight: { from3d: { shape: 'sphere', at: [e.x, e.y, 0.08], r: spacing * 0.42 }, tilt: 0.55, dragZ: 1.4 },
      dir: Math.PI / 2,
      spread: 1.0,
      speed: [puffSpeed, puffSpeed * 3.1],
      gravity: -0.7,
      drag: 1.8,
      size: [dustSize * k * 0.55, dustSize * k],
      sizeOver: keys([0, 0.5], [0.32, 1], [0.68, 0.92], [0.86, 0], [1, 0]),
      alpha: 0.85,
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.18 : 0,
    });
  }

  fx.feel({ at: rise * 0.7, shake: 0.14 });
  fx.sound('hum', { at: 0.02, pitch: 0.55, volume: 0.32 });
  fx.sound('heavy', { at: rise * 0.65, pitch: 0.7, volume: 0.36 });
}

export default defineEffect({
  id: 'earth.soil-ridges-heave',
  title: 'Soil ridges heave up',
  category: 'earth',
  use: 'Play on open ground when the earth swells and lifts, such as a quake, a burrower or a summoned tremor, so parallel ploughed ridges rise, crack, throw clods and settle.',
  find: {
    en: ['soil ridges heaving up', 'soil ridges heave', 'earth ridges rising', 'ground heaving up', 'ploughed soil swelling', 'tilled earth ridges lift', 'earth swell ridges'],
    zh: ['泥土垄脊隆起', '土壤隆起', '地面拱起', '土垄翻起'],
  },
  events: ['land.heavy', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  extentMax: 2.8,
  kind: 'deform',
  objects: [],
  params: {
    ridges: { default: 5, min: 3, max: 7, about: 'Number of parallel soil ridges; rounded to a whole number.' },
    length: { default: 1.45, min: 1.0, max: 1.9, about: 'Half-length of the ridges along the ground.' },
    reach: { default: 1.2, min: 0.85, max: 1.4, about: 'Half-depth of the soil patch across the ridges.' },
    breadth: { default: 0.78, min: 0.55, max: 0.9, about: 'Width of each ridge as a share of its spacing.' },
    relief: { default: 0.8, min: 0.3, max: 1, about: 'Contrast of the lit ridge flanks and shaded troughs.' },
    rise: { default: 0.38, min: 0.24, max: 0.56, about: 'Seconds the soil takes to heave up before it settles.' },
    warp: { default: 0.35, min: 0, max: 0.8, about: 'Sideways wobble of the ridge lines in ridge widths; 0 for straight ridges.' },
    cracks: { default: 0.75, min: 0.25, max: 1, about: 'Depth of the fissures opening along the ridge feet.' },
    clods: { default: 26, min: 10, max: 44, about: 'Number of soil clods thrown up by the heave.' },
    clodSize: { default: 0.12, min: 0.07, max: 0.17, about: 'Half-width of the largest clod.' },
    dust: { default: 22, min: 8, max: 36, about: 'Number of dust puffs lifting off the ridges.' },
    dustSize: { default: 0.26, min: 0.16, max: 0.38, about: 'Half-width of the largest dust puff.' },
  },
  variants: {
    quaked: {
      about: 'A hard quake tears more, sharper ridges and throws heavy clods and thick dust.',
      colors: ['#b9793e', '#5b3418', '#ffd68a'],
      params: { ridges: 7, length: 1.7, reach: 1.35, breadth: 0.86, relief: 1, rise: 0.28, warp: 0.5, cracks: 1, clods: 42, clodSize: 0.15, dust: 34, dustSize: 0.32 },
    },
    smallPatch: {
      about: 'A small, quick heave ripples only a short patch of three narrow ridges.',
      params: { ridges: 3, length: 1.05, reach: 0.9, breadth: 0.68, relief: 0.65, rise: 0.28, warp: 0.22, cracks: 0.45, clods: 12, clodSize: 0.085, dust: 10, dustSize: 0.2 },
    },
    heavyEarth: {
      about: 'A slow, deep swell lifts broad ridges under a thick haze with only a few big clods.',
      params: { ridges: 4, length: 1.8, reach: 1.35, breadth: 0.9, relief: 0.9, rise: 0.54, warp: 0.25, cracks: 0.55, clods: 16, clodSize: 0.16, dust: 36, dustSize: 0.38 },
    },
    dustyDry: {
      about: 'Dry pale soil lifts in thin ridges with almost no clods and a wide drifting dust cloud.',
      colors: ['#d8c08f', '#8a6a3d', '#fff2cc'],
      params: { ridges: 6, breadth: 0.62, relief: 0.7, rise: 0.34, warp: 0.45, cracks: 0.35, clods: 10, clodSize: 0.08, dust: 36, dustSize: 0.34 },
    },
    sunBakedMud: {
      about: 'Sun-baked mud swells into a few broad, deeply cracked crusts that bulge upward with barely a clod or dust.',
      colors: ['#c9854f', '#6b3f24', '#ffe3b0'],
      params: { ridges: 3, length: 1.55, reach: 1.25, breadth: 0.9, relief: 1, rise: 0.5, warp: 0.12, cracks: 1, clods: 10, clodSize: 0.07, dust: 8, dustSize: 0.18 },
    },
  },
  build(fx) {
    buildHeave(fx, false);
  },
  reduced(fx) {
    buildHeave(fx, true);
  },
});
