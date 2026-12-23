import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { copingTileLip, groutDrainSeam, overflowWaterSheet } from '../../shapes/water-pool-gutter-overflow-sheet.ts';

type Params =
  | 'sheetThickness'
  | 'fallHeight'
  | 'lipCurve'
  | 'sheetWidth'
  | 'tileWarp'
  | 'flowSpeed'
  | 'beadRate'
  | 'groutMist';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel), so stepped themes loop cleanly.
const PERIOD = 2;
const OPEN = 0.28;
const RELEASE = 0.6;
const ROOM = 1.15;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const W = fx.p.sheetWidth * k;
  // Anchor the drain at the floor and fit the full upright fall above the play origin.
  const H = 0.76 * fx.p.fallHeight * k;
  const thick = fx.p.sheetThickness;
  const curve = fx.p.lipCurve;
  const warp = calm ? fx.p.tileWarp * 0.35 : fx.p.tileWarp;
  // Whole cycles per 2 s period so the standing water flow and refracted tile wobble loop seamlessly.
  const cycles = calm ? 0 : Math.max(1, Math.round(fx.p.flowSpeed));
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Vertical architectural layout (y up): rounded coping stone clearly crowned at top, water sheet arching over
  // the curved rim and thinning through the upper-middle drop, then breaking into falling beads over a clean
  // vertical fall zone onto the tiled deck grout seam at bottom.
  const yDeck = 0;
  const yTop = 1.2 * H;
  const copingHalfW = 0.52 * W * ROOM;
  const copingHalfH = (0.18 + 0.08 * curve) * ROOM;

  const sheetHalfW = 0.48 * W * ROOM;
  const sheetHalfH = (0.28 + 0.075 * thick) * H * ROOM;
  const ySheet = yTop - 0.06 * H - sheetHalfH * 0.72;
  const yBreak = ySheet - sheetHalfH * 0.48;

  const filmDepth = (0.055 + 0.055 * thick) * k;
  const deckHalfW = 0.55 * W * ROOM;
  const deckHalfH = 0.42 * ROOM;

  // Release curves: everything drains and retracts cleanly together by e = 0.58, and quad size shrinks to 0 by e = 0.68.
  const closeSheet = keys([0, 1], [0.42, 0.28], [0.58, 0]);
  const closeSlab = keys([0, 1], [0.3, 0.82], [0.56, 0]);
  const closeDeck = keys([0, 1], [0.32, 0.78], [0.56, 0]);
  const closeQuad = keys([0, 1], [0.52, 0.88], [0.68, 0]);
  const closeSprites = { size: keys([0, 1], [0.28, 0]) };

  const copingBase = { curve, warp, phase };
  const sheetBase = { thick, curve, warp, phase };
  const deckBase = { width: 0.88, phase };

  // ---- 1. Rounded mosaic coping stone rim (opening handoff -> standing loop)
  fx.shape(copingTileLip, {
    name: 'copingLip',
    loop: false,
    dur: OPEN,
    pos: [0, yTop, -filmDepth * 0.35],
    facing: 'upright',
    size: [copingHalfW, copingHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.4,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...copingBase, cycles: 0, open: ramp(0.22, 1, ease.outCubic) },
    close: { size: closeQuad, p: { open: closeSlab } },
  });
  fx.shape(copingTileLip, {
    name: 'copingLip',
    at: OPEN,
    pos: [0, yTop, -filmDepth * 0.35],
    facing: 'upright',
    size: [copingHalfW, copingHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.4,
    p: { ...copingBase, cycles, open: 1 },
    close: { size: closeQuad, p: { open: closeSlab } },
  });

  // ---- 2. Wet deck lip & recessed grout seam catching the falling beads
  fx.shape(groutDrainSeam, {
    name: 'deckGrout',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, yDeck],
    size: [deckHalfW, deckHalfH],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.62,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...deckBase, cycles: 0, wet: ramp(0.18, 1, ease.outCubic) },
    close: { size: closeQuad, p: { wet: closeDeck } },
  });
  fx.shape(groutDrainSeam, {
    name: 'deckGrout',
    space: 'ground',
    at: OPEN,
    pos: [0, yDeck],
    size: [deckHalfW, deckHalfH],
    color: 'secondary',
    color2: 'core',
    color3: 'accent',
    glow: flat ? 0 : 0.62,
    p: { ...deckBase, cycles, wet: 1 },
    close: { size: closeQuad, p: { wet: closeDeck } },
  });

  // ---- 3. Glassy overflowing water sheet bending mosaic tiles underneath and breaking into scalloped bead tongues
  fx.shape(overflowWaterSheet, {
    name: 'overflowSheet',
    loop: false,
    dur: OPEN,
    pos: [0, ySheet, filmDepth * 0.35],
    facing: 'upright',
    size: [sheetHalfW, sheetHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.74,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...sheetBase, cycles: 0, fill: ramp(0.14, 1, ease.outCubic) },
    close: { size: closeQuad, p: { fill: closeSheet } },
  });
  fx.shape(overflowWaterSheet, {
    name: 'overflowSheet',
    at: OPEN,
    pos: [0, ySheet, filmDepth * 0.35],
    facing: 'upright',
    size: [sheetHalfW, sheetHalfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.74,
    p: { ...sheetBase, cycles, fill: 1 },
    close: { size: closeQuad, p: { fill: closeSheet } },
  });

  // Wet streaks wrap forward over the bullnose and run down the sheet into the bead line.
  const wEdge = 0.41 * W;
  fx.sprites({
    name: 'overflowSheet',
    sprite: 'streak',
    rate: calm ? 0 : 28,
    life: PERIOD / Math.max(4, 2 * cycles),
    from: { shape: 'point', at: [0, yTop] },
    flight: { from3d: { shape: 'sphere', at: [0, yTop, 0], r: filmDepth * 0.25 } },
    speed: 0,
    size: [0.026, 0.048],
    color: ['primary', 'core', 'secondary'],
    glow: flat ? 0 : 0.45,
    close: closeSprites,
    each(p) {
      const t = p.u;
      const curl = Math.min(1, t * 4);
      p.x += (2 * p.r[0] - 1) * wEdge + warp * 0.018 * Math.sin(TAU * (t + p.r[2]));
      p.y -= (yTop - yBreak) * t * t;
      p.z += filmDepth * (0.45 + 0.5 * p.r[2] - curve * (1 - curl) ** 2);
      p.size *= Math.sin(Math.PI * t) * (0.6 + 0.4 * thick);
      p.rot = DOWN;
      p.aspect = 2 + 3 * t;
    },
  });

  // ---- 4. Water beads breaking off the thinning lower edge and dropping onto the deck under real gravity
  const beadRate = fx.p.beadRate * fx.intensity * (calm ? 0.45 : 1);
  const fallGap = Math.max(0.35, yBreak - yDeck);
  const speedBoost = 0.88 + 0.08 * cycles;
  const beadSizeScale = 0.84 + 0.2 * thick;
  if (beadRate > 0) {
    fx.sprites({
      name: 'fallingBeads',
      sprite: 'drop',
      rate: beadRate,
      life: [0.34, 0.5],
      from: { shape: 'point', at: [0, yBreak] },
      flight: { from3d: { shape: 'sphere', at: [0, yBreak, filmDepth * 0.35], r: filmDepth * 0.5 }, tilt: 0.2, dragZ: 2 },
      each(p) {
        const x = (2 * p.r[0] - 1) * wEdge;
        p.x += x;
        p.y += sheetHalfH * (0.08 * Math.sin(5 * Math.PI * x / sheetHalfW + phase * TAU) - 0.1 * thick);
        p.size *= Math.max(0, Math.min(1, (p.y - yDeck) / filmDepth));
      },
      dir: DOWN,
      spread: 0.14,
      speed: [0.55 * fallGap * speedBoost, 0.85 * fallGap * speedBoost],
      gravity: 5.2 * fallGap,
      drag: 0.22,
      size: [0.068 * beadSizeScale, 0.11 * beadSizeScale],
      aspect: pix ? [1.3, 1.8] : [1.5, 2.25],
      rot: 'velocity',
      sizeOver: flat
        ? keys([0, 0.55], [0.16, 1], [0.76, 0.88], [0.95, 0])
        : keys([0, 0.4], [0.16, 1], [0.82, 0.85], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.08, 0.22),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.82,
      close: closeSprites,
    });
    // Final drip release when the overflow stops: a few last beads drop cleanly off the receding edge.
    fx.sprites({
      name: 'fallingBeads',
      when: 'stop',
      sprite: 'drop',
      count: Math.max(3, Math.round(beadRate * 0.25)),
      emit: 0.07,
      life: [0.2, 0.32],
      from: { shape: 'point', at: [0, yBreak] },
      flight: { from3d: { shape: 'sphere', at: [0, yBreak, filmDepth * 0.35], r: filmDepth * 0.4 }, tilt: 0.12, dragZ: 2 },
      each(p) { p.x += (2 * p.r[0] - 1) * wEdge * 0.85; },
      dir: DOWN,
      spread: 0.16,
      speed: [0.7 * fallGap, 1.1 * fallGap],
      gravity: 5.8 * fallGap,
      size: [0.06 * beadSizeScale, 0.095 * beadSizeScale],
      aspect: pix ? [1.3, 1.8] : [1.4, 2.1],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.9], [0.68, 0.72], [1, 0]) : keys([0, 0.9], [1, 0.15]),
      alphaOver: flat ? undefined : fade(0.05, 0.3),
      color: ['core', 'primary', 'accent'],
      glow: flat ? 0 : 0.75,
    });
  }

  // ---- 5. Fine deck splash droplets popping briefly where beads vanish into the grout seam
  // Max life 0.4 s divides PERIOD (2 s) cleanly for exact seamless looping.
  const mistRate = calm ? 0 : fx.p.groutMist * fx.intensity;
  const wDeck = 0.45 * W;
  if (mistRate > 0) {
    fx.sprites({
      name: 'groutSplashes',
      sprite: 'mote',
      rate: mistRate,
      life: [0.22, 0.4],
      from: { shape: 'point', at: [0, yDeck + 0.04] },
      flight: { from3d: { shape: 'sphere', at: [0, yDeck + 0.04, filmDepth * 0.35], r: 0.04 }, tilt: 0.2, dragZ: 1.7 },
      each(p) { p.x += (2 * p.r[0] - 1) * wDeck; },
      dir: UP,
      spread: 2.05,
      speed: [0.8, 1.65],
      gravity: 6.4,
      drag: 1.7,
      size: [0.06, 0.105],
      sizeOver: flat
        ? keys([0, 0.58], [0.18, 1], [0.68, 0.74], [0.92, 0])
        : keys([0, 0.42], [0.2, 1], [1, 0.18]),
      alphaOver: flat ? undefined : fade(0.06, 0.35),
      color: ['accent', 'core', 'primary'],
      glow: flat ? 0 : 0.88,
      close: closeSprites,
    });
  }

  // ---- 6. Wet coping-lip shimmer light
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, yTop * 0.55],
    color: 'primary',
    intensity: (u) => 0.72 + 0.18 * Math.cos(u * TAU * Math.max(1, cycles)),
    radius: W * 1.9,
    close: { alpha: keys([0, 1], [0.62, 0]) },
  });

  // Opening surge, continuous gentle overflow sound (stops on release), and final bead vanish pop.
  fx.sound('sweep', { loop: false, volume: 0.38, pitch: 1.15 });
  fx.sound('rain', { loop: true, volume: 0.42, pitch: 1.24 });
  fx.sound('pop', { when: 'stop', volume: 0.34, pitch: 1.32 });
}

