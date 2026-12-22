import { bump, defineEffect, ease, fade, fall, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { chargeCrown, chargeOrb } from '../../shapes/buff-charge-attack-gather.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'orbSize'
  | 'gatherRadius'
  | 'moteCount'
  | 'pullStrength'
  | 'palmGlow'
  | 'pulseRate'
  | 'spin'
  | 'streaks'
  | 'releaseBurst';

// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so every beat and particle stream loops cleanly.
const PERIOD = 2;
// One second of visible charge build-up (15 frames in toon, 12 in pixel) before handing off seamlessly to the held pulse.
const OPEN = 1;
// Seconds the release flash, shock ring and burst take after stop().
const RELEASE = 0.55;
// Fraction of the orb quad occupied by the sphere itself, leaving room outside for the soft corona.
const ORB_DISC = 0.62;
// Fraction of the crown quad occupied by the orbital arcs.
const CROWN_RAD = 0.72;
// Room factor on ring quads so glowing rings never clip into square edges.
const ROOM = 1.2;

/** Pinch tight as energy compresses, then snap cleanly away as the release starburst takes over. */
function orbCloseSize(e: number): number {
  if (e < 0.12) return 1 - 0.38 * ease.out(e / 0.12);
  if (e < 0.22) return 0.62 * (1 - ease.in((e - 0.12) / 0.1));
  return 0;
}

/** Crown arcs cinch tightly into the pinching orb, then snap out and vanish cleanly before release ends. */
function crownCloseSize(e: number): number {
  if (e < 0.12) return 1 - 0.42 * ease.out(e / 0.12);
  if (e < 0.28) return 0.58 + 0.72 * ease.outCubic((e - 0.12) / 0.16);
  if (e < 0.4) return 1.3 * (1 - ease.in((e - 0.28) / 0.12));
  return 0;
}

/** Shared builder; `calm` is the reduced-motion version: no spin, gentle pulse, calm straight-in motes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const orbR = fx.p.orbSize;
  const gatherR = Math.max(fx.p.gatherRadius, orbR * 1.45);
  const k = Math.sqrt(fx.intensity);
  const pull = fx.p.pullStrength;
  const palm = fx.p.palmGlow;
  const beats = Math.round(fx.p.pulseRate);
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const crownSpin = calm ? 0 : spin === 0 ? -1 : -spin;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const orbQuad = orbR / ORB_DISC;
  const crownQuad = (orbR * (1.28 + 0.38 * palm)) / CROWN_RAD;
  const crownW = Math.max(0.064 * Math.sqrt(chunk) * (0.65 + 0.35 * palm), pix ? 0.11 / crownQuad : 0);
  const ringQuad = gatherR * ROOM;
  const releaseRingQuad = Math.max(gatherR * 1.05, orbR * 2.55) * ROOM;

  const heartbeat = pulse(beats);
  const pulseAmp = calm ? 0.05 : 0.16;
  const orbParams = {
    radius: ORB_DISC,
    core: 0.34 + 0.06 * Math.min(palm, 1.5),
    arms: 3,
    swirl: 2.5 + 1.15 * pull,
    phase,
    glow: 0.6 + 0.45 * palm,
  };
  const crownParams = {
    radius: CROWN_RAD,
    width: crownW,
    arcs: 3,
    span: 0.22 + 0.07 * Math.min(palm, 1.8),
    spike: 0.13 + 0.05 * Math.min(palm, 1.8),
    phase: (phase + 0.16) % 1,
    aura: 0.48 + 0.55 * palm,
  };

  // Inward pull curve: distributes motes visibly across the gather field, then accelerates into the core.
  const pullExp = 0.65 + 0.55 * pull;
  const pullIn = (u: number): number => Math.min(1, u ** pullExp);
  const streakPullIn = (u: number): number => Math.min(1, u ** (0.55 + 0.45 * pull));
  const orbitDir = spin < 0 ? -1 : 1;
  const orbitBase = calm ? 0 : (0.35 + 1.2 * pull) * orbitDir;
  // Counter-tilted planes give the orbital crown and contracting gather rings real 3D parallax around the orb.
  const crownFacing: [number, number, number] = [0.22, 0.5, 0.84];
  const ringFacing: [number, number, number] = [-0.22, 0.68, 0.7];

  // Hand-off angle from 1 s growth phase to standing 2 s loop: lands cleanly on 0 with matching velocity.
  const orbIntroTurn = (u: number): number => spin * (u - 1) * (OPEN / PERIOD) - (calm ? 0 : 0.3 * (1 - u) ** 2);
  const crownIntroTurn = (u: number): number => crownSpin * (u - 1) * (OPEN / PERIOD) + (calm ? 0 : 0.24 * (1 - u) ** 2);
  const orbSpinUp = (e: number): number => 1 + (spin === 0 ? 1 : spin) * (RELEASE / PERIOD) * (e + 3.6 * e * e);
  const crownSpinUp = (e: number): number => 1 + crownSpin * (RELEASE / PERIOD) * (e + 3.0 * e * e);

  // ---- Opening build-up (0..1 s): orb grows visibly from a bright palm spark into the full pulsing charge sphere.
  fx.shape(chargeCrown, {
    name: 'palmGlow',
    loop: false,
    dur: OPEN,
    facing: crownFacing,
    size: (u) => crownQuad * (0.4 + 0.6 * ease.inOut(u)),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.85,
    p: {
      ...crownParams,
      width: keys([0, 0], [0.08, 0], [0.24, crownW * 0.55], [1, crownW]),
      aura: keys([0, 0], [0.1, 0.15], [1, crownParams.aura]),
      spin: 0,
      turn: crownIntroTurn,
    },
    close: {
      size: crownCloseSize,
      p: { width: keys([0, 1], [0.35, 0]), aura: keys([0, 1], [0.4, 0]) },
    },
  });
  fx.shape(chargeOrb, {
    name: 'orb',
    loop: false,
    dur: OPEN,
    size: (u) => orbQuad * (0.2 + 0.8 * ease.inOut(u) + (calm ? 0 : 0.045 * Math.sin(u * Math.PI * 4) * u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.9,
    p: { ...orbParams, spin: 0, turn: orbIntroTurn, hot: ramp(0.15, 0.28, ease.inOut) },
    close: {
      size: orbCloseSize,
      p: { hot: keys([0, 1], [0.12, 2.6], [0.22, 0]) },
    },
  });

  // Opening contracting gather ring (waits briefly so frame 0.01s reads as clean ignition).
  const openInnerR = (orbR * 0.82) / ringQuad;
  const openOuterR = (gatherR * 0.96) / ringQuad;
  const flatRingW = Math.max(0.045 * chunk, pix ? 0.085 / ringQuad : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'rings',
      loop: false,
      at: 0.08,
      dur: OPEN - 0.08,
      facing: ringFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      glow: 0,
      p: {
        radius: ramp(openOuterR, openInnerR, ease.inCubic),
        width: keys([0, 0], [0.22, flatRingW], [0.78, flatRingW * 0.85], [0.95, 0], [1, 0]),
      },
      close: { size: keys([0, 1], [0.22, 0]), p: { width: keys([0, 1], [0.22, 0]) } },
    });
  } else {
    fx.shape(ring, {
      name: 'rings',
      loop: false,
      at: 0.08,
      dur: OPEN - 0.08,
      facing: ringFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      glow: 0.85,
      alpha: keys([0, 0], [0.25, 0.68], [0.82, 0.8], [0.96, 0], [1, 0]),
      p: {
        radius: ramp(openOuterR, openInnerR, ease.inCubic),
        width: ramp(0.026, 0.068, ease.in),
        bloom: 0.8,
      },
      close: { size: keys([0, 1], [0.22, 0]), alpha: keys([0, 1], [0.22, 0]) },
    });
  }

  // Opening burst of motes drawn in immediately from the perimeter.
  fx.sprites({
    name: 'motes',
    loop: false,
    sprite: 'mote',
    count: Math.max(6, Math.round(fx.p.moteCount * 0.55 * k)),
    emit: 0.35,
    life: [0.45, 0.72],
    from: { shape: 'ring', r: gatherR * 0.96 },
    speed: [0.05, 0.25],
    drag: 3.2,
    orbit: calm ? 0 : [orbitBase * 0.65, orbitBase * 1.15],
    pull: { to: [0, 0], over: pullIn },
    size: [0.075, 0.135],
    sizeOver: pix ? keys([0, 0.35], [0.18, 1], [0.82, 0.75], [1, 0]) : keys([0, 0.2], [0.18, 1], [0.85, 0.7], [1, 0.12]),
    alphaOver: pix ? undefined : fade(0.08, 0.14),
    color: ['accent', 'primary', 'core'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * gatherR * 1.45 * (1 - pullIn(p.u)),
    close: { size: keys([0, 1], [0.2, 0]) },
  });

  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    color: 'primary',
    intensity: ramp(0.25, 1.05 * (0.65 + 0.35 * palm), ease.out),
    radius: (orbR + gatherR) * (1.3 + 0.45 * palm),
  });

  // ---- Standing hold (1 s onward): intensely pulsing orb, converging crown, inward rings, motes and energy streaks.
  fx.shape(chargeCrown, {
    name: 'palmGlow',
    at: OPEN,
    facing: crownFacing,
    size: (u) => crownQuad * (1 - (calm ? 0.02 : 0.1) * heartbeat(u)),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.85,
    p: {
      ...crownParams,
      spin: crownSpin,
      turn: 1,
      aura: (u) => crownParams.aura * (0.72 + 0.5 * heartbeat(u)),
    },
    close: {
      size: crownCloseSize,
      p: {
        turn: crownSpinUp,
        width: keys([0, 1], [0.12, 1.3], [0.36, 0]),
        aura: keys([0, 1], [0.14, 1.65], [0.4, 0]),
      },
    },
  });

  fx.shape(chargeOrb, {
    name: 'orb',
    at: OPEN,
    size: (u) => orbQuad * (1 + pulseAmp * heartbeat(u)),
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.9,
    p: {
      ...orbParams,
      spin,
      turn: 1,
      hot: (u) => 0.28 + 0.72 * heartbeat(u),
    },
    close: {
      size: orbCloseSize,
      p: {
        turn: orbSpinUp,
        hot: keys([0, 1], [0.12, 2.8], [0.22, 0]),
        glow: keys([0, 1], [0.12, 1.8], [0.22, 0]),
      },
    },
  });

  // Repeated inward-contracting gather rings synced to `pulseRate` beats per 2 s cycle.
  const ringPhase = (u: number): number => (u >= 1 ? 1 : (u * beats) % 1);
  const ringRad = (u: number): number => {
    const w = ringPhase(u);
    return openOuterR + (openInnerR - openOuterR) * ease.inCubic(w);
  };
  if (flat) {
    fx.shape(solidRing, {
      name: 'rings',
      at: OPEN,
      facing: ringFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      glow: 0,
      p: {
        radius: ringRad,
        width: (u) => {
          const w = ringPhase(u);
          return keys([0, 0], [0.2, flatRingW], [0.76, flatRingW * 0.85], [0.92, 0], [1, 0])(w);
        },
      },
      close: {
        size: keys([0, 1], [0.16, 0.45], [0.24, 0]),
        p: { width: keys([0, 1], [0.22, 0]) },
      },
    });
  } else {
    fx.shape(ring, {
      name: 'rings',
      at: OPEN,
      facing: ringFacing,
      size: ringQuad,
      color: 'accent',
      color2: 'secondary',
      glow: 0.85,
      alpha: (u) => keys([0, 0], [0.22, 0.62], [0.78, 0.78], [0.94, 0], [1, 0])(ringPhase(u)),
      p: {
        radius: ringRad,
        width: (u) => ramp(0.024, 0.064, ease.in)(ringPhase(u)),
        bloom: 0.75,
      },
      close: {
        size: keys([0, 1], [0.16, 0.4], [0.24, 0]),
        alpha: keys([0, 1], [0.22, 0]),
      },
    });
  }

  // Luminous motes streaming inward across the gather field: two staggered bands so motes visibly fill the path.
  const particleClose = { size: keys([0, 1], [0.2, 0]) };
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: fx.p.moteCount * 0.65 * fx.intensity,
    life: [0.6, 1],
    from: { shape: 'ring', r: gatherR },
    speed: [0.06, 0.28],
    drag: 3.0,
    orbit: calm ? 0 : [orbitBase * 0.7, orbitBase * 1.25],
    pull: { to: [0, 0], over: pullIn },
    size: [0.085, 0.155],
    sizeOver: pix ? keys([0, 0.35], [0.15, 1], [0.8, 0.75], [1, 0]) : keys([0, 0.15], [0.15, 1], [0.85, 0.7], [1, 0.12]),
    alphaOver: pix ? undefined : fade(0.08, 0.14),
    color: ['accent', 'primary', 'core'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * gatherR * 1.45 * (1 - pullIn(p.u)),
    close: particleClose,
  });
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    rate: fx.p.moteCount * 0.35 * fx.intensity,
    life: [0.35, 0.5],
    from: { shape: 'ring', r: gatherR * 0.78 },
    speed: [0.04, 0.18],
    drag: 3.2,
    orbit: calm ? 0 : [orbitBase * 0.85, orbitBase * 1.4],
    pull: { to: [0, 0], over: pullIn },
    size: [0.065, 0.12],
    sizeOver: pix ? keys([0, 0.4], [0.15, 1], [0.8, 0.7], [1, 0]) : keys([0, 0.2], [0.18, 1], [0.85, 0.65], [1, 0.1]),
    alphaOver: pix ? undefined : fade(0.08, 0.14),
    color: ['primary', 'core'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * gatherR * 1.15 * (1 - pullIn(p.u)),
    close: particleClose,
  });

  // Fast inward energy streaks pointing radially along their pull path. Max life 0.5 s divides PERIOD (2 s).
  const streakAspect: [number, number] = [3.2 + 0.8 * pull, 5.4 + 1.2 * pull];
  fx.sprites({
    name: 'streams',
    sprite: 'spark',
    rate: fx.p.streaks * fx.intensity,
    life: [0.3, 0.5],
    from: { shape: 'ring', r: gatherR * 0.96 },
    speed: 0,
    orbit: calm ? 0 : [orbitBase * 0.45, orbitBase * 0.95],
    pull: { to: [0, 0], over: streakPullIn },
    rot: 'velocity',
    size: [0.048, 0.075],
    aspect: streakAspect,
    sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.82, 0.7], [1, 0]) : keys([0, 0.2], [0.2, 1], [0.85, 0.6], [1, 0]),
    alphaOver: pix ? undefined : fade(0.1, 0.16),
    color: ['secondary', 'primary', 'core'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * gatherR * 1.4 * (1 - streakPullIn(p.u)),
    close: particleClose,
  });

  fx.light({
    name: 'light',
    at: OPEN,
    color: 'primary',
    intensity: (u) => (1.05 + 0.6 * heartbeat(u)) * (0.65 + 0.35 * palm),
    radius: (orbR + gatherR) * (1.4 + 0.5 * palm),
    close: { alpha: keys([0, 1], [0.16, 1.9], [0.65, 0]) },
  });

  // ---- Release on stop: quick pinch into a crisp starburst flash, followed by a clean expanding shock ring and sparks.
  const burstScale = 0.7 + 0.3 * (fx.p.releaseBurst / 16);
  fx.shape(burst, {
    name: 'release',
    when: 'stop',
    at: 0.03,
    dur: 0.22,
    size: (u) => {
      const peak = orbR * (2.15 + 0.35 * Math.min(burstScale, 1.5));
      if (u < 0.22) return peak * (0.35 + 0.65 * ease.outExpo(u / 0.22));
      return peak * (1 - ease.in((u - 0.22) / 0.78));
    },
    rot: calm ? 0 : ramp(0, 0.4, ease.out),
    color: 'primary',
    color2: 'core',
    glow: 1,
    alpha: flat ? 1 : keys([0, 0.94], [0.24, 1], [0.82, 0.12], [1, 0]),
    p: { radius: 0.92, spikes: 10, sharp: 2.05, inner: 0.36, jitter: 0.24 },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'release',
      when: 'stop',
      at: 0.03,
      dur: 0.22,
      size: orbR * (2.25 + 0.45 * palm),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.22, 0.95], [0.88, 0.08], [1, 0]),
      p: { power: 1.5 },
    });
  }

  // Expanding release shockwave ring, starting cleanly outside the starburst peak and vanishing before 0.34 s.
  const shockStart = Math.min(0.45, (orbR * 1.15) / releaseRingQuad);
  const shockEnd = Math.min(0.86, Math.max(gatherR * 0.98, orbR * 2.2) / releaseRingQuad);
  if (flat) {
    fx.shape(solidRing, {
      name: 'rings',
      when: 'stop',
      at: 0.08,
      dur: 0.25,
      facing: ringFacing,
      size: releaseRingQuad,
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(shockStart, shockEnd, ease.outCubic),
        width: keys([0, 0.095 * chunk], [0.28, 0.085 * chunk], [0.88, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'rings',
      when: 'stop',
      at: 0.08,
      dur: 0.25,
      facing: ringFacing,
      size: releaseRingQuad,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.88], [0.22, 1], [0.82, 0], [1, 0]),
      p: {
        radius: ramp(shockStart, shockEnd, ease.outCubic),
        width: ramp(0.11, 0.025, ease.out),
        bloom: 0.95,
      },
    });
  }

  // Outward release sparks and radiant flares, finishing cleanly before RELEASE (0.55 s).
  const speedScale = Math.sqrt(gatherR / 1.55);
  fx.sprites({
    name: 'release',
    when: 'stop',
    at: 0.05,
    sprite: 'spark',
    count: fx.p.releaseBurst * k,
    emit: 0.04,
    life: [0.2, 0.34],
    from: { shape: 'ring', r: orbR * 0.6 },
    speed: [3.4 * speedScale, 6.4 * speedScale],
    drag: 5.4,
    rot: 'velocity',
    size: [0.055, 0.09],
    aspect: [2.6, 4.4],
    sizeOver: fall(0.28),
    alphaOver: pix ? undefined : fall(0.4),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * gatherR * 1.65 * ease.out(p.u),
  });
  fx.sprites({
    name: 'release',
    when: 'stop',
    at: 0.06,
    sprite: 'flare',
    count: fx.p.releaseBurst * 0.45 * k,
    emit: 0.05,
    life: [0.18, 0.3],
    from: { shape: 'disc', r: orbR * 0.95 },
    speed: [1.1 * speedScale, 2.5 * speedScale],
    drag: 4.5,
    spin: calm ? 0 : [-4, 4],
    size: [0.1, 0.17],
    sizeOver: bump(0.28),
    alphaOver: pix ? undefined : fade(0.1, 0.4),
    color: ['core', 'primary', 'accent'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * orbR * 2.6 * ease.out(p.u),
  });

  fx.light({
    name: 'light',
    when: 'stop',
    at: 0.04,
    dur: 0.32,
    color: 'accent',
    intensity: keys([0, 0.8], [0.18, 2.6 * (0.7 + 0.3 * palm)], [1, 0]),
    radius: (orbR + gatherR) * (1.8 + 0.5 * palm),
  });

  // ---- Audio and camera feel
  fx.sound('rise', { volume: 0.5 });
  fx.sound('charge', { loop: true, volume: 0.78 });
  fx.sound('zap', { when: 'stop', at: 0.05, volume: 0.85 });
  fx.sound('whoosh', { when: 'stop', at: 0.06, volume: 0.55 });
  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.04, zoom: -0.015 });
    fx.feel({ when: 'stop', at: 0.05, shake: 0.14, zoom: 0.035, hitstop: 35 });
  }
}

export default defineEffect({
  id: 'buff.charge-attack-gather',
  title: 'Charge Attack Gather',
  category: 'buff',
  kind: 'glow',
  source: 'charge-attack-gather/charge-palm-motes-inward',
  use: 'A fighter or caster holds a charge attack: luminous motes and streaks draw inward into a growing pulsing palm orb that snaps into a release flash when stopped.',
  find: {
    en: ['charge attack', 'charge gather', 'power up', 'energy orb', 'palm charge', 'charge hold', 'gather energy', 'absorb', 'focus charge'],
    zh: ['蓄力', '蓄力攻击', '聚气', '蓄能', '能量球', '掌心聚能', '吸收能量'],
  },
  events: ['charge.gather', 'absorb', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.22,
  extent: 2.2,
  // At max params (gatherRadius 2.8, orbSize 1.15, palmGlow 2, releaseBurst 36), the release shock ring and crown reach ~3.7 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    orbSize: { default: 0.55, min: 0.3, max: 1.15, about: 'Radius of the pulsing charge orb at the centre, in units.' },
    gatherRadius: { default: 1.55, min: 0.85, max: 2.8, about: 'Outer radius in units where inward motes, streaks and contracting rings begin.' },
    moteCount: { default: 24, min: 4, max: 48, about: 'Luminous motes streaming inward into the orb per second.' },
    pullStrength: { default: 1.2, min: 0.4, max: 2.4, about: 'Inward pull curve and swirl force drawing energy toward the orb: 0.4 is gentle, 2.4 a fierce vortex.' },
    palmGlow: { default: 1, min: 0.35, max: 2, about: 'Reach and brightness of the glowing palm aura and converging intake arcs around the orb.' },
    pulseRate: { default: 2, min: 1, max: 4, about: 'Heartbeat pulses and contracting gather rings per 2 s cycle; rounded to a whole number.' },
    spin: { default: 1, min: -3, max: 3, about: 'Whole turns the orb plasma and orbital arcs make per 2 s cycle; 0 holds steady, negative turns the other way.' },
    streaks: { default: 18, min: 0, max: 36, about: 'Fast inward energy streaks darting into the orb per second; 0 for none.' },
    releaseBurst: { default: 16, min: 0, max: 36, about: 'Radiant sparks and flares snapped outward on stop; 0 for none.' },
  },
  variants: {
    overcharge: {
      about: 'A volatile crimson-gold surge with rapid pulses, fierce vortex pull and an explosive release burst.',
      colors: ['#ff3b2f', '#ff9d00', '#fff4b8'],
      params: { orbSize: 0.82, gatherRadius: 2.1, moteCount: 40, pullStrength: 2.1, pulseRate: 4, spin: 2, streaks: 30, releaseBurst: 32 },
      shake: 1.8,
      pitch: 1.18,
    },
    voidSiphon: {
      about: 'A dark violet siphon pulling light inward in reverse spin with accelerated contracting rings.',
      colors: ['#9b4dff', '#32106e', '#e9c8ff'],
      glow: 0.65,
      pitch: 0.78,
      params: { orbSize: 0.72, gatherRadius: 2.0, moteCount: 34, pullStrength: 2.0, palmGlow: 1.35, spin: -2, streaks: 24 },
      parts: { rings: { speed: 1.35 } },
    },
    focused: {
      about: 'A compact, calm cyan focus with slow drift, tight gather radius and no stray streaks.',
      colors: ['#38e8ff', '#0077cc', '#ffffff'],
      speed: 0.8,
      shake: 0.5,
      params: { orbSize: 0.42, gatherRadius: 1.05, moteCount: 14, pullStrength: 0.65, palmGlow: 0.65, pulseRate: 1, spin: 0, streaks: 0, releaseBurst: 10 },
    },
    solar: {
      about: 'A radiant golden sun-orb with a broad blazing palm corona, rich motes and a bright release snap.',
      colors: ['#ffbf24', '#ff5e14', '#fff8d6'],
      glow: 1.3,
      volume: 1.2,
      params: { orbSize: 0.9, gatherRadius: 2.2, palmGlow: 1.85, moteCount: 32, pulseRate: 2, releaseBurst: 26 },
    },
    arcane: {
      about: 'A crisp emerald-cyan rune charge with counter-spinning focus arcs and diamond motes.',
      colors: ['#28f0a8', '#0e7a8a', '#c9ffeb'],
      params: { orbSize: 0.62, gatherRadius: 1.75, spin: -3, pulseRate: 3, palmGlow: 1.45, streaks: 22 },
      parts: { motes: { sprite: 'diamond' } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
