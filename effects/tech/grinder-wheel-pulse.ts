import { defineEffect, ease, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec3 } from '../../core/index.ts';
import { disc, glow as softGlow, ring } from '../../shapes/basic.ts';

type Param =
  | 'wheelSize'
  | 'spin'
  | 'pulseRate'
  | 'glowStrength'
  | 'sparkCount'
  | 'sparkSpeed'
  | 'sparkFan'
  | 'emberCount'
  | 'emberRise';

const DURATION = 2;
const WHEEL_RADIUS = 0.74;

/** A closed round outline of [right, up] points for an extruded solid. */
function circle(n: number): readonly (readonly [number, number])[] {
  const pts: (readonly [number, number])[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * TAU;
    pts.push([Math.cos(a), Math.sin(a)]);
  }
  return pts;
}

// Three stacked solids in the wheel plane: the thin abrasive disc, the front hub boss and the thin heat disc.
const WHEEL_DISC = { kind: 'extrude', outline: circle(30), depth: 0.09, bevel: 0.022 } as const;
const WHEEL_HUB = { kind: 'extrude', outline: circle(20), depth: 0.22, bevel: 0.05 } as const;
const PULSE_DISC = { kind: 'extrude', outline: circle(24), depth: 0.035, bevel: 0.009 } as const;

