import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { knobbyMudTyre, mudSplashRing } from '../../shapes/earth-mud-bog-truck-splash.ts';

type Params =
  | 'fanSpread'
  | 'clumpSize'
  | 'wheelSpeed'
  | 'tyreSize'
  | 'fanReach'
  | 'poolRadius'
  | 'clumps'
  | 'spray';

// Two seconds: an exact whole number of drawings in both 15 fps (toon) and 12 fps (pixel) so the loop never stutters.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.6;

/** Closing shrink curve for the spinning tyres: holds briefly while the fan thins, then draws shut cleanly by 0.78. */
function closeWheel(flat: boolean): (e: number) => number {
  return (e) => {
    const v = e < 0.22 ? 1 : 1 - ease.in(clamp01((e - 0.22) / 0.56));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Closing curve for the ground mud pool: swells briefly as the last falling clumps land, then shrinks cleanly away. */
function closeGroundPool(flat: boolean): (e: number) => number {
  return (e) => {
    const v = e < 0.26
      ? 1 + 0.08 * ease.out(e / 0.26)
      : 1.08 * (1 - ease.in(clamp01((e - 0.26) / 0.54)));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for standard and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const spread = fx.p.fanSpread;
  const cSize = fx.p.clumpSize;
  const wSpeed = fx.p.wheelSpeed;
  const tyreR = fx.p.tyreSize;
  const reach = fx.p.fanReach;
  const poolR = fx.p.poolRadius;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  const phase = fx.rand.next();
  // Whole turns per 2 s period keep the rotating tyres & ground splash ripples 100% seamless.
  const turns = calm ? 1 : Math.max(1, Math.min(4, Math.round(wSpeed * 1.5)));
  const rippleWaves = calm ? 1 : Math.max(1, Math.min(3, Math.round(wSpeed)));

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const closeTyre = { size: closeWheel(flat) };
  const closePool = { size: closeGroundPool(flat) };
  const closeRibbon = { size: keys([0, 1], [0.46, 0]), alpha: keys([0, 1], [0.36, 1], [0.48, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  // Dual tall knobby off-road tyres staggered on the left side biting deep into soft clay,
  // leaving the right two-thirds wide open for the rooster-tail mud fan and landing splatter ring.
  const backTyrePos: [number, number] = [-1.02 * tyreR - 0.36, tyreR * 0.52];
  const frontTyrePos: [number, number] = [-0.42 * tyreR - 0.28, tyreR * 0.34];
  const tyreQuad = tyreR / 0.78;
  // Rooster-tail launch point right behind the biting lower rear lugs of the front tyre.
  const launchX = frontTyrePos[0] + tyreR * 0.44;
  const launchY = -0.14;

  // ---- 1. Perspective-flattened churned clay bog rut & dark outer splatter ring centered under the landing fan.
  const poolW = (poolR / 0.82) * 1.22;
  const poolH = (poolR / 0.82) * 0.50;
  const poolPos: [number, number] = [reach * 0.24, -0.34];
  fx.shape(mudSplashRing, {
    name: 'groundPool',
    loop: false,
    dur: GROW,
    space: 'ground',
    pos: poolPos,
    size: [(u) => poolW * (0.3 + 0.7 * ease.outBack(u)), (u) => poolH * (0.3 + 0.7 * ease.outBack(u))],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft && !lightBg ? 0.16 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { radius: 0.82, waves: 1, churn: 0.8, phase },
  });
  fx.shape(mudSplashRing, {
    name: 'groundPool',
    at: GROW,
    space: 'ground',
    pos: poolPos,
    size: [poolW, poolH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft && !lightBg ? 0.16 : 0,
    p: { radius: 0.82, waves: rippleWaves, churn: clamp01(0.5 + 0.35 * wSpeed), phase },
    close: closePool,
  });

  // ---- 2. Pair of tall knobby off-road tyres biting into the soft clay and spinning continuously.
  const tyreSpecs: readonly { pos: [number, number]; scale: number; lugs: number }[] = [
    { pos: backTyrePos, scale: 0.84, lugs: 14 },
    { pos: frontTyrePos, scale: 1.0, lugs: 14 },
  ];
  for (const tSpec of tyreSpecs) {
    const q = tyreQuad * tSpec.scale;
    fx.shape(knobbyMudTyre, {
      name: 'tyre',
      loop: false,
      dur: GROW,
      pos: tSpec.pos,
      size: (u) => q * (0.45 + 0.55 * ease.outBack(u)),
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow: soft && !lightBg ? 0.14 : 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { radius: 0.78, lugs: tSpec.lugs, turns: 1, mudCoat: 0.85 },
    });
    fx.shape(knobbyMudTyre, {
      name: 'tyre',
      at: GROW,
      pos: tSpec.pos,
      size: q,
      color: 'secondary',
      color2: 'accent',
      color3: 'primary',
      glow: soft && !lightBg ? 0.14 : 0,
      p: { radius: 0.78, lugs: tSpec.lugs, turns, mudCoat: 0.88 },
      close: closeTyre,
    });
  }

  // ---- 3. Wide sweeping parabolic rooster-tail mud fan thrown high and far behind the spinning tyres.
  const makeFanPath = (elevFrac: number, reachScale: number) => (s: number, u: number): [number, number] => {
    const t = clamp01(s);
    const flutter = calm ? 0 : 0.06 * Math.sin(t * 7.5 - u * TAU * turns) * t;
    const x = launchX + reach * reachScale * (0.76 + 0.16 * wSpeed) * t;
    // Fan height scales strongly with fanSpread and wheelSpeed so the rooster-tail opens dramatically wider at high spread.
    const peakH = (0.45 + (0.62 + 0.48 * elevFrac) * spread) * (0.74 + 0.16 * wSpeed);
    const y = launchY + Math.sin(t * Math.PI * 0.94) * peakH - 0.36 * t * t + flutter;
    return [x, y];
  };
  const fanWidthBase = (0.24 + 0.16 * spread) * Math.sqrt(cSize);
  const fanWaves = (u: number): number => 1 + (calm ? 0 : 0.14 * Math.sin(u * TAU * turns));

  // Opening rooster-tail kick-up during GROW.
  const fanTaper = (s: number): number => {
    const t = clamp01(s);
    return Math.sin(t * Math.PI) ** 0.68 * (0.42 + 0.88 * Math.sin(t * Math.PI * 0.72));
  };
  fx.ribbon({
    name: 'mudFan',
    loop: false,
    dur: GROW,
    path: makeFanPath(0.45, 1.0),
    head: (u) => ease.outCubic(u),
    tail: 0,
    width: (u) => fanWidthBase * (0.45 + 0.55 * ease.out(u)),
    taper: fanTaper,
    color: own('mudFan') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.9) : 0),
    glow: soft && !lightBg ? 0.24 : 0,
    segments: 26,
  });

  // Three overlapping rooster-tail mud fan sheets: glossy high crest (with core highlight), broad mid clay wall, and low heavy wash.
  const fanSheets: readonly { elev: number; reachScale: number; wScale: number; colors: readonly Role[] }[] = [
    { elev: 0.72, reachScale: 1.04, wScale: 0.68, colors: ['primary', 'accent', hot('mudFan')] },
    { elev: 0.22, reachScale: 0.96, wScale: 1.05, colors: ['secondary', 'primary', 'accent'] },
    { elev: -0.35, reachScale: 0.80, wScale: 0.84, colors: ['secondary', 'secondary', 'primary'] },
  ];
  for (const sheet of fanSheets) {
    fx.ribbon({
      name: 'mudFan',
      at: GROW,
      path: makeFanPath(sheet.elev, sheet.reachScale),
      head: 1,
      tail: 0,
      width: (u) => fanWidthBase * sheet.wScale * fanWaves(u),
      taper: fanTaper,
      color: own('mudFan') ? ['secondary', 'primary', 'primary'] : sheet.colors,
      alpha: flat ? 1 : 0.86,
      glow: soft && !lightBg ? 0.24 : 0,
      segments: 26,
      close: closeRibbon,
    });
  }

  // ---- 4. Bold heavy wet mud clumps (soft globs + crisp torn clay clods) arcing onto the dark splatter ring under real gravity.
  const clumpRate = fx.p.clumps * (0.65 + 0.35 * wSpeed) * fx.intensity;
  const clumpSizeOver = pix ? keys([0, 0.5], [0.14, 1], [0.76, 0.84], [1, 0]) : keys([0, 0.38], [0.14, 1], [0.78, 0.78], [1, 0]);
  if (clumpRate > 0) {
    // Wet mud globs.
    fx.sprites({
      name: 'mudClumps',
      sprite: 'puff',
      rate: clumpRate * 0.65,
      // Longest life 0.5 divides PERIOD (2) cleanly and arcs back down onto the outer splatter ring inside bounds.
      life: [0.28, 0.5],
      from: { shape: 'line', from: [launchX - 0.12, launchY + 0.04], to: [launchX + 0.22, launchY + 0.34] },
      dir: 0.74,
      spread: spread * (calm ? 0.65 : 1),
      speed: [2.1 + 0.9 * wSpeed, 3.4 + 1.2 * wSpeed],
      // Strong downward gravity so heavy clumps follow a true mud parabola and respond to game gravity & floor options.
      gravity: 6.4,
      drag: 1.3,
      size: [0.11 * cSize, 0.22 * cSize],
      rot: [-1.4, 1.4],
      spin: calm ? 0 : [-4.5, 4.5],
      sizeOver: clumpSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.30),
      color: own('mudClumps') ? ['primary', 'secondary'] : ['primary', 'secondary'],
      glow: soft && !lightBg ? 0.26 : 0,
      close: shrinkOut,
    });
    // Crisp torn clay clods that stay sharp and chunky even in soft neon lighting.
    fx.sprites({
      name: 'mudClumps',
      sprite: 'shard',
      rate: clumpRate * 0.55,
      life: [0.26, 0.5],
      from: { shape: 'line', from: [launchX - 0.08, launchY + 0.08], to: [launchX + 0.24, launchY + 0.36] },
      dir: 0.72,
      spread: spread * (calm ? 0.65 : 1.05),
      speed: [2.3 + 0.9 * wSpeed, 3.6 + 1.2 * wSpeed],
      gravity: 6.6,
      drag: 1.25,
      size: [0.085 * cSize, 0.165 * cSize],
      rot: [-3.1, 3.1],
      spin: calm ? 0 : [-6, 6],
      sizeOver: clumpSizeOver,
      alphaOver: pix ? undefined : fade(0.06, 0.28),
      color: own('mudClumps') ? ['primary', 'secondary'] : ['primary', 'secondary', 'accent'],
      glow: soft && !lightBg ? 0.30 : 0,
      close: shrinkOut,
    });
    // Settling clump drop on stop(): remaining heavy clumps lob down onto the dark splatter ring as the tyres slow.
    fx.sprites({
      name: 'mudClumps',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(5, Math.round(fx.p.clumps * 0.55 * k)),
      emit: 0.1,
      life: [0.22, 0.34],
      from: { shape: 'line', from: [launchX + 0.1, launchY + 0.35], to: [launchX + reach * 0.7, launchY + 0.55] },
      dir: 0.35,
      spread: spread,
      speed: [0.9, 1.9],
      gravity: 6.4,
      drag: 1.55,
      size: [0.11 * cSize, 0.20 * cSize],
      sizeOver: keys([0, 1], [0.72, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.32),
      color: own('mudClumps') ? ['primary', 'secondary'] : ['primary', 'secondary'],
      glow: soft && !lightBg ? 0.18 : 0,
    });
  }

  // ---- 5. Glistening bog-water droplets & bright sheen spray flung off the spinning tyre crest.
  const sprayRate = fx.p.spray * (0.65 + 0.35 * wSpeed) * fx.intensity;
  if (sprayRate > 0) {
    fx.sprites({
      name: 'wetSpray',
      sprite: 'drop',
      rate: sprayRate,
      life: [0.24, 0.5],
      from: { shape: 'arc', r: tyreR * 0.88, a0: -0.5, a1: 1.05, at: frontTyrePos },
      dir: 0.86,
      spread: spread * 1.15,
      speed: [2.1 + 0.9 * wSpeed, 3.4 + 1.2 * wSpeed],
      gravity: 4.4,
      drag: 1.75,
      size: [0.068 * Math.sqrt(cSize), 0.13 * Math.sqrt(cSize)],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.14, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.14, 1], [0.76, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: own('wetSpray') ? ['primary', 'secondary'] : [hot('wetSpray'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.24 : 0.75) : 0.14,
      close: shrinkOut,
    });
  }

  // ---- 6. Wet specular bog light catching the churning rooster-tail spray.
  const sheenPulse = pulse(rippleWaves);
  fx.light({
    name: 'light',
    at: GROW,
    pos: [launchX + reach * 0.42, 0.45],
    color: 'accent',
    intensity: (u) => 0.45 + 0.35 * sheenPulse(u),
    radius: reach * 1.4 + poolR,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- 7. Heavy mud bite on open, continuous wet churn loop, and wet settle splash on stop.
  fx.sound('heavy', { volume: 0.44, pitch: 0.78 });
  fx.sound('rain', { loop: true, volume: 0.32, pitch: 0.72 + 0.14 * wSpeed });
  fx.sound('whoosh', { when: 'stop', volume: 0.44, pitch: 0.74 });
}

export default defineEffect({
  id: 'earth.mud-bog-truck-splash',
  title: 'Mud Bog Truck Splash',
  category: 'earth',
  kind: 'spray',
  objects: ['tyre'],
  use: 'A pair of tall knobby tyres bites into soft clay and throws a wide rooster-tail fan of mud and wet spray out behind them, settling back into a churned ground ring when stopped.',
  find: {
    en: ['mud splash', 'mud bog', 'truck tyre', 'knobby tire', 'rooster tail', 'mud fan', 'off-road mud', 'wheel spin', 'clay clumps'],
    zh: ['泥浆飞溅', '越野车泥潭', '轮胎甩泥', '泥水扇面', '泥块飞散', '车轮空转'],
  },
  events: ['slide', 'world.quake', 'debuff.slow'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.35,
  center: [0.15, 0.22],
  // At fanReach 2.8, wheelSpeed 2.4, poolRadius 2.05 and tyreSize 1.05 together, mud fan and clumps reach about 3.4 units from center.
  extentMax: 3.7,
  elemental: true,
  params: {
    fanSpread: { default: 0.88, min: 0.3, max: 1.55, about: 'Angular spread of the rooster-tail mud fan thrown behind the tyres, in radians.' },
    clumpSize: { default: 1, min: 0.5, max: 1.85, about: 'Size of the flung mud clumps and bog droplets.' },
    wheelSpeed: { default: 1.2, min: 0.5, max: 2.4, about: 'How fast the knobby tyres spin and how far they fling the mud fan.' },
    tyreSize: { default: 0.68, min: 0.42, max: 1.05, about: 'Radius of the tall knobby off-road tyre in units.' },
    fanReach: { default: 1.95, min: 1.0, max: 2.8, about: 'Horizontal reach of the sweeping mud fan sheets behind the wheel, in units.' },
    poolRadius: { default: 1.45, min: 0.75, max: 2.05, about: 'Radius of the churned mud bog rut and outer splatter ring on the ground, in units.' },
    clumps: { default: 28, min: 0, max: 52, about: 'Heavy mud clumps flung off the tread lugs per second; 0 for none.' },
    spray: { default: 24, min: 0, max: 48, about: 'Fine glistening bog-water droplets spraying off the spinning rim per second; 0 for none.' },
  },
  variants: {
    clayRooster: {
      about: 'A heavy terracotta clay rooster-tail: fast-spinning oversized tyres throwing thick ochre mud clumps in a high wide fan.',
      colors: ['#c97b3a', '#4d2b16', '#f2b857', '#fff0cc'],
      params: { wheelSpeed: 2.1, clumpSize: 1.55, fanSpread: 1.3, fanReach: 2.45, clumps: 44 },
    },
    peatWallow: {
      about: 'A deep dark-peat bog churn: slow sluggish tyres oozing thick moss-tinted muck over a wide rippling pool with no fine spray.',
      colors: ['#6b8c42', '#2d3324', '#a8c957', '#e6f5b8'],
      speed: 0.75,
      params: { wheelSpeed: 0.65, poolRadius: 1.9, clumpSize: 1.4, spray: 0 },
      parts: { wetSpray: { off: true } },
    },
    gravelDrift: {
      about: 'A brisk dusty gravel skid: compact fast tyres throwing a tight low spray of pale slate grit and bright sparks.',
      colors: ['#a8b5c2', '#44505e', '#ffd452', '#ffffff'],
      params: { tyreSize: 0.52, fanSpread: 0.45, clumpSize: 0.65, wheelSpeed: 2.0, spray: 42 },
    },
    toxicMire: {
      about: 'A bubbling swamp-sludge bog: wide glowing lime-violet mire pool with oversized tyres flinging glowing toxic clumps.',
      colors: ['#8ef03c', '#3d2459', '#d6ff52', '#f4ffd6'],
      params: { tyreSize: 0.92, poolRadius: 1.85, fanSpread: 1.35, clumps: 38, spray: 32 },
    },
    mudBrushSpray: {
      about: 'A fast spinning brush flinging muddy water: a compact wheel whipping a dense wet fan of dark brown bog water and fine droplets.',
      colors: ['#7a5c2a', '#2e271b', '#9a6f33', '#d4b877'],
      params: { tyreSize: 0.52, wheelSpeed: 2.2, spray: 48, clumps: 14, clumpSize: 0.8, fanSpread: 1.05, fanReach: 2.0, poolRadius: 1.5 },
    },
  },
  source: 'mud-bog-truck-splash/lug-tread-mud-fan',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
