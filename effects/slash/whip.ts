import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { whipStar } from '../../shapes/whip.ts';

type Param =
  | 'length'
  | 'waveHeight'
  | 'width'
  | 'waves'
  | 'curl'
  | 'crackSize'
  | 'sparks'
  | 'glints';

const DURATION = 0.5;
// Ribbon spans lash (0..0.18 s) plus recoiling curl (0.18..0.44 s), finishing cleanly before pixel's final 12 fps step.
const RIBBON_DUR = 0.44;
// Exact moment the travelling S-wave arrives at the tip and cracks.
const CRACK_AT = 0.18;
const U_CRACK = CRACK_AT / RIBBON_DUR;

/**
 * Shared builder for full and reduced-motion (`calm`) plays.
 * In `calm`, the lash is gentler with lower wave amplitude, no harsh flash, and no camera shake or zoom.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const L = fx.p.length;
  const H = fx.p.waveHeight * (calm ? 0.55 : 1);
  const w = fx.p.width;
  const waves = fx.p.waves;
  const curl = fx.p.curl * (calm ? 0.65 : 1);
  const crackR = fx.p.crackSize * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Randomize vertical wave orientation once per play so repeated lashes feel organic.
  const flip = fx.rand.sign();
  const starRot = fx.rand.range(-0.32, 0.32);

  /**
   * Parametric whip cord at normalised position `s` (0 handle .. 1 tip) and ribbon age `u` (0..1).
   * Phase 1 (0..CRACK_AT): an S-curve wave travels along +x from origin to tip (L, 0).
   * Phase 2 (CRACK_AT..RIBBON_DUR): the cord recoils toward the origin and loosens into an open spiral curl.
   */
  const whipPath = (lag: number, yShift: number) => (s: number, u: number): [number, number, number] => {
    const tu = clamp01(u - lag);
    const t = tu * RIBBON_DUR;
    const env = Math.sin(Math.PI * s) * (0.45 + 0.55 * s);
    const basePhase = 0.85 * waves + 0.35;

    if (t <= CRACK_AT) {
      const p = t / CRACK_AT;
      const phase = TAU * (s * waves - p * basePhase);
      const y0 = flip * H * env * Math.sin(phase) * (1 - 0.16 * p);
      const z0 = flip * H * 0.48 * env * Math.cos(phase) * (1 - 0.16 * p);
      // Slight physical foreshortening along x where the wave bends deepest.
      const x0 = s * L - Math.abs(y0) * 0.18 * (1 - s);
      return [x0, y0 + yShift * env, z0];
    }

    // Recoil phase: draw reach back toward the origin while rolling the outer section into a tangent-matched spiral loop.
    const r = clamp01((t - CRACK_AT) / (RIBBON_DUR - CRACK_AT));
    const recoil = 1 - 0.44 * ease.inOut(r);
    const phaseShift = basePhase + r * 0.42;
    const damp = 0.84 - 0.56 * r;
    const z0 = flip * H * 0.48 * env * Math.cos(TAU * (s * waves - phaseShift)) * damp;
    const baseAt = (q: number): Vec2 => {
      const e = Math.sin(Math.PI * q) * (0.45 + 0.55 * q);
      const y = flip * H * e * Math.sin(TAU * (q * waves - phaseShift)) * damp;
      return [q * L * recoil - Math.abs(y) * 0.14 * (1 - q), y];
    };
    const [x0, y0] = baseAt(s);

    // For s > pivot, match the exact tangent at pivot and bend smoothly into a loosening whip curl (zero kink at any r).
    const pivot = 0.42;
    if (s <= pivot) return [x0, y0 + yShift * env, z0];

    const c = (s - pivot) / (1 - pivot);
    const [xP, yP] = baseAt(pivot);
    const [xP2, yP2] = baseAt(pivot + 0.01);
    const theta0 = Math.atan2(yP2 - yP, xP2 - xP);
    const outerL = (1 - pivot) * L * recoil;
    const bend = flip * (2.6 + 2.4 * curl) * ease.inOut(r);
    const kCurv = bend / Math.max(outerL, 0.01);

    let xArc = xP + Math.cos(theta0) * c * outerL;
    let yArc = yP + Math.sin(theta0) * c * outerL;
    if (Math.abs(kCurv) > 1e-4) {
      // Slightly tighten curvature toward the tip once the curl opens so it coils inward organically.
      const a = bend * c * (1 + 0.14 * c * ease.inOut(r));
      const invK = 1 / kCurv;
      xArc = xP + invK * (Math.sin(theta0 + a) - Math.sin(theta0));
      yArc = yP + invK * (Math.cos(theta0) - Math.cos(theta0 + a));
    }
    const blend = ease.smooth(r);
    return [x0 + (xArc - x0) * blend, y0 + (yArc - y0) * blend + yShift * env, z0 * (1 - 0.35 * blend) + flip * c * 0.35 * H * blend];
  };

  // Unroll rapidly to full reach by CRACK_AT (0.18 s), hold through the crack and recoil curl, then pull back cleanly.
  const head = (u: number): number => {
    if (u < U_CRACK) return ease.outCubic(u / U_CRACK);
    if (u < 0.78) return 1;
    return 1 - 0.36 * ease.in((u - 0.78) / 0.22);
  };
  const tail = keys([0, 0], [0.78, 0], [1, 0.14]);
  // Thick at handle, tapering smoothly to a crisp cracking lash at the tip.
  const cordTaper = (s: number): number => 1 - 0.56 * s;
  const cordAlpha = flat ? 1 : keys([0, 1], [0.74, 0.92], [1, 0]);

  // ---- 1. Trailing whip wake (deeper secondary motion-blur ribbon following a beat behind the lash)
  fx.ribbon({
    name: 'wake', dur: RIBBON_DUR, path: whipPath(0.036, flip * 0.04),
    head: (u) => head(Math.max(0, u - 0.036)),
    tail: keys([0, 0], [0.58, 0], [0.88, 0.24]),
    width: keys([0, w * 1.15], [0.38, w * 1.3], [0.7, w * 0.85], [0.86, 0]),
    taper: cordTaper,
    color: ['secondary', 'secondary', 'primary'],
    alpha: flat ? 1 : keys([0, 0.68], [0.46, 0.62], [0.88, 0]),
    glow: flat ? 0 : 0.45,
    segments: 44,
  });

  // ---- 2. Main whip cord ribbon + synchronized bright core highlight filament (exact same dur/path/head)
  fx.ribbon({
    name: 'whip', dur: RIBBON_DUR, path: whipPath(0, 0),
    head, tail,
    width: keys([0, w * 0.88], [0.18, w], [0.68, w * 0.84], [0.9, 0]),
    taper: cordTaper,
    color: ['secondary', 'primary', 'primary'],
    alpha: cordAlpha,
    glow: flat ? 0 : 0.72,
    segments: 48,
  });

  fx.ribbon({
    name: 'whip', dur: RIBBON_DUR, path: whipPath(0, 0),
    head, tail,
    width: keys([0, w * 0.34], [0.45, w * 0.36], [0.82, 0]),
    taper: (s) => 0.9 - 0.55 * s,
    color: ['primary', 'core', 'core'],
    alpha: flat ? 1 : fall(0.55, ease.out),
    glow: flat ? 0 : 1,
    segments: 48,
  });

  // ---- 3. Sharp supersonic star crack at the tip [L, 0] right when the travelling wave arrives
  if (!calm && soft) {
    fx.shape(glow, {
      name: 'crack', at: CRACK_AT - 0.01, dur: 0.13, pos: [L, 0],
      size: ramp(crackR * 0.42, crackR * 1.05, ease.outExpo),
      color: 'accent', color2: 'core', alpha: fall(0.2, ease.out), glow: 1, p: { power: 1.8 },
    });
  }
  fx.shape(whipStar, {
    name: 'crack', at: CRACK_AT - 0.01, dur: calm ? 0.17 : 0.14, pos: [L, 0],
    size: flat
      ? keys([0, crackR * 0.38], [0.26, crackR], [0.64, crackR * 0.84], [1, 0])
      : ramp(crackR * 0.32, crackR, ease.outExpo),
    rot: starRot,
    color: 'accent', color2: 'core', color3: 'accent',
    alpha: flat ? 1 : fall(0.3, ease.out),
    glow: flat ? 0 : 0.95,
    p: { radius: 0.84, core: ramp(0.24, 0.09), pinch: calm ? 2.4 : 3.1, bloom: soft ? 0.85 : 0 },
  });

  // ---- 4. Tiny sonic crack ring expanding crisply at the tip [L, 0]
  if (flat) {
    fx.shape(solidRing, {
      name: 'crackRing', at: CRACK_AT - 0.01, dur: 0.17, pos: [L, 0],
      size: crackR * 0.84, color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.14, 0.9, ease.outCubic), width: ramp(0.2, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'crackRing', at: CRACK_AT - 0.01, dur: 0.19, pos: [L, 0],
      size: crackR * 0.88, color: 'accent', color2: 'core',
      alpha: fall(0.22, ease.out), glow: 0.9,
      p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.2, 0.02, ease.out), bloom: 0.9 },
    });
  }

  // ---- 5. Crisp crack sparks zipping outward from the tip under real gravity and finishing cleanly
  if (fx.p.sparks >= 1) {
    const reachScale = 0.74 + 0.26 * (L / 2.8);
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: CRACK_AT - 0.01, count: fx.p.sparks * n, emit: 0.02,
      life: [0.12, 0.24], from: { shape: 'point', at: [L, 0] },
      dir: 0, spread: calm ? 1.8 : 2.5,
      speed: calm ? [1.6 * reachScale, 3.6 * reachScale] : [3.2 * reachScale, 7.2 * reachScale],
      drag: 2.3, gravity: calm ? 4.5 : 8.5,
      size: [0.05, 0.088], aspect: [2.2, 4.0], rot: 'velocity',
      sizeOver: flat ? keys([0, 0.8], [0.22, 1], [0.74, 0.72], [1, 0]) : fall(0.32),
      alphaOver: flat ? undefined : fall(0.45),
      color: 'accent',
      glow: flat ? 0 : 1,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * ease.out(p.u),
    });
  }

  // ---- 6. Fine glints shed along the whip cord as the S-wave travels down its length
  if (fx.p.glints >= 1) {
    fx.sprites({
      name: 'glints', sprite: 'mote', at: 0.04, count: fx.p.glints * n, emit: 0.14,
      life: [0.12, 0.22], from: { shape: 'line', from: [0.24 * L, 0], to: [0.94 * L, 0] },
      dir: flip * Math.PI * 0.5, spread: 2.4, speed: [0.8, 2.3], drag: 2.2, gravity: 3.4,
      size: [0.036, 0.062],
      sizeOver: flat ? keys([0, 0.7], [0.25, 1], [0.76, 0.65], [1, 0]) : keys([0, 0.4], [0.25, 1], [1, 0]),
      alphaOver: flat ? undefined : fall(0.42),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.85,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9 * ease.out(p.u),
    });
  }

  // ---- 7. Tip flash light, feel and sounds
  fx.light({
    name: 'light', at: CRACK_AT - 0.02, dur: 0.22, pos: [L, 0], color: 'accent',
    intensity: keys([0, calm ? 0.7 : 1.9], [0.25, 1.1], [1, 0]),
    radius: crackR * 3.4,
  });
  fx.feel(calm ? { at: CRACK_AT, hitstop: 25 } : { at: CRACK_AT, shake: 0.18, hitstop: 35, zoom: 0.02 });
  fx.sound('whoosh', { volume: 0.58, pitch: 1.3 });
  fx.sound('slash', { at: CRACK_AT, volume: 0.88, pitch: 1.75 });
}

