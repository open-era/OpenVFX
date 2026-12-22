import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ridgeSeam, ridgeTrench, ridgeWaterHaze } from '../../shapes/water-ocean-ridge-spreading-zone.ts';

type Params =
  | 'seamBrightness'
  | 'waterHaze'
  | 'glowPulse'
  | 'length'
  | 'spread'
  | 'ridgeSteps'
  | 'currentSpeed'
  | 'bubbles'
  | 'sparks';

const UP = Math.PI / 2;
// Two seconds: exact whole number of frames at both 15 fps (toon: 30) and 12 fps (pixel: 24).
const PERIOD = 2;
// Seconds the seafloor plates take to split open before handing off to the standing loop.
const OPEN = 0.35;
// Seconds the rift takes to cool and seal after stop().
const RELEASE = 0.6;
// Quad room factor so outer basalt walls and seam glow never clip the quad edges.
const QUAD_X = 1.16;
const QUAD_Y = 1.12;

/** Shared tectonic spine in effect units so ribbons and emitters track the shader's offset segments. */
function riftY(x: number, halfLen: number, quadH: number, phase: number): number {
  const u = Math.max(-1, Math.min(1, x / Math.max(halfLen, 0.1)));
  const p = (phase - Math.floor(phase)) * TAU;
  const j1 = -0.25 + 0.08 * Math.sin(p);
  const j2 = 0.24 + 0.08 * Math.cos(p * 1.3);
  const t1 = Math.max(0, Math.min(1, (u - j1 + 0.045) / 0.09));
  const t2 = Math.max(0, Math.min(1, (u - j2 + 0.045) / 0.09));
  const step1 = (t1 * t1 * (3 - 2 * t1) - 0.5) * 0.2;
  const step2 = (t2 * t2 * (3 - 2 * t2) - 0.5) * -0.17;
  return (step1 + step2) * quadH;
}

/** Smooth closing scale for the trench plates: seals shut smoothly before release ends with no pop. */
function closeTrench(e: number): number {
  if (e < 0.14) return 1 + 0.03 * ease.out(e / 0.14);
  return 1.03 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.62)));
}

