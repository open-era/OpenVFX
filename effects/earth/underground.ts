import { bump, clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';
import { bit, rock, spoil, strata } from '../../shapes/earth-underground.ts';

const UP = Math.PI / 2;
// Lift the rock block so its base sits on the 3D floor (y = 0) while preserving the 2D layout around its middle.
const LIFT = 1.826;
// The block of rock, in units: its surface, the middle and half-height of its picture, and the half-height of the bit.
const SURFACE = 1.1 + LIFT;
const MID = -0.05 + LIFT;
const HALF = 1.85;
const BIT_HALF = 0.64;
// How far a full-depth hole goes down from the surface, in units.
const REACH = 2.6;
// The timeline, in seconds. The block grows open, the bit drops onto it, bores down, then lifts out while the
// cylinder it leaves shines; the whole picture draws itself in again, shrinking away, at the end.
const GROW = 0.22;
const APPROACH = 0.12;
const RETRACT = 0.32;
const TOTAL = 2.5;
const ENDING = 0.38;
const GLINT = 0.42;

/** The surface's uv height in the block's own picture. */
const TOP = (SURFACE - MID) / HALF;

export default defineEffect({
  id: 'earth.underground',
  title: 'Core sample',
  category: 'earth',
  kind: 'deform',
  objects: ['strata', 'spoil', 'core', 'bit'],
  use: 'A mine, a survey or a dig reveals what lies under the ground: play it on a mining, geology or digging action, centred over the spot where the drill goes in.',
  find: {
    en: ['core sample', 'drill', 'drilling', 'bore', 'borehole', 'strata', 'rock layers', 'geology', 'mining', 'survey', 'excavation', 'dig site'],
    zh: ['岩芯', '钻探', '钻孔', '地层', '岩层', '采矿', '勘探', '地质'],
  },
  events: ['break.stone', 'pickup.item', 'checkpoint'],
  timing: 'once',
  duration: TOTAL,
  extent: 2.2,
  center: [0, 2.08],
  // A block 1.35 times as wide has half-width 2.3; the bit stands about 2.5 above the surface at its highest.
  extentMax: 2.3,
  elemental: true,
  source: 'underground/core-sample-column',
  params: {
    layers: { default: 5, min: 3, max: 8, about: 'How many bands of rock the core shows, stacked from the surface down. Rounded to a whole number.' },
    diameter: { default: 1, min: 0.6, max: 1.6, about: 'Width of the cylinder the bit leaves, and of the bit that cuts it.' },
    speed: { default: 1, min: 0.8, max: 2.2, about: 'How fast the bit spins and bores down: low is a slow heavy drill, high a quick one that is done early.' },
    depth: { default: 0.9, min: 0.4, max: 1, about: 'How far down the bit goes, as a share of the block; 1 takes it nearly to the bottom.' },
    flutes: { default: 4, min: 2, max: 8, about: 'How many stripes of the helix wind round each wall of the bit.' },
    width: { default: 1, min: 0.8, max: 1.35, about: 'Width of the block of rock around the hole.' },
    grain: { default: 0.5, min: 0, max: 1, about: 'How speckled the rock is inside each band; 0 gives smooth bands.' },
    chips: { default: 5, min: 0, max: 12, about: 'How many chips of rock are thrown up at each of eight depths along the way; 0 for none.' },
    dust: { default: 14, min: 0, max: 40, about: 'How many puffs of dust rise from the mouth of the hole each second; 0 for none.' },
    pile: { default: 1, min: 0, max: 1.5, about: 'How tall the heaps of loose rock beside the hole grow; 0 for none.' },
  },
  variants: {
    sandstone: {
      about: 'Warm desert strata: eight fine bands of ochre and rust with a coarse grain.',
      colors: ['#d98b45', '#8f4a22', '#f0cf8e'], params: { layers: 8, grain: 0.9 },
    },
    coal: {
      about: 'A coal seam: a few thick bands of near-black and brown with a heavy dust cloud.',
      colors: ['#3b3b46', '#7a5a3c', '#a8a8b8'], params: { layers: 4, dust: 32, grain: 0.7, chips: 8 },
    },
    crystal: {
      about: 'A crystal vein: cold blue bands with no grain, a fast fine bit and no heaps of rubble.',
      colors: ['#37d7ff', '#2a62ff', '#d6fbff'], params: { layers: 6, grain: 0, flutes: 7, speed: 1.8 }, parts: { spoil: { off: true } },
    },
    wetSlate: {
      about: 'Two gleams sweep down a wet core of layered slate.',
      colors: ['#485858', '#293640', '#6a9499'], scale: 1.25,
      params: { layers: 8, diameter: 1.6, depth: 1, speed: 2, grain: 0.52, chips: 0, dust: 0 },
      parts: { strata: { off: true }, spoil: { off: true }, bit: { off: true }, light: { off: true } },
    },
    mini: {
      about: 'A small hand sample: a thin core of three bands, a short drill and only a little rubble.',
      scale: 0.65, params: { layers: 3, diameter: 0.7, depth: 0.7, chips: 2, dust: 6, pile: 0.5 },
    },
    clean: {
      about: 'A tidy lab sample: the bit and the core alone, with no dust, chips or heaps of rubble.',
      params: { layers: 6, grain: 0.15 }, parts: { dust: { off: true }, chips: { off: true }, spoil: { off: true } },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const bands = Math.round(fx.p.layers);
    const hw = 0.4 * fx.p.diameter;
    // The hole, and the walls of the bit that fill it: a wall 0.15 wide whose inner face stands 0.02 off the core.
    const wall = 0.18;
    const inner = hw + 0.02;
    const bore = inner + wall;
    const slabW = 1.7 * fx.p.width;
    const drillT = 0.9 / fx.p.speed;
    const depthY = SURFACE - REACH * fx.p.depth;
    const t0 = GROW + APPROACH;
    const t1 = t0 + drillT;
    const bitDur = APPROACH + drillT + RETRACT;
    const E0 = TOTAL - ENDING;
    // The bit's tip height at a time in seconds since the bit began: it drops onto the surface, bores down (quick at
    // first, slowing as it tires), then is pulled straight up.
    const tipAt = (tb: number): number => {
      if (tb <= APPROACH) return SURFACE + 0.15 * (1 - ease.out(clamp01(tb / APPROACH)));
      if (tb <= APPROACH + drillT) {
        const x = (tb - APPROACH) / drillT;
        return SURFACE - (SURFACE - depthY) * (0.55 * x + 0.45 * ease.out(x));
      }
      return depthY + (SURFACE + 0.45 - depthY) * ease.in(clamp01((tb - APPROACH - drillT) / RETRACT));
    };
    // The bore only goes down: once the bit rises it leaves the hole where it was cut.
    const cutAt = (t: number): number => {
      const tb = Math.min(Math.max(t - GROW, 0), APPROACH + drillT);
      return Math.min((tipAt(tb) - MID) / HALF, TOP + 0.1);
    };
    const scaleAt = (t: number): number => {
      if (t < GROW) return 0.1 + 0.9 * ease.outCubic(t / GROW);
      if (t > E0) return Math.max(0, 1 - ease.in((t - E0) / (ENDING - 0.08)));
      return 1;
    };
    // Two bands of light cross the finished core: one as the bit leaves it and, when the wait is long, one more.
    const sweepA = t1 + 0.1;
    const sweepB = E0 - GLINT - 0.08;
    const shineAt = (t: number): [number, number] => {
      const a = (t - sweepA) / GLINT;
      const b = (t - sweepB) / GLINT;
      const useB = sweepB >= sweepA + GLINT + 0.15 && b >= 0 && b <= 1;
      const k = useB ? b : a;
      const amt = k >= 0 && k <= 1 ? Math.sin(k * Math.PI) : 0;
      const low = cutAt(t1);
      return [TOP + 0.3 + (low - 0.3 - TOP - 0.3) * clamp01(k), amt];
    };
    const sized = (halfW: number): [(u: number) => number, (u: number) => number] => [
      (u) => halfW * scaleAt(u * TOTAL),
      (u) => HALF * scaleAt(u * TOTAL),
    ];

    // The solid block of rock standing behind the upright banded cutaway face (front face at away = 0, extending 0.72 back).
    const blockHalfW = slabW * 0.96;
    const blockBot = -HALF * 0.96;
    const blockTop = TOP * HALF;
    fx.mesh({
      name: 'strata', dur: TOTAL,
      geometry: {
        kind: 'extrude', depth: 0.72, bevel: 0.04,
        outline: [[-blockHalfW, blockBot], [blockHalfW, blockBot], [blockHalfW, blockTop], [-blockHalfW, blockTop]],
      },
      pos: [0, 0.36, MID], size: (u) => scaleAt(u * TOTAL), variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.38, emissive: 0, fallback: 'none',
    });
    // The upright block face, in bands, with the hole cut down through it.
    fx.shape(strata, {
      name: 'strata', dur: TOTAL, facing: 'upright', pos: [0, MID, 0.015], size: sized(slabW), color: 'primary', color2: 'secondary', color3: 'accent',
      p: { top: TOP, bands, grain: fx.p.grain, bore: (u) => bore * scaleAt(u * TOTAL), cut: (u) => cutAt(u * TOTAL) },
    });
    // Loose rock heaping up beside the hole as it deepens, set slightly ahead of the strata face.
    fx.shape(spoil, {
      name: 'spoil', dur: TOTAL, facing: 'upright', pos: [0, MID, 0.06], size: sized(slabW), color: 'primary', color2: 'secondary', color3: 'accent',
      p: { top: TOP, bore: (u) => bore * scaleAt(u * TOTAL), pile: (u) => scaleAt(u * TOTAL) * 0.3 * fx.p.pile * clamp01((SURFACE - tipAt(Math.max(0, u * TOTAL - GROW))) / Math.max(0.2, SURFACE - depthY)) },
    });
    // The cylinder the bit leaves standing, standing proud in front of the dark kerf, each band a clean stripe.
    fx.shape(rock, {
      name: 'core', dur: TOTAL, facing: 'upright', pos: [0, MID, 0.14], size: sized(hw / 0.94), color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        top: TOP, bands, grain: fx.p.grain, low: (u) => cutAt(u * TOTAL) + (u * TOTAL < t0 ? 0.08 : 0),
        shine: (u) => shineAt(u * TOTAL)[0], amt: (u) => shineAt(u * TOTAL)[1],
      },
    });

    // The bit: it drops on, spins down through the rock in front of the core, then rises clear and shrinks away.
    const bitScale = keys([0, 0.1], [0.08, 1], [(APPROACH + drillT + RETRACT * 0.45) / bitDur, 1], [(APPROACH + drillT + RETRACT * 0.9) / bitDur, 0]);
    fx.shape(bit, {
      name: 'bit', at: GROW, dur: bitDur, facing: 'upright',
      pos: (u): Vec3 => [0, tipAt(u * bitDur) + 0.9 * BIT_HALF, 0.26],
      size: [(u) => (bore + 0.16) * bitScale(u), (u) => BIT_HALF * bitScale(u)],
      color: 'core', color2: 'secondary', color3: 'accent', glow: 0.3,
      p: { inner: (u) => inner * bitScale(u), wall: (u) => wall * bitScale(u), barrel: 0.33, shaft: (u) => 0.11 * bitScale(u), phase: (u) => u * bitDur * 3 * (0.8 + 0.2 * fx.p.speed), flutes: fx.p.flutes },
    });

    // Dust puffing in space from the mouth of the hole while it bores.
    if (fx.p.dust > 0) {
      fx.sprites({
        name: 'dust', sprite: 'puff', at: t0, dur: drillT, rate: fx.p.dust * n, life: [0.45, 0.75],
        from: { shape: 'box', w: 2 * bore, h: 0.1, at: [0, SURFACE + 0.05] }, dir: UP, spread: 1, speed: [0.5, 1.3], drag: 1.2, gravity: -0.5,
        depthOffset: (p) => 0.16 + (p.r[3]! - 0.5) * (bore * 1.1) * (0.3 + 0.7 * p.u),
        size: [0.12, 0.2], sizeOver: ramp(0.6, 1.5), alpha: 0.75, alphaOver: bump(0.25), rot: [0, 6.28],
        color: ['secondary', 'primary', 'accent'], glow: 0.1,
      });
    }

    // Chips of rock flung up and outward in space from the tip at eight depths on the way down.
    const chips = Math.round(fx.p.chips);
    if (chips >= 1) {
      for (let i = 0; i < 8; i += 1) {
        const ti = APPROACH + ((i + 0.5) / 8) * drillT;
        fx.sprites({
          name: 'chips', sprite: 'shard', at: GROW + ti, count: chips * n, emit: 0.04, life: [0.3, 0.5],
          from: { shape: 'box', w: 2 * bore, h: 0.1, at: [0, tipAt(ti)] }, dir: UP, spread: 2.4, speed: [1.5, 3.5], gravity: 7, drag: 1.5,
          depthOffset: (p) => 0.22 + (p.r[3]! - 0.2) * (bore * 1.4 + 0.35) * (0.25 + 0.85 * p.u),
          size: [0.05, 0.1], sizeOver: ramp(1, 0.2), color: ['primary', 'core', 'secondary', 'accent'], glow: 0.2,
        });
      }
    }

    fx.light({
      name: 'light', at: t0, dur: drillT + RETRACT, pos: [0, SURFACE], color: 'primary', radius: 3.5,
      intensity: keys([0, 0.2], [0.2, 0.8], [1, 0.1]),
    });
    fx.feel({ at: t0, shake: 0.1 });
    fx.sound('charge', { at: 0.05, volume: 0.6 });
    fx.sound('heavy', { at: t0, volume: 0.7 });
    fx.sound('sparkle', { at: sweepA, volume: 0.5 });
  },
});
