import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/types.ts';
import {
  orreryFlare,
  orreryOrb,
  orreryRings,
  orreryWave,
} from '../../shapes/ui-skill-tree-node-unlock.ts';

type Params =
  | 'kindleSize'
  | 'bloomStrength'
  | 'ringCount'
  | 'ringSpread'
  | 'rayCount'
  | 'spinTurns'
  | 'sparks'
  | 'motes';

const DURATION = 1.25;
const UP = Math.PI / 2;

/** Shared builder for normal and reduced-motion versions so both read as the same orrery node kindling. */
function make(fx: Fx<Params>, calm: boolean): void {
  const orbR = fx.p.kindleSize;
  const bloomStr = fx.p.bloomStrength;
  const ringCount = Math.round(fx.p.ringCount);
  // Guarantee rings and unlock wave always clear the node orb even under extreme parameter mixes.
  const spreadR = Math.max(fx.p.ringSpread, orbR + 0.42);
  const rayCount = Math.round(fx.p.rayCount);
  const spinRad = (calm ? 0.12 : fx.p.spinTurns) * TAU;
  const sparkCount = fx.p.sparks * fx.intensity;
  const moteCount = fx.p.motes * fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // ---- 1. Celestial star flare: sharp ignition burst reaching cleanly past the node rim in every theme.
  const flareQuad = orbR * 1.78 + 0.38 + 0.18 * bloomStr;
  const flarePeak = Math.min(0.9, (orbR * 1.52 + 0.28 * bloomStr) / flareQuad);
  fx.shape(orreryFlare, {
    name: 'starburst',
    facing: 'upright',
    pos: [0, 0, -0.05],
    at: 0.05,
    dur: 0.58,
    size: flareQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.96,
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.95], [0.55, 0.6], [0.92, 0], [1, 0]),
    p: {
      radius: (u) => {
        if (u < 0.24) return flarePeak * ease.outBack(u / 0.24);
        const t = Math.min(1, (u - 0.24) / 0.72);
        return flarePeak * (1 - ease.in(t));
      },
      rays: rayCount,
      sharp: flat ? 1.8 : 2.3,
      inner: 0.22,
      rot: calm ? phase * TAU : ramp(phase * TAU, phase * TAU + 0.45, ease.outCubic),
    },
  });

  // ---- 2. Expanding warm unlock wave: sweeps outward from the node rim as the light catches.
  const waveQuad = spreadR + 0.32 + 0.14 * bloomStr;
  const waveStartUv = (orbR * 0.72) / waveQuad;
  const waveEndUv = Math.min(0.9, (spreadR + 0.08 * bloomStr) / waveQuad);
  const waveW = (0.075 * (0.68 + 0.45 * bloomStr) * (flat ? Math.sqrt(chunk) : 1)) / (waveQuad / 2.0);
  fx.shape(orreryWave, {
    name: 'bloomRing',
    facing: 'floor',
    at: 0.1,
    dur: 0.68,
    size: waveQuad,
    color: 'accent',
    color2: 'core',
    glow: 0.9,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.92], [0.6, 0.45], [0.94, 0], [1, 0]),
    p: {
      radius: ramp(waveStartUv, waveEndUv, ease.outCubic),
      width: flat ? keys([0, waveW * 1.35], [0.78, 0], [1, 0]) : ramp(waveW * 1.25, waveW * 0.18, ease.out),
      bloom: 0.06 + 0.09 * bloomStr,
    },
  });

  // ---- 3. Rotating brass orrery gimbal rings with orbiting moon-beads.
  const ringQuad = spreadR + 0.26 + 0.08 * bloomStr;
  const innerRingUv = (orbR * 1.12) / ringQuad;
  const outerRingUv = Math.min(0.86, spreadR / ringQuad);
  const ringW = (0.056 * (0.8 + 0.2 * bloomStr) * (flat ? 1.05 + 0.35 * chunk : 1)) / (ringQuad / 1.9);
  const beadR = (0.078 * (flat ? 1.0 + 0.25 * chunk : 1)) / (ringQuad / 1.9);

  const gimbalPlanes: readonly (Vec3 | 'floor')[] = [
    [0.38, 0.52, 0.76],
    [-0.58, 0.48, 0.66],
    [-0.22, 0.88, -0.42],
    'floor',
  ];
  const ringSize = (u: number) => {
    if (u < 0.26) return ringQuad * (0.45 + 0.55 * ease.outBack(u / 0.26));
    if (u < 0.72) return ringQuad;
    const t = Math.min(1, (u - 0.72) / 0.24);
    const s = 1 - ease.in(t);
    return flat && s < 0.28 ? 0 : ringQuad * s;
  };
  const ringAlpha = flat ? 1 : keys([0, 0], [0.14, 1], [0.76, 0.92], [0.96, 0], [1, 0]);
  // Split concentric gimbal rings onto distinct tilted 3D orbital planes so the orrery spins as a sphere while 2D keeps the exact concentric layout.
  for (let i = 0; i < ringCount; i++) {
    const frac = ringCount > 1 ? i / (ringCount - 1) : 0.35;
    const ringUv = innerRingUv + (outerRingUv - innerRingUv) * frac;
    const isOdd = i % 2 === 1;
    const dir = isOdd ? -1 : 1;
    const scaleBead = 1 - 0.1 * i;
    fx.shape(orreryRings, {
      name: 'rings',
      facing: gimbalPlanes[i % gimbalPlanes.length]!,
      at: 0.08,
      dur: 1.04,
      size: ringSize,
      color: isOdd ? 'accent' : 'secondary',
      color2: 'accent',
      color3: 'core',
      glow: 0.68,
      alpha: ringAlpha,
      p: {
        inner: ringUv,
        outer: ringUv,
        count: 1,
        width: flat ? keys([0, ringW], [0.76, ringW], [0.88, 0], [1, 0]) : ringW,
        spin: ramp(0, spinRad * dir * (1 + 0.35 * i), ease.outCubic),
        bead: flat ? keys([0, beadR * scaleBead], [0.76, beadR * scaleBead], [0.88, 0], [1, 0]) : beadR * scaleBead,
        phase: phase + i * 0.25,
      },
    });
  }

  // ---- 4. Brass orrery planet node: brightens radially from its centre outward, settles warmly, then closes cleanly.
  const orbQuad = orbR / 0.54 + 0.2 + 0.14 * bloomStr;
  const orbUv = orbR / orbQuad;
  fx.shape(orreryOrb, {
    name: 'orb',
    at: 0,
    dur: 1.15,
    size: (u) => {
      if (u < 0.2) return orbQuad * (0.52 + 0.48 * ease.outBack(u / 0.2));
      if (u < 0.72) return orbQuad * (1 + 0.04 * Math.sin(((u - 0.2) / 0.52) * Math.PI));
      const t = Math.min(1, (u - 0.72) / 0.24);
      const s = 1 - ease.in(t);
      return flat && s < 0.22 ? 0 : orbQuad * s;
    },
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.72,
    alpha: flat ? 1 : keys([0, 0.5], [0.14, 1], [0.76, 0.95], [0.96, 0], [1, 0]),
    p: {
      radius: orbUv,
      kindle: (u) => ease.outCubic(Math.min(1, u / 0.34)),
      bloom: (u) => (0.1 + 0.14 * bloomStr) * keys([0, 0.2], [0.25, 1], [0.7, 0.72], [0.96, 0], [1, 0])(u),
      spin: calm ? phase * TAU : ramp(phase * TAU, phase * TAU + 0.75, ease.outCubic),
    },
  });

  // ---- 5. Ring of sparks lifting cleanly from the node rim on ignition (real buoyant gravity).
  const sparkSizeOver = pix ? keys([0, 0.55], [0.15, 1], [0.72, 0.78], [1, 0]) : keys([0, 0.35], [0.15, 1], [1, 0.12]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.38);

  fx.sprites({
    name: 'sparks',
    at: 0.12,
    sprite: 'spark',
    count: sparkCount,
    emit: 0.1,
    life: [0.35, 0.62],
    from: { shape: 'ring', r: orbR * 1.04 },
    speed: calm ? [0.8, 1.4] : [1.5, 2.8],
    gravity: -2.0,
    drag: 2.5,
    size: [0.065, 0.11],
    aspect: [1.9, 3.5],
    rot: 'velocity',
    sizeOver: sparkSizeOver,
    alphaOver: sparkAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: 0.96,
    depthOffset: (p) => (p.r[3] - 0.5) * orbR * 2.4 * p.u,
  });

  // ---- 6. Warm settling lamplight motes drifting gently upward off the illuminated orrery node.
  const moteSizeOver = pix ? keys([0, 0.5], [0.18, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.18, 1], [0.8, 0.65], [1, 0.15]);
  fx.sprites({
    name: 'motes',
    at: 0.18,
    sprite: 'mote',
    count: moteCount,
    emit: 0.24,
    life: [0.42, 0.7],
    from: { shape: 'ring', r: orbR * 1.15 },
    dir: UP,
    spread: 1.8,
    speed: calm ? [0.28, 0.6] : [0.5, 1.05],
    gravity: -1.35,
    drag: 1.5,
    wobble: { amp: 0.08, freq: 1.4 },
    size: [0.075, 0.13],
    sizeOver: moteSizeOver,
    alphaOver: pix ? undefined : fade(0.12, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: 0.92,
    depthOffset: (p) => (p.r[3] - 0.5) * orbR * 2.0 * p.u,
  });

  // ---- 7. Dynamic host lighting, subtle confirmation zoom & tactile unlock chimes.
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.05,
    color: 'primary',
    intensity: keys([0, 0], [0.18, 1.15 * bloomStr], [0.65, 0.65 * bloomStr], [1, 0]),
    radius: spreadR * 2.5,
  });

  fx.feel({ zoom: 0.05 });
  fx.sound('sparkle', { at: 0.04, volume: 0.7 });
  fx.sound('coin', { at: 0.14, volume: 0.42, pitch: 1.15 });
}

