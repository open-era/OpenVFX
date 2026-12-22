import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { burst, glow } from '../../shapes/basic.ts';

type Params = 'length' | 'width' | 'minSpeed' | 'edge' | 'sparks' | 'tipGlow' | 'wake' | 'swingReach';

// 1.0 s period is a whole number of steps in both toon (15 fps = 15 steps) and pixel (12 fps = 12 steps).
const DURATION = 1;
const RELEASE = 0.35;
// Phase shift so the brief weapon pause falls around t = 0.55 s while t = 0, t = 0.70 s and stop() are mid-swing.
const PHASE_SHIFT = 0.45;
// Natural chest-to-overhead height above the floor (y = 0) for the built-in preview flourish.
const FLOURISH_Y = 1.45;

/**
 * Both versions share one builder; `calm` is the reduced-motion version with a gentler flourish,
 * softer tip glint, and fewer sparks while keeping the same speed-gated blade swoosh and sounds.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const length = fx.p.length;
  const width = fx.p.width;
  const minSpeed = fx.p.minSpeed;
  const edgeShare = fx.p.edge;
  const sparkAmt = fx.p.sparks;
  const tipGlow = fx.p.tipGlow;
  const wakeAmt = fx.p.wake;
  const reach = fx.p.swingReach * (calm ? 0.72 : 1);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // Subtle per-play stance tilt and chirality so different seeds read as distinct swings while staying in bounds.
  const tilt = 0.22 + fx.rand.range(-0.18, 0.18);
  const flip = fx.rand.sign();
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const rx = reach;
  const ry = reach * 0.72;

  /**
   * Smooth 1.0 s periodic sword-combo flourish above the floor (centred at y = FLOURISH_Y): whips rapidly
   * through two wide sweeping arcs (up to ~16 u/s), then briefly pauses around t = 0.55 s so the swoosh vanishes.
   */
  const omega = TAU / DURATION;
  const flourishPos = (age: number): Vec3 => {
    const theta = (age + PHASE_SHIFT) * omega;
    // Asymmetric smooth speed warp: slow pause (0.24x) at theta = 0 (t = 0.55 s), fast (1.25..1.45x) across the arcs.
    const phi = theta - 0.46 * Math.sin(theta) - 0.15 * Math.sin(2 * theta);
    const lx = rx * Math.cos(phi) * flip;
    const ly = ry * Math.sin(2 * phi) * 0.72;
    const lz = reach * 0.68 * Math.sin(phi) * flip;
    return [lx * cosT - ly * sinT, FLOURISH_Y + lx * sinT + ly * cosT, lz];
  };

  /** Analytic tip speed in effect units per second along the built-in flourish. */
  const flourishSpeed = (age: number): number => {
    const theta = (age + PHASE_SHIFT) * omega;
    const phi = theta - 0.46 * Math.sin(theta) - 0.15 * Math.sin(2 * theta);
    const dphiDt = omega * (1 - 0.46 * Math.cos(theta) - 0.3 * Math.cos(2 * theta));
    const dx = -rx * Math.sin(phi) * dphiDt;
    const dy = 2 * ry * 0.72 * Math.cos(2 * phi) * dphiDt;
    return Math.hypot(dx, dy);
  };

  // Built-in weapon flourish for previews and standalone plays; a game driving the tip via `follow` or `moveTo`
  // sets `handle.set('follow', 1)` and passes live speed with `handle.set('speed', unitsPerSec)`.
  fx.motion((age) => (fx.input('follow', 0) > 0.5 ? [0, 0] : flourishPos(age)));

  /** Smooth 0..1 visibility gate from tip speed against `minSpeed`: 0 at or below `minSpeed`, 1 at peak whip. */
  const speedGateAt = (u: number): number => {
    const age = u * DURATION;
    const spd = fx.input('speed', flourishSpeed(age));
    const rampSpan = Math.max(2.0, minSpeed * 0.55);
    return ease.smooth(clamp01((spd - minSpeed) / rampSpan));
  };

  // Clean release curves: flat themes shrink to 0 at full alpha (no ghosts/checkerboards), then drop alpha to 0
  // immediately after width reaches 0 so trailLayer emits zero vertices before the final frame.
  const closeSize = pixel
    ? keys([0, 1], [0.22, 0.5], [0.3, 0], [1, 0])
    : flat
      ? keys([0, 1], [0.42, 0], [1, 0])
      : keys([0, 1], [0.68, 0], [1, 0]);
  const closeAlpha = pixel
    ? keys([0, 1], [0.3, 1], [0.32, 0], [1, 0])
    : flat
      ? keys([0, 1], [0.42, 1], [0.45, 0], [1, 0])
      : keys([0, 1], [0.66, 0], [1, 0]);
  const trailClose = { size: closeSize, alpha: closeAlpha };

  // ---- 1. Trailing energy wake: longer, deeper-toned smear behind the sharp main blade swoosh.
  if (wakeAmt > 0.01) {
    fx.trail({
      name: 'wake',
      dur: DURATION,
      length: length * (1.28 + 0.22 * wakeAmt),
      width: (u) => {
        const g = speedGateAt(u);
        if (g <= 0.005) return 0;
        const mult = flat ? 0.82 + 0.16 * wakeAmt : 1.08 + 0.32 * wakeAmt;
        return width * mult * (0.35 + 0.65 * g);
      },
      color: ['secondary', 'secondary', 'primary'],
      alpha: (u) => {
        const g = speedGateAt(u);
        if (g <= 0.005) return 0;
        const base = soft ? Math.min(0.56, 0.28 * wakeAmt + 0.14) : 1;
        return flat ? (g > 0.2 ? 1 : 0) : base * g;
      },
      glow: soft ? 0.45 : 0.05,
      segments: 26,
      close: trailClose,
    });
  }

  // ---- 2. Main weapon blade ribbon: bright and sharp at the head, thinning and cooling toward the tail.
  fx.trail({
    name: 'blade',
    dur: DURATION,
    length,
    width: (u) => {
      const g = speedGateAt(u);
      return g <= 0.005 ? 0 : width * (0.3 + 0.7 * g);
    },
    color: flat ? ['secondary', 'primary', 'core'] : ['secondary', 'primary', 'primary'],
    alpha: (u) => {
      const g = speedGateAt(u);
      return g <= 0.005 ? 0 : flat ? (g > 0.12 ? 1 : 0) : 0.94 * g;
    },
    glow: soft ? 0.85 : 0.14,
    segments: 26,
    close: trailClose,
  });

  // ---- 3. Razor-hot cutting edge: narrower, blazing core streak riding sharp along the weapon tip path.
  fx.trail({
    name: 'edge',
    dur: DURATION,
    length: length * 0.88,
    width: (u) => {
      const g = speedGateAt(u);
      if (g <= 0.005) return 0;
      const mult = flat ? edgeShare * 0.72 : edgeShare;
      return width * mult * (0.28 + 0.72 * g);
    },
    color: ['primary', 'core', 'core'],
    alpha: (u) => {
      const g = speedGateAt(u);
      return g <= 0.005 ? 0 : flat ? (g > 0.15 ? 1 : 0) : g;
    },
    glow: soft ? 1 : 0.22,
    segments: 26,
    close: trailClose,
  });

  // ---- 4. Sharp weapon-tip glint riding right on the moving tip (0, 0), lighting up only during fast motion.
  // Extinguishes immediately on stop() so it never detaches ahead of the stopped trail head during the release.
  if (tipGlow > 0.01) {
    const tipClose = {
      size: keys([0, 1], [0.06, 0], [1, 0]),
      alpha: flat ? keys([0, 1], [0.06, 1], [0.08, 0], [1, 0]) : keys([0, 1], [0.08, 0], [1, 0]),
    };
    const tipBase = (0.14 + width * 0.25) * tipGlow * (calm ? 0.7 : 1);
    if (soft) {
      fx.shape(glow, {
        name: 'tip',
        dur: DURATION,
        size: (u) => tipBase * 1.15 * speedGateAt(u),
        color: 'primary',
        color2: 'core',
        alpha: (u) => 0.58 * speedGateAt(u),
        glow: 1,
        p: { power: 2.3 },
        close: tipClose,
      });
    }
    fx.shape(burst, {
      name: 'tip',
      dur: DURATION,
      size: (u) => {
        const g = speedGateAt(u);
        return flat && g < 0.18 ? 0 : tipBase * (pixel ? 1.08 : 1) * g;
      },
      rot: (u) => u * TAU * 0.5 + tilt,
      color: 'primary',
      color2: 'core',
      alpha: (u) => (flat ? (speedGateAt(u) > 0.18 ? 1 : 0) : 0.96 * speedGateAt(u)),
      glow: soft ? 1 : 0.2,
      p: { spikes: 4, sharp: 2.6, inner: 0.12, jitter: 0.08 },
      close: tipClose,
    });
  }

  // ---- 5. Hot sparks shed into world space off the fastest sweeping arcs, falling under real gravity.
  if (sparkAmt >= 1) {
    const peakSpd = Math.max(flourishSpeed(0.15), flourishSpeed(0.9));
    const fastFactor = clamp01((peakSpd - minSpeed) / Math.max(2, peakSpd - 0.5));
    const totalSparks = Math.max(2, Math.round(sparkAmt * (0.3 + 0.7 * fastFactor) * (calm ? 0.55 : 1) * n));
    const sparkClose = { size: keys([0, 1], [0.3, 0], [1, 0]), alpha: closeAlpha };
    // Emit during the two high-speed arcs (skipping the ~0.55 s pause); max life 0.25 divides period 1.0 cleanly.
    const windows: Array<{ at: number; emit: number; share: number }> = [
      { at: 0.02, emit: 0.36, share: 0.55 },
      { at: 0.68, emit: 0.28, share: 0.45 },
    ];
    for (const win of windows) {
      fx.sprites({
        name: 'sparks',
        at: win.at,
        dur: DURATION,
        sprite: 'spark',
        count: Math.max(1, Math.round(totalSparks * win.share)),
        emit: win.emit,
        life: [0.16, 0.25],
        from: { shape: 'disc', r: Math.max(0.05, width * 0.24) },
        speed: calm ? [0.9, 2.2] : [1.8, 4.4],
        gravity: 9.5,
        drag: 3.1,
        size: [0.052, 0.086],
        aspect: [2.2, 3.8],
        sizeOver: keys([0, 0.75], [0.18, 1], [0.76, 0.58], [1, 0]),
        alphaOver: fade(0.04, 0.3),
        color: ['core', 'primary', 'secondary'],
        glow: 1,
        world: true,
        depthOffset: (p) => (p.r[3] - 0.5) * 0.6 * p.u,
        close: sparkClose,
      });
    }
  }

  // ---- 6. Dynamic tip light and weapon whoosh sounds timed to the fast strikes.
  fx.light({
    name: 'light',
    dur: DURATION,
    color: 'primary',
    radius: 1.8 + width * 1.4,
    intensity: (u) => (calm ? 0.9 : 1.6) * speedGateAt(u),
    close: { alpha: closeAlpha },
  });

  fx.sound('whoosh', { at: 0.06, volume: 0.55, pitch: 1.15 });
  fx.sound('slash', { at: 0.7, volume: 0.5, pitch: 1.0 });
}

