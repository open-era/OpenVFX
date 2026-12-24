import { bump, defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { airJetCone, reworkNozzle } from '../../shapes/tech-hot-air-rework-lift.ts';

type Params =
  | 'throatGlow'
  | 'emberDrift'
  | 'heatRamp'
  | 'nozzleSize'
  | 'jetReach'
  | 'embers'
  | 'coils'
  | 'swirlSpeed';

/** Two seconds: whole frame count in toon (30 at 15 fps) and pixel (24 at 12 fps), so every loop closes cleanly. */
const PERIOD = 2;
/** Heater warm-up intro duration in seconds, handing off seamlessly to the sustained hold loop. */
const OPEN = 0.4;
/** Cool-down closing duration after stop(), in seconds. */
const RELEASE = 0.6;
/** Nozzle mouth anchor above origin (0, 0); bench light sits below. */
const MOUTH_Y = 0.56;

/**
 * Cool-down closing size curve over the release (0 at stop, 1 at end): shrinks cleanly to 0 by e = 0.78
 * so flat themes leave zero lingering outline or pixel scrap.
 */
function closeCool(flat: boolean, span = 0.78): (e: number) => number {
  return (e) => {
    const x = Math.min(1, e / span);
    const v = 1 - ease.in(x);
    return flat && v < 0.28 ? 0 : v;
  };
}

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * In `calm`, the glowing throat coils warm up gently and hold steady without rapid air swirls or shimmer waves,
 * while tiny embers still drift calmly down into the bench light.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const tGlow = fx.p.throatGlow;
  const drift = fx.p.emberDrift;
  const hRamp = fx.p.heatRamp;
  const nSize = fx.p.nozzleSize;
  const jReach = fx.p.jetReach;
  const emberRate = fx.p.embers * fx.intensity;
  const coils = Math.round(fx.p.coils);
  const swirlTurns = calm ? 0 : Math.round(fx.p.swirlSpeed);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Single-part recolour helper so recolouring any one part paints it in its own primary/secondary colours.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hotCore: Role = fx.look.backdrop === 'light' && !fx.recoloured() ? 'primary' : 'core';
  const shut = closeCool(flat, 0.78);
  const shutJet = closeCool(flat, 0.6);
  const flatCloseAlpha = keys([0, 1], [0.74, 1], [0.8, 0]);
  const flatJetCloseAlpha = keys([0, 1], [0.56, 1], [0.62, 0]);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };

  const mouthY = MOUTH_Y * (0.76 + 0.24 * jReach);
  const benchY = mouthY - (1.35 * jReach + 0.16) * k;
  const nozzleW = 0.88 * nSize * k;
  const nozzleH = 0.92 * nSize * k;
  // Start heatJet just beneath the glowing throat lip so the incandescent coils always stay crystal-clear.
  const jetTopY = mouthY - 0.1 * nSize * k;
  const jetH = Math.max(0.42, (jetTopY - benchY) * 0.72);
  const jetMidY = 0.5 * (jetTopY + benchY);

  // Seamless warm-up (0..OPEN) -> breathing steady-state (at: OPEN, period: PERIOD).
  const baseHeat = 0.78 + 0.22 * hRamp;
  const breatheAmp = (calm ? 0.06 : 0.16) * hRamp;
  const introHeat = (u: number): number => lerp(0.26, baseHeat, ease.outCubic(u));
  const loopHeat = (u: number): number => baseHeat + breatheAmp * pulse(1)(u);
  const introOpen = (u: number): number => 0.35 + 0.65 * ease.outCubic(u);
  const introAlpha = flat ? 1 : fade(0.15, 0);

  // ---- 1. Warm bench light pool (space: 'ground' at benchY): sleek elliptical heated board spot under the nozzle.
  const poolW = (0.94 + 0.38 * nSize) * (0.74 + 0.26 * jReach) * k;
  const poolH = poolW * 0.46;
  if (soft) {
    fx.shape(glow, {
      name: 'benchPool',
      space: 'ground',
      at: OPEN,
      pos: [0, benchY],
      size: [poolW * 1.32, poolH * 1.45],
      color: own('benchPool') ? 'primary' : 'secondary',
      color2: own('benchPool') ? 'secondary' : 'primary',
      glow: 0.9,
      alpha: (u) => (0.42 + 0.18 * pulse(1)(u)) * Math.min(1.25, 0.7 + 0.3 * tGlow) * fx.look.edge,
      p: { power: 1.7 },
      close: { size: shut, alpha: keys([0, 1], [0.78, 0]) },
    });
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'benchPool',
      space: 'ground',
      loop: false,
      dur: OPEN,
      pos: [0, benchY],
      size: [poolW, poolH],
      color: own('benchPool') ? 'primary' : 'secondary',
      color2: own('benchPool') ? 'secondary' : 'accent',
      glow: 0,
      p: { radius: ramp(0.28, 0.76, ease.outCubic), width: ramp(0.14 * chunk, 0.095 * chunk) },
    });
    fx.shape(solidRing, {
      name: 'benchPool',
      space: 'ground',
      at: OPEN,
      pos: [0, benchY],
      size: [poolW, poolH],
      color: own('benchPool') ? 'primary' : 'secondary',
      color2: own('benchPool') ? 'secondary' : 'accent',
      glow: 0,
      p: {
        radius: (u) => 0.76 + 0.1 * pulse(1)(u),
        width: (u) => (0.095 + 0.045 * pulse(1)(u)) * chunk,
      },
      // Keep rim thickness bold while shrinking shut so toon never leaves a thin dark ink outline.
      close: { size: shut, alpha: flatCloseAlpha, p: { width: (e) => 1 / Math.max(shut(e), 0.32) } },
    });
  } else {
    fx.shape(ring, {
      name: 'benchPool',
      space: 'ground',
      loop: false,
      dur: OPEN,
      pos: [0, benchY],
      size: [poolW * 1.16, poolH * 1.16],
      color: own('benchPool') ? 'primary' : 'secondary',
      color2: own('benchPool') ? 'secondary' : 'accent',
      alpha: ramp(0.25, 0.78, ease.outCubic),
      glow: 0.78,
      p: { radius: ramp(0.25, 0.7, ease.outCubic), width: ramp(0.12, 0.085), bloom: 0.75 },
    });
    fx.shape(ring, {
      name: 'benchPool',
      space: 'ground',
      at: OPEN,
      pos: [0, benchY],
      size: [poolW * 1.16, poolH * 1.16],
      color: own('benchPool') ? 'primary' : 'secondary',
      color2: own('benchPool') ? 'secondary' : 'accent',
      alpha: (u) => 0.7 + 0.22 * pulse(1)(u),
      glow: 0.84,
      p: {
        radius: (u) => 0.7 + 0.09 * pulse(1)(u),
        width: (u) => 0.085 + 0.032 * pulse(1)(u),
        bloom: 0.78,
      },
      close: { size: shut, alpha: keys([0, 1], [0.78, 0]) },
    });
  }

  // ---- 2. Downward shimmering hot-air column from the nozzle mouth to the bench light.
  const jetW = (0.64 + 0.34 * nSize) * k;
  const jetColor3: Role = own('heatJet') ? 'primary' : 'accent';
  fx.shape(airJetCone, {
    name: 'heatJet',
    loop: false,
    dur: OPEN,
    pos: [0, jetMidY],
    size: [jetW, jetH],
    color: 'primary',
    color2: 'secondary',
    color3: jetColor3,
    glow: soft ? 0.72 : 0.08,
    alpha: introAlpha,
    p: {
      heat: introHeat,
      flow: (u) => (calm ? 0 : (u - 1) * (OPEN / PERIOD) * 2),
      wave: calm ? 0 : 0.75 * hRamp,
      open: introOpen,
    },
  });
  fx.shape(airJetCone, {
    name: 'heatJet',
    at: OPEN,
    pos: [0, jetMidY],
    size: [jetW, jetH],
    color: 'primary',
    color2: 'secondary',
    color3: jetColor3,
    glow: soft ? 0.72 : 0.08,
    p: {
      heat: loopHeat,
      flow: (u) => (calm ? 0 : u * 2),
      wave: calm ? 0 : 0.85 * hRamp,
      open: 1,
    },
    close: flat ? { size: shutJet, alpha: flatJetCloseAlpha } : { size: shutJet, alpha: keys([0, 1], [0.62, 0]) },
  });

  // ---- 3. Swirling hot-air shimmer ribbons descending from the nozzle mouth to the heated board.
  const swirlPaint: readonly Role[] = own('airSwirls')
    ? ['primary', 'secondary']
    : soft
      ? ['core', 'accent', 'secondary']
      : ['accent', 'secondary'];
  const swirlWidth = (0.052 + 0.032 * nSize) * k;
  for (let i = 0; i < 2; i += 1) {
    const phaseOff = i * 0.5;
    fx.ribbon({
      name: 'airSwirls',
      at: OPEN,
      segments: 18,
      width: swirlWidth,
      taper: (s) => Math.sin(Math.PI * s) ** 0.75,
      path: (s, u) => {
        const y = lerp(jetTopY - 0.02, benchY + 0.04, s);
        const rad = lerp(0.18 * nSize, 0.5 * nSize * (0.75 + 0.25 * jReach), s) * k;
        const ang = (u * swirlTurns + phaseOff + s * 0.85) * TAU;
        return [Math.cos(ang) * rad, y];
      },
      color: swirlPaint,
      alpha: flat ? 0.92 : 0.72,
      glow: soft ? 0.88 : 0.1,
      close: { size: keys([0, 1], [0.58, 0]), alpha: keys([0, 1], [0.54, 1], [0.6, 0]) },
    });
  }

  // ---- 4. Tapered metal rework nozzle & glowing incandescent heater throat (opening + sustained hold).
  // Align shader mouth (uv.y = -0.26) with mouthY.
  const nozzleCenterY = mouthY + 0.26 * nozzleH;
  const throatAccent: Role = own('nozzleThroat') ? 'primary' : 'accent';
  fx.shape(reworkNozzle, {
    name: 'nozzleThroat',
    loop: false,
    dur: OPEN,
    pos: [0, nozzleCenterY],
    size: [nozzleW, nozzleH],
    color: 'primary',
    color2: 'secondary',
    color3: throatAccent,
    glow: soft ? 0.78 : 0.08,
    alpha: introAlpha,
    p: {
      heat: introHeat,
      glowAmt: tGlow,
      coils,
      open: introOpen,
    },
  });
  fx.shape(reworkNozzle, {
    name: 'nozzleThroat',
    at: OPEN,
    pos: [0, nozzleCenterY],
    size: [nozzleW, nozzleH],
    color: 'primary',
    color2: 'secondary',
    color3: throatAccent,
    glow: soft ? 0.78 : 0.08,
    p: {
      heat: loopHeat,
      glowAmt: tGlow,
      coils,
      open: 1,
    },
    close: flat ? { size: shut, alpha: flatCloseAlpha } : { size: shut, alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 5. Tiny glowing embers slipping from the nozzle mouth and drifting down into the bench light under gravity.
  // Drawn on top of the nozzle & jet so embers visibly tumble out of the glowing mouth into the bench pool.
  // Longest life is 1.0 s (exact divisor of PERIOD = 2 s) so the baked loop closes seamlessly.
  if (emberRate > 0) {
    const emberPaint: readonly Role[] = own('embers')
      ? ['primary', 'secondary']
      : soft
        ? [hotCore, 'primary', 'accent']
        : ['accent', 'primary'];
    fx.sprites({
      name: 'embers',
      sprite: 'mote',
      rate: emberRate * 0.65,
      life: [0.5, 1.0],
      from: { shape: 'ring', r: 0.3 * nSize * k, at: [0, mouthY - 0.08] },
      dir: -Math.PI / 2,
      spread: 0.92,
      speed: calm ? [0.22 * drift, 0.55 * drift] : [0.42 * drift, 0.96 * drift],
      gravity: (calm ? 1.7 : 3.5) * drift * (0.72 + 0.28 * jReach),
      drag: 1.35,
      size: pix ? [0.065, 0.098] : [0.072, 0.122],
      sizeOver: flat ? keys([0, 0.4], [0.16, 1], [0.7, 0.75], [0.94, 0]) : bump(0.24),
      alphaOver: flat ? undefined : fade(0.08, 0.36),
      wobble: { amp: calm ? 0.04 : 0.13, freq: 2.2 },
      color: emberPaint,
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'embers',
      sprite: 'spark',
      rate: emberRate * 0.35,
      life: [0.42, 0.85],
      from: { shape: 'disc', r: 0.26 * nSize * k, at: [0, mouthY - 0.1] },
      dir: -Math.PI / 2,
      spread: 0.95,
      speed: calm ? [0.3 * drift, 0.65 * drift] : [0.55 * drift, 1.2 * drift],
      gravity: (calm ? 2.0 : 4.0) * drift * (0.72 + 0.28 * jReach),
      drag: 1.45,
      size: pix ? [0.055, 0.085] : [0.058, 0.095],
      aspect: pix ? [1.6, 2.4] : [2.2, 3.4],
      sizeOver: flat ? keys([0, 0.5], [0.16, 1], [0.72, 0.65], [0.94, 0]) : bump(0.22),
      alphaOver: flat ? undefined : fade(0.08, 0.38),
      color: own('embers') ? ['primary', 'secondary'] : ['core', 'accent'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- 6. Cool-down closing exhale (when: 'stop'): a small puff of last embers cooling off as the heater clicks off.
  fx.sprites({
    name: 'benchPool',
    when: 'stop',
    sprite: 'mote',
    count: Math.max(4, Math.round(6 * fx.intensity)),
    emit: 0.08,
    life: [0.2, 0.28],
    from: { shape: 'ring', r: poolW * 0.45, at: [0, benchY + 0.04] },
    dir: Math.PI / 2,
    spread: 1.1,
    speed: [0.5, 1.2],
    gravity: -0.9,
    drag: 2.6,
    size: [0.06, 0.095],
    sizeOver: flat ? keys([0, 0.8], [0.2, 1], [0.74, 0.65], [0.94, 0]) : keys([0, 0.6], [0.22, 1], [1, 0]),
    alphaOver: flat ? undefined : fade(0.08, 0.4),
    color: own('benchPool') ? ['primary', 'secondary'] : ['primary', 'secondary'],
    glow: 0.8,
  });

  fx.light({
    name: 'nozzleThroat',
    pos: [0, mouthY - 0.1],
    color: 'primary',
    intensity: (u) => (0.95 + 0.25 * pulse(1)(u)) * Math.min(1.5, 0.6 + 0.4 * tGlow),
    radius: (2.2 + 1.1 * nSize) * k,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- Audio
  fx.sound('pop', { at: 0, pitch: 1.15, volume: 0.55 });
  fx.sound('charge', { loop: true, pitch: 0.72, volume: 0.34 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.78, volume: 0.45 });
}

export default defineEffect({
  id: 'tech.hot-air-rework-lift',
  title: 'Hot Air Rework Lift',
  category: 'tech',
  kind: 'shimmer',
  objects: ['nozzleThroat'],
  use: 'A hot-air rework nozzle warms over a circuit board, bathing the bench in glowing heat and drifting embers until stopped.',
  find: {
    en: ['hot air rework', 'soldering nozzle', 'heat gun', 'heater coil', 'throat ember', 'pcb rework', 'thermal jet', 'workbench'],
    zh: ['热风枪拆焊', '热风喷嘴', '电路板返修', '发热丝红光', '热气流', '电子维修'],
  },
  events: ['fire.burn', 'charge.gather'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.15,
  center: [0, -0.05],
  // At nozzleSize 1.65, jetReach 1.65, emberDrift 1.8 the bench pool and drifting embers reach ~4.0 units from center.
  extentMax: 4.3,
  elemental: true,
  source: 'hot-air-rework-lift/rework-nozzle-throat-ember',
  params: {
    throatGlow: {
      default: 1.0, min: 0.35, max: 1.8,
      about: 'Brightness and radiant spill of the incandescent ring glowing inside the nozzle throat.',
    },
    emberDrift: {
      default: 1.0, min: 0.4, max: 1.8,
      about: 'How briskly hot embers slip from the nozzle mouth and drift down into the bench light.',
    },
    heatRamp: {
      default: 1.0, min: 0.35, max: 1.85,
      about: 'Thermal output and breathing pulse depth as the heater element warms up and holds heat.',
    },
    nozzleSize: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Scale of the tapered metal rework nozzle and its glowing throat mouth.',
    },
    jetReach: {
      default: 1.0, min: 0.55, max: 1.65,
      about: 'Length of the downward hot-air column from the nozzle mouth to the bench light pool.',
    },
    embers: {
      default: 16, min: 0, max: 38,
      about: 'Hot glowing embers slipping from the throat mouth per second; 0 for none.',
    },
    coils: {
      default: 3, min: 2, max: 5,
      about: 'Number of glowing concentric heater rings visible inside the nozzle throat; rounded to a whole number.',
    },
    swirlSpeed: {
      default: 1, min: -3, max: 3,
      about: 'Whole turns the hot-air shimmer ribbons make per 2 s cycle; negative reverses, 0 holds straight. Rounded to a whole number.',
    },
  },
  variants: {
    leadFree: {
      about: 'High-temp lead-free reflow: blazing orange-gold throat coils, long thermal jet and a dense shower of drifting embers.',
      colors: ['#ff6a1a', '#b33939', '#ffd32a', '#fff6e0'],
      params: { throatGlow: 1.65, heatRamp: 1.65, jetReach: 1.4, embers: 32, coils: 5, swirlSpeed: 2 },
    },
    preheat: {
      about: 'Gentle low-heat preheat soak: a dim crimson throat glow with slow airflow and no falling embers or swirls.',
      colors: ['#e84118', '#6d2e46', '#ff9f43', '#ffeaa7'],
      speed: 0.72,
      params: { throatGlow: 0.55, heatRamp: 0.5, embers: 0, jetReach: 0.78, swirlSpeed: 1 },
      parts: { airSwirls: { off: true } },
    },
    plasmaTorch: {
      about: 'An industrial plasma micro-rework tip: electric cyan-violet throat rings and fast reverse-swirling ionised air.',
      colors: ['#00e5ff', '#5f27cd', '#ff4fd8', '#ffffff'],
      params: { throatGlow: 1.5, coils: 4, swirlSpeed: -2, emberDrift: 1.45, embers: 26 },
    },
    precision: {
      about: 'A compact micro-soldering pencil tip: narrow nozzle, tight focused air column and sparse delicate embers.',
      scale: 0.88,
      params: { nozzleSize: 0.7, jetReach: 0.85, embers: 10, throatGlow: 1.2, coils: 2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
