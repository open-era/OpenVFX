import { defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { chronoDial, treacleHalo, treaclePool } from '../../shapes/debuff-slow-debuff-time-syrup.ts';

type Params =
  | 'haloThickness'
  | 'sagPeriod'
  | 'sagDepth'
  | 'ringRadius'
  | 'orbitSpeed'
  | 'dripWeight'
  | 'dripRate'
  | 'clockStrength';

// Three seconds: exact whole number of frames in both stepped themes (45 at 15 fps toon, 36 at 12 fps pixel)
// and divides cleanly into sag periods of 0.75 s, 1 s, 1.5 s and 3 s.
const PERIOD = 3;
const OPEN = 0.35;
const RELEASE = 0.6;
const DOWN = -Math.PI / 2;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.ringRadius;
  const thick = fx.p.haloThickness;
  // Whole sag cycles per 3 s loop so waist-to-knees motion wraps seamlessly at U = 1.
  const sagCycles = Math.max(1, Math.round(PERIOD / fx.p.sagPeriod));
  const sagDepth = calm ? fx.p.sagDepth * 0.28 : fx.p.sagDepth;
  const laps = calm ? 0 : Math.round(fx.p.orbitSpeed);
  const dripWeight = fx.p.dripWeight;
  const dripRate = fx.p.dripRate;
  const clockStr = fx.p.clockStrength;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Perspective tilt of the waist halo ring.
  const tilt = 0.39;
  // Generous quad box around the waist/knees so neither the sagging ring, pendant drips nor soft halo clip the quad border.
  const quadW = R * 1.48 + thick * 0.85;
  const quadH = R * tilt * 1.45 + sagDepth * 0.95 + thick * (1.5 + 0.65 * dripWeight) + 0.32;
  const haloCenterY = 0.08;

  const rxUv = Math.min(0.66, R / quadW);
  const ryUv = Math.min(0.32, (R * tilt) / quadH);
  const thickUv = Math.min(ryUv * 0.44, thick / quadH);
  const sagUv = Math.min(0.42, sagDepth / quadH);

  const introOpen = (u: number): number => ease.outCubic(u);
  const closeOpen = (e: number): number => Math.max(0, 1 - ease.in(Math.min(1, e / 0.68)));
  const closeQuad = keys([0, 1], [0.72, 1], [0.8, 0]);
  const closeShape = { size: closeQuad, p: { open: closeOpen } };

  // ---- 1. Perspective treacle puddle (`syrupPool`): flattened glossy pool beneath the fighter's feet.
  const poolY = -0.68 - sagDepth * 0.28;
  const poolW = R * 1.32 + thick * 0.45;
  const poolH = poolW * 0.44;
  const poolP = { radius: 0.66, sagCycles, phase, open: 1 };
  fx.shape(treaclePool, {
    name: 'syrupPool',
    loop: false,
    dur: OPEN,
    pos: [0, poolY],
    size: [poolW, poolH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.36 : 0.1,
    p: { ...poolP, sagCycles: 0, open: introOpen },
  });
  fx.shape(treaclePool, {
    name: 'syrupPool',
    at: OPEN,
    pos: [0, poolY],
    size: [poolW, poolH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.36 : 0.1,
    p: poolP,
    close: closeShape,
  });

  // ---- 2. Slow-time clock tick dial (`clockRing`): sluggish chrono ticks and sweeping bead hugging the ring.
  if (clockStr > 0.01) {
    const dialQuadW = quadW * 1.14;
    const dialQuadH = quadH * 1.08;
    const dialP = {
      rx: Math.min(0.69, (R * 1.21) / dialQuadW),
      ry: Math.min(0.34, (R * 1.21 * tilt) / dialQuadH),
      sagAmp: Math.min(0.4, sagDepth / dialQuadH),
      sagCycles,
      sweeps: calm ? 0 : 1,
      strength: clockStr,
      open: 1,
    };
    fx.shape(chronoDial, {
      name: 'clockRing',
      loop: false,
      dur: OPEN,
      pos: [0, haloCenterY],
      size: [dialQuadW, dialQuadH],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.78 : 0.22,
      p: { ...dialP, sagCycles: 0, sweeps: 0, open: introOpen },
    });
    fx.shape(chronoDial, {
      name: 'clockRing',
      at: OPEN,
      pos: [0, haloCenterY],
      size: [dialQuadW, dialQuadH],
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: soft ? 0.78 : 0.22,
      p: dialP,
      close: closeShape,
    });
  }

  // ---- 3. Thick orbiting treacle halo (`treacleRing`): circles the waist, sags to the knees, then rises back up.
  const haloP = {
    rx: rxUv,
    ry: ryUv,
    thick: thickUv,
    sagAmp: sagUv,
    sagCycles,
    laps,
    phase,
    dripLen: dripWeight,
    open: 1,
  };
  const introPhase = (u: number): number => phase + laps * (1 - u) * (OPEN / PERIOD);
  fx.shape(treacleHalo, {
    name: 'treacleRing',
    loop: false,
    dur: OPEN,
    pos: [0, haloCenterY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.56 : 0.14,
    p: { ...haloP, laps: 0, sagCycles: 0, phase: introPhase, open: introOpen },
  });
  fx.shape(treacleHalo, {
    name: 'treacleRing',
    at: OPEN,
    pos: [0, haloCenterY],
    size: [quadW, quadH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.56 : 0.14,
    p: haloP,
    close: closeShape,
  });

  // Soft cleanse flash when the slow debuff is removed on stop() (soft themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'treacleRing',
      when: 'stop',
      dur: RELEASE * 0.56,
      pos: [0, haloCenterY - sagDepth * 0.2],
      size: [R * 1.05, R * 0.65],
      color: 'primary',
      color2: 'core',
      glow: 0.9,
      alpha: keys([0, 0], [0.22, 0.52], [1, 0]),
    });
  }

  // ---- 4. Clinging viscous syrup strands (`strands`): sleek sluggish arcs trailing around the sagging waist ring.
  const strandClose = { size: keys([0, 1], [0.35, 0]), alpha: keys([0, 1], [0.36, 1], [0.44, 0]) };
  const strandW = (flat ? 0.056 : 0.062) * (0.72 + 1.15 * thick);
  const strandCount = 2;
  for (let i = 0; i < strandCount; i += 1) {
    const baseAngle = phase * TAU + i * Math.PI;
    const radScale = i === 0 ? 1.06 : 0.96;
    const arcSpan = 1.4;
    fx.ribbon({
      name: 'strands',
      at: OPEN,
      dur: PERIOD,
      path: (s, u) => {
        const sagWave = 0.5 - 0.5 * Math.cos(TAU * sagCycles * u);
        const heavySag = sagWave ** 0.78;
        const yOff = haloCenterY + (0.2 * quadH - sagDepth * heavySag);
        const a = baseAngle + (calm ? 0 : TAU * laps * u) + (s - 0.5) * arcSpan;
        const droop = Math.sin(s * Math.PI) * (0.06 + 0.1 * heavySag) * dripWeight;
        return [Math.cos(a) * R * radScale, yOff + Math.sin(a) * R * tilt * radScale - droop];
      },
      head: 1,
      tail: 0,
      width: (u) => strandW * (0.78 + 0.22 * pulse(sagCycles)(u)),
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: i === 0 ? ['secondary', 'primary', 'core'] : ['accent', 'primary', 'core'],
      alpha: flat ? 1 : 0.72,
      glow: soft ? 0.62 : 0.14,
      segments: 16,
      close: strandClose,
    });
  }

  // ---- 5. Heavy falling treacle drips (`drips`): glossy beads detaching from the sagging halo and oozing down.
  // Driven by real positive gravity with thick viscous drag so `gravity: 0`, `wind`, and `floor` all reach them.
  // Longest life is 1.5 s (divides the 3 s period exactly so the loop closes seamlessly).
  if (dripRate > 0) {
    const dropSize: readonly [number, number] = flat
      ? [0.05 + 0.035 * thick, 0.075 + 0.045 * thick]
      : [0.055 + 0.045 * thick, 0.088 + 0.06 * thick];
    const dropSizeOver = pix
      ? keys([0, 0.35], [0.15, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.3], [0.18, 1], [0.8, 0.75], [1, 0.15]);
    const dropAlphaOver = pix ? undefined : fade(0.1, 0.32);

    fx.sprites({
      name: 'drips',
      sprite: 'mote',
      rate: dripRate * fx.intensity * (calm ? 0.5 : 1),
      life: [0.75, 1.5],
      from: { shape: 'box', w: R * 1.72, h: 0.22 + sagDepth * 0.42, at: [0, haloCenterY - sagDepth * 0.25] },
      dir: DOWN,
      spread: 0.2,
      speed: [0.12, 0.32],
      gravity: 2.25,
      drag: 2.65,
      rot: 'velocity',
      aspect: [1.35, 1.9],
      size: dropSize,
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      wobble: { amp: 0.025, freq: 0.8 },
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.78 : 0.22,
      close: { size: keys([0, 1], [0.35, 0]) },
    });

    // Thaw/cleanse droplet burst when stop() removes the slow debuff.
    fx.sprites({
      name: 'drips',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(5, Math.round(dripRate * 0.65 * k)),
      emit: 0.09,
      life: [0.18, 0.28],
      from: { shape: 'ring', r: R * 0.85, at: [0, haloCenterY - sagDepth * 0.2] },
      speed: [1.1, 2.2],
      gravity: 3.2,
      drag: 2.4,
      size: dropSize,
      sizeOver: keys([0, 1], [0.65, 0.85], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.25),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0.25,
    });
  }

  // ---- 6. Dynamic light (`light`): cool viscous glow pulsing with the sag rhythm.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, haloCenterY - sagDepth * 0.25],
    color: 'primary',
    intensity: (u) => 0.55 + 0.35 * pulse(sagCycles)(u),
    radius: R * 2.6 + 1,
    close: { alpha: keys([0, 1], [0.7, 0]) },
  });

  // ---- Audio & camera feel
  fx.feel({ at: 0, shake: 0.05, zoom: -0.02 });
  fx.sound('whoosh', { at: 0, volume: 0.42, pitch: 0.62 });
  fx.sound('portal', { loop: true, volume: 0.28, pitch: 0.58 });
  fx.sound('pop', { at: 1.0, volume: 0.24, pitch: 0.74 });
  fx.sound('sparkle', { when: 'stop', volume: 0.44, pitch: 1.15 });
}