/** Both normal and reduced-motion versions share one builder; `calm` slows pulses and holds drift still. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.length;
  const spread = fx.p.spread;
  const bright = fx.p.seamBrightness;
  const haze = fx.p.waterHaze;
  const glowPulse = calm ? fx.p.glowPulse * 0.2 : fx.p.glowPulse;
  const steps = Math.round(fx.p.ridgeSteps);
  const driftCycles = calm ? 0 : Math.round(fx.p.currentSpeed);
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Quad dimensions: broad tectonic slab scaling with length and plate spread.
  const qx = L * QUAD_X;
  const qy = (0.88 + 0.44 * spread) * QUAD_Y * (0.74 + 0.15 * L);
  const gapUv = Math.min(0.20, 0.06 + 0.045 * spread);
  const wallUv = Math.min(0.66, 0.36 + 0.16 * spread);
  const seamW = Math.min(0.12, (0.042 + 0.022 * spread) * (flat ? Math.min(1.4, 0.95 + 0.25 * chunk) : 1));

  const trenchParams = {
    len: 0.86,
    gap: gapUv,
    wall: wallUv,
    steps,
    pulse: glowPulse,
    bright,
    phase,
  };
  const seamParams = {
    len: 0.82,
    width: seamW,
    bright,
    pulse: glowPulse,
    haze,
    drift: driftCycles,
    phase,
  };
  const hazeParams = {
    len: 0.9,
    width: Math.min(0.68, 0.38 + 0.14 * spread),
    haze,
    drift: driftCycles,
    phase,
  };

  // ---- Opening: seafloor plates split apart and the thin molten seam ignites, handing off cleanly at OPEN.
  const openGrowX = (u: number): number => qx * (0.28 + 0.72 * ease.outCubic(u));
  const openGrowY = (u: number): number => qy * (0.22 + 0.78 * ease.outBack(u));
  const openStep = (u: number): number => (u < 1 ? 1 : 0);

  fx.shape(ridgeTrench, {
    name: 'trench',
    loop: false,
    dur: OPEN,
    space: 'ground',
    size: [openGrowX, openGrowY],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.1,
    alpha: openStep,
    p: { ...trenchParams, gap: (u) => gapUv * (0.2 + 0.8 * ease.outCubic(u)) },
  });

  fx.shape(ridgeSeam, {
    name: 'seam',
    loop: false,
    dur: OPEN,
    space: 'ground',
    size: [openGrowX, openGrowY],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.95,
    alpha: openStep,
    p: { ...seamParams, width: (u) => seamW * (0.25 + 0.75 * ease.outBack(u)) },
  });

  if (haze > 0) {
    fx.shape(ridgeWaterHaze, {
      name: 'waterHaze',
      loop: false,
      dur: OPEN,
      space: 'ground',
      size: [openGrowX, openGrowY],
      color: 'accent',
      color2: 'secondary',
      color3: 'primary',
      glow: 0.35,
      alpha: openStep,
      p: { ...hazeParams, haze: (u) => haze * ease.out(u) },
    });
  }

  // Opening quench spark burst as the crust splits open.
  if (fx.p.sparks > 0 && !calm) {
    fx.sprites({
      name: 'sparks',
      loop: false,
      at: 0.04,
      sprite: 'spark',
      count: Math.max(3, fx.p.sparks * 0.85 * k),
      emit: 0.12,
      life: [0.24, 0.42],
      from: { shape: 'line', from: [-L * 0.76, 0], to: [L * 0.76, 0] },
      dir: UP,
      spread: 1.5,
      speed: [1.3, 2.6],
      gravity: 3.6,
      drag: 1.3,
      size: [0.055, 0.095],
      aspect: [1.8, 3.0],
      sizeOver: fall(0.35),
      ...(flat ? {} : { alphaOver: fall(0.45) }),
      color: ['core', 'primary', 'accent'],
      glow: 1,
    });
  }

  // ---- Standing loop: stepped basalt trench, thin glowing seam, drifting cold-water film,
  // sleek sweeping hydrothermal currents, buoyant rising bubbles and popping quench sparks.
  fx.shape(ridgeTrench, {
    name: 'trench',
    at: OPEN,
    space: 'ground',
    size: [qx, qy],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.1,
    p: trenchParams,
    close: { size: closeTrench },
  });

  const closeSeamWidth = keys([0, 1], [0.1, 1.15], [0.58, 0]);
  const closeSeamSize = keys([0, 1], [0.1, 1.04], [0.68, 0]);
  fx.shape(ridgeSeam, {
    name: 'seam',
    at: OPEN,
    space: 'ground',
    size: [qx, qy],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.95,
    p: seamParams,
    close: { size: closeSeamSize, p: { width: closeSeamWidth } },
  });

  if (haze > 0) {
    fx.shape(ridgeWaterHaze, {
      name: 'waterHaze',
      at: OPEN,
      space: 'ground',
      size: [qx, qy],
      color: 'accent',
      color2: 'secondary',
      color3: 'primary',
      glow: 0.35,
      p: hazeParams,
      close: { size: keys([0, 1], [0.14, 1.08], [0.7, 0]) },
    });
  }

  // Two staggered underwater current ribbons gliding obliquely across the rift canyon.
  const driftAmt = calm ? 0.08 : 0.18 + 0.14 * fx.p.currentSpeed;
  const hazeScale = 0.55 + 0.45 * Math.min(2, haze);
  const ribW = (0.068 + 0.034 * spread) * hazeScale * (flat ? Math.min(1.3, chunk) : 1);
  const ribClose = { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.35, 1], [0.42, 0]) };
  for (let i = 0; i < 2; i += 1) {
    const sign = i === 0 ? 1 : -1;
    const yOff = sign * (0.2 + 0.15 * spread);
    const delay = OPEN + i * (PERIOD * 0.5);
    fx.ribbon({
      name: 'currents',
      at: delay,
      dur: PERIOD,
      space: 'ground',
      path: (s: number, u: number): Vec2 => {
        const x = (s * 2 - 1) * L * 0.9;
        const baseY = riftY(x, qx, qy, phase);
        const wave = Math.sin(s * 5.0 - u * TAU * Math.max(1, driftCycles) + i * 2.1) * driftAmt;
        return [x, baseY + yOff + wave * 0.45];
      },
      head: (u) => ease.outCubic(Math.min(1, u * 1.35)),
      tail: (u) => ease.in(Math.max(0, (u - 0.18) / 0.82)),
      width: (u) => ribW * keys([0, 0], [0.16, 1], [0.76, 0.9], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['accent', 'secondary', 'primary'],
      alpha: flat ? 1 : 0.68,
      glow: 0.5,
      segments: 20,
      close: ribClose,
    });
  }

  // Rising buoyant hydrothermal bubbles & mineral motes lifting visibly out of the rift valley.
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const bubbleSizeOver = pix
    ? keys([0, 0.35], [0.16, 1], [0.76, 0.85], [1, 0])
    : keys([0, 0.3], [0.14, 1], [0.78, 0.88], [1, 0.2]);
  const bubbleAlpha = pix ? undefined : fade(0.1, 0.28);
  if (fx.p.bubbles > 0) {
    fx.sprites({
      name: 'bubbles',
      sprite: 'mote',
      rate: fx.p.bubbles * fx.intensity,
      life: [0.65, 1],
      from: { shape: 'box', w: L * 1.55, h: 0.32 * spread },
      dir: UP,
      spread: 0.28,
      speed: [calm ? 0.35 : 0.8, calm ? 0.65 : 1.45],
      gravity: calm ? -0.55 : -1.85,
      drag: 0.2,
      size: [0.075, 0.145],
      sizeOver: bubbleSizeOver,
      alphaOver: bubbleAlpha,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.9,
      close: shrinkOut,
    });
  }

  // Incandescent quench sparks popping off the hot basalt lip and arcing back down under gravity.
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: fx.p.sparks * (calm ? 0.4 : 1) * fx.intensity,
      life: [0.32, 0.5],
      from: { shape: 'line', from: [-L * 0.75, 0], to: [L * 0.75, 0] },
      dir: UP,
      spread: 1.35,
      speed: [calm ? 0.45 : 1.25, calm ? 0.85 : 2.35],
      gravity: 4.0,
      drag: 1.1,
      size: [0.055, 0.095],
      aspect: [1.7, 3.0],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.8], [1, 0]) : fall(0.35),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: 1,
      close: shrinkOut,
    });
  }

  // Pulsing floor light emanating from the axial rift seam.
  const breathe = pulse(1);
  fx.light({
    name: 'light',
    at: OPEN,
    color: 'primary',
    intensity: (u) => (0.7 + 0.55 * bright) * (1 + 0.32 * glowPulse * breathe(u)),
    radius: L * 2.2 + 1.4,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    color: 'primary',
    intensity: ramp(0.2, 0.7 + 0.55 * bright, ease.out),
    radius: L * 2.0 + 1.2,
  });

  // ---- Ending: final quench puff of hydrothermal bubbles as the cold water seals the seam.
  if (fx.p.bubbles > 0) {
    fx.sprites({
      name: 'bubbles',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, fx.p.bubbles * 0.5 * k),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'box', w: L * 1.25, h: 0.25 * spread },
      dir: UP,
      spread: 0.45,
      speed: [1.0, 1.9],
      gravity: -1.4,
      drag: 1.2,
      size: [0.08, 0.14],
      sizeOver: keys([0, 0.6], [0.25, 1], [0.7, 0.8], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.08, 0.3) }),
      color: ['accent', 'secondary'],
      glow: 0.4,
    });
  }

  // Sound & feel: deep underwater rift rumble on loop, split whoosh on open, quench pop on stop.
  fx.sound('whoosh', { volume: 0.55, pitch: 0.55 });
  fx.sound('rain', { loop: true, volume: 0.42, pitch: 0.5 });
  fx.sound('pop', { when: 'stop', volume: 0.5, pitch: 0.65 });
  if (!calm) {
    fx.feel({ shake: 0.06, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.04 });
  }
}

export default defineEffect({
  id: 'water.ocean-ridge-spreading-zone',
  title: 'Ocean ridge spreading zone',
  category: 'water',
  kind: 'rim',
  objects: ['trench'],
  use: 'An active seafloor rift where two plates pull apart: a thin pulsing glowing seam opens between stepped basalt ledges while cold abyssal water haze and bubbles drift overhead.',
  find: {
    en: [
      'ocean ridge',
      'spreading zone',
      'seafloor rift',
      'axial rift',
      'hydrothermal vent',
      'underwater lava seam',
      'trench glow',
      'tectonic crack',
      'deep sea magma',
    ],
    zh: ['洋中脊', '海底裂谷', '扩张带', '热液裂缝', '深海熔岩缝', '海沟辉光', '板块裂隙'],
  },
  events: ['world.quake', 'fire.burn'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.5,
  // At length 2.8, spread 1.8, bubbles rising to ~3.7 and trench quad reaching 3.25 horizontally.
  extentMax: 4.1,
  center: [0, 0.2],
  elemental: true,
  source: 'ocean-ridge-spreading-zone/axial-rift-seam-glow',
  params: {
    seamBrightness: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Brightness and glow reach of the molten rift seam; 0.4 is a dim cooling crack, 2 a fierce vent.',
    },
    waterHaze: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Strength of the cold-water haze film drifting over the seam; 0 for none.',
    },
    glowPulse: {
      default: 1,
      min: 0,
      max: 2.4,
      about: 'Depth of the slow magma heartbeat pulsing along the rift; 0 holds the glow steady.',
    },
    length: {
      default: 1.8,
      min: 1.0,
      max: 2.8,
      about: 'Half-length of the spreading seafloor rift in units; 1.8 spans a wide trench.',
    },
    spread: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Width of the open rift gap and basalt walls as the two plates pull apart.',
    },
    ridgeSteps: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of stepped basalt ledges framing each side of the trench; rounded to a whole number.',
    },
    currentSpeed: {
      default: 1,
      min: 0,
      max: 3,
      about: 'Drift cycles of the cold-water haze and current ribbons each 2 s loop; 0 holds them still. Rounded to a whole number.',
    },
    bubbles: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Buoyant hydrothermal bubbles and mineral motes rising from the seam per second; 0 for none.',
    },
    sparks: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Glowing quench flecks popping off the cooling rift lip per second; 0 for none.',
    },
  },
  variants: {
    abyssal: {
      about: 'Deep seafloor volcanic rift with molten amber light, dark slate basalt steps and cool cyan water haze.',
      colors: ['#ff6a1a', '#1b3a5c', '#4fd4ff'],
      params: { seamBrightness: 1.5, waterHaze: 1.6, glowPulse: 1.4, ridgeSteps: 4 },
    },
    vent: {
      about: 'Fierce hydrothermal vent erupting with golden magma glow, dense rising bubbles and abundant quench sparks.',
      colors: ['#ffbe2e', '#523418', '#ff6830'],
      params: { spread: 1.55, bubbles: 30, sparks: 22, seamBrightness: 1.75 },
      speed: 1.25,
    },
    bioluminescent: {
      about: 'Cold abyssal trench glowing with cyan-mint bioluminescence, brisk drifting currents and no magma sparks.',
      colors: ['#00e5ff', '#2b1d7a', '#68ff9e'],
      params: { waterHaze: 1.5, currentSpeed: 2, bubbles: 24 },
      parts: { sparks: { off: true } },
    },
    dormant: {
      about: 'Narrow, nearly cooled seafloor crack with a dim steady ember line, sparse haze and quiet rumble.',
      colors: ['#d94a26', '#3d3038', '#8a6b58'],
      params: { length: 1.2, spread: 0.45, seamBrightness: 0.5, glowPulse: 0, waterHaze: 0.3, bubbles: 4, sparks: 2 },
      volume: 0.5,
      shake: 0,
    },
    wideRift: {
      about: 'Broad planetary spreading ridge with five tall basalt terraces and a fierce pulsing magma axis.',
      params: { length: 2.5, spread: 1.65, ridgeSteps: 5, seamBrightness: 1.8, glowPulse: 2.0, bubbles: 22 },
      shake: 1.8,
      pitch: 0.75,
    },
    surfaceCrack: {
      about: 'A thin turquoise crack glows across the water surface between two drifting ripples.',
      colors: ['#19f5ec', '#095099', '#097bca'],
      params: {
        length: 2.15, spread: 0.4, seamBrightness: 1.15, glowPulse: 0.65,
        waterHaze: 1.35, currentSpeed: 2, bubbles: 0, sparks: 0,
      },
      parts: { trench: { off: true }, currents: { size: 1.8 } },
      glow: 0.55,
      speed: 0.85,
      volume: 0,
      shake: 0,
    },
    mudRidges: {
      about: 'A slow current washes over brown mud ridges as small bubbles rise from the furrow between them.',
      colors: ['#4b9caa', '#388594', '#72c9cb'],
      params: {
        length: 2.45, spread: 1.15, ridgeSteps: 3, seamBrightness: 0.4, glowPulse: 0,
        waterHaze: 1.1, currentSpeed: 1, bubbles: 10, sparks: 0,
      },
      parts: {
        trench: { colors: ['#925e36', '#805639', '#b79269'] },
        waterHaze: { size: 1.15 },
        seam: { off: true }, light: { off: true }, currents: { size: 0.8 },
      },
      glow: 0,
      speed: 0.6,
      volume: 0,
      shake: 0,
    },
    paleRidges: {
      about: 'Pale chalky submerged ridges run along a broad channel bed under slow drifting water haze and a gentle current.',
      colors: ['#9fd0cc', '#7fa5a8', '#c4e0d8'],
      params: {
        length: 2.35, spread: 1.2, ridgeSteps: 4, seamBrightness: 0.4, glowPulse: 0,
        waterHaze: 1.5, currentSpeed: 2, bubbles: 9, sparks: 0,
      },
      parts: {
        seam: { off: true }, light: { off: true },
        waterHaze: { size: 1.15 }, currents: { size: 1.35 },
      },
      glow: 0,
      speed: 0.7,
      volume: 0,
      shake: 0,
    },
    ridgeFirelight: {
      about: 'Orange firelight spreads from the middle of a dark ridge and flickers beneath rising sparks.',
      colors: ['#ff790a', '#351718', '#ea3e08'],
      params: {
        length: 2.15, spread: 0.55, ridgeSteps: 2, seamBrightness: 1.2, glowPulse: 1.45,
        waterHaze: 0.22, currentSpeed: 2, bubbles: 0, sparks: 12,
      },
      parts: { currents: { off: true } },
      speed: 0.6,
      volume: 0,
      shake: 0,
    },
    lavaCaldera: {
      about: 'Dark volcanic caldera rock frames a fiercely pulsing molten lava rift that erupts with glowing embers.',
      colors: ['#ff540f', '#3a2118', '#ffd45a'],
      params: {
        length: 1.25, spread: 1.75, ridgeSteps: 2, seamBrightness: 1.9, glowPulse: 2.4,
        waterHaze: 0, currentSpeed: 0, bubbles: 0, sparks: 24,
      },
      parts: {
        waterHaze: { off: true }, currents: { off: true }, bubbles: { off: true },
        sparks: { size: 1.7 },
      },
      glow: 1.15,
      speed: 1.05,
      volume: 0.7,
      shake: 1.6,
      pitch: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
