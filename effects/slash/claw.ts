import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';

type Param = 'claws' | 'length' | 'spacing' | 'width' | 'curve' | 'reach' | 'flecks' | 'hold';

/** Total effect length: crisp melee claw swipe covering staggered tears, 0.1 s hold, inward fade and flecks. */
const DURATION = 0.48;
/** Delay between consecutive parallel claw marks, matching the brief ("0.03 s apart"). */
const STAGGER = 0.03;
/** Sweep angle: diagonally down and forward across the +x side in front of the attacker (~-48 deg). */
const TILT = -0.84;
const DIR_X = Math.cos(TILT);
const DIR_Y = Math.sin(TILT);
/** Outward normal perpendicular to the diagonal sweep, pointing up-and-forward (+x, +y). */
const NORM_X = -DIR_Y;
const NORM_Y = DIR_X;

/**
 * Shared builder for normal and reduced-motion (`calm`) versions so both stay in sync.
 * In `calm`, the parallel claw tears appear together without fast staggering or camera punch, and flecks drift gently.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const count = Math.max(2, Math.round(fx.p.claws));
  const len = fx.p.length;
  const spacing = fx.p.spacing;
  const w = fx.p.width;
  const curve = fx.p.curve;
  const reach = fx.p.reach;
  const hold = fx.p.hold;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // Timing inside each claw's own layer duration: fast rip in, hold at full length, then close from both ends inward.
  const stagger = calm ? 0 : Math.min(STAGGER, 0.12 / Math.max(1, count - 1));
  const ripTime = calm ? 0.05 : 0.072;
  const maxSpan = DURATION - (count - 1) * stagger - 0.03;
  const effHold = Math.min(hold, Math.max(0.02, maxSpan - ripTime - 0.085));
  const closeTime = Math.min(0.145, Math.max(0.085, maxSpan - ripTime - effHold));
  const clawDur = ripTime + effHold + closeTime;
  const uRip = ripTime / clawDur;
  const uHoldEnd = (ripTime + effHold) / clawDur;

  // Sweep in (0.2 -> 1), hold full (0..1), then draw BOTH ends inward to the midpoint 0.5 ("fade from the ends inward").
  const headCurve = (u: number): number => {
    if (u < uRip) return 0.2 + 0.8 * ease.outCubic(clamp01(u / uRip));
    if (u <= uHoldEnd) return 1;
    return 1 - 0.5 * ease.in(clamp01((u - uHoldEnd) / (1 - uHoldEnd)));
  };
  const tailCurve = (u: number): number => {
    if (u <= uHoldEnd) return 0;
    return 0.5 * ease.in(clamp01((u - uHoldEnd) / (1 - uHoldEnd)));
  };
  // Width stays bold through the rip and hold, then pinches cleanly to 0 right as head and tail meet at 0.5.
  const widthEnv = (u: number): number => {
    if (u < uRip * 0.45) return 0.55 + 0.45 * (u / (uRip * 0.45));
    if (u <= uHoldEnd) return 1;
    return 1 - ease.in(clamp01((u - uHoldEnd) / (1 - uHoldEnd)));
  };
  // Sharp needle points at both ends (q = 0 and q = 1), widest right in the middle (q = 0.5).
  const sharpTaper = (q: number): number => Math.sin(Math.PI * q) ** 1.25;
  const innerTaper = (q: number): number => Math.sin(Math.PI * q) ** 1.45;

  const mid = (count - 1) * 0.5;
  const totalFlecks = Math.round(fx.p.flecks);
  const flecksPerClaw = totalFlecks > 0 ? Math.max(1, Math.round((totalFlecks / count) * n)) : 0;
  // Depth sweep of the rake: from the near side (+z) near the shoulder to the far side (-z) at the lower
  // tip, its middle bowing away from the viewer so the 3D hook keeps the planar curve's handedness.
  const zSweep = (clawLen: number, s: number): number =>
    clawLen * (0.16 - 0.32 * s - 0.13 * Math.sin(Math.PI * s));

  for (let i = 0; i < count; i += 1) {
    const rel = i - mid;
    // Slight natural paw profile: central claws are longest and boldest, outer claws slightly shorter and finer.
    const edgeFrac = mid > 0 ? Math.abs(rel) / mid : 0;
    const clawLen = len * (1 - 0.16 * edgeFrac * edgeFrac) * fx.rand.range(0.95, 1.05);
    const clawW = w * (1 - 0.13 * edgeFrac) * (0.85 + 0.15 * k);
    const perp = rel * spacing + fx.rand.range(-0.015, 0.015);
    const alongShift = fx.rand.range(-0.05, 0.05) - 0.08 * edgeFrac * len * 0.24;
    const clawCurve = curve * (0.92 + 0.16 * (1 - edgeFrac));
    const at = i * stagger;

    // Curved diagonal claw tear path: s = 0 upper start, s = 0.5 bowed forward toward +x, s = 1 lower sharp tip.
    // The talons also fan apart in depth as the paw extends toward the tip. The x/y projection is the original curve.
    const pointAt = (s: number): Vec3 => {
      const a = (s - 0.5) * clawLen + alongShift;
      const bow = clawCurve * Math.sin(Math.PI * s);
      const px = reach + DIR_X * a + NORM_X * (perp + bow);
      const py = DIR_Y * a + NORM_Y * (perp + bow);
      const pz = zSweep(clawLen, s) - rel * spacing * 0.7 * (0.3 + 0.7 * s);
      return [px, py, pz];
    };

    // ---- 1. Bright outer claw edge (`tears`): sweeps from primary through hot core into the sharp accent tip.
    fx.ribbon({
      name: 'tears', at, dur: clawDur, segments: 18,
      head: headCurve,
      tail: tailCurve,
      width: (u) => clawW * widthEnv(u),
      taper: sharpTaper,
      color: ['primary', 'core', 'accent'],
      alpha: flat ? 1 : fall(uHoldEnd + (1 - uHoldEnd) * 0.25),
      glow: soft ? 0.95 : 0.2,
      path: (s) => pointAt(s),
    });

    // ---- 2. Darker inner tear line (`inner`): solid non-additive dark stroke riding inside the bright edge.
    const innerRatio = pixel ? 0.54 : flat ? 0.52 : 0.46;
    fx.ribbon({
      name: 'inner', at, dur: clawDur, segments: 18,
      head: headCurve,
      tail: tailCurve,
      width: (u) => clawW * innerRatio * widthEnv(u),
      taper: innerTaper,
      color: ['secondary', 'secondary', 'secondary'],
      alpha: flat ? 1 : fall(uHoldEnd + (1 - uHoldEnd) * 0.18),
      glow: 0,
      path: (s) => pointAt(s),
    });

    // ---- 3. Tiny flecks flying off the lower ends of each claw tear (obeys real gravity and wind).
    if (flecksPerClaw > 0) {
      const tip = pointAt(0.96);
      const prev = pointAt(0.82);
      const tipDir = Math.atan2(tip[1] - prev[1], tip[0] - prev[0]);
      const fleckAt = at + ripTime * 0.8;
      const maxFleckLife = Math.max(0.12, Math.min(0.22, DURATION - fleckAt - 0.05));
      fx.sprites({
        name: 'flecks', at: fleckAt, sprite: 'spark',
        count: flecksPerClaw, emit: 0.025, life: [maxFleckLife * 0.62, maxFleckLife],
        from: { shape: 'point', at: [tip[0], tip[1]] },
        flight: { from3d: { shape: 'sphere', at: tip, r: 0.055 }, tilt: calm ? 0.2 : 0.4, dragZ: 4.0 },
        depthOffset: (p) => (p.r[3] - 0.5) * 0.26 * (0.35 + 0.65 * p.u),
        dir: tipDir, spread: 0.72,
        speed: calm ? [1.0, 2.1] : [2.3, 5.0],
        drag: 4.0, gravity: 7.0,
        size: pixel ? [0.036, 0.056] : [0.048, 0.08], aspect: pixel ? [1.25, 1.85] : [2.1, 3.8],
        sizeOver: keys([0, 0.85], [0.2, 1], [0.7, 0.85], [1, 0]),
        alphaOver: flat ? 1 : fall(0.45),
        color: ['core', 'primary', 'accent'],
        glow: soft ? 0.95 : 0.15,
      });
    }
  }

  // ---- 4. Subtle mist of fine glints shed along the diagonal rake as the claws pass.
  const startMid: Vec2 = [reach - DIR_X * len * 0.36, -DIR_Y * len * 0.36];
  const endMid: Vec2 = [reach + DIR_X * len * 0.36, DIR_Y * len * 0.36];
  const rakeZ0 = zSweep(len, 0.14);
  const rakeZ1 = zSweep(len, 0.86);
  const mid3: Vec3 = [(startMid[0] + endMid[0]) * 0.5, (startMid[1] + endMid[1]) * 0.5, (rakeZ0 + rakeZ1) * 0.5];
  const rakeRadius = 0.5 * Math.hypot(endMid[0] - startMid[0], endMid[1] - startMid[1], rakeZ1 - rakeZ0);
  fx.sprites({
    name: 'glints', at: 0.03, sprite: 'mote',
    count: Math.max(4, Math.round(count * 2.2 * n)), emit: Math.max(0.05, (count - 1) * stagger),
    life: [0.14, 0.24],
    from: { shape: 'line', from: startMid, to: endMid },
    flight: { from3d: { shape: 'sphere', at: mid3, r: rakeRadius * 0.78 }, tilt: 0.45, dragZ: 3.2 },
    depthOffset: (p) => (p.r[3] - 0.5) * 0.34 * (0.4 + 0.6 * p.u),
    dir: TILT, spread: 1.4,
    speed: calm ? [0.3, 0.9] : [0.75, 2.0],
    drag: 3.2, gravity: 3.8,
    size: [0.04, 0.068],
    sizeOver: keys([0, 0.5], [0.2, 1], [0.7, 0.8], [1, 0]),
    alphaOver: flat ? 1 : fall(0.45),
    color: ['core', 'accent'],
    glow: soft ? 0.9 : 0.15,
  });

  // ---- 5. Brief light centred on the claw swipe, camera punch and predatory rake sounds.
  fx.light({
    name: 'light', dur: Math.min(DURATION - 0.02, clawDur + (count - 1) * stagger),
    pos: [reach + curve * NORM_X * 0.5, curve * NORM_Y * 0.5], color: 'primary',
    intensity: keys([0, 0.8 * k], [0.22, 1.5 * k], [0.65, 0.9 * k], [1, 0]),
    radius: len * 1.4 + 1.2,
  });

  fx.feel(calm ? { at: 0.02, hitstop: 25 } : { at: 0.02, shake: 0.15, hitstop: 30, zoom: 0.012 });
  fx.sound('slash', { at: 0, pitch: 1.28, volume: 0.85 });
  if (!calm) {
    fx.sound('slash', { at: STAGGER * 2, pitch: 1.46, volume: 0.55 });
  }
}

export default defineEffect({
  id: 'slash.claw',
  title: 'Claw swipe',
  category: 'slash',
  kind: 'trail',
  objects: [],
  use: 'A beast or clawed fighter rakes diagonally across the space in front of them (+x side) with parallel curved tears that hold briefly and fade from both ends inward. Place it on the attacker pointing the way they face.',
  find: {
    en: ['claw swipe', 'claw slash', 'claw marks', 'beast slash', 'scratch', 'rake', 'talons', 'feral swipe', 'claws'],
    zh: ['爪击', '利爪', '抓痕', '兽爪斩击', '撕裂', '爪痕'],
  },
  events: ['attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  // The curved claw marks bow forward on the +x side in front of the attacker.
  center: [1.3, 0.0],
  // With reach 2.2, length 3.6, claws 6, spacing 0.5, width 0.34, curve 0.8 and flecks 40 all at max.
  extentMax: 3.3,
  elemental: true,
  params: {
    claws: {
      default: 4, min: 2, max: 6,
      about: 'Number of parallel claw tears raking across; rounded to a whole number.',
    },
    length: {
      default: 2.3, min: 1.0, max: 3.6,
      about: 'Length of the central claw tear in units; outer claws are slightly shorter.',
    },
    spacing: {
      default: 0.31, min: 0.14, max: 0.5,
      about: 'Gap between neighbouring parallel claw marks, in units.',
    },
    width: {
      default: 0.22, min: 0.09, max: 0.34,
      about: 'Peak thickness of each claw tear at its middle, in units.',
    },
    curve: {
      default: 0.4, min: 0.05, max: 0.8,
      about: 'How strongly the parallel tears bow outward toward +x: 0.05 nearly straight, 0.8 deeply hooked.',
    },
    reach: {
      default: 1.15, min: 0.5, max: 2.2,
      about: 'How far in front of the attacker along +x the claw rake lands, in units.',
    },
    flecks: {
      default: 18, min: 0, max: 40,
      about: 'Total tiny flecks flung off the lower ends of the claw tears; 0 for none.',
    },
    hold: {
      default: 0.1, min: 0.02, max: 0.16,
      about: 'Seconds each claw tear holds at full length before fading from the ends inward.',
    },
  },
  variants: {
    feral: {
      about: 'A savage crimson beast rake: five deeply hooked red tears with dark inner gashes and a fierce spray of flecks.',
      colors: ['#ff3b4e', '#5a0818', '#ffd2d8'],
      params: { claws: 5, curve: 0.65, width: 0.26, flecks: 34 },
      shake: 1.6, pitch: 0.9,
    },
    spectral: {
      about: 'A ghostly phantom claw: long violet-white tears that linger briefly with no flying flecks.',
      colors: ['#b89cff', '#3d1c8a', '#f2ebff'],
      params: { length: 2.9, hold: 0.15, width: 0.16, flecks: 0 },
      parts: { flecks: { off: true } }, opacity: 0.9,
    },
    mini: {
      about: 'A quick small-creature scratch: three short, tight, straight claws with a crisp high snap.',
      params: { claws: 3, length: 1.25, spacing: 0.18, curve: 0.15, reach: 0.75, flecks: 8 },
      speed: 1.25, pitch: 1.35,
    },
    giant: {
      about: 'A massive monster swipe: wide-spaced, thick, far-reaching tears with heavy camera punch.',
      params: { claws: 4, length: 3.3, spacing: 0.44, width: 0.31, reach: 1.85, flecks: 32 },
      speed: 0.82, shake: 2, pitch: 0.72,
    },
    venom: {
      about: 'A venomous talon rake: toxic green tears with dark-emerald inner lines and lingering caustic flecks.',
      colors: ['#7cff4a', '#165e24', '#e8ffb8'],
      params: { claws: 3, spacing: 0.36, hold: 0.14, flecks: 28 },
    },
    furrow: {
      about: 'Parallel claw furrows ripped through loose dirt: near-straight ochre cuts with dark loam inner gashes and a heavy scatter of displaced grit.',
      colors: ['#c08a4e', '#3b2616', '#ecd7ae'],
      params: { claws: 5, length: 2.5, spacing: 0.34, width: 0.24, curve: 0.09, reach: 1.15, flecks: 40, hold: 0.12 },
      glow: 0.45, gravity: 1.25, saturation: 0.85, parts: { flecks: { size: 1.15 }, glints: { density: 0.5 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