export default defineEffect({
  id: 'debuff.slow-debuff-time-syrup',
  title: 'Slow Debuff Time Syrup',
  category: 'debuff',
  kind: 'liquid',
  objects: [],
  source: 'slow-debuff-time-syrup/treacle-blue-halo-ring',
  use: 'A thick, glossy ring of time-syrup circles a slowed character waist, sagging slowly toward the knees and rising back up; play centred on the slowed unit and stop when the slow ends.',
  find: {
    en: [
      'slow debuff',
      'time syrup',
      'treacle ring',
      'sluggish aura',
      'slow status',
      'syrup halo',
      'heavy slow',
      'time drag',
    ],
    zh: ['减速状态', '时间糖浆', '黏滞光环', '迟缓减益', '糖浆环', '时间凝滞'],
  },
  events: ['debuff.slow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.1,
  // At max ringRadius 1.65, haloThickness 0.36, sagDepth 0.95 and dripWeight 1.8, the outer dial/ring quad reaches ~3.1 units.
  extentMax: 3.4,
  elemental: true,
  params: {
    haloThickness: {
      default: 0.19,
      min: 0.11,
      max: 0.36,
      about: 'Thickness of the circling treacle halo ring in units: 0.11 is a taut glaze, 0.36 a heavy bulbous band.',
    },
    sagPeriod: {
      default: 1.5,
      min: 0.75,
      max: 3,
      about: 'Seconds per waist-to-knees sag and rise cycle; snapped to divide the 3 s loop cleanly (0.75, 1, 1.5 or 3 s).',
    },
    sagDepth: {
      default: 0.55,
      min: 0.18,
      max: 0.95,
      about: 'How far downward in units the heavy ring sags from waist toward the knees before rising back up.',
    },
    ringRadius: {
      default: 1.05,
      min: 0.65,
      max: 1.65,
      about: 'Horizontal radius of the treacle halo circling the slowed fighter in units.',
    },
    orbitSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Laps the glossy syrup lobes circle the waist per 3 s loop; rounded to a whole number so the loop has no jump.',
    },
    dripWeight: {
      default: 1,
      min: 0.2,
      max: 1.8,
      about: 'Length of the viscous treacle stalactites sagging off the underside of the halo ring.',
    },
    dripRate: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Heavy syrup droplets detaching from the sagging ring and oozing downward per second; 0 for none.',
    },
    clockStrength: {
      default: 1,
      min: 0,
      max: 1.6,
      about: 'Prominence of the slow-time clock tick ring and sweeping dial marker around the waist; 0 for none.',
    },
  },
  variants: {
    treacleBlue: {
      about: 'The signature deep cobalt time-treacle: a heavy glossy blue halo with long drooping drips and one slow 3 s sag.',
      colors: ['#1f9bff', '#14388c', '#8cecff'],
      params: { sagPeriod: 3, haloThickness: 0.26, dripWeight: 1.45, sagDepth: 0.72 },
    },
    amberHoney: {
      about: 'Thick golden molasses drag: an extra-heavy amber syrup band with dense oozing droplets and slow rotation.',
      colors: ['#ffaa1d', '#8c4400', '#ffe97d'],
      params: { haloThickness: 0.32, sagDepth: 0.78, dripRate: 26, orbitSpeed: 1 },
    },
    voidTar: {
      about: 'Oppressive dark-violet gravity tar: a wide ring pulsing rapidly down and up with no clock dial and no loose drips.',
      colors: ['#7c3dff', '#221048', '#d2b3ff'],
      params: { ringRadius: 1.4, sagPeriod: 0.75, haloThickness: 0.28, clockStrength: 0 },
      parts: { drips: { off: true } },
    },
    chronoFrost: {
      about: 'A crisp glacial chrono-lock: bright ice-cyan clock ticks and rapid sweeping dial around a slender frozen glaze band.',
      colors: ['#24b8ff', '#1b558c', '#dffbff'],
      params: { haloThickness: 0.12, clockStrength: 1.55, orbitSpeed: 4, dripWeight: 0.35, sagDepth: 0.28 },
    },
    toxicOoze: {
      about: 'Heavy emerald bog mire: a wide slow-turning slime ring dripping heavily into a glowing toxic puddle.',
      colors: ['#45d624', '#1a5c14', '#d4ff7a'],
      speed: 0.75,
      params: { ringRadius: 1.35, haloThickness: 0.28, dripWeight: 1.6, dripRate: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