export default defineEffect({
  id: 'ui.skill-tree-node-unlock',
  title: 'Skill Tree Node Unlock',
  category: 'ui',
  kind: 'glow',
  objects: ['orb'],
  use: 'A dormant skill-tree node lights up when unlocked: play it centred on the newly activated node.',
  find: {
    en: ['skill tree', 'node unlock', 'talent unlock', 'upgrade node', 'orrery kindle', 'ui unlock', 'perk unlock', 'progression node'],
    zh: ['技能树解锁', '节点激活', '天赋点亮', '升级节点', '星仪点亮'],
  },
  events: ['ui.confirm', 'achievement', 'levelup'],
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  extentMax: 3.6,
  elemental: true,
  source: 'skill-tree-node-unlock/orrery-node-kindle',
  params: {
    kindleSize: {
      default: 0.95,
      min: 0.5,
      max: 1.55,
      about: 'Radius of the glowing brass orrery skill node in units; 0.95 frames a standard tree node.',
    },
    bloomStrength: {
      default: 1.0,
      min: 0.3,
      max: 2.0,
      about: 'Strength and outer reach of the warm lamplight bloom and expanding unlock wave.',
    },
    ringCount: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Number of rotating celestial orrery rings unfurling around the node; rounded to a whole number.',
    },
    ringSpread: {
      default: 1.55,
      min: 1.0,
      max: 2.35,
      about: 'Outer radius of the unfurled orrery rings and unlock halo, in units.',
    },
    rayCount: {
      default: 8,
      min: 4,
      max: 12,
      about: 'Number of celestial star-flare rays bursting from the node on ignition; rounded to a whole number.',
    },
    spinTurns: {
      default: 0.45,
      min: -1.0,
      max: 1.0,
      about: 'How far the brass orrery rings rotate as they unfurl, in turns; negative spins the other way.',
    },
    sparks: {
      default: 18,
      min: 0,
      max: 42,
      about: 'Sparks lifting off the node rim at unlock; 0 for none.',
    },
    motes: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Warm lamplight motes drifting upward from the unlocked node; 0 for none.',
    },
  },
  variants: {
    keystone: {
      about: 'A grand golden keystone unlock: large radiant sun-node, four turning celestial rings, twelve flare rays and a rich shower of sparks.',
      colors: ['#ffc43d', '#b86b1a', '#fff1a6'],
      params: { kindleSize: 1.35, bloomStrength: 1.75, ringCount: 4, ringSpread: 2.15, rayCount: 12, sparks: 36, motes: 26 },
    },
    minorNode: {
      about: 'A crisp, compact stat-node kindle: single brass ring, four clean flare rays, quick bloom and no drifting motes.',
      colors: ['#7ad9ff', '#3a6f99', '#e0f7ff'],
      speed: 1.3,
      params: { kindleSize: 0.62, bloomStrength: 0.65, ringCount: 1, ringSpread: 1.15, rayCount: 4, sparks: 10, motes: 0 },
    },
    astral: {
      about: 'A mystical violet-sapphire constellation unlock: slow counter-spinning orrery rings, deep celestial bloom and glowing motes.',
      colors: ['#8f73ff', '#3c2a8a', '#66f2ff'],
      speed: 0.8,
      params: { ringCount: 3, spinTurns: -0.75, bloomStrength: 1.65, rayCount: 6, motes: 28, sparks: 14 },
    },
    emberOrrery: {
      about: 'A forged copper-and-crimson mastery unlock bursting with wide fiery sparks, bold double rings and intense forge light.',
      colors: ['#ff6a2b', '#7d2a14', '#ffd066'],
      params: { kindleSize: 1.1, bloomStrength: 1.55, ringCount: 2, ringSpread: 1.9, rayCount: 8, sparks: 38, motes: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
