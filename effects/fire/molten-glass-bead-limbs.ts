// Molten glass bead figure core pulse: a translucent glass torso and loose cloud of limb beads breathes around a
// pulsing molten chest heart that draws loose beads inward from the air to stick and sink into its bright centre.
import { defineEffect, ease, fade, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { beadFigureCore, glassBeadHalo } from '../../shapes/fire-molten-glass-bead-limbs.ts';

type Params =
  | 'corePulseRate'
  | 'beadIntake'
  | 'heatHalo'
  | 'figureSize'
  | 'cloudSpread'
  | 'pulseDepth'
  | 'ringPull'
  | 'embers';

// Two seconds: exact whole frames in 15 fps toon (30) and 12 fps pixel (24), so the loop wraps cleanly.
const PERIOD = 2;
const OPEN = 0.30;
const RELEASE = 0.72;
const GONE = 0.84;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function closeSize(e: number): number {
  if (e >= GONE) return 0;
  if (e < 0.16) return 1 + 0.08 * ease.out(e / 0.16);
  return 1.08 * (1 - ease.in((e - 0.16) / (GONE - 0.16)));
}

function closeAlpha(flat: boolean): (e: number) => number {
  return (e) => {
    if (e >= GONE) return 0;
    return flat ? 1 : 1 - ease.in(clamp((e - 0.25) / (GONE - 0.25), 0, 1));
  };
}

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = !flat && fx.look.backdrop === 'light' ? 1 : 0;

  const pulses = Math.max(1, Math.round(fx.p.corePulseRate));
  const beadIntake = fx.p.beadIntake;
  const heatHalo = fx.p.heatHalo;
  const figureSize = fx.p.figureSize;
  const cloudSpread = fx.p.cloudSpread;
  const pulseDepth = fx.p.pulseDepth;
  const ringPull = fx.p.ringPull;
  const emberParam = fx.p.embers;

  const quad = figureSize * 1.08;
  const chestWorldY = quad * 0.07;
  const beadRate = beadIntake * fx.intensity * (calm ? 0.5 : 1);
  const emberRate = emberParam * fx.intensity * (calm ? 0.5 : 1);
  const closeA = closeAlpha(flat);
  const introAlpha = flat ? 1 : fade(0.20, 0);

  // Seamless periodic pulse: exact integer multiples of TAU across PERIOD so u=0 and u=1 match identically.
  const loopPhase = (u: number): number => u * pulses * TAU;
  const loopPulse = (u: number): number => {
    const raw = 0.5 - 0.5 * Math.cos(loopPhase(u));
    return calm ? 0.35 + 0.28 * raw : raw;
  };
  const basePulse = loopPulse(0);

  // 1. Inward-drawing attraction rings pulsing toward the molten chest once per heartbeat.
  const ringShape = flat ? solidRing : ring;
  const ringPeriod = PERIOD / pulses;
  fx.shape(ringShape, {
    name: 'intakeRings',
    at: OPEN,
    dur: ringPeriod,
    loop: true,
    pos: [0, chestWorldY],
    size: (u) => {
      if (u >= 0.96) return 0;
      const outerR = figureSize * (0.68 + 0.46 * ringPull);
      const innerR = figureSize * 0.24;
      return lerp(outerR, innerR, ease.in(u));
    },
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    alpha: (u) => {
      if (u >= 0.95) return 0;
      if (flat) return 1;
      const env = Math.sin(u * Math.PI);
      return env * clamp(0.55 + 0.22 * heatHalo, 0.5, 0.92);
    },
    glow: flat ? 0 : 0.78 * clamp(heatHalo, 0.45, 1.5),
    p: flat
      ? {
          width: (u) => (u >= 0.94 ? 0 : lerp(0.05, 0.16, Math.sin(u * Math.PI))),
        }
      : {
          width: (u) => (u >= 0.94 ? 0 : lerp(0.05, 0.14, Math.sin(u * Math.PI))),
          bloom: 0.48,
        },
    close: { size: closeSize, alpha: closeA },
  });

  // 2. Molten glass figure core (opening grow -> seamless looping pulse + furnace glow light).
  fx.shape(beadFigureCore, {
    name: 'glassFigure',
    at: 0,
    dur: OPEN,
    loop: false,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: introAlpha,
    glow: flat ? 0 : 0.88 * clamp(heatHalo, 0.45, 1.65),
    p: {
      phase: 0,
      pulse: basePulse,
      pulseDepth,
      heatHalo,
      scale: (u) => 0.14 + 0.86 * (calm ? ease.out(u) : ease.outBack(u) * 0.96),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  fx.shape(beadFigureCore, {
    name: 'glassFigure',
    at: OPEN,
    dur: PERIOD,
    loop: true,
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: flat ? 0 : 0.88 * clamp(heatHalo, 0.45, 1.65),
    p: {
      phase: loopPhase,
      pulse: loopPulse,
      pulseDepth,
      heatHalo,
      scale: 1,
      solid: flat ? 1 : 0,
      onLight,
    },
    close: { size: closeSize, alpha: closeA },
  });

  if (!flat) {
    fx.light({
      name: 'glassFigure',
      at: 0,
      dur: PERIOD,
      loop: true,
      pos: [0, chestWorldY],
      color: 'primary',
      radius: figureSize * (1.15 + 0.42 * heatHalo),
      intensity: (u) => (0.65 + 0.55 * loopPulse(u)) * (0.65 + 0.45 * heatHalo),
      close: { alpha: closeA },
    });
  }

  // 3. Loose outer glass bead cloud outlining the figure's forming arms, legs, and crown halo.
  fx.shape(glassBeadHalo, {
    name: 'beadCloud',
    at: 0,
    dur: OPEN,
    loop: false,
    size: quad * 1.06,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: introAlpha,
    glow: flat ? 0 : 0.82 * clamp(heatHalo, 0.45, 1.5),
    p: {
      phase: 0,
      pulse: basePulse,
      spread: cloudSpread,
      scale: (u) => 0.18 + 0.82 * ease.outCubic(u),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  fx.shape(glassBeadHalo, {
    name: 'beadCloud',
    at: OPEN,
    dur: PERIOD,
    loop: true,
    size: quad * 1.06,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: flat ? 0 : 0.82 * clamp(heatHalo, 0.45, 1.5),
    p: {
      phase: loopPhase,
      pulse: loopPulse,
      spread: cloudSpread,
      scale: 1,
      solid: flat ? 1 : 0,
      onLight,
    },
    close: { size: closeSize, alpha: closeA },
  });

  // 4. Loose airborne glass beads drawn inward from the cloud to stick and sink into the molten chest (0 for none).
  if (beadIntake > 0) {
    const bSize = figureSize * 0.088;
    const spawnR = figureSize * (0.76 + 0.36 * cloudSpread);
    fx.sprites({
      name: 'beadStreams',
      at: OPEN * 0.5,
      dur: PERIOD,
      loop: true,
      rate: beadRate,
      from: { shape: 'ring', r: spawnR, at: [0, chestWorldY] },
      life: [0.46, 0.66],
      speed: [0.15, 0.38],
      gravity: 1.85,
      drag: 1.4,
      pull: { to: [0, chestWorldY], over: (u) => ease.in(u) },
      size: [bSize * 0.68, bSize * 1.18],
      sizeOver: (u) => (u < 0.18 ? ease.out(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82)),
      sprite: 'mote',
      color: ['accent', 'primary', 'core'],
      alpha: flat ? 1 : 0.94,
      alphaOver: flat || pix ? 1 : (u) => (u < 0.15 ? ease.out(u / 0.15) : 1 - ease.in((u - 0.15) / 0.85)),
      glow: flat ? 0 : 0.85,
      close: { size: closeSize, alpha: closeA },
    });

    // On stop(), loose beads cool and drop downward cleanly under gravity inside the release window.
    fx.sprites({
      name: 'beadStreams',
      when: 'stop',
      at: 0,
      emit: 0.04,
      loop: false,
      count: Math.max(4, Math.round(beadIntake * 0.35 * fx.intensity)),
      from: { shape: 'ring', r: figureSize * 0.68, at: [0, chestWorldY] },
      life: [0.24, 0.52],
      speed: [0.35, 0.95],
      gravity: 3.6,
      drag: 1.6,
      size: [bSize * 0.65, bSize * 1.05],
      sizeOver: (u) => 1 - ease.in(u),
      sprite: 'mote',
      color: ['accent', 'secondary'],
      alpha: flat ? 1 : 0.88,
      alphaOver: flat || pix ? 1 : (u) => 1 - ease.in(u),
      glow: flat ? 0 : 0.65,
    });
  }

  // 5. Rising kiln heat cinders & warm motes lifting off the pulsing molten chest (0 for none).
  if (emberParam > 0) {
    const eSize = figureSize * 0.072 * clamp(0.75 + 0.22 * heatHalo, 0.7, 1.25);
    fx.sprites({
      name: 'heatCinders',
      at: OPEN * 0.5,
      dur: PERIOD,
      loop: true,
      rate: emberRate,
      from: { shape: 'disc', r: figureSize * 0.34, at: [0, chestWorldY] },
      life: [0.36, 0.58],
      speed: [0.22, 0.58],
      dir: Math.PI * 0.5,
      spread: Math.PI * 0.68,
      gravity: -1.45,
      drag: 1.6,
      size: [eSize * 0.6, eSize * 1.1],
      sizeOver: (u) => (u < 0.18 ? ease.out(u / 0.18) : 1 - ease.in((u - 0.18) / 0.82)),
      aspect: [1.3, 2.0],
      rot: 'velocity',
      sprite: 'spark',
      color: ['primary', 'core'],
      alpha: flat ? 1 : 0.9,
      alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
      glow: flat ? 0 : 0.85,
      close: { size: closeSize, alpha: closeA },
    });
  }

  // Soft warm glass-kiln gather hum while active + subtle bead-clink shimmer on open and cool-down on stop.
  fx.sound('charge', { at: 0, loop: true, pitch: 0.78 + 0.08 * pulses, volume: 0.36 });
  fx.sound('sparkle', { at: OPEN * 0.6, pitch: 1.18, volume: 0.42 });
  fx.sound('whoosh', { when: 'stop', at: 0, pitch: 0.72, volume: 0.35 });
}

export default defineEffect({
  id: 'fire.molten-glass-bead-limbs',
  title: 'Molten Glass Bead Limbs',
  category: 'fire',
  kind: 'motes',
  objects: ['glassFigure'],
  use: 'A soft molten glow pulses in the chest of a glass bead figure, drawing loose glass beads inward from the air to stick and melt into its warm centre.',
  find: {
    en: ['molten glass', 'glass beads', 'bead figure', 'molten core', 'furnace heart', 'kiln glow', 'bead limbs'],
    zh: ['熔融玻璃', '玻璃珠', '熔核脉动', '玻璃人偶', '窑炉余晖'],
  },
  events: ['absorb', 'charge.gather', 'fire.burn'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.15,
  extentMax: 3.35,
  elemental: true,
  source: 'molten-glass-bead-limbs/gather-bead-core-pulse',
  params: {
    corePulseRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Heartbeat pulses per 2 s loop; rounded to a whole number so the loop stays seamless.',
    },
    beadIntake: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Loose glass beads drawn inward from the air into the molten core per second (0 for none).',
    },
    heatHalo: {
      default: 1,
      min: 0.3,
      max: 1.9,
      about: 'Warmth, glow spread, and furnace shimmer around the molten chest core.',
    },
    figureSize: {
      default: 1.44,
      min: 0.85,
      max: 1.72,
      about: 'Overall scale of the glass bead figure, its molten torso, and outer limb cloud.',
    },
    cloudSpread: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'How widely the loose glass bead cloud and forming limb arcs float around the torso.',
    },
    pulseDepth: {
      default: 1,
      min: 0.25,
      max: 1.75,
      about: 'How deeply the molten chest expands and draws beads inward on each heartbeat pulse.',
    },
    ringPull: {
      default: 1,
      min: 0.4,
      max: 1.65,
      about: 'Reach of the inward-drawing attraction rings pulsing toward the molten chest.',
    },
    embers: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm kiln sparks rising upward off the pulsing molten chest per second (0 for none).',
    },
  },
  variants: {
    roseGlass: {
      about: 'A faint pink glow breathes slowly inside a small rose glass figure.',
      colors: ['#c85e8a', '#632448', '#efa2c6', '#e39eb9'],
      glow: 0.4,
      intensity: 0.58,
      params: { corePulseRate: 1, pulseDepth: 0.3, heatHalo: 0.4, figureSize: 1.15, beadIntake: 0, embers: 0 },
      parts: { intakeRings: { off: true }, beadCloud: { off: true } },
    },
    risingGlassPulse: {
      about: 'Blue glass pulses up to a white glow as bright flecks rise from its heart.',
      colors: ['#78ccff', '#344392', '#c4faff', '#fffdf2'],
      params: { corePulseRate: 1, pulseDepth: 1.75, heatHalo: 1.4, beadIntake: 0, embers: 16 },
      parts: { intakeRings: { off: true }, beadCloud: { off: true }, heatCinders: { size: 0.82 } },
    },
    furnaceHeart: {
      about: 'Blazing glassblower glory-hole core in hot amber-orange and crimson with rapid pulses and dense bead intake.',
      colors: ['#ff6e1a', '#7a1908', '#ffd24a', '#fff6d8'],
      params: { corePulseRate: 3, beadIntake: 30, heatHalo: 1.65, pulseDepth: 1.45, embers: 20 },
    },
    cobaltBlown: {
      about: 'Cool Murano cobalt-and-aquamarine blown glass figure with crisp cyan outer beads and calm steady breath.',
      colors: ['#1da8ff', '#0a2968', '#6cf5e8', '#eefcff'],
      params: { corePulseRate: 1, figureSize: 1.52, cloudSpread: 1.28, heatHalo: 0.9, embers: 6 },
    },
    opalAnneal: {
      about: 'Soft cooling lavender-opal bead figure resting in a lehr oven with gentle slow pulses and no rising sparks.',
      colors: ['#c678ff', '#3a1a66', '#ffb6e6', '#fff2fc'],
      params: { corePulseRate: 1, pulseDepth: 0.55, cloudSpread: 1.42, beadIntake: 10, embers: 0 },
    },
    volatileCore: {
      about: 'Compact overclocked emerald-plasma core pulling rapid tight attraction rings and dense bead streams.',
      colors: ['#28e67a', '#0c4d28', '#d8ff4a', '#f7ffe0'],
      params: { figureSize: 1.02, corePulseRate: 4, beadIntake: 32, pulseDepth: 1.65, ringPull: 1.45, embers: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
