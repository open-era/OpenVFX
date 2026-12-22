import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { visorLightRing, visorScanSweep, visorShell } from '../../shapes/tech-light-ring-visor.ts';

type Params =
  | 'visorWidth'
  | 'ringRadius'
  | 'rings'
  | 'ringWidth'
  | 'spin'
  | 'scanSweep'
  | 'pulse'
  | 'glints';

// Two seconds: exact whole frame counts in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
const OPEN = 0.26;
const RELEASE = 0.45;
const UP = Math.PI / 2;

/** Both full and reduced-motion versions share one builder; `calm` holds spin and scan motion steady while keeping the visor crisp. */
function make(fx: Fx<Params>, calm: boolean): void {
  const vw = fx.p.visorWidth;
  const rings = Math.round(fx.p.rings);
  const rWidth = fx.p.ringWidth;
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const sweeps = calm ? 0 : Math.round(fx.p.scanSweep);
  const pulseAmt = calm ? fx.p.pulse * 0.25 : fx.p.pulse;
  const glintRate = fx.p.glints;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const solid = flat ? 1 : 0;

  const phase = fx.rand.next();

  // Visor geometry & light-ring geometry in world units.
  // Wide panoramic visor framing the bold central optical light ring right above the nose-bridge cutout.
  const visorHalfW = 1.24 * vw;
  const visorQuad = visorHalfW / 0.84;
  const ringR = fx.p.ringRadius * (0.72 + 0.28 * vw);
  const ringCenterY = 0.10 * vw;
  const ringQuad = Math.max(ringR / 0.50, visorHalfW * 0.88);
  const ringUV = ringR / ringQuad;
  const wingSpanUV = Math.min(2.05, (visorHalfW * 0.82) / Math.max(ringR, 0.1));

  // Keep strokes crisp across quad scales and bold enough in flat themes (toon/pixel).
  const flatBump = flat ? Math.min(1.62, 1.18 + 0.28 * chunk) : 1;
  const ringStrokeUV = Math.min(0.13, ((0.084 * rWidth) / ringQuad) * flatBump);
  const rimStrokeUV = Math.min(0.078, (0.056 / visorQuad) * flatBump);
  const scanStrokeUV = Math.min(0.070, ((0.038 * (0.75 + 0.25 * rWidth)) / visorQuad) * flatBump);

  // Clean shrink/thin close curves: visor shell folds away slightly ahead of the light ring so the bright optical ring
  // pinches shut last, snapping off cleanly while still colourful with zero hairline ink ghost in flat themes.
  const closeVisor = {
    p: { settle: keys([0, 1], [0.40, 0]) },
    size: keys([0, 1], [0.40, 1], [0.48, 0]),
  };
  const closeRing = {
    p: { settle: keys([0, 1], [0.46, 0]) },
    size: keys([0, 1], [0.46, 1], [0.54, 0]),
  };
  const closeScan = {
    p: { settle: keys([0, 1], [0.32, 0]) },
    size: keys([0, 1], [0.32, 1], [0.40, 0]),
  };
  const shrinkParticles = { size: keys([0, 1], [0.30, 0]) };

  const openPhase = phase - spin * (OPEN / PERIOD);
  const openScanPhase = phase - sweeps * (OPEN / PERIOD);

  // ---- Soft-theme ambient optical glow behind the visor & light ring.
  if (soft) {
    fx.shape(glow, {
      name: 'lightRing',
      at: OPEN * 0.25,
      pos: [0, ringCenterY],
      size: ringR * 1.95,
      color: 'primary',
      color2: 'core',
      glow: 0.85,
      alpha: (u) => (0.28 + 0.14 * pulse(1)(u)) * (0.8 + 0.2 * Math.min(1, pulseAmt)),
      p: { power: 1.85 },
      close: { alpha: keys([0, 1], [0.55, 0]), size: keys([0, 1], [0.55, 0.72]) },
    });
  }

  // ---- Part 1 (object): Curved panoramic sci-fi visor shell.
  const visorParams = {
    halfW: 0.84,
    height: 0.90,
    rimW: rimStrokeUV,
    pulse: pulseAmt,
    phase,
    solid,
  };
  fx.shape(visorShell, {
    name: 'visor',
    loop: false,
    dur: OPEN,
    size: visorQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { ...visorParams, open: ramp(0.22, 1, ease.outCubic), settle: 1 },
    close: closeVisor,
  });
  fx.shape(visorShell, {
    name: 'visor',
    at: OPEN,
    size: visorQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.45 : 0,
    p: { ...visorParams, open: 1, settle: 1 },
    close: closeVisor,
  });

  // ---- Part 2: Visor HUD scan sweep beam & flanking curved side brackets.
  const scanParams = {
    halfW: 0.78,
    height: 0.84,
    width: scanStrokeUV,
    sweeps,
    phase,
    solid,
  };
  fx.shape(visorScanSweep, {
    name: 'scanSweep',
    loop: false,
    dur: OPEN,
    size: visorQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.12,
    p: {
      ...scanParams,
      sweeps: 0,
      phase: (u) => openScanPhase + sweeps * (OPEN / PERIOD) * u,
      open: ramp(0.25, 1, ease.outCubic),
      settle: 1,
    },
    close: closeScan,
  });
  fx.shape(visorScanSweep, {
    name: 'scanSweep',
    at: OPEN,
    size: visorQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.85 : 0.12,
    p: { ...scanParams, open: 1, settle: 1 },
    close: closeScan,
  });

  // ---- Part 3 (hero): Concentric photonic visor light rings, telemetry ticks & equatorial wing bars.
  const ringParams = {
    radius: ringUV,
    rings,
    width: ringStrokeUV,
    spin,
    pulse: pulseAmt,
    wingSpan: wingSpanUV,
    phase,
    solid,
  };
  fx.shape(visorLightRing, {
    name: 'lightRing',
    loop: false,
    dur: OPEN,
    pos: [0, ringCenterY],
    size: ringQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.92 : 0.16,
    p: {
      ...ringParams,
      spin: 0,
      phase: (u) => openPhase + spin * (OPEN / PERIOD) * u,
      open: ramp(0.28, 1, ease.outBack),
      settle: 1,
    },
    close: closeRing,
  });
  fx.shape(visorLightRing, {
    name: 'lightRing',
    at: OPEN,
    pos: [0, ringCenterY],
    size: ringQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.92 : 0.16,
    p: { ...ringParams, open: 1, settle: 1 },
    close: closeRing,
  });

  // ---- Part 4: Counter-rotating orbital HUD arc ribbons framing the light ring.
  // Keep high alpha and close by width -> 0 so toon and pixel never show grey streaks.
  const arcDir = spin < 0 ? -1 : 1;
  const arcTurns = Math.abs(spin);
  const arcSpan = 0.22 + 0.03 * arcTurns;
  const arcConfigs = [
    { rMul: 1.08, dir: arcDir, off: 0.08, wMul: 1.0, closeAt: 0.30, colors: ['accent', 'core', 'primary'] as const },
    { rMul: 0.82, dir: -arcDir, off: 0.58, wMul: 0.88, closeAt: 0.22, colors: ['accent', 'secondary', 'core'] as const },
  ];
  for (const ac of arcConfigs) {
    const bandW = 0.062 * rWidth * ac.wMul * (flat ? Math.max(1.22, chunk * 0.96) : 1);
    fx.ribbon({
      name: 'hudArcs',
      at: OPEN * 0.65,
      path: (s, u) => {
        const wave = 0.5 - 0.5 * Math.cos(u * TAU);
        const rNow = ringR * ac.rMul * (1 + 0.045 * pulseAmt * (wave - 0.5));
        const turnNow = calm ? 0 : u * arcTurns * ac.dir;
        const a = (turnNow + phase + ac.off + (s - 0.5) * arcSpan) * TAU;
        return [Math.cos(a) * rNow, ringCenterY + Math.sin(a) * rNow];
      },
      width: (u) => bandW * (0.82 + 0.18 * Math.sin((u + ac.off) * TAU)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.55,
      color: ac.colors,
      alpha: flat ? 1 : 0.92,
      glow: soft ? 0.92 : 0.12,
      segments: 20,
      close: { size: keys([0, 1], [ac.closeAt, 0]), alpha: keys([0, 1], [ac.closeAt, 1], [ac.closeAt + 0.06, 0]) },
    });
  }

  // ---- Part 5: Photonic glint motes & power-up / power-down sparks with real gravity.
  // Longest life 0.5 s divides PERIOD (2 s) cleanly so the looping stream closes with zero seam.
  if (glintRate > 0) {
    // Power-up spark flare off the light ring.
    fx.sprites({
      name: 'glints',
      loop: false,
      at: 0.06,
      sprite: 'spark',
      count: Math.max(4, glintRate * 0.55) * k,
      emit: 0.05,
      life: [0.16, 0.28],
      from: { shape: 'ring', r: ringR * 0.96, at: [0, ringCenterY] },
      speed: calm ? [0.45, 0.9] : [0.9, 1.8],
      gravity: -0.65,
      drag: 3.4,
      size: [0.05, 0.08],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: fall(0.3),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'primary'],
      glow: soft ? 0.95 : 0.16,
    });
  }

  const moteSize: readonly [number, number] = pix ? [0.055, 0.082] : [0.055, 0.092];
  fx.sprites({
    name: 'glints',
    sprite: 'mote',
    rate: glintRate * fx.intensity,
    life: [0.3, 0.5],
    from: { shape: 'ring', r: ringR * 0.92, at: [0, ringCenterY] },
    dir: UP,
    spread: 1.5,
    speed: [0.16, 0.42],
    gravity: -1.15,
    drag: 1.8,
    size: moteSize,
    sizeOver: pix ? keys([0, 0.4], [0.18, 1], [0.76, 0.85], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.76, 0.8], [1, 0.2]),
    alphaOver: pix ? undefined : fade(0.14, 0.32),
    wobble: calm ? undefined : { amp: 0.05, freq: 1.5 },
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.92 : 0.18,
    close: shrinkParticles,
  });

  if (glintRate > 0) {
    // Shutdown scatter falling off the ring with real positive gravity.
    fx.sprites({
      name: 'glints',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(4, glintRate * 0.5) * k,
      emit: 0.04,
      life: [0.14, 0.24],
      from: { shape: 'ring', r: ringR, at: [0, ringCenterY] },
      speed: calm ? [0.4, 0.9] : [0.85, 1.75],
      gravity: 1.5,
      drag: 2.8,
      size: [0.05, 0.08],
      aspect: pix ? [1, 1.4] : [1.6, 2.6],
      sizeOver: fall(0.32),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'secondary'],
      glow: soft ? 0.9 : 0.15,
    });
  }

  // ---- Part 6: Illuminated visor optical point light.
  fx.light({
    name: 'light',
    at: OPEN * 0.3,
    pos: [0, ringCenterY],
    color: 'primary',
    intensity: (u) => 0.72 + 0.28 * pulse(1)(u),
    radius: visorHalfW * 2.4,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });
  fx.light({
    name: 'light',
    when: 'stop',
    dur: 0.2,
    pos: [0, ringCenterY],
    color: 'core',
    intensity: keys([0, 1.1], [0.3, 0.8], [1, 0]),
    radius: visorHalfW * 2.2,
  });

  // ---- Sci-fi visor activation, subtle optical hum, and shutdown audio.
  fx.sound('charge', { pitch: 1.15, volume: 0.42 });
  fx.sound('sparkle', { at: 0.08, pitch: 1.25, volume: 0.34 });
  fx.sound('portal', { loop: true, pitch: 1.35, volume: 0.2 });
  fx.sound('sweep', { when: 'stop', pitch: 0.85, volume: 0.48 });
  if (!calm) {
    fx.feel({ zoom: 0.012 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'tech.light-ring-visor',
  title: 'Light ring visor',
  category: 'tech',
  kind: 'hud',
  objects: ['visor'],
  use: 'Projects a glowing optical light ring and scanning HUD telemetry across a curved sci-fi visor; place over a character helmet, tactical display or cybernetic scan state.',
  find: {
    en: [
      'blue light ring visor',
      'light ring visor',
      'visor light ring',
      'cyber visor',
      'sci-fi visor',
      'helmet visor',
      'holographic visor',
      'optical ring visor',
      'hud visor',
      'visor scan',
      'neon visor',
    ],
    zh: ['蓝光环面罩', '光环护目镜', '科幻面罩', '全息护目镜', '头盔面罩', '光学环面罩', '扫描面罩'],
  },
  events: ['ui.target', 'shield.on', 'buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 1.55,
  extentMax: 2.35,
  elemental: true,
  params: {
    visorWidth: {
      default: 1.0,
      min: 0.65,
      max: 1.45,
      about: 'Overall width and span of the curved visor and its light-ring projection.',
    },
    ringRadius: {
      default: 0.44,
      min: 0.30,
      max: 0.66,
      about: 'Radius of the central photonic light ring inside the visor, in units.',
    },
    rings: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of concentric luminous light rings projected on the visor; rounded to a whole number.',
    },
    ringWidth: {
      default: 1.0,
      min: 0.55,
      max: 1.8,
      about: 'Stroke thickness of the light rings and counter-rotating HUD arcs.',
    },
    spin: {
      default: 1,
      min: -2,
      max: 2,
      about: 'Whole turns the telemetry ticks and orbital HUD arcs sweep per 2 s cycle; 0 holds still, negative reverses. Rounded to a whole number.',
    },
    scanSweep: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Horizontal HUD scan sweeps across the visor per 2 s cycle; 0 leaves steady side brackets with no moving scan beam. Rounded to a whole number.',
    },
    pulse: {
      default: 1.0,
      min: 0.0,
      max: 2.0,
      about: 'Strength of the breathing luminous pulse on the light rings and visor bevel; 0 holds steady.',
    },
    glints: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Photonic glint motes rising off the light ring per second; 0 for none.',
    },
  },
  variants: {
    cobaltBlue: {
      about: 'Electric cobalt and cyan optical light rings glowing across a deep sapphire visor, the classic sci-fi helmet display.',
      colors: ['#28b8ff', '#10389c', '#8af4ff'],
      params: { rings: 2, ringRadius: 0.50, ringWidth: 1.25, pulse: 1.35, scanSweep: 1 },
    },
    tacticalAlert: {
      about: 'High-alert crimson combat visor with triple thick rings, fast reverse-spinning arcs and brisk twin scan sweeps.',
      colors: ['#ff3b4e', '#6e1026', '#ffc845'],
      params: { rings: 3, ringRadius: 0.54, ringWidth: 1.5, spin: -2, scanSweep: 2, pulse: 1.7, glints: 20 },
    },
    emeraldRecon: {
      about: 'Wide emerald reconnaissance visor with a crisp single optical ring and steady telemetry sweep.',
      colors: ['#24f09b', '#0d5e4c', '#c8ff5e'],
      params: { visorWidth: 1.28, rings: 1, ringRadius: 0.42, ringWidth: 0.9, spin: 1, scanSweep: 1, glints: 8 },
    },
    hudOnly: {
      about: 'Floating holographic light-ring HUD with the visor shell switched off, ready to overlay on a game character helmet.',
      params: { rings: 2, ringRadius: 0.48, pulse: 1.15, glints: 6 },
      parts: { visor: { off: true } },
      volume: 0.65,
    },
    mottledFlicker: {
      about: 'Uneven patches of turquoise and amber light flicker around the center of a dark visor.',
      colors: ['#23a6ac', '#10243b', '#ffae48', '#a2ffe3'],
      speed: 2.4,
      density: 1.45,
      glow: 0.55,
      params: { visorWidth: 0.88, ringRadius: 0.30, pulse: 2, glints: 26, spin: 0, scanSweep: 0 },
      parts: { lightRing: { off: true }, hudArcs: { off: true }, scanSweep: { off: true }, glints: { size: 2.85 } },
    },
    compactStandby: {
      about: 'Small calm single-ring standby visor with no moving scan beam, no orbital arcs and no rising glints.',
      params: { visorWidth: 0.72, rings: 1, ringRadius: 0.34, ringWidth: 0.75, spin: 0, scanSweep: 0, pulse: 0.3, glints: 0 },
      parts: { hudArcs: { off: true } },
      volume: 0.45,
    },
    featheredGlow: {
      about: 'Soft horizontal light band with glowing feathered ends across the visor, with the hard visor frame, scan sweep and orbital arcs switched off.',
      colors: ['#7ce8ff', '#17455f', '#e6fcff'],
      glow: 1.8,
      params: { visorWidth: 1.25, rings: 1, ringRadius: 0.42, ringWidth: 1.7, spin: 0, scanSweep: 0, pulse: 0.7, glints: 8 },
      parts: {
        visor: { off: true },
        scanSweep: { off: true },
        hudArcs: { off: true },
        lightRing: { stretch: [1.7, 0.55] },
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
