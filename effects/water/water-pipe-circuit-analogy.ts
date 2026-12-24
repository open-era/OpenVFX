import { bump, defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { pumpHousing, pumpImpeller } from '../../shapes/water-water-pipe-circuit-analogy.ts';

type Params =
  | 'pumpSize'
  | 'impellerSpeed'
  | 'blades'
  | 'pipeLength'
  | 'glowTint'
  | 'jetReach'
  | 'sprayCount'
  | 'bubbles';

// Two seconds: 30 frames at 15 fps (toon) and 24 at 12 fps (pixel), so every impeller revolution and spray stream loops cleanly.
const PERIOD = 2;
// Opening spin-up length before seamless handoff to the standing loop.
const OPEN = 0.35;
// Release coast-down length after stop().
const RELEASE = 0.6;
// Margin on soft ring quads so outlet pressure bloom never clips into square borders.
const ROOM = 1.25;

/** Solid close curve for the pump housing and impeller: brief pressure twitch, then clean shrink to 0. */
function pumpClose(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  if (e < 0.62) return 1.05 * (1 - ease.in((e - 0.12) / 0.5));
  return 0;
}

/** Shared builder; `calm` is the reduced-motion version: stationary impeller, gentle steady flow, no camera motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.pumpSize;
  const pipeL = fx.p.pipeLength;
  const reach = fx.p.jetReach;
  const glowAmt = fx.p.glowTint;
  const revs = Math.round(fx.p.impellerSpeed);
  const spin = calm ? 0 : -revs; // Clockwise turns lift water tangentially out the upper-right stub.
  const blades = Math.round(fx.p.blades);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Size the housing quad so both the circular chamber and full outlet pipe stub stay comfortably inside [-0.79, +0.79].
  const housingQuad = Math.max(R / 0.46, (R + pipeL) / 0.94);
  const housingPos: [number, number] = [0.22 * housingQuad, 0];
  const chamberUv = R / housingQuad;
  const stubLenUv = pipeL / housingQuad;
  const pipeHalfUv = Math.max(0.085, (0.32 * R) / housingQuad);
  const wallUv = Math.max(0.048 * Math.sqrt(chunk), pix ? 0.09 / housingQuad : 0);

  // Exact world coordinates of the outlet pipe mouth.
  const outletX = R + pipeL;
  const outletY = 0.36 * R;
  const impellerQuad = (R * 0.9) / 0.76;

  const beat = pulse(revs);
  const pulsePhase = (u: number): number => (u >= 1 ? 1 : (u * revs) % 1);

  // Seamless intro spin-up arriving at angle 0 with matching velocity at OPEN, plus smooth coast-down on stop().
  const introTurn = (u: number): number => spin * (u - 1) * (OPEN / PERIOD) + (calm ? 0 : 0.25 * (1 - u) ** 2);
  const coastTurn = (e: number): number => 1 + spin * (RELEASE / PERIOD) * (e - 0.45 * e * e);

  const housingBase = {
    chamber: chamberUv,
    stubLen: stubLenUv,
    pipeHalf: pipeHalfUv,
    wall: wallUv,
    waves: revs,
  };

  // ---- Opening (0..OPEN): pump housing and brass impeller pop cleanly into place and spin up to speed.
  const openScale = (u: number): number => 0.25 + 0.75 * ease.outBack(u);
  const housingClose = {
    size: keys([0, 1], [0.62, 1], [0.74, 0]),
    alpha: keys([0, 1], [0.62, 1], [0.74, 0]),
    p: { scale: pumpClose, pulse: keys([0, 1], [0.55, 0.2], [0.64, 0]) },
  };
  const impellerClose = {
    size: pumpClose,
    alpha: keys([0, 1], [0.62, 1], [0.72, 0]),
    p: { turn: coastTurn },
  };
  fx.shape(pumpHousing, {
    name: 'housing',
    loop: false,
    dur: OPEN,
    pos: housingPos,
    size: housingQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.65,
    p: { ...housingBase, pulse: ramp(0.3, glowAmt * 0.75, ease.out), scale: openScale },
    close: housingClose,
  });
  fx.shape(pumpImpeller, {
    name: 'impeller',
    loop: false,
    dur: OPEN,
    pos: [0, 0],
    size: (u) => impellerQuad * openScale(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    p: { radius: 0.76, blades, spin: 0, turn: introTurn, phase, scale: 1 },
    close: { size: pumpClose, alpha: keys([0, 1], [0.62, 1], [0.72, 0]) },
  });

  // ---- Standing loop (OPEN onward): glowing pressurized water cell, spinning impeller, pulsing jet, rings & spray.
  fx.shape(pumpHousing, {
    name: 'housing',
    at: OPEN,
    pos: housingPos,
    size: housingQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.65,
    p: {
      ...housingBase,
      pulse: (u) => glowAmt * (0.72 + 0.48 * beat(u)),
      scale: 1,
    },
    close: housingClose,
  });

  fx.shape(pumpImpeller, {
    name: 'impeller',
    at: OPEN,
    pos: [0, 0],
    size: impellerQuad,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    p: { radius: 0.76, blades, spin, turn: 1, phase, scale: 1 },
    close: impellerClose,
  });

  // Pressurized glowing water stream shooting out of the pipe stub, lifting higher & pulsing brighter on every revolution.
  const jetBaseW = Math.max(0.24, 0.54 * R) * (0.76 + 0.24 * Math.min(glowAmt, 1.8));
  fx.ribbon({
    name: 'jet',
    at: OPEN,
    path: (s, u) => {
      const surge = calm ? 0.35 : beat(u);
      const len = reach * (0.86 + 0.22 * surge);
      const lift = (0.34 + 0.28 * surge) * s - (0.58 + 0.14 * (1 - surge)) * s * s;
      return [outletX - 0.04 + len * s, outletY + lift * Math.max(reach * 0.65, 0.65)];
    },
    head: 1,
    tail: 0,
    width: (u) => jetBaseW * (0.78 + 0.36 * (calm ? 0.4 : beat(u))),
    taper: (s) => {
      if (s < 0.08) return 0.8 + 0.2 * (s / 0.08);
      return Math.max(0.08, 1 - 0.85 * s * s);
    },
    color: ['core', 'primary', 'accent'],
    alpha: flat ? 1 : 0.95,
    glow: 0.9,
    segments: 20,
    close: { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.38, 1], [0.48, 0]) },
  });

  // Outlet pressure-pulse rings blooming cleanly at the pipe mouth with every impeller revolution.
  const pulsePos: [number, number] = [outletX + 0.14, outletY];
  const pulseRingQuad = (0.44 * R + 0.28 * glowAmt) * ROOM;
  const flatPulseW = Math.max(0.075 * chunk, pix ? 0.1 / pulseRingQuad : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'outletPulse',
      at: OPEN,
      pos: pulsePos,
      size: pulseRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic)(pulsePhase(u)),
        width: (u) => keys([0, 0], [0.16, flatPulseW], [0.58, flatPulseW * 0.72], [0.66, 0], [1, 0])(pulsePhase(u)),
      },
      close: { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 1], [0.36, 0]), p: { width: keys([0, 1], [0.26, 0]) } },
    });
  } else {
    fx.shape(ring, {
      name: 'outletPulse',
      at: OPEN,
      pos: pulsePos,
      size: pulseRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 0.95,
      alpha: (u) => keys([0, 0], [0.16, 0.88 * Math.min(1.15, 0.65 + 0.35 * glowAmt)], [0.8, 0], [1, 0])(pulsePhase(u)),
      p: {
        radius: (u) => ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic)(pulsePhase(u)),
        width: (u) => ramp(0.11 / ROOM, 0.025 / ROOM, ease.out)(pulsePhase(u)),
        bloom: 0.92,
      },
      close: { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.26, 0]) },
    });
  }

  // Glowing pressurized water droplets spraying out of the pipe stub in a lively fountain arc under real gravity.
  // Longest life 0.5 s divides PERIOD (2 s) cleanly for exact looping.
  const particleClose = { size: keys([0, 1], [0.24, 0]) };
  const jetSpeed = 2.1 + 1.5 * reach;
  fx.sprites({
    name: 'spray',
    sprite: 'drop',
    rate: fx.p.sprayCount * 0.65 * fx.intensity,
    life: [0.34, 0.5],
    from: { shape: 'box', w: 0.16, h: 0.3 * R, at: [outletX + 0.08, outletY] },
    dir: 0.42,
    spread: 0.65,
    speed: [jetSpeed * 0.72, jetSpeed * 1.25],
    gravity: 5.0,
    drag: 1.35,
    rot: 'velocity',
    size: [0.088, 0.148],
    aspect: [1.35, 2.2],
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.8, 0.72], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.22),
    color: ['core', 'primary', 'accent'],
    glow: 0.95,
    close: particleClose,
  });
  fx.sprites({
    name: 'spray',
    sprite: 'mote',
    rate: fx.p.sprayCount * 0.35 * fx.intensity,
    life: [0.28, 0.5],
    from: { shape: 'box', w: 0.2, h: 0.34 * R, at: [outletX + 0.18, outletY] },
    dir: 0.5,
    spread: 0.88,
    speed: [jetSpeed * 0.5, jetSpeed * 0.98],
    gravity: 3.2,
    drag: 1.9,
    size: [0.072, 0.125],
    sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.78, 0.72], [1, 0]) : bump(0.28),
    alphaOver: pix ? undefined : fade(0.1, 0.3),
    color: ['accent', 'primary', 'core'],
    glow: 1,
    close: particleClose,
  });

  // Luminous cavitation bubbles swirling inside the pump cell chamber. Max life 0.5 s divides PERIOD (2 s).
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    rate: fx.p.bubbles * fx.intensity,
    life: [0.28, 0.5],
    from: { shape: 'ring', r: R * 0.58, at: [0, 0] },
    speed: [0.1, 0.35],
    gravity: -0.6,
    drag: 1.6,
    orbit: calm ? 0 : [-revs * 2.2, -revs * 3.4],
    size: [0.048, 0.088],
    sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.78, 0.75], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : fade(0.12, 0.25),
    color: ['core', 'accent', 'primary'],
    glow: 1,
    close: particleClose,
  });

  fx.light({
    name: 'light',
    at: OPEN,
    pos: [outletX * 0.75, outletY],
    color: 'primary',
    intensity: (u) => (0.85 + 0.55 * beat(u)) * (0.65 + 0.35 * glowAmt),
    radius: (R + pipeL + reach) * 1.15,
    close: { alpha: keys([0, 1], [0.62, 0]) },
  });

  // ---- Stop sputter: final burst of pressurized droplets as the brass impeller coasts to a halt.
  if (fx.p.sprayCount > 0) {
    fx.sprites({
      name: 'spray',
      when: 'stop',
      sprite: 'drop',
      count: Math.max(4, Math.round(fx.p.sprayCount * 0.32 * k)),
      emit: 0.08,
      life: [0.18, 0.32],
      from: { shape: 'box', w: 0.14, h: 0.22 * R, at: [outletX, outletY] },
      dir: 0.15,
      spread: 0.5,
      speed: [jetSpeed * 0.45, jetSpeed * 0.8],
      gravity: 4.8,
      drag: 1.8,
      rot: 'velocity',
      size: [0.06, 0.105],
      aspect: [1.3, 2.0],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  // ---- Audio and subtle mechanical hum feel
  fx.sound('portal', { loop: true, volume: 0.65, pitch: 0.85 + 0.12 * revs });
  fx.sound('pop', { at: 0.04, volume: 0.45, pitch: 1.05 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 0.8 });
  if (!calm) {
    fx.feel({ at: 0.06, shake: 0.03 });
  }
}

export default defineEffect({
  id: 'water.water-pipe-circuit-analogy',
  title: 'Water Pipe Circuit Analogy',
  category: 'water',
  kind: 'spray',
  objects: ['housing', 'impeller'],
  source: 'water-pipe-circuit-analogy/brass-impeller-cell-pump',
  use: 'A brass impeller spins inside a cell-shaped housing, pushing glowing pressurized water out a horizontal pipe stub in rhythmic pulses like a battery cell driving current.',
  find: {
    en: ['water pipe', 'impeller pump', 'circuit analogy', 'glowing water', 'brass pump', 'cell pump', 'water battery', 'pipe jet', 'hydraulic circuit'],
    zh: ['水管电路', '叶轮水泵', '发光水流', '黄铜叶轮', '水压泵', '电流类比', '脉冲喷水'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.55,
  center: [1.05, -0.05],
  // At max params (pumpSize 1.55, pipeLength 1.7, jetReach 2.2, glowTint 2.0), the jet and falling spray reach ~4.8 units from center.
  extentMax: 4.9,
  elemental: true,
  params: {
    pumpSize: { default: 0.95, min: 0.55, max: 1.55, about: 'Radius of the cell-shaped pump housing in units.' },
    impellerSpeed: { default: 2, min: 1, max: 4, about: 'Full revolutions the brass impeller completes per 2 s loop; rounded to a whole number so the loop stays seamless.' },
    blades: { default: 6, min: 3, max: 8, about: 'Number of curved vanes on the spinning brass impeller; rounded to a whole number.' },
    pipeLength: { default: 1.05, min: 0.6, max: 1.7, about: 'Length of the horizontal outlet pipe stub extending along +x, in units.' },
    glowTint: { default: 1.0, min: 0.3, max: 2.0, about: 'Luminance and pulse depth of the glowing water inside the pump chamber and outlet.' },
    jetReach: { default: 1.35, min: 0.65, max: 2.2, about: 'How far the pressurized glowing water stream arcs past the pipe stub, in units.' },
    sprayCount: { default: 24, min: 0, max: 52, about: 'Glowing water droplets spraying out of the pipe outlet per second; 0 for none.' },
    bubbles: { default: 14, min: 0, max: 32, about: 'Luminous cavitation bubbles swirling inside the pump cell per second; 0 for none.' },
  },
  variants: {
    highVoltage: {
      about: 'A high-pressure cyan-gold dynamo cell spinning four turns per loop with a long surging water jet and heavy spray.',
      colors: ['#28e8ff', '#0b4a7a', '#ffd23f'],
      pitch: 1.2,
      params: { impellerSpeed: 4, blades: 8, glowTint: 1.75, jetReach: 1.9, sprayCount: 44, bubbles: 24 },
    },
    copperBoiler: {
      about: 'A warm steam-age amber-copper pump with a slow three-vane brass wheel and dense bubbling chamber.',
      colors: ['#ff9c38', '#7d3410', '#ffe97a'],
      speed: 0.78,
      pitch: 0.82,
      params: { impellerSpeed: 1, blades: 3, pipeLength: 1.35, sprayCount: 16, bubbles: 28 },
    },
    microCell: {
      about: 'A compact benchtop demonstration cell with a short pipe stub, crisp jet and gentle droplet mist.',
      colors: ['#58f2b8', '#17665c', '#c8ffea'],
      volume: 0.7,
      params: { pumpSize: 0.65, pipeLength: 0.7, jetReach: 0.85, sprayCount: 12, bubbles: 8 },
    },
    overloadSurge: {
      about: 'A volatile magenta-violet overdriven cell pulsing furiously with broad outlet rings and maximum spray.',
      colors: ['#ff36a3', '#52117d', '#fff066'],
      glow: 1.3,
      params: { pumpSize: 1.25, impellerSpeed: 3, glowTint: 1.9, jetReach: 2.0, sprayCount: 48 },
    },
    sealedBench: {
      about: 'A quiet, spray-free cutaway diagram pump showing only the spinning brass impeller, glowing water housing and jet.',
      colors: ['#4da6ff', '#1c3e75', '#ffbe4f'],
      volume: 0.55,
      params: { sprayCount: 0, bubbles: 0, impellerSpeed: 2, glowTint: 1.2 },
      parts: { spray: { off: true }, bubbles: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