export default defineEffect({
  id: 'slash.whip',
  title: 'Whip crack',
  category: 'slash',
  kind: 'cord',
  objects: [],
  use: 'A whip, chain or tentacle lashes out along +x, snaps with a sharp star crack at its tip, and recoils in a loosening curl. Place it on the wielder and point it toward the target.',
  find: {
    en: ['whip', 'whip crack', 'lash', 'chain whip', 'tentacle lash', 'snap', 'flail', 'bullwhip'],
    zh: ['鞭击', '甩鞭', '鞭子', '锁链抽击', '触手抽打', '脆响'],
  },
  events: ['attack.melee', 'attack.slash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25,
  center: [1.5, 0],
  // At length 4.8, waveHeight 1.25, crackSize 1.5 and curl 1.8 together, the tip crack and sparks reach ~5.1 from center.
  extentMax: 5.2,
  elemental: true,
  source: 'weapon-impacts/chain-whip-coil',
  params: {
    length: { default: 2.8, min: 1.4, max: 4.8, about: 'Full reach of the whip along +x in units; 2.8 is a medium lash.' },
    waveHeight: { default: 0.62, min: 0.2, max: 1.25, about: 'Amplitude of the travelling S-curve wave along the whip, in units.' },
    width: { default: 0.18, min: 0.08, max: 0.36, about: 'Thickness of the whip ribbon at the handle in units; tapers toward the tip.' },
    waves: { default: 1.25, min: 0.6, max: 2.4, about: 'Number of S-curve ripples that travel down the whip as it unrolls.' },
    curl: { default: 1.0, min: 0.2, max: 1.8, about: 'How tightly the whip tip curls inward as it recoils toward the origin.' },
    crackSize: { default: 0.82, min: 0.35, max: 1.5, about: 'Radius of the sharp star crack and sonic ring flashing at the tip, in units.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Number of sharp sparks bursting off the tip crack; 0 for none.' },
    glints: { default: 8, min: 0, max: 20, about: 'Number of small glints shed along the whip cord; 0 for none.' },
  },
  variants: {
    chain: {
      about: 'A heavy forged iron chain lash: thick amber-bronze cord with low heavy waves, big tip impact and stronger shake.',
      colors: ['#e8b058', '#6e4c2e', '#fff0b8'],
      speed: 0.82,
      params: { width: 0.3, waveHeight: 0.42, curl: 0.55, crackSize: 1.15, sparks: 24 },
      shake: 1.8,
    },
    lightning: {
      about: 'A crackling plasma lash: electric cyan-violet whip with rapid multi-ripple waves, high jitter and a shower of sparks.',
      colors: ['#7cf6ff', '#4e33ff', '#fff066'],
      jitter: 0.65,
      params: { waves: 2.1, waveHeight: 0.85, width: 0.14, sparks: 28, glints: 16 },
    },
    tentacle: {
      about: 'An organic abyssal tentacle lash: broad crimson-magenta tendril with deep waves, tight recoiling curl and no sparks.',
      colors: ['#d63384', '#590d4a', '#ff99cc'],
      speed: 0.85,
      params: { width: 0.32, waveHeight: 1.05, curl: 1.65, crackSize: 0.5 },
      parts: { sparks: { off: true } },
    },
    quick: {
      about: 'A snappy short flick: compact, fast teal-and-coral whip with a crisp tight crack.',
      colors: ['#00a8b5', '#004d61', '#ff5722'],
      speed: 1.35,
      params: { length: 2.1, waveHeight: 0.48, width: 0.17, crackSize: 0.82, sparks: 10, glints: 4 },
    },
    inferno: {
      about: 'A blazing flame lash: long fiery orange-gold whip with sweeping waves and an explosive tip crack.',
      colors: ['#ff6a1a', '#991400', '#ffe359'],
      params: { length: 4.0, waveHeight: 0.9, crackSize: 1.35, sparks: 26, glints: 16 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
