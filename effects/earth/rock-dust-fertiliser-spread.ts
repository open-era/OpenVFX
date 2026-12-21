import { bump, clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { boomArm, olivineDustBed, spreaderFan } from '../../shapes/earth-rock-dust-fertiliser-spread.ts';

type Param =
  | 'armSpeed'
  | 'fanWidth'
  | 'fanReach'
  | 'flourDensity'
  | 'dustRate'
  | 'grainRate'
  | 'glintRate'
  | 'dropWeight';

// Two seconds: 30 frames at 15 fps (toon) and 24 frames at 12 fps (pixel) — zero stutter, seamless loop.
const PERIOD = 2;
const RELEASE = 0.6;
const GONE = 0.82;

const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);

/** Clean shutdown size curve for standing shapes during the release (0 at stop, 1 at release end). */
const closeSize = (e: number): number => (e >= GONE ? 0 : Math.pow(1 - e / GONE, 1.35));

function spread(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const cycles = Math.max(1, Math.round(fx.p.armSpeed));
  const speedBoost = 0.78 + 0.22 * fx.p.armSpeed;
  const fanAngle = fx.p.fanWidth;
  const halfAngle = fanAngle * 0.5;
  const reach = fx.p.fanReach;
  const dens = fx.p.flourDensity;
  const weight = fx.p.dropWeight;
  const pix = fx.look.theme.pixel > 0;
  const motion = calm ? 0 : 1;

  // Quad size scaled to reach; shapes stay strictly inside uv radius <= 0.84.
  const quad = reach * 1.2 * k;
  // World-space pivot matching uv = (0, -0.56) of the ground quad.
  const pivotY = -0.56 * quad;
  const armLenWorld = 0.4 * quad;
  const armW = clamp(0.88 + 0.24 * dens, 0.72, 1.35);
  const barHalfWorld = (0.16 + 0.06 * halfAngle) * armW * quad;

  // 1. Ploughed field patch & settled mineral powder swath beneath the sweeping fan.
  fx.shape(olivineDustBed, {
    name: 'fieldBed',
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.14,
    p: {
      radius: 0.8,
      halfAngle,
      cycles,
      density: dens,
      motion,
      bloom: 0.38,
    },
    close: { size: closeSize, alpha: keys([0, 1], [GONE, 0]) },
  });

  // 2. Sweeping ragged airborne fan of crushed-rock olivine powder erupting from the nozzle bar.
  fx.shape(spreaderFan, {
    name: 'flourFan',
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.28,
    p: {
      radius: 0.8,
      halfAngle,
      cycles,
      density: dens,
      motion,
      bloom: 0.65,
    },
    close: { size: closeSize, alpha: keys([0, 1], [GONE, 0]) },
  });

  // 3. Trailing ribbons of flung rock flour streaming straight out of the 3 nozzle rail ports.
  // Shut down early in release so ribbons never linger detached while the spreader shrinks away.
  const ribbonCount = 3;
  const trailWidth = 0.21 * clamp(dens, 0.5, 1.8) * k;
  const trailReach = reach * 0.86 * k;
  const ribbonClose = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.42, 0]) };
  for (let i = 0; i < ribbonCount; i += 1) {
    const lane = i - 1; // -1 left port, 0 centre port, +1 right port on the nozzle rail
    const spreadOffset = lane * halfAngle * 0.35;
    const lag = (0.15 + 0.03 * Math.abs(lane)) / cycles;
    fx.ribbon({
      name: 'sweepTrails',
      space: 'ground',
      segments: 18,
      path: (s, u) => {
        const uLag = u - lag * s;
        const armAng = motion * halfAngle * 0.68 * Math.sin(TAU * cycles * uLag);
        const sinA = Math.sin(armAng);
        const cosA = Math.cos(armAng);
        const portLat = lane * barHalfWorld * 0.76;
        const nx = -sinA * armLenWorld + cosA * portLat;
        const ny = pivotY + cosA * armLenWorld + sinA * portLat;
        const outAng = Math.PI * 0.5 + armAng + spreadOffset * (0.35 + 0.65 * s);
        const dist = trailReach * 0.74 * s;
        return [nx + Math.cos(outAng) * dist, ny + Math.sin(outAng) * dist];
      },
      head: 1,
      tail: 0,
      width: trailWidth * (lane === 0 ? 1.05 : 0.8),
      taper: (s) => Math.sin(clamp01(s) * Math.PI * 0.88 + 0.12) * (1 - 0.58 * s),
      color: lane === 0 ? ['accent', 'primary', 'secondary'] : ['primary', 'accent', 'secondary'],
      alpha: 1,
      glow: 0.38,
      close: ribbonClose,
    });
  }

  // 4. Mechanical swinging boom spreader arm, grounded hopper box and wide spray nozzle rail.
  fx.shape(boomArm, {
    name: 'spreaderArm',
    space: 'ground',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.12,
    p: {
      length: 0.4,
      halfAngle,
      cycles,
      width: armW,
      motion,
    },
    close: { size: closeSize, alpha: keys([0, 1], [GONE, 0]) },
  });

  // 5. Billowing suspended puffs of fine olivine rock flour hanging across the outer fan.
  // Max life 1.0 s divides PERIOD (2 s) so the particle loop repeats seamlessly.
  const puffScale = Math.pow(dens, 0.38) / Math.sqrt(fx.look.chunk);
  if (fx.p.dustRate >= 1) {
    fx.sprites({
      name: 'flourCloud',
      sprite: 'puff',
      rate: fx.p.dustRate * n,
      life: [0.55, 1.0],
      from: {
        shape: 'arc',
        r: reach * 0.68 * k,
        a0: Math.PI * 0.5 - halfAngle * 0.88,
        a1: Math.PI * 0.5 + halfAngle * 0.88,
        at: [0, pivotY * 0.64],
      },
      dir: Math.PI * 0.5,
      spread: fanAngle * 0.88,
      speed: [0.52 * reach * speedBoost, 1.22 * reach * speedBoost],
      drag: 2.9,
      gravity: 0.8 * weight,
      size: [0.2 * puffScale, 0.35 * puffScale],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.68], [1, 0]) : bump(0.3),
      rot: [0, TAU],
      spin: calm ? [-0.25, 0.25] : [-0.9, 0.9],
      color: ['primary', 'accent', 'secondary'],
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      glow: 0.25,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // 6. Individual mineral flour grains flung outward that hang briefly in air then drop to the soil.
  if (fx.p.grainRate >= 1) {
    fx.sprites({
      name: 'olivineGrains',
      sprite: 'mote',
      rate: fx.p.grainRate * n,
      life: [0.6, 1.0],
      from: {
        shape: 'arc',
        r: reach * 0.52 * k,
        a0: Math.PI * 0.5 - halfAngle * 0.85,
        a1: Math.PI * 0.5 + halfAngle * 0.85,
        at: [0, pivotY * 0.62],
      },
      dir: Math.PI * 0.5,
      spread: fanAngle * 0.95,
      speed: [1.15 * reach * speedBoost, 2.35 * reach * speedBoost],
      drag: 3.0,
      gravity: 4.0 * weight,
      wobble: calm ? undefined : { amp: 0.08, freq: 2.0 },
      size: [0.065, 0.12],
      sizeOver: keys([0, 0.45], [0.16, 1], [0.76, 0.72], [1, 0]),
      color: ['secondary', 'primary', 'accent'],
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      glow: 0.35,
      close: { size: keys([0, 1], [0.3, 0]) },
    });
  }

  // 7. Sunlit mineral crystal glints flashing inside the airborne olivine flour fan.
  // Max life 0.5 s divides PERIOD (2 s).
  if (fx.p.glintRate >= 1) {
    fx.sprites({
      name: 'mineralGlints',
      sprite: 'spark',
      rate: fx.p.glintRate * n,
      life: [0.25, 0.5],
      from: {
        shape: 'arc',
        r: reach * 0.74 * k,
        a0: Math.PI * 0.5 - halfAngle * 0.88,
        a1: Math.PI * 0.5 + halfAngle * 0.88,
        at: [0, pivotY * 0.58],
      },
      dir: Math.PI * 0.5,
      spread: fanAngle * 0.72,
      speed: [0.45 * speedBoost, 1.3 * speedBoost],
      drag: 2.2,
      gravity: 1.55 * weight,
      size: [0.058, 0.1],
      aspect: [1.4, 2.5],
      rot: 'velocity',
      sizeOver: bump(0.32),
      color: ['accent', 'primary', 'secondary'],
      alphaOver: pix ? undefined : fade(0.12, 0.35),
      glow: 0.65,
      close: { size: keys([0, 1], [0.28, 0]) },
    });
  }

  // 8. Soft dusty light over the spread zone and looping whoosh + shutdown sweep sound.
  fx.light({
    name: 'light',
    pos: [0, 0.2 * reach],
    color: 'accent',
    radius: 2.2 * reach * k,
    intensity: (u) => 0.75 + 0.18 * Math.cos(u * TAU * cycles),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.sound('whoosh', { loop: true, volume: 0.55, pitch: 0.82 + 0.12 * fx.p.armSpeed });
  fx.sound('sweep', { when: 'stop', volume: 0.45, pitch: 0.95 });
}

export default defineEffect({
  id: 'earth.rock-dust-fertiliser-spread',
  title: 'Olivine flour fan',
  category: 'earth',
  kind: 'grains',
  objects: ['fieldBed', 'spreaderArm'],
  source: 'rock-dust-fertiliser-spread/olivine-flour-fan',
  use: 'A boom spreader swings continuously across a bare field and flings out a wide fan of crushed olivine rock-dust powder that hangs briefly before dropping. Place it behind the spreader facing +y.',
  find: {
    en: ['rock dust', 'olivine', 'flour fan', 'fertiliser spread', 'boom spreader', 'mineral dust', 'soil restoration', 'dust fan', 'powder spray'],
    zh: ['岩粉撒布', '橄榄石粉', '矿粉扇面', '肥料播撒', '摇臂喷洒', '土壤改良', '扬尘扇形'],
  },
  events: ['ambient.dust', 'buff.regen'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.25,
  extentMax: 4.1,
  elemental: true,
  params: {
    armSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Full back-and-forth spreader boom swings per 2 s loop (rounded to a whole number for a seamless loop); higher values fling dust faster.',
    },
    fanWidth: {
      default: 1.75,
      min: 0.7,
      max: 2.75,
      about: 'Angular width of the swept olivine powder fan in radians: 0.7 is a narrow strip pass, 2.75 is a wide sweeping arc.',
    },
    fanReach: {
      default: 2.0,
      min: 1.0,
      max: 3.1,
      about: 'Forward throw distance of the rock-dust fan across the field, in units.',
    },
    flourDensity: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Thickness and density of the swept powder fan, trailing flour arcs and settled dust bed.',
    },
    dustRate: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Hanging billows of fine rock-dust puffs emitted per second across the fan; 0 for none.',
    },
    grainRate: {
      default: 24,
      min: 0,
      max: 52,
      about: 'Mineral flour grains flung outward per second that hang briefly before dropping; 0 for none.',
    },
    glintRate: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Sunlit mineral crystal glints flashing inside the airborne powder per second; 0 for none.',
    },
    dropWeight: {
      default: 1.0,
      min: 0.35,
      max: 2.0,
      about: 'How heavily the flung mineral grains settle downward: 0.35 hangs long in the air, 2.0 drops swiftly onto the soil.',
    },
  },
  variants: {
    olivineField: {
      about: 'Natural crushed olivine pass: pale sage-green mineral flour sweeping over warm umber furrows with sunlit quartz glints.',
      colors: ['#b5d49c', '#7c5c3e', '#e8f5b8', '#ffffff'],
      params: { fanWidth: 2.0, fanReach: 2.3, flourDensity: 1.25, grainRate: 30 },
    },
    basaltHeavy: {
      about: 'A fast, heavy basalt grit pass: rapid wide boom swings throwing dense slate-violet powder and heavy falling grains.',
      colors: ['#8e99ad', '#483d54', '#d4e2f7', '#f0f4ff'],
      params: { armSpeed: 2, fanWidth: 2.5, fanReach: 2.7, flourDensity: 1.65, dustRate: 34, grainRate: 44, dropWeight: 1.7 },
    },
    limeMist: {
      about: 'A slow, drifting agricultural lime pass: soft ivory-mint powder hanging high in the air with slow-settling clouds and no sharp glints.',
      colors: ['#e8f5e0', '#638f73', '#b8ffd6', '#ffffff'],
      speed: 0.78,
      params: { fanWidth: 1.45, dustRate: 30, dropWeight: 0.45, glintRate: 0 },
      parts: { mineralGlints: { off: true } },
    },
    narrowStrip: {
      about: 'A tight single-furrow strip pass: compact narrow fan, brisk rapid boom sweep and crisp mineral grains without billowing puffs.',
      scale: 0.82,
      params: { armSpeed: 3, fanWidth: 0.85, fanReach: 1.45, dustRate: 0, grainRate: 32, glintRate: 22 },
      parts: { flourCloud: { off: true } },
    },
    sweepingFlour: {
      about: 'A cloud of ivory flour sweeps from side to side as fine dust hangs in the air.',
      colors: ['#f6eddc', '#b9ab99', '#fffdf6', '#ffffff'],
      speed: 0.86,
      glow: 0,
      params: { fanWidth: 1.85, fanReach: 1.3, flourDensity: 1.65, dustRate: 18, grainRate: 50, glintRate: 0, dropWeight: 0.95 },
      parts: {
        fieldBed: { off: true },
        spreaderArm: { off: true },
        sweepTrails: { off: true },
        light: { off: true },
        flourFan: { size: 1.8 },
        flourCloud: { size: 0.88 },
        olivineGrains: { size: 0.42 },
      },
    },
    whitePowderPuffs: {
      about: 'Soft puffs of white powder drift apart as fine grains settle beneath them.',
      colors: ['#f7f6f3', '#a1a6af', '#ffffff', '#ffffff'],
      speed: 0.82,
      glow: 0,
      params: { fanWidth: 1.55, fanReach: 1.35, flourDensity: 1.35, dustRate: 32, grainRate: 42, glintRate: 0, dropWeight: 1.35 },
      parts: {
        fieldBed: { off: true },
        flourFan: { off: true },
        sweepTrails: { off: true },
        spreaderArm: { off: true },
        light: { off: true },
        flourCloud: { size: 1.12 },
        olivineGrains: { size: 0.55 },
      },
    },
    charcoalFan: {
      about: 'Dark charcoal powder fans out in a wide sooty sweep, with matte ash clouds and no bright mineral glints.',
      colors: ['#646670', '#25252a', '#b2b4bd', '#ffffff'],
      speed: 0.95,
      glow: 0.03,
      params: { armSpeed: 2, fanWidth: 2.55, fanReach: 2.35, flourDensity: 1.6, dustRate: 30, grainRate: 34, glintRate: 0, dropWeight: 1.3 },
      parts: {
        fieldBed: { off: true },
        spreaderArm: { off: true },
        sweepTrails: { off: true },
        light: { off: true },
        flourFan: { size: 1.2 },
        flourCloud: { size: 1.18 },
        olivineGrains: { size: 0.7 },
      },
    },
  },
  build(fx) {
    spread(fx, false);
  },
  reduced(fx) {
    spread(fx, true);
  },
});