export default defineEffect({
  id: 'trail.weapon',
  title: 'Weapon trail',
  category: 'trail',
  kind: 'trail',
  objects: [],
  use: 'A sharp swoosh that follows a weapon tip as the game moves it, appearing only during fast swings and vanishing when the weapon stops. Attach with follow and drive live speed via handle.set("follow", 1) and handle.set("speed", unitsPerSec).',
  find: {
    en: ['weapon trail', 'sword trail', 'blade trail', 'weapon swoosh', 'melee trail', 'blade ribbon', 'swing trail', 'katana trail'],
    zh: ['武器拖尾', '刀光拖尾', '剑气拖尾', '挥砍轨迹', '剑痕'],
  },
  events: [],
  timing: 'reactive',
  duration: DURATION,
  release: RELEASE,
  attack: 0.04,
  extent: 2.3,
  center: [0, FLOURISH_Y],
  extentMax: 3.3,
  elemental: true,
  params: {
    length: { default: 0.12, min: 0.04, max: 0.24, about: 'Seconds of the weapon tip path kept in the trailing swoosh.' },
    width: { default: 0.44, min: 0.14, max: 0.85, about: 'Maximum width of the blade swoosh at peak swing speed, in units.' },
    minSpeed: { default: 3.5, min: 0.5, max: 9.5, about: 'Minimum tip speed in units per second before the trail appears; slower motion stays invisible.' },
    edge: { default: 0.36, min: 0.15, max: 0.7, about: 'Share of the swoosh width filled by the brighter, sharper hot cutting edge.' },
    sparks: { default: 15, min: 0, max: 28, about: 'Hot sparks shed off the fastest parts of the swing; 0 for none.' },
    tipGlow: { default: 1, min: 0, max: 2, about: 'Size of the sharp glint riding on the moving weapon tip; 0 for none.' },
    wake: { default: 0.65, min: 0, max: 1.4, about: 'Strength and width of the deeper trailing energy wake behind the main blade ribbon; 0 for none.' },
    swingReach: { default: 1.65, min: 0.9, max: 2.4, about: 'Radius of the built-in preview weapon flourish in units when not driven by follow.' },
  },
  variants: {
    katana: {
      about: 'A razor-sharp steel-cyan draw: wide sweeping arc, crisp cutting edge, bright tip glint and sparks with no trailing wake.',
      colors: ['#1ab2ff', '#143eb0', '#eefcff'],
      params: { length: 0.15, width: 0.36, minSpeed: 4.2, edge: 0.52, sparks: 24, tipGlow: 1.45, wake: 0, swingReach: 2.05 },
      parts: { wake: { off: true } },
      pitch: 1.35,
    },
    greatsword: {
      about: 'A heavy broadblade cleave: wide, long fiery orange-crimson ribbon with a thick trailing wake and heavy sparks.',
      colors: ['#ff6a2b', '#8f1310', '#ffe885'],
      speed: 0.82,
      params: { length: 0.2, width: 0.78, minSpeed: 2.2, wake: 1.3, sparks: 22, swingReach: 2.1 },
      pitch: 0.72,
    },
    dagger: {
      about: 'A quick venom-green flick: tight, high-speed blade arc with a dark emerald wake, lively sparks and no tip star.',
      colors: ['#1cd65a', '#0c632e', '#d6ff6b'],
      speed: 1.35,
      params: { length: 0.14, width: 0.34, minSpeed: 1.2, edge: 0.42, wake: 1.15, swingReach: 1.35, sparks: 16, tipGlow: 0 },
      parts: { tip: { off: true } },
      pitch: 1.45,
    },
    spectral: {
      about: 'A ghostly violet blade: long, smooth low-threshold ribbon glowing even through slow turns, with no sparks.',
      colors: ['#b57aff', '#42149e', '#f4dcff'],
      opacity: 0.88,
      params: { length: 0.22, width: 0.52, minSpeed: 0.8, wake: 1.2, sparks: 0 },
      parts: { sparks: { off: true } },
      pitch: 0.85,
    },
    holyBlade: {
      about: 'A radiant golden-white edge: broad incandescent core, oversized tip star and a bright shower of sparks.',
      colors: ['#ffd954', '#c97000', '#ffffff'],
      params: { length: 0.14, width: 0.56, edge: 0.65, tipGlow: 1.75, sparks: 24 },
      pitch: 1.15,
    },
    auroraStar: {
      about: 'A four-point star sweeps through twin arcs, trailing a broad smear of mint and violet light.',
      colors: ['#36efb6', '#7139d6', '#e1fcff'],
      speed: 0.8,
      params: { length: 0.22, width: 0.66, minSpeed: 0.7, edge: 0.15, sparks: 0, tipGlow: 2, wake: 1.4, swingReach: 1.85 },
      parts: { tip: { size: 1.35 }, wake: { size: 1.45 }, sparks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
