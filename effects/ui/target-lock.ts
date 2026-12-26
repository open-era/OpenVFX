import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { targetArcs, targetDiamond, targetTicks } from '../../shapes/target-lock.ts';

type Param = 'radius' | 'arcs' | 'arcSpan' | 'thickness' | 'spin' | 'diamond' | 'snap' | 'openSpread';

/** Holding period: 2 s gives three exact 0.667 s diamond pulses and a whole number of stepped frames (30 toon, 24 pixel). */
const PERIOD = 2;
/** Closing lock-in duration in seconds: wide ring snaps tightly onto the target at 0.25 s. */
const LOCK_AT = 0.25;
/** Release duration in seconds after stop(): reticle springs open and vanishes cleanly. */
const RELEASE = 0.36;
/** Base reticle radius inside the standing quad (leaves clean room for outer ticks, rail and neon glow). */
const BASE_R = 0.66;

/**
 * Shared builder for normal and reduced-motion (`calm`) plays.
 * Calm mode removes rapid closing spin, standing rotation, starburst spikes and camera kick while keeping
 * the closing lock-on arcs, pulsing centre diamond, lock confirmation ring, release spring-open and sounds.
 */
function targetLock(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.radius;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const arcs = Math.round(fx.p.arcs);
  const spin = calm ? 0 : Math.round(fx.p.spin);
  const solid = fx.look.solid > 0 ? 1 : 0;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const chunkRoot = Math.sqrt(chunk);

  const standQuad = R / BASE_R;
  const arcW = 0.095 * fx.p.thickness * (solid > 0 ? Math.min(1.4, chunkRoot) : 1);
  const tickW = 0.054 * fx.p.thickness * (solid > 0 ? Math.min(1.45, chunkRoot) : 1);
  const spread = fx.p.openSpread;
  const snapStr = fx.p.snap;

  // Seamless angle handoff at LOCK_AT: intro sweeps inward by ~0.35 sector (or 0 in calm) and arrives at turn = 0
  // with the exact angular speed of the standing loop, so the switch at 0.25 s has zero visual jump.
  const loopRate = (spin / arcs) * (LOCK_AT / PERIOD);
  const introSweep = calm ? 0 : (spin < 0 ? 1 : -1) * (0.42 / arcs);
  const introTurn = (u: number): number => loopRate * (u - 1) + introSweep * (1 - u) * (1 - u);
  // Wide ring closes sharply in 0.25 s with a slight aggressive inward bite (0.93) right before snapping to 1.0.
  const closeScale = (u: number): number => {
    if (u < 0.82) return spread - (spread - 0.93) * ease.outCubic(u / 0.82);
    return 0.93 + 0.07 * ease.out((u - 0.82) / 0.18);
  };
  const introSnap = keys([0, 0.1], [0.76, 0.2], [0.95, 1], [1, 0.85]);

  // On stop(), the reticle springs open smoothly while cleanly retracting (flat themes) or fading (soft themes).
  // Once closeLife reaches 0 at e = 0.82, the invisible quad collapses to 0 so no-pop-at-end sees zero quad area at release end.
  const springOpen = (e: number): number => (
    e < 0.84 ? 1 + 0.42 * ease.outCubic(e / 0.84) : 1.42 * (1 - (e - 0.84) / 0.16)
  );
  const closeLife = keys([0, 1], [0.1, 1], [solid > 0 ? 0.76 : 0.82, 0], [1, 0]);
  const closeTurn = (e: number): number => (calm ? 1 : 1 + 0.35 * ease.out(e));

  // Three beats per 2 s period = one crisp pulse every 0.667 s.
  const beat = pulse(3);
  const beatPulse = (u: number): number => {
    const b = beat(u);
    return b * b;
  };

  // ---- 1. Opening lock-in (0 .. 0.25 s): wide ring closes onto the target while rotating.
  fx.shape(targetArcs, {
    name: 'arcs', loop: false, dur: LOCK_AT,
    size: (u) => standQuad * closeScale(u),
    color: 'bad', color2: 'core', color3: 'secondary', glow: 0.85,
    alpha: solid > 0 ? 1 : keys([0, 0.5], [0.16, 1], [1, 1]),
    p: {
      radius: BASE_R, width: arcW, arcs, span: fx.p.arcSpan,
      turn: introTurn, spin: 0, snap: introSnap, life: 1, solid,
    },
    close: { size: springOpen, p: { life: closeLife } },
  });
  fx.shape(targetTicks, {
    name: 'ticks', loop: false, dur: LOCK_AT,
    size: (u) => standQuad * (closeScale(u) * 1.03),
    color: 'secondary', color2: 'core', color3: 'bad', glow: 0.8,
    alpha: solid > 0 ? 1 : keys([0, 0.45], [0.18, 1], [1, 1]),
    p: {
      radius: BASE_R, width: tickW, arcs,
      turn: introTurn, spin: 0, pulse: introSnap, life: 1, solid,
    },
    close: { size: springOpen, p: { life: closeLife } },
  });

  // ---- 2. Lock-on snap at LOCK_AT (0.25 s): signal, small flash, crisp confirmation ring and lock micro-sparks.
  fx.signal('locked', LOCK_AT);
  const flashScale = 0.68 + 0.32 * snapStr;
  if (soft) {
    fx.shape(glow, {
      name: 'flash', loop: false, at: LOCK_AT - 0.01, dur: 0.18,
      size: R * 0.95 * flashScale, color: 'accent', color2: 'core', glow: 1,
      alpha: calm ? keys([0, 0], [0.22, 0.55 * Math.min(snapStr, 1.3)], [1, 0]) : keys([0, 0.9 * Math.min(snapStr, 1.3)], [0.25, 0.55 * Math.min(snapStr, 1.3)], [1, 0]),
      p: { power: 1.8 },
    });
  }
  if (!calm) {
    fx.shape(burst, {
      name: 'flash', loop: false, at: LOCK_AT, dur: solid > 0 ? 0.14 : 0.16,
      size: solid > 0
        ? keys([0, R * 0.55 * flashScale], [0.28, R * 1.1 * flashScale], [0.72, R * 0.65 * flashScale], [1, 0])
        : ramp(R * 0.45 * flashScale, R * 1.15 * flashScale, ease.outExpo),
      rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: 0.95,
      alpha: solid > 0 ? keys([0, 1], [0.76, 1], [0.94, 0], [1, 0]) : fall(0.3),
      p: { spikes: arcs * 2, sharp: 2.3, inner: ramp(0.32, 0.08), jitter: 0.18 },
    });
  }
  const snapRingQuad = R * (1.28 + 0.24 * snapStr);
  if (solid > 0) {
    fx.shape(solidRing, {
      name: 'flash', loop: false, at: LOCK_AT, dur: 0.13, size: snapRingQuad,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.45, 0.84, ease.outCubic), width: keys([0, 0.13 * chunkRoot], [0.65, 0.055 * chunkRoot], [0.9, 0], [1, 0]) },
    });
  } else {
    fx.shape(ring, {
      name: 'flash', loop: false, at: LOCK_AT, dur: 0.24, size: snapRingQuad,
      color: 'accent', color2: 'core', glow: 0.95, alpha: fall(0.2, ease.out),
      p: { radius: ramp(0.42, 0.84, ease.outCubic), width: ramp(0.11, 0.02, ease.out), bloom: 0.9 },
    });
  }
  // Crisp micro lock-sparks snapping radially off the rim at LOCK_AT (no gravity: pure HUD/energy lock pings).
  fx.sprites({
    name: 'sparks', loop: false, at: LOCK_AT, sprite: 'spark',
    count: Math.max(4, Math.round((calm ? 5 : 10) * snapStr)) * k,
    emit: 0.02, life: [0.16, 0.28],
    from: { shape: 'ring', r: R * 0.96 },
    speed: calm ? [1.2 * flashScale, 2.2 * flashScale] : [2.4 * flashScale, 4.4 * flashScale],
    drag: 5.5,
    size: [0.055 / Math.sqrt(chunkRoot), 0.09 / Math.sqrt(chunkRoot)],
    aspect: [2.2, 3.6],
    sizeOver: solid > 0 ? keys([0, 0.9], [0.65, 0.7], [1, 0]) : fall(0.3),
    alphaOver: solid > 0 ? fade(0.05, 0) : fall(0.4),
    color: ['core', 'accent', 'bad'], glow: 1,
  });

  // ---- 3. Standing lock hold (at: LOCK_AT, repeating every 2 s): slowly rotating arcs + outer ticks + 0.66 s pulsing diamond.
  fx.shape(targetArcs, {
    name: 'arcs', at: LOCK_AT, size: standQuad,
    color: 'bad', color2: 'core', color3: 'secondary', glow: 0.85,
    p: {
      radius: BASE_R, width: arcW, arcs, span: fx.p.arcSpan,
      turn: 1, spin, snap: (u) => 0.12 + 0.25 * beatPulse(u), life: 1, solid,
    },
    close: { size: springOpen, p: { life: closeLife, turn: closeTurn } },
  });
  fx.shape(targetTicks, {
    name: 'ticks', at: LOCK_AT, size: standQuad,
    color: 'secondary', color2: 'core', color3: 'bad', glow: 0.8,
    p: {
      radius: BASE_R, width: tickW, arcs,
      turn: 1, spin, pulse: beatPulse, life: 1, solid,
    },
    close: { size: springOpen, p: { life: closeLife, turn: closeTurn } },
  });

  // Small centre target diamond: snaps in right at LOCK_AT and pulses cleanly every 0.667 s.
  const diaQuad = Math.max(0.46, R * 0.56) * fx.p.diamond;
  const diaClose = { size: keys([0, 1], [0.14, 1.22], [0.56, 0], [1, 0]) };
  fx.shape(targetDiamond, {
    name: 'diamond', at: LOCK_AT, size: diaQuad,
    color: 'accent', color2: 'core', color3: 'bad', glow: 0.95,
    p: {
      size: 0.46,
      width: 0.108 * (solid > 0 ? Math.min(1.45, chunkRoot) : 1),
      pulse: beatPulse,
      solid,
    },
    close: diaClose,
  });

  // ---- 4. Release burst on stop(): brief outward telemetry sparks as the reticle springs open.
  fx.sprites({
    name: 'sparks', when: 'stop', sprite: 'spark',
    count: Math.max(3, Math.round((calm ? 4 : 8) * snapStr)) * k,
    emit: 0.02, life: [0.14, 0.24],
    from: { shape: 'ring', r: R * 1.05 },
    speed: calm ? [1.2, 2.2] : [2.2, 3.8],
    drag: 5,
    size: [0.05 / Math.sqrt(chunkRoot), 0.08 / Math.sqrt(chunkRoot)],
    aspect: [2.0, 3.2],
    sizeOver: solid > 0 ? keys([0, 0.9], [0.68, 0.65], [1, 0]) : fall(0.3),
    alphaOver: solid > 0 ? fade(0.05, 0) : fall(0.35),
    color: ['core', 'secondary', 'bad'], glow: 1,
  });

  // ---- 5. Dynamic light, subtle lock-snap camera kick and sounds.
  fx.light({
    name: 'light', color: 'bad',
    intensity: (u) => 0.45 + 0.4 * beatPulse(u),
    radius: R * 2.8 + 0.8,
    close: { alpha: keys([0, 1], [0.75, 0], [1, 0]) },
  });
  fx.light({
    name: 'light', loop: false, at: LOCK_AT, dur: 0.2, color: 'accent',
    intensity: ramp(1.3 * snapStr, 0, ease.out),
    radius: R * 3.0 + 1.0,
  });
  if (!calm) {
    fx.feel({ at: LOCK_AT, shake: 0.04, zoom: 0.015 });
  }
  fx.sound('sweep', { pitch: 1.35, volume: 0.45 });
  fx.sound('pop', { at: LOCK_AT, pitch: 1.45, volume: 0.82 });
  fx.sound('sparkle', { at: LOCK_AT + 0.02, pitch: 1.25, volume: 0.38 });
  fx.sound('whoosh', { when: 'stop', pitch: 1.4, volume: 0.45 });
}