function build(fx: Fx<Param>): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const pulses = Math.max(1, Math.round(p.pulseRate));
  const pulseDur = DURATION / pulses;
  const wave = (u: number): number => 0.5 + 0.5 * Math.cos(TAU * pulses * u);
  const spinTurns = Math.max(1, Math.round(p.spin));
  const R = WHEEL_RADIUS * p.wheelSize;
  // The upright wheel's face plane: shapes and ribbons sit on it at this height in 2D and 3D alike.
  const cy = 0.93 * R;
  const glowG = p.glowStrength;
  const ownSparks = fx.recoloured('sparks', true);
  const ownEmbers = fx.recoloured('embers', true);
  const sparkPaint: readonly Role[] = ownSparks ? ['primary', 'core', 'secondary'] : ['core', 'primary', 'secondary'];
  const emberPaint: readonly Role[] = ownEmbers ? ['primary', 'core', 'secondary'] : ['primary', 'secondary', 'core'];
  const settle = keys([0, 1], [0.8, 0.86], [1, 0]);
  // Solid art styles (toon, pixel, generated flat looks) have no soft alpha to spare: draw their glow as a hard disc.
  const flatTheme = fx.look.solid > 0;
  const auraShape = flatTheme ? disc : softGlow;

  // 1. Halo behind the wheel, breathing orange light with every pulse.
  fx.shape(auraShape, {
    name: 'glow',
    pos: [0, cy, -0.10 * R],
    facing: 'upright',
    size: (u) => R * (0.95 + 0.25 * glowG) * k * (0.9 + 0.1 * wave(u)),
    color: 'secondary',
    color2: 'primary',
    alpha: (u) => Math.min(1, glowG * (0.38 + 0.52 * wave(u))),
    glow: 0.8,
    p: flatTheme ? { radius: 0.92, hole: -0.1, bloom: 0.6 } : { radius: 1, power: 2.1 },
    close: { size: settle },
  });

  // 2. Warm pool of light resting on the floor under the wheel.
  fx.shape(auraShape, {
    name: 'floor',
    space: 'ground',
    pos: [0, 0, 0.012],
    size: (u) => R * (1.05 + 0.22 * glowG) * k * (0.86 + 0.14 * wave(u)),
    color: 'secondary',
    color2: 'primary',
    alpha: (u) => Math.min(1, glowG * (0.3 + 0.38 * wave(u))),
    glow: 0.55,
    p: flatTheme ? { radius: 0.94, hole: -0.1, bloom: 0.7 } : { radius: 0.95, power: 1.9 },
    close: { size: settle },
  });

  // 3. Expanding contact ring on the floor, one per pulse.
  fx.shape(ring, {
    name: 'floor',
    space: 'ground',
    pos: [0, 0, 0.016],
    dur: pulseDur,
    size: R * (1.62 + 0.2 * glowG) * k,
    color: 'primary',
    color2: 'secondary',
    alpha: keys([0, 0], [0.1, 1], [0.72, 0.86], [1, 0]),
    glow: 0.65,
    p: {
      radius: ramp(0.12, 0.8, ease.outCubic),
      width: keys([0, 0.14], [0.45, 0.08], [0.82, 0.028], [1, 0.005]),
      bloom: 0.85,
    },
    close: { p: { width: keys([0, 1], [1, 0]) }, alpha: keys([0, 1], [1, 0]) },
  });

  // 4. The solid upright grinding wheel disc, standing on the floor.
  fx.mesh({
    name: 'wheel',
    geometry: WHEEL_DISC,
    size: R,
    pos: [0, 0, R],
    variation: 0,
    color: 'accent',
    color2: 'accent',
    color3: 'primary',
    rim: 0.8,
    emissive: 0.18,
    close: { size: settle },
    fallback: 'none',
  });

  // 5. Pulsing heat disc: a solid disc that swells across the wheel face and erodes as it reaches the rim.
  fx.mesh({
    name: 'glow',
    geometry: PULSE_DISC,
    dur: pulseDur,
    size: (u) => R * (0.2 + (0.7 + 0.06 * glowG) * ease.outCubic(u)),
    pos: [0, -0.07 * R, R],
    variation: 0,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.85,
    erode: keys([0, 0.02], [0.68, 0.08], [1, 1]),
    close: { size: settle },
    fallback: 'none',
  });

  // 6. Hub boss on the axle, in front of the heat disc.
  fx.mesh({
    name: 'wheel',
    geometry: WHEEL_HUB,
    size: 0.24 * R,
    pos: [0, -0.12 * R, R],
    variation: 0,
    color: 'accent',
    color2: 'accent',
    color3: 'primary',
    rim: 0.7,
    emissive: 0.25,
    close: { size: settle },
    fallback: 'none',
  });

  // 7. Hot core glow over the hub, pulsing with the wheel.
  fx.shape(auraShape, {
    name: 'glow',
    pos: [0, cy, 0.22 * R],
    facing: 'upright',
    size: (u) => R * (0.24 + 0.14 * glowG + 0.07 * wave(u)) * k,
    color: 'primary',
    color2: 'core',
    alpha: (u) => Math.min(1, (0.3 + 0.5 * wave(u)) * (0.7 + 0.3 * glowG)),
    glow: 0.9,
    p: flatTheme ? { radius: 0.92, hole: -0.1, bloom: 0.5 } : { radius: 1, power: 1.9 },
    close: { size: settle },
  });

  // 8. Two hot arcs sweeping around the wheel face to show its spin.
  const sweepR = 0.58 * R;
  const sweepZ = 0.1 * R;
  for (const phase of [0, Math.PI]) {
    fx.ribbon({
      name: 'sweep',
      segments: 16,
      width: (u) => 0.16 * R * k * (0.55 + 0.45 * wave(u)),
      path: (s, u): Vec3 => {
        const a = phase + TAU * spinTurns * u + (s - 0.5) * 1.35;
        return [Math.cos(a) * sweepR, cy + Math.sin(a) * sweepR, sweepZ];
      },
      taper: (s) => Math.sin(Math.PI * s),
      color: ['secondary', 'primary', 'core'],
      alpha: 1,
      glow: 0.7,
      close: { size: settle, alpha: settle },
    });
  }

  // 9. Sparks thrown off the grinding contact at the bottom of the wheel.
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    rate: p.sparkCount * fx.intensity,
    life: [0.25, 0.5],
    from: { shape: 'point', at: [0, 0.05] },
    flight: { from3d: { shape: 'sphere', at: [0, 0.06, 0.09], r: 0.04 } },
    dir: Math.PI / 2 - 0.28,
    spread: p.sparkFan,
    speed: [0.45 * p.sparkSpeed, p.sparkSpeed],
    gravity: 4.4,
    drag: 1,
    size: [0.045 * k, 0.095 * k],
    aspect: [1.4, 2.8],
    rot: 'velocity',
    velocityStretch: { amount: 0.03, max: 3.5 },
    sizeOver: keys([0, 0.55], [0.1, 1], [0.75, 0.8], [1, 0.25]),
    alphaOver: keys([0, 0], [0.06, 1], [0.55, 0.9], [1, 0]),
    color: sparkPaint,
    glow: 0.88,
  });

  // 10. Glowing embers drifting up around the wheel.
  fx.field({
    name: 'embers',
    sprite: 'mote',
    rate: p.emberCount * fx.intensity,
    life: 1,
    from: { shape: 'disc', r: 0.42 * R, at: [0, 0.55 * R] },
    from3d: { shape: 'sphere', at: [0, 0.55 * R, 0.12], r: 0.42 * R },
    speed: [0.08, 0.4],
    gravity: -p.emberRise,
    drag: 0.6,
    size: [0.026 * k, 0.06 * k],
    sizeOver: keys([0, 0.45], [0.15, 1], [1, 0.3]),
    alphaOver: keys([0, 0], [0.12, 1], [0.6, 0.75], [1, 0]),
    color: emberPaint,
    glow: 0.85,
    flow: { strength: 0.25, scale: 0.5, scroll: 1.2, z: 0.3 },
  });

  // 11. Pulsing warm light from the wheel centre for hosts with lighting.
  fx.light({
    name: 'glow',
    color: 'primary',
    pos: [0, R],
    radius: R * 3.3,
    intensity: (u) => (0.4 + 0.55 * wave(u)) * glowG * k,
    close: { alpha: keys([0, 1], [1, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.26, pitch: 0.9 });
}

export default defineEffect({
  id: 'tech.grinder-wheel-pulse',
  title: 'Grinder wheel pulsing orange glow',
  category: 'tech',
  use: 'Place on a workshop floor while a grinder wheel spins and throbs with a pulsing orange glow as sparks fly off its rim.',
  find: {
    en: ['grinder wheel pulsing orange glow', 'spinning grinding wheel glow', 'pulsing orange grinder', 'sparks from a spinning wheel', 'workshop grinder pulse'],
    zh: ['砂轮脉冲橙光', '旋转砂轮火花', '打磨轮发光'],
  },
  events: ['charge.gather'],
  timing: 'loop',
  duration: DURATION,
  release: 1.1,
  attack: 0,
  extent: 1.65,
  extentMax: 2.2,
  kind: 'orbit',
  objects: ['wheel'],
  params: {
    wheelSize: { default: 1, min: 0.8, max: 1.25, about: 'Radius of the solid grinding wheel relative to the default size.' },
    spin: { default: 2, min: 1, max: 3, about: 'Whole turns the hot sweep streaks make around the wheel each loop.' },
    pulseRate: { default: 5, min: 2, max: 6, about: 'Glow pulses per loop; each pulse sends a wave across the wheel and floor.' },
    glowStrength: { default: 1, min: 0.5, max: 1.6, about: 'Strength and size of the pulsing orange glow.' },
    sparkCount: { default: 50, min: 14, max: 90, about: 'Sparks thrown off the grinding contact per second.' },
    sparkSpeed: { default: 2.8, min: 1.8, max: 4.6, about: 'Speed sparks leave the wheel at.' },
    sparkFan: { default: 1.7, min: 0.7, max: 2.6, about: 'Width of the spark fan in radians.' },
    emberCount: { default: 16, min: 4, max: 32, about: 'Glowing embers drifting up around the wheel per second.' },
    emberRise: { default: 0.45, min: 0.2, max: 0.9, about: 'How strongly drifting embers float upward.' },
  },
  variants: {
    overheat: {
      about: 'A fast, fierce run with rapid deep pulses, dense sparks and drifting embers.',
      params: { spin: 3, pulseRate: 6, glowStrength: 1.5, sparkCount: 78, sparkSpeed: 3.4, sparkFan: 2, emberCount: 26, emberRise: 0.7 },
    },
    idle: {
      about: 'A slow wheel ticking over with a gentle pulse and only a few sparks.',
      params: { spin: 1, pulseRate: 2, glowStrength: 0.55, sparkCount: 18, sparkSpeed: 1.8, sparkFan: 1, emberCount: 5, emberRise: 0.3 },
    },
    compact: {
      about: 'A smaller, quicker wheel with tight fast pulses and a narrow spark fan.',
      params: { wheelSize: 0.8, spin: 3, pulseRate: 6, glowStrength: 0.9, sparkCount: 34, sparkSpeed: 3.8, sparkFan: 0.8, emberCount: 10 },
    },
    forge: {
      about: 'An orange-hot forge glow with slow heavy pulses and thick smouldering embers.',
      colors: ['#ff9a2e', '#d13a00', '#9c4a1c', '#fff3d0'],
      params: { spin: 1, pulseRate: 2, glowStrength: 1.55, sparkCount: 58, sparkSpeed: 2.9, sparkFan: 1.9, emberCount: 30, emberRise: 0.8 },
    },
  },
  build,
});
