import { bump, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { domedLightPeg, pegBoardGrid } from '../../shapes/light-peg-board-light-pegs.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'boardSize' | 'pressDepth' | 'seatFlash' | 'pegSize' | 'holeGrid' | 'haloSpread' | 'sparks' | 'motes';

const UP = Math.PI / 2;
/** Total one-shot press, seat-flash, and steady glow duration in seconds. */
const DUR = 1.05;
/** Exact fraction of DUR when the peg clicks home into the central pinhole (0.27 s). */
const SEAT_U = 0.26;
/** Board square half-size inside its quad half-size, leaving room for outer spill glow. */
const BOARD_UV = 0.74;

/** Both standard and reduced-motion versions share one builder; `calm` presses gently without shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const B = fx.p.boardSize;
  const k = Math.sqrt(fx.intensity);
  const depth = fx.p.pressDepth;
  const flashStr = fx.p.seatFlash;
  const pegScale = fx.p.pegSize;
  const grid = Math.round(fx.p.holeGrid);
  const spread = fx.p.haloSpread;
  const scale = B / 1.5;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const boardQuad = B / BOARD_UV;
  const pegQuad = 0.6 * pegScale * scale;
  const liftY = (calm ? 0.22 : 0.52) * depth * scale;
  const liftX = (calm ? 0.08 : 0.22) * depth * scale;
  const bodyDur = DUR * 0.85;
  const seatBodyU = (DUR * SEAT_U) / bodyDur;

  // ---- 1. Perforated pegboard tile (`pegBoard`) lighting up radially when the peg seats.
  fx.shape(pegBoardGrid, {
    name: 'pegBoard', dur: bodyDur,
    size: (u) => {
      const enter = u < 0.1 ? 0.65 + 0.35 * ease.outCubic(u / 0.1) : 1;
      const leave = u > 0.75 ? 1 - ease.in(Math.min(1, (u - 0.75) / 0.21)) : 1;
      const s = enter * leave;
      return boardQuad * (s < (flat ? 0.34 : 0.08) ? 0 : s);
    },
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.25,
    p: {
      halfSize: BOARD_UV,
      grid,
      // Spill wakes abruptly at seatBodyU, spikes brightly on the flash, then settles into a steady warm glow.
      spill: (u) => flashStr * keys([0, 0.14], [seatBodyU - 0.03, 0.2], [seatBodyU + 0.04, 1.5], [0.5, 0.98], [0.82, 0.92], [1, 0])(u),
      spread,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Soft backlit seat-flash bloom pool on soft themes (`seatFlash`).
  if (soft) {
    fx.shape(glow, {
      name: 'seatFlash', at: DUR * (SEAT_U - 0.02), dur: DUR * 0.56,
      size: (u) => (0.85 + 0.65 * spread) * scale * (0.65 + 0.35 * ease.outCubic(Math.min(1, u * 3))),
      color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => Math.min(0.85, 0.55 * flashStr) * keys([0, 0], [0.1, 1], [0.35, 0.55], [0.75, 0.45], [1, 0])(u),
      p: { power: 1.75 },
    });
  }

  // ---- 3. Tactile click-seat confirmation ring expanding from the center pinhole (`seatFlash`).
  if (flat) {
    fx.shape(solidRing, {
      name: 'seatFlash', at: DUR * SEAT_U, dur: 0.24, size: (0.78 + 0.45 * spread) * scale,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.24, 0.84, ease.outCubic), width: ramp(0.13 * Math.sqrt(chunk), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'seatFlash', at: DUR * SEAT_U, dur: 0.26, size: (0.78 + 0.45 * spread) * scale,
      color: 'primary', color2: 'core', glow: 0.95, alpha: keys([0, 0.9], [0.22, 0.95], [1, 0]),
      p: { radius: ramp(0.24, 0.84, ease.outCubic), width: ramp(0.11, 0.022, ease.outCubic), bloom: 0.8 * Math.min(1.4, flashStr) },
    });
  }

  // ---- 4. The glowing domed light peg pressing down in 3D perspective into the center pinhole (`lightPeg`).
  fx.shape(domedLightPeg, {
    name: 'lightPeg', dur: bodyDur,
    pos: (u) => {
      // Presses diagonally down from raised above-right into the center pinhole (0, 0) with a tactile click rebound.
      const p = u < seatBodyU ? 1 - ease.inCubic(u / seatBodyU) : 0;
      const rebound = u >= seatBodyU && u < seatBodyU + 0.1
        ? -0.05 * scale * Math.sin(((u - seatBodyU) / 0.1) * Math.PI)
        : 0;
      return [liftX * p, liftY * p + rebound];
    },
    size: (u) => {
      // Raised peg reads larger in foreground perspective (1.32x) and shrinks to flush socket scale (1.0x) as it seats!
      const p = u < seatBodyU ? 1 - ease.inCubic(u / seatBodyU) : 0;
      const persp = 1 + (calm ? 0.12 : 0.32) * p;
      const enter = u < 0.08 ? 0.65 + 0.35 * ease.outCubic(u / 0.08) : 1;
      const clickPop = u >= seatBodyU && u < seatBodyU + 0.14
        ? 1 + 0.14 * bump(0.3)((u - seatBodyU) / 0.14)
        : 1;
      const leave = u > 0.75 ? 1 - ease.in(Math.min(1, (u - 0.75) / 0.21)) : 1;
      const s = enter * persp * clickPop * leave;
      return pegQuad * (s < (flat ? 0.34 : 0.08) ? 0 : s);
    },
    color: 'primary', color2: 'core', color3: 'accent', glow: 0.65,
    p: {
      radius: 0.48,
      flash: (u) => flashStr * keys([0, 0.08], [seatBodyU - 0.03, 0.15], [seatBodyU + 0.04, 1.2], [seatBodyU + 0.22, 0.2], [0.85, 0.14], [1, 0])(u),
      glow: keys([0, 0.5], [seatBodyU, 0.98], [0.82, 0.98], [1, 0]),
      seated: (u) => ease.inOut(Math.min(1, u / seatBodyU)),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 5. Crisp click-seat sparks popping radially from the pinhole rim under real downward gravity (`pinSparks`).
  fx.sprites({
    name: 'pinSparks', at: DUR * SEAT_U, emit: 0.07, sprite: 'spark', count: fx.p.sparks * k,
    life: flat ? [0.16, 0.26] : [0.2, 0.3],
    from: { shape: 'ring', r: 0.34 * pegScale * scale },
    speed: [1.3 * scale, 2.7 * scale], drag: 4.4, gravity: 3.9,
    size: pix ? [0.058 * scale, 0.09 * scale] : [0.06 * scale, 0.1 * scale],
    aspect: pix ? [1, 1.4] : [2.0, 3.4],
    sizeOver: flat ? keys([0, 1], [0.7, 0.8], [1, 0]) : fall(0.35),
    ...(flat ? {} : { alphaOver: fall(0.48) }),
    color: ['core', 'primary', 'accent'], glow: 1,
  });

  // ---- 6. Warm glow motes & lens stars lifting off the seated glowing dome (`haloMotes`).
  fx.sprites({
    name: 'haloMotes', at: DUR * (SEAT_U + 0.01), emit: DUR * 0.36, sprite: 'flare', count: fx.p.motes * k,
    life: flat ? [0.18, 0.28] : [0.22, 0.34],
    from: { shape: 'disc', r: 0.46 * pegScale * scale },
    dir: UP, spread: 1.5, speed: [0.25 * scale, 0.72 * scale], drag: 2.2, gravity: -0.95 * scale,
    size: pix ? [0.075 * scale, 0.12 * scale] : [0.09 * scale, 0.155 * scale],
    sizeOver: bump(0.38), ...(pix ? {} : { alphaOver: bump(0.38) }),
    spin: calm || pix ? 0 : [-2.4, 2.4],
    color: ['core', 'accent', 'primary'], glow: 1,
  });

  fx.light({
    name: 'light', dur: DUR * 0.88, color: 'primary',
    intensity: (u) => flashStr * keys([0, 0.15], [SEAT_U - 0.02, 0.25], [SEAT_U + 0.04, 1.35], [0.48, 0.8], [0.8, 0.75], [1, 0])(u),
    radius: (2.2 + 0.9 * spread) * scale,
  });

  fx.sound('pop', { at: DUR * SEAT_U, volume: 0.72 });
  fx.sound('sparkle', { at: DUR * (SEAT_U + 0.04), volume: 0.55 });
  if (!calm) {
    fx.feel({ at: DUR * SEAT_U, shake: 0.05, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'light.peg-board-light-pegs',
  title: 'Peg board light pegs',
  category: 'light',
  kind: 'glow',
  objects: ['pegBoard', 'lightPeg'],
  use: 'A glowing domed light peg presses down into a dark perforated pegboard pinhole, flashing brightly as it clicks into its socket and settling into a warm steady glow.',
  find: {
    en: ['peg board', 'light peg', 'lite peg', 'glowing peg', 'pinhole board', 'thumb press', 'peg seat', 'socket flash', 'grid peg'],
    zh: ['插钉灯板', '发光灯钉', '按压灯珠', '孔板插灯', '灯钉就位', '微光孔板'],
  },
  events: ['ui.confirm', 'ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.15,
  // At max boardSize 2.2, pressDepth 1.9 and pegSize 1.55, the board tile, raised peg and sparks stay inside 3.2 units.
  extentMax: 3.2,
  elemental: true,
  params: {
    boardSize: { default: 1.5, min: 0.85, max: 2.2, about: 'Half-size of the perforated pegboard tile in units.' },
    pressDepth: { default: 1, min: 0.35, max: 1.9, about: 'How far above the pinhole the light peg starts before pressing down to seat.' },
    seatFlash: { default: 1, min: 0.25, max: 2, about: 'Brightness and spread of the dome flash and backlit spill when the peg seats.' },
    pegSize: { default: 1, min: 0.6, max: 1.55, about: 'Diameter and dome height of the pressed translucent light peg.' },
    holeGrid: { default: 5, min: 3, max: 7, about: 'Pinholes across each row of the pegboard grid; rounded to an odd whole number.' },
    haloSpread: { default: 1, min: 0.35, max: 1.85, about: 'How wide the warm light spill reaches across neighbouring pinholes.' },
    sparks: { default: 12, min: 0, max: 28, about: 'Click-seat sparks popping from the pinhole rim on seating; 0 for none.' },
    motes: { default: 10, min: 0, max: 26, about: 'Warm rising glow motes and lens glints lifting off the seated peg; 0 for none.' },
  },
  variants: {
    amberPeg: {
      about: 'Warm honey-amber translucent dome pressing into a dark board with golden rim spill and steady hearth glow.',
      colors: ['#ffaa2b', '#4d2810', '#ffe875'],
      params: { seatFlash: 1.5, haloSpread: 1.35 },
    },
    rubyPin: {
      about: 'Deep ruby-red jewel peg snapping down from high travel into a dark plum board with bright rose sparks.',
      colors: ['#ff3355', '#3d102e', '#ff99bb'],
      params: { pressDepth: 1.55, sparks: 24, pegSize: 1.25 },
    },
    emeraldGrid: {
      about: 'Cool emerald-mint light peg pressed into a dense seven-by-seven pinhole matrix with wide neighbouring spill.',
      colors: ['#32f09a', '#0c3b36', '#a8ff6b'],
      params: { holeGrid: 7, haloSpread: 1.65, motes: 18 },
    },
    quickTap: {
      about: 'Compact three-by-three peg tile with a fast shallow thumb tap and no rising glow motes.',
      speed: 1.3,
      params: { boardSize: 1.0, pressDepth: 0.45, holeGrid: 3 },
      parts: { haloMotes: { off: true } },
    },
    jumboBulb: {
      about: 'Oversized glowing dome peg with deep press travel, intense seat flash and extra click impact.',
      params: { boardSize: 1.9, pegSize: 1.45, pressDepth: 1.75, seatFlash: 1.85, sparks: 22 },
      shake: 1.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
