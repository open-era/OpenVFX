// Clutch bite pedal travel glow on a hill start: a faint amber line appears across the clutch pedal travel
// as the foot lifts, brightens to a steady band as the plate catches the bite, then cools away as the engine takes load.
import { defineEffect, ease, lerp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { clutchPedalPad, clutchTravelTrack } from '../../shapes/vehicle-hill-start-rollback.ts';

type Params =
  | 'biteHeight'
  | 'glowWarmth'
  | 'pedalScale'
  | 'bandWidth'
  | 'liftPace'
  | 'engagePulse'
  | 'heatWisps'
  | 'sparks';

const DURATION = 1.25;
const EXIT_U = 0.89;
const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = !flat && fx.look.backdrop === 'light' ? 1 : 0;

  const {
    biteHeight,
    glowWarmth,
    pedalScale,
    bandWidth,
    liftPace,
    engagePulse,
    heatWisps,
    sparks,
  } = fx.p as Record<Params, number>;
  const wispCount = Math.round(heatWisps * fx.intensity * (calm ? 0.5 : 1));
  const sparkCount = Math.round(sparks * fx.intensity * (calm ? 0.45 : 1));
  const depthSpread = fx.rand.range(0.85, 1.2);

  // Exact world-space y of the clutch bite-point band so shapes, ribbons, rings, and particles align cleanly.
  const quadSize = pedalScale * 1.10;
  const biteUvY = lerp(-0.48, 0.48, biteHeight);
  const biteWorldY = quadSize * biteUvY;
  // Travel value (0..1) that centers the pedal pad and alignment wedges right on biteUvY.
  const biteTravel = clamp((biteUvY + 0.55) / 1.10, 0.08, 0.92);

  // Normalized timing anchors: faint line during lift -> steady bright band on bite -> cools to 0 -> clean exit.
  const liftStartU = 0.06;
  const biteU = clamp(liftStartU + 0.23 / liftPace, 0.19, 0.40);
  const holdEndU = clamp(biteU + 0.26, 0.52, 0.65);
  const coolEndU = clamp(holdEndU + 0.15, 0.72, 0.80);
  const biteT = biteU * DURATION;

  // Pedal vertical travel curve: starts depressed near floor, lifts steadily into bite, holds with subtle
  // clutch-plate micro-judder as load transfers, then releases cleanly upward once the engine takes load.
  const pedalTravel = (u: number): number => {
    if (u <= liftStartU) return 0.05;
    if (u < biteU) {
      const k = ease.outCubic((u - liftStartU) / Math.max(0.01, biteU - liftStartU));
      return lerp(0.05, biteTravel, k);
    }
    if (u < holdEndU) {
      const holdP = (u - biteU) / Math.max(0.01, holdEndU - biteU);
      const tremor = calm ? 0 : Math.sin(holdP * Math.PI * 5) * 0.014 * (1 - holdP);
      return clamp(biteTravel + holdP * 0.035 + tremor, 0.05, 0.96);
    }
    const relP = clamp((u - holdEndU) / Math.max(0.01, EXIT_U - 0.04 - holdEndU), 0, 1);
    return lerp(biteTravel + 0.035, 0.96, ease.out(relP));
  };

  // Bite-line brightness: faint delicate line while foot lifts -> blossoms to a bright steady band at bite ->
  // cools completely to 0 at coolEndU while the pedal finishes releasing!
  const biteBandLevel = (u: number): number => {
    if (u < 0.05) return 0;
    if (u < biteU) {
      const p = (u - 0.05) / Math.max(0.01, biteU - 0.05);
      return lerp(0.14, 0.28, ease.out(p));
    }
    if (u < biteU + 0.055) {
      const p = (u - biteU) / 0.055;
      return lerp(0.28, calm ? 1.0 : 1.14, ease.outCubic(p));
    }
    if (u < holdEndU) {
      const p = (u - (biteU + 0.055)) / Math.max(0.01, holdEndU - (biteU + 0.055));
      return lerp(calm ? 1.0 : 1.14, 0.96, ease.out(p));
    }
    if (u < coolEndU) {
      const p = (u - holdEndU) / Math.max(0.01, coolEndU - holdEndU);
      return 0.96 * (1 - ease.in(p));
    }
    return 0;
  };

  // Overall entry pop, steady visibility through cooling, and clean shrink-out to zero at EXIT_U.
  const bodyScale = (u: number): number => {
    if (u < 0.06) return calm ? ease.out(u / 0.06) : ease.outBack(u / 0.06) * 0.96;
    if (u < coolEndU) return 1.0;
    if (u < EXIT_U) return 1 - ease.in((u - coolEndU) / Math.max(0.01, EXIT_U - coolEndU));
    return 0;
  };

  // 1. Tactile clutch-bite engagement rings radiating from the exact bite intersection behind the pedal column.
  const ringShape = flat ? solidRing : ring;
  const pulses = [
    { at: biteT, dur: 0.40, scale: 0.86, z: -0.26 },
    { at: biteT + 0.10, dur: 0.44, scale: 1.10, z: -0.32 },
  ];
  for (const pl of pulses) {
    const ringDur = Math.min(pl.dur, DURATION * (EXIT_U - 0.03) - pl.at);
    if (ringDur > 0.08) {
      fx.shape(ringShape, {
        name: 'bitePulse',
        facing: 'upright',
        at: pl.at,
        dur: ringDur,
        pos: [0, biteWorldY, pl.z] as Vec3,
        size: (u) => {
          if (u >= 0.96) return 0;
          const baseR = pedalScale * 0.36;
          const maxR = pedalScale * (0.56 + 0.40 * engagePulse) * pl.scale;
          return lerp(baseR, maxR, ease.outCubic(u));
        },
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        alpha: (u) => {
          if (u >= 0.95) return 0;
          if (flat) return 1;
          return (1 - ease.in(u)) * clamp(0.68 + 0.18 * glowWarmth, 0.65, 0.95);
        },
        glow: flat ? 0 : 0.78 * clamp(glowWarmth, 0.45, 1.5),
        p: flat
          ? {
              width: (u) => (u >= 0.94 ? 0 : lerp(0.18, 0.025, ease.out(u))),
              inner: 0.0,
            }
          : {
              width: (u) => (u >= 0.94 ? 0 : lerp(0.15, 0.03, ease.out(u))),
              soft: 0.45,
            },
      });
    }
  }

  // 2. Vertical clutch pedal travel rail, graduated ticks, and integrated horizontal bite line.
  // Stacked upright backing plates give the machined housing physical thickness from side angles.
  for (const zBack of [-0.22, -0.11]) {
    fx.shape(clutchTravelTrack, {
      name: 'pedalHousing',
      facing: 'upright',
      pos: [0, 0, zBack] as Vec3,
      at: 0,
      dur: DURATION * EXIT_U,
      size: quadSize,
      color: 'secondary',
      color2: 'secondary',
      color3: 'secondary',
      alpha: (u) => (u >= 0.97 ? 0 : flat ? 1 : 0.62),
      glow: 0,
      p: {
        biteHeight,
        travel: (u) => pedalTravel(u * EXIT_U),
        bandGlow: 0,
        warmth: glowWarmth,
        scale: (u) => bodyScale(u * EXIT_U),
        solid: flat ? 1 : 0,
        onLight,
      },
    });
  }
  fx.shape(clutchTravelTrack, {
    name: 'pedalHousing',
    facing: 'upright',
    pos: [0, 0, 0] as Vec3,
    at: 0,
    dur: DURATION * EXIT_U,
    size: quadSize,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => (u >= 0.97 ? 0 : 1),
    glow: flat ? 0 : 0.72 * clamp(glowWarmth, 0.45, 1.6),
    p: {
      biteHeight,
      travel: (u) => pedalTravel(u * EXIT_U),
      bandGlow: (u) => biteBandLevel(u * EXIT_U),
      warmth: glowWarmth,
      scale: (u) => bodyScale(u * EXIT_U),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  // 3. Horizontal amber bite-point light band wrapping out across the front of the pedal housing at biteWorldY.
  // Faint delicate hairline during lift -> widens and brightens into a steady band -> cools completely by coolEndU.
  const bandHalfLen = pedalScale * (0.72 + 0.44 * bandWidth);
  const bandPeakW = pedalScale * (0.13 + 0.085 * bandWidth) * clamp(0.75 + 0.25 * glowWarmth, 0.7, 1.38);

  fx.ribbon({
    name: 'biteBand',
    at: liftStartU * DURATION,
    dur: DURATION * (coolEndU - liftStartU),
    segments: 22,
    path: (s, u): Vec3 => {
      const globalU = lerp(liftStartU, coolEndU, u);
      const lvl = clamp(biteBandLevel(globalU), 0, 1.15);
      // Expands smoothly from a modest hairline width during lift to the full steady band at bite.
      const span = lerp(0.46, 1.0, clamp((lvl - 0.14) / 0.80, 0, 1));
      const x = lerp(-bandHalfLen * span, bandHalfLen * span, s);
      const wave = calm ? 0 : Math.sin(s * Math.PI) * 0.012 * Math.sin(u * Math.PI * 6) * clamp(lvl - 0.4, 0, 1);
      const z = Math.sin(s * Math.PI) * 0.34 - 0.08;
      return [x, biteWorldY + wave, z];
    },
    tail: 0,
    head: 1,
    width: (u) => {
      if (u >= 0.96) return 0;
      const globalU = lerp(liftStartU, coolEndU, u);
      const lvl = biteBandLevel(globalU);
      if (lvl <= 0.02) return 0;
      return bandPeakW * lerp(0.14, 1.0, clamp((lvl - 0.10) / 0.86, 0, 1));
    },
    taper: (s) => Math.pow(Math.max(0, Math.sin(s * Math.PI)), 0.48),
    color: ['secondary', 'primary', 'core', 'primary', 'secondary'],
    alpha: (u) => {
      if (u >= 0.96) return 0;
      const globalU = lerp(liftStartU, coolEndU, u);
      const lvl = biteBandLevel(globalU);
      if (lvl <= 0.02) return 0;
      if (flat) return 1;
      return clamp((0.20 + 0.78 * clamp(lvl, 0, 1)) * clamp(0.76 + 0.2 * glowWarmth, 0.72, 1.2), 0, 0.96);
    },
    glow: flat ? 0 : 0.95 * clamp(glowWarmth, 0.45, 1.7),
  });

  if (!flat) {
    fx.light({
      name: 'biteBand',
      at: liftStartU * DURATION,
      dur: DURATION * (coolEndU - liftStartU),
      pos: [0, biteWorldY],
      color: 'primary',
      radius: pedalScale * (1.05 + 0.35 * glowWarmth),
      intensity: (u) => {
        if (u >= 0.96) return 0;
        const globalU = lerp(liftStartU, coolEndU, u);
        return biteBandLevel(globalU) * (0.75 + 0.55 * glowWarmth);
      },
    });
  }

  // 4. Ribbed clutch pedal pad, lever arm, and bold alignment wedges standing forward off the travel column.
  fx.shape(clutchPedalPad, {
    name: 'clutchPedal',
    facing: 'upright',
    pos: [0, 0, 0.10] as Vec3,
    at: 0,
    dur: DURATION * EXIT_U,
    size: quadSize,
    color: 'secondary',
    color2: 'secondary',
    color3: 'secondary',
    alpha: (u) => (u >= 0.97 ? 0 : flat ? 1 : 0.72),
    glow: 0,
    p: {
      travel: (u) => pedalTravel(u * EXIT_U),
      bite: 0,
      scale: (u) => bodyScale(u * EXIT_U),
      solid: flat ? 1 : 0,
      onLight,
    },
  });
  fx.shape(clutchPedalPad, {
    name: 'clutchPedal',
    facing: 'upright',
    pos: [0, 0, 0.19] as Vec3,
    at: 0,
    dur: DURATION * EXIT_U,
    size: quadSize,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    alpha: (u) => (u >= 0.97 ? 0 : 1),
    glow: flat ? 0 : 0.82 * clamp(glowWarmth, 0.45, 1.5),
    p: {
      travel: (u) => pedalTravel(u * EXIT_U),
      bite: (u) => clamp((biteBandLevel(u * EXIT_U) - 0.35) / 0.65, 0, 1.15),
      scale: (u) => bodyScale(u * EXIT_U),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  // 5. Warm clutch-friction heat wisps rising upward from the glowing bite band (bounded cleanly before EXIT_U; 0 for none).
  if (wispCount > 0) {
    const wSize = pedalScale * 0.11 * clamp(0.75 + 0.22 * glowWarmth, 0.7, 1.25);
    const puffs = Math.max(1, Math.round(wispCount * 0.55));
    const motes = Math.max(0, wispCount - puffs);
    const wispWindow = Math.max(0.12, DURATION * (EXIT_U - 0.04) - biteT);
    const wispEmit = Math.min(DURATION * 0.20, wispWindow * 0.45);
    const wispMaxLife = Math.max(0.18, Math.min(0.32, wispWindow - wispEmit - 0.02));
    fx.sprites({
      name: 'heatWisps',
      at: biteT,
      emit: wispEmit,
      count: puffs,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.72 * depthSpread * (0.2 + p.u) + 0.08,
      from: { shape: 'line', from: [-bandHalfLen * 0.62, biteWorldY], to: [bandHalfLen * 0.62, biteWorldY] },
      life: [wispMaxLife * 0.68, wispMaxLife],
      speed: [0.16, 0.44],
      dir: Math.PI * 0.5,
      spread: Math.PI * 0.48,
      gravity: -1.1,
      drag: 1.9,
      size: [wSize * 0.72, wSize * 1.2],
      sizeOver: (u) => (u < 0.22 ? ease.out(u / 0.22) : 1 - ease.in((u - 0.22) / 0.78)),
      sprite: 'puff',
      color: ['primary', 'secondary'],
      alpha: flat ? 1 : 0.58,
      alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
      glow: flat ? 0 : 0.55,
    });
    if (motes > 0) {
      fx.sprites({
        name: 'heatWisps',
        at: biteT,
        emit: wispEmit,
        count: motes,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.78 * depthSpread * (0.2 + p.u) + 0.12,
        from: { shape: 'line', from: [-bandHalfLen * 0.68, biteWorldY], to: [bandHalfLen * 0.68, biteWorldY] },
        life: [wispMaxLife * 0.62, wispMaxLife * 0.94],
        speed: [0.22, 0.54],
        dir: Math.PI * 0.5,
        spread: Math.PI * 0.55,
        gravity: -1.25,
        drag: 1.7,
        size: [wSize * 0.44, wSize * 0.76],
        sizeOver: (u) => (u < 0.2 ? ease.out(u / 0.2) : 1 - ease.in((u - 0.2) / 0.8)),
        sprite: 'mote',
        color: ['primary', 'core'],
        alpha: flat ? 1 : 0.85,
        alphaOver: flat || pix ? 1 : (u) => Math.sin(u * Math.PI),
        glow: flat ? 0 : 0.8,
      });
    }
  }

  // 6. Crisp friction sparks kicking outward from both sides of the bite band and falling under real gravity (0 for none).
  if (sparkCount > 0) {
    const sSize = pedalScale * 0.095;
    const perSide = Math.max(1, Math.round(sparkCount * 0.5));
    const sides = [
      { x: -pedalScale * 0.46, dir: Math.PI * 0.92 },
      { x: pedalScale * 0.46, dir: Math.PI * 0.08 },
    ];
    for (const side of sides) {
      fx.sprites({
        name: 'gritSparks',
        at: biteT,
        emit: 0.05,
        count: perSide,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.86 * depthSpread * (0.15 + p.u) + 0.14,
        from: { shape: 'disc', r: pedalScale * 0.12, at: [side.x, biteWorldY] },
        life: [0.20, 0.34],
        speed: [0.8 * pedalScale, 1.65 * pedalScale],
        dir: side.dir,
        spread: Math.PI * 0.48,
        gravity: 3.4,
        drag: 2.3,
        size: [sSize * 0.55, sSize * 1.05],
        sizeOver: (u) => 1 - ease.in(u),
        aspect: [1.6, 2.6],
        rot: 'velocity',
        sprite: 'spark',
        color: ['accent', 'core'],
        alpha: flat ? 1 : 0.94,
        alphaOver: flat || pix ? 1 : (u) => 1 - ease.in(u),
        glow: flat ? 0 : 0.9,
      });
    }
  }

  // Mechanical clutch lift hiss -> tactile bite catch thud & bright lock ping -> gentle load release.
  fx.sound('whoosh', { at: liftStartU * DURATION, pitch: 0.85, volume: 0.32 });
  fx.sound('pop', { at: biteT, pitch: 0.72, volume: 0.65 });
  fx.sound('sparkle', { at: biteT + 0.02, pitch: 1.12, volume: 0.52 });

  if (!calm) {
    fx.feel({ at: biteT, shake: 0.06, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'vehicle.hill-start-rollback',
  title: 'Hill Start Rollback',
  kind: 'glow',
  category: 'vehicle',
  use: 'A faint amber line marks the clutch bite point across the pedal travel, brightening into a steady band as the plate catches on a hill before cooling away.',
  find: {
    en: ['hill start', 'clutch bite', 'pedal travel', 'rollback', 'manual gearbox', 'bite point', 'incline launch'],
    zh: ['坡道起步', '离合器结合点', '防溜车', '踏板行程', '半联动'],
  },
  events: ['charge.release', 'ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  extentMax: 3.1,
  elemental: true,
  source: 'hill-start-rollback/clutch-bite-pedal-travel-glow',
  params: {
    biteHeight: {
      default: 0.5,
      min: 0.2,
      max: 0.8,
      about: 'Vertical height of the clutch bite point along the pedal travel (0.2 low, 0.8 high).',
    },
    glowWarmth: {
      default: 1,
      min: 0.35,
      max: 2,
      about: 'Brightness and warm halo spread of the bite-point line as it intensifies into a band.',
    },
    pedalScale: {
      default: 1.38,
      min: 0.85,
      max: 1.65,
      about: 'Overall size of the clutch pedal pad, travel guide rail, and bite-point indicator.',
    },
    bandWidth: {
      default: 1,
      min: 0.45,
      max: 1.65,
      about: 'Horizontal span and thickness of the glowing bite band across the pedal travel.',
    },
    liftPace: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'How quickly the foot lifts the clutch pedal up into the bite point.',
    },
    engagePulse: {
      default: 1,
      min: 0.45,
      max: 1.6,
      about: 'Reach of the tactile engagement rings radiating from the bite point on catch.',
    },
    heatWisps: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm clutch-slip heat wisps rising from the glowing bite band (0 for none).',
    },
    sparks: {
      default: 14,
      min: 0,
      max: 28,
      about: 'Crisp friction sparks kicking outward and falling as the plate catches (0 for none).',
    },
  },
  variants: {
    steepHill: {
      about: 'High-load steep incline catch with a low bite point, glowing amber-crimson band, and lively sparks.',
      colors: ['#ff6b1a', '#5c1808', '#ffd84a', '#fff6d6'],
      params: { biteHeight: 0.34, glowWarmth: 1.65, bandWidth: 1.4, engagePulse: 1.38, sparks: 24, heatWisps: 18 },
    },
    sportClutch: {
      about: 'Snappy high-bite racing clutch in electric cobalt and cyan with rapid pedal lift and tight travel.',
      colors: ['#1ec8ff', '#0a2d5c', '#7cffd4', '#f0ffff'],
      params: { biteHeight: 0.72, liftPace: 1.65, pedalScale: 1.05, bandWidth: 0.82, engagePulse: 1.15, sparks: 20 },
    },
    wornPlate: {
      about: 'High slipping clutch on a tired gearbox with slow lift, wide golden glow, and heavy rising heat wisps.',
      colors: ['#ffaa33', '#4d3518', '#e8d088', '#fff5dc'],
      params: { biteHeight: 0.76, liftPace: 0.65, glowWarmth: 1.45, heatWisps: 22, sparks: 6 },
    },
    quietAssist: {
      about: 'Calm electronic hill-hold indicator in clean emerald with steady band glow, no sparks, and no wisps.',
      colors: ['#2ee88a', '#0c4730', '#a6ffcf', '#f2fff8'],
      params: { biteHeight: 0.5, pedalScale: 1.1, bandWidth: 1.15, heatWisps: 0, sparks: 0 },
      volume: 0.35,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