export default defineEffect({
  id: 'water.pool-gutter-overflow-sheet',
  title: 'Pool Gutter Overflow Sheet',
  category: 'water',
  kind: 'liquid',
  objects: ['copingLip', 'deckGrout'],
  source: 'pool-gutter-overflow-sheet/mosaic-coping-lip-sheet',
  use: 'A thin glassy sheet of water slides over a rounded mosaic pool coping lip, bends the tile lines beneath it, and breaks into beads that drop into the deck grout.',
  find: {
    en: [
      'pool gutter overflow sheet',
      'pool overflow',
      'coping stone water',
      'waterfall lip sheet',
      'mosaic pool rim',
      'gutter trickle',
      'infinity pool edge',
      'spilling water veil',
    ],
    zh: ['泳池溢水帘', '池边流水幕', '马赛克池沿水流', '水帘溢流', '池边滴水'],
  },
  events: ['weather.rain'],
  timing: 'sustained',
  duration: PERIOD,
  attack: OPEN,
  release: RELEASE,
  extent: 1.48,
  // At max sheetWidth (2.9) and fallHeight (2.25), deck reaches 1.84 wide and beads drop to ~2.15 units.
  extentMax: 2.35,
  elemental: true,
  params: {
    sheetThickness: {
      default: 1,
      min: 0.45,
      max: 1.85,
      about: 'Thickness and fullness of the glassy water sheet sliding over the coping lip.',
    },
    fallHeight: {
      default: 1.35,
      min: 0.75,
      max: 2.25,
      about: 'Vertical drop in units from the rounded coping stone down to the tiled deck grout.',
    },
    lipCurve: {
      default: 1,
      min: 0.4,
      max: 1.85,
      about: 'Curvature and bullnose overhang of the rounded coping stone bending the water sheet.',
    },
    sheetWidth: {
      default: 1.85,
      min: 0.95,
      max: 2.9,
      about: 'Width of the overflowing coping rim and falling water veil, in units.',
    },
    tileWarp: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'How strongly the sliding water film bends and wobbles the mosaic tile lines underneath.',
    },
    flowSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Whole flow wave cycles per 2 s period; rounded to an integer so the loop stays seamless.',
    },
    beadRate: {
      default: 24,
      min: 0,
      max: 52,
      about: 'Water beads breaking off the thinning lower edge per second; 0 for none.',
    },
    groutMist: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Fine splash droplets popping from the deck grout seam per second; 0 for none.',
    },
  },
  variants: {
    mosaicAzure: {
      about: 'Sunlit Mediterranean pool tiles: bright turquoise water over deep cobalt mosaic with lively bead drops.',
      colors: ['#20c4f4', '#105aa0', '#7cf0ff', '#ffffff'],
      params: {
        sheetThickness: 1.18,
        tileWarp: 1.45,
        beadRate: 32,
        groutMist: 22,
      },
    },
    stormSpill: {
      about: 'A rain-swollen pool overflow: a wide, thick, fast-surging teal curtain with heavy dripping beads and deck spray.',
      colors: ['#38b2ac', '#1b4965', '#9ae6b4', '#f0fff4'],
      params: {
        sheetWidth: 2.55,
        sheetThickness: 1.65,
        fallHeight: 1.85,
        flowSpeed: 4,
        beadRate: 48,
        groutMist: 32,
      },
    },
    quietTrickle: {
      about: 'A calm late-night pool edge: a narrow, thin indigo film with gentle wobble, slow flow and no deck mist.',
      colors: ['#5a7dff', '#263485', '#a6c1ff', '#eef4ff'],
      speed: 0.72,
      params: {
        sheetWidth: 1.15,
        sheetThickness: 0.55,
        fallHeight: 1.0,
        flowSpeed: 1,
        beadRate: 10,
        groutMist: 0,
      },
      parts: { groutSplashes: { off: true } },
    },
    capSuds: {
      about: 'White suds spill over a small rounded cap in thick drips and flecks of foam.',
      colors: ['#f7fcff', '#bad5e2', '#e4f5ff', '#ffffff'],
      speed: 0.62,
      glow: 0,
      intensity: 0.34,
      density: 2.8,
      scale: 1.65,
      params: {
        sheetWidth: 1.6,
        sheetThickness: 1.8,
        fallHeight: 0.75,
        lipCurve: 1.8,
        tileWarp: 0.4,
        flowSpeed: 1,
        beadRate: 15,
        groutMist: 36,
      },
      parts: {
        copingLip: { colors: ['#3477a0', '#194265', '#418dc1', '#96d7f9'] },
        deckGrout: { off: true },
        fallingBeads: { size: 0.78 },
        groutSplashes: { size: 2.65 },
        light: { off: true },
      },
    },
    lanternGold: {
      about: 'A warm courtyard pool under evening lamps: amber-gold water bending bronze mosaic tiles over a deeply curved stone lip.',
      colors: ['#f59e0b', '#92400e', '#fde68a', '#fffbeb'],
      params: {
        lipCurve: 1.72,
        tileWarp: 1.8,
        sheetThickness: 1.25,
        beadRate: 28,
        groutMist: 18,
      },
    },
    tankOverflow: {
      about: 'A brim-full steel water tank spilling over its rim: a wide, fast blue sheet breaks into heavy white spray and mist.',
      colors: { primary: '#39b9ec', secondary: '#3d586a', accent: '#8899a6', core: '#f4fcff' },
      glow: 0.8,
      density: 1.35,
      params: {
        sheetWidth: 2.75,
        sheetThickness: 1.75,
        fallHeight: 1.5,
        lipCurve: 1.3,
        tileWarp: 0.55,
        flowSpeed: 4,
        beadRate: 52,
        groutMist: 36,
      },
      parts: {
        fallingBeads: { size: 1.2 },
        groutSplashes: { size: 1.8 },
      },
    },
    indigoVatSpill: {
      about: 'Indigo dye waves rolling over a dark wooden vat rim: a wide, thick violet-blue spill breaking into heavy dye beads.',
      colors: ['#3d2bc4', '#1a1060', '#9187ff', '#ece9ff'],
      params: {
        sheetWidth: 2.45,
        sheetThickness: 1.62,
        fallHeight: 1.62,
        lipCurve: 1.65,
        tileWarp: 2,
        flowSpeed: 4,
        beadRate: 40,
        groutMist: 22,
      },
      parts: {
        copingLip: { colors: ['#241309', '#5c3417', '#b47a40'] },
        deckGrout: { colors: ['#261a12', '#3a2c7a', '#b9b0ff'] },
      },
    },
    kettleSoupSurge: {
      about: 'A rich golden broth surges over a dark cast-iron kettle lip in a short, thick curved spill with chunky droplets.',
      colors: ['#cf6f1a', '#6e3310', '#ffc75f', '#ffeccb'],
      speed: 1.15,
      glow: 0.65,
      params: {
        sheetWidth: 1.7,
        sheetThickness: 1.8,
        fallHeight: 0.85,
        lipCurve: 1.85,
        tileWarp: 0.4,
        flowSpeed: 4,
        beadRate: 20,
        groutMist: 14,
      },
      parts: {
        copingLip: { colors: ['#3a332d', '#1b1613', '#7d6a55', '#d9b98a'] },
        deckGrout: { colors: ['#2b211b', '#7a4a16', '#ffd37a'] },
        fallingBeads: { size: 1.35 },
        groutSplashes: { size: 1.7 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