export default defineEffect({
  id: 'ui.target-lock',
  title: 'Target lock',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'A weapon locks onto an enemy: rotating arcs close in tightly from a wide ring with a snap flash, hold with a pulsing centre diamond, and spring open when stopped. Place on the target.',
  find: {
    en: ['target lock', 'missile target lock reticle', 'missile target lock', 'target lock reticle', 'lock on', 'reticle', 'crosshair', 'homing lock', 'aim lock', 'targeting', 'enemy lock'],
    zh: ['锁定', '目标锁定', '准星', '瞄准锁定', '导弹锁定'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: LOCK_AT,
  // Wide closing ring starts at radius * openSpread / BASE_R; drawn outer ticks sit inside 2.15 units at defaults.
  extent: 2.15,
  // At radius 1.6 and openSpread 2.0, the closing quad half-size is 1.6 * 2.0 / 0.66 * 1.03 = 4.99 units.
  extentMax: 5,
  params: {
    radius: { default: 1.05, min: 0.5, max: 1.6, about: 'Radius of the locked reticle in units; 1.05 frames a standard enemy tightly.' },
    arcs: { default: 3, min: 3, max: 6, about: 'Number of closing locking arcs around the target; rounded to a whole number.' },
    arcSpan: { default: 0.56, min: 0.3, max: 0.78, about: 'Share of each sector filled by its locking arc: 0.3 leaves sharp thin jaws, 0.78 nearly closes the ring.' },
    thickness: { default: 1, min: 0.55, max: 1.8, about: 'Thickness of the locking arcs and tactical crosshair ticks.' },
    spin: {
      default: 1, min: -2, max: 2,
      about: 'Whole sectors the reticle rotates per 2 s hold; negative turns the other way, 0 holds it still. Rounded to a whole number.',
    },
    diamond: { default: 1, min: 0.45, max: 1.8, about: 'Size of the pulsing target diamond at the centre.' },
    snap: { default: 1, min: 0.35, max: 1.8, about: 'Strength and reach of the initial lock-on flash, confirmation ring and lock sparks.' },
    openSpread: { default: 1.65, min: 1.25, max: 2, about: 'How wide the reticle starts before closing onto the target, as a multiple of radius.' },
  },
  variants: {
    missile: {
      about: 'Heavy homing missile lock: four crimson jaws snapping in from wide range with a bold pulsing diamond and bright flash.',
      colors: ['#ff2638', '#ff8c1a', '#fff066'],
      params: { arcs: 4, radius: 1.15, openSpread: 2, thickness: 1.35, diamond: 1.35, snap: 1.5 },
    },
    sniper: {
      about: 'Precision optical lock: tight amber-gold reticle with four fine arcs, steady hold and no outer ticks.',
      colors: ['#ffb82e', '#cc5800', '#e6ffff'],
      params: { radius: 0.72, arcs: 4, arcSpan: 0.38, thickness: 0.65, spin: 0, diamond: 0.75 },
      parts: { ticks: { off: true } },
    },
    cyber: {
      about: 'High-tech holographic lock: fast-spinning cyan-magenta hexagonal reticle with tight arcs and brisk speed.',
      colors: ['#00e5ff', '#7b2cff', '#ff2d95'],
      speed: 1.25,
      params: { arcs: 6, arcSpan: 0.48, spin: 2, diamond: 1.25, openSpread: 1.5 },
    },
    heavy: {
      about: 'Artillery siege lock: wide slow-turning three-jaw ring with thick armour arcs and strong lock-on punch.',
      colors: ['#ff5e1a', '#8c1b00', '#ffd84a'],
      speed: 0.75,
      params: { radius: 1.45, arcs: 3, arcSpan: 0.72, thickness: 1.65, spin: -1, snap: 1.4 },
    },
    stealth: {
      about: 'Quiet tactical mark: compact emerald scanner with minimal lock flash and no sparks.',
      colors: ['#2ee67a', '#0c7048', '#b8ffd6'],
      params: { radius: 0.68, arcs: 3, arcSpan: 0.42, thickness: 0.75, openSpread: 1.35, snap: 0.4 },
      parts: { sparks: { off: true } },
    },
  },
  build(fx) {
    targetLock(fx, false);
  },
  reduced(fx) {
    targetLock(fx, true);
  },
});
