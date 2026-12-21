import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  dialTargetNotch,
  luggageDialFace,
  scaleBrassPointer,
} from '../../shapes/ambient-luggage-scale-needle.ts';

type Params =
  | 'dialRadius'
  | 'targetWeight'
  | 'overshootAngle'
  | 'needleDamping'
  | 'dialGlow'
  | 'ticks'
  | 'glints'
  | 'counterDust';

// Total play duration for one full weigh-in: dial appears, needle swings past target, rebounds, settles, and clears.
const DUR = 1.3;
// Graduated 270-degree weighing arc: zero at lower-left (225 deg), sweeping clockwise (-angle) to max at lower-right (-45 deg).
const START_ANG = (5 * Math.PI) / 4; // 3.927 rad
const ARC_SPAN = (3 * Math.PI) / 2; // 4.712 rad

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.dialRadius;
  const weight = fx.p.targetWeight;
  const overshoot = calm ? 0 : fx.p.overshootAngle;
  const damping = fx.p.needleDamping;
  const dialGlow = fx.p.dialGlow;
  const ticks = Math.round(fx.p.ticks);
  // Subtle per-seed target jitter (+/- 4% of arc) so different seeds show distinct bag readings.
  const seedJitter = (fx.rand.next() - 0.5) * 0.08;
  const clampedWeight = Math.max(0.18, Math.min(0.92, weight + seedJitter));

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Dial quad sized so bezel (0.57) lands on R units while leaving room for top hanging bail & bottom J-hook.
  const dialQuad = R / 0.57;
  const needleQuad = R * 1.12;
  const notchQuad = R * (0.28 + 0.08 * dialGlow);

  // Target angle along the clockwise weighing arc.
  const targetAng = START_ANG - clampedWeight * ARC_SPAN;
  const maxAng = START_ANG - ARC_SPAN * 1.05;

  // True underdamped spring-overshoot trajectory normalized so the first crest reaches the full `overshootAngle`:
  // swings briskly past targetAng, peaks visibly past it, springs back once below targetAng, then locks dead-on.
  const settleU = 0.66;
  const needleAngle = (u: number): number => {
    const t = clamp01(u / settleU);
    if (calm) {
      return START_ANG + (targetAng - START_ANG) * ease.outCubic(t);
    }
    if (t <= 0) return START_ANG;
    const crossT = 0.28;
    if (t < crossT) {
      const k = ease.inOut(t / crossT);
      return START_ANG + (targetAng - START_ANG) * k;
    }
    const dt = (t - crossT) / (1 - crossT);
    const cycles = 1.0 + 0.45 * (2.0 - Math.min(damping, 1.8));
    const firstPeakDt = 0.25 / cycles;
    const dampRate = 1.65 * damping;
    const peakNorm = Math.exp(-dampRate * firstPeakDt);
    const decay =
      (Math.exp(-dampRate * dt) / Math.max(0.25, peakNorm)) *
      (1 - ease.in(clamp01((dt - 0.72) / 0.28)));
    const extra = -overshoot * Math.sin(dt * cycles * Math.PI * 2) * decay;
    return Math.max(maxAng, targetAng + extra);
  };

  // Clean intro/outro scale envelope: dial pops in, holds steady through weigh-in & settle, then shrinks cleanly to 0 by u = 0.88.
  const bodyScale = (u: number): number => {
    if (u < 0.12) return 0.2 + 0.8 * ease.outBack(u / 0.12);
    if (u < 0.72) return 1;
    const v = 1 - ease.in(clamp01((u - 0.72) / 0.16));
    return v < (flat ? 0.18 : 0.02) ? 0 : v;
  };
  const bodyAlpha = (u: number): number => (bodyScale(u) > 0 ? 1 : 0);

  // ---- 1. Round brass hanging check-in scale dial (`scaleDial`) ----
  fx.shape(luggageDialFace, {
    name: 'scaleDial',
    size: (u) => dialQuad * bodyScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.26 * Math.min(1.4, dialGlow) : 0,
    alpha: bodyAlpha,
    p: {
      radius: 0.57,
      ticks,
      glow: (u) => dialGlow * (0.75 + 0.35 * Math.sin(clamp01(u / 0.72) * Math.PI)),
      needle: needleAngle,
    },
  });

  // ---- 2. Sweeping needle wake & graduated reading arc ribbons (`sweepArc`) ----
  const ribbonW = (0.065 + 0.028 * dialGlow) * (0.72 + 0.28 * R) * (flat ? 1.12 : 1);
  const arcFade = (u: number): number => {
    if (u < 0.06) return ease.out(u / 0.06);
    const v = 1 - ease.in(clamp01((u - 0.68) / 0.16));
    return v < (flat ? 0.14 : 0.02) ? 0 : v;
  };
  const arcAlpha = (u: number): number => (arcFade(u) > 0 ? 1 : 0);

  // Luminous reading band along the inner graduation track so outer tick marks and overweight band stay unobstructed.
  fx.ribbon({
    name: 'sweepArc',
    path: (s, u) => {
      const aNow = needleAngle(u);
      const a = START_ANG + (aNow - START_ANG) * s;
      const rTrack = R * 0.46 * bodyScale(u);
      return [Math.cos(a) * rTrack, Math.sin(a) * rTrack];
    },
    width: (u) => ribbonW * 0.78 * arcFade(u),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI * 0.85) ** 0.5,
    color: ['secondary', 'primary', 'accent'],
    alpha: arcAlpha,
    glow: soft ? 0.82 : 0.2,
    segments: 26,
  });

  // Crisp trailing tip wake right behind the moving brass needle tip (stretches on overshoot, retracts on settle).
  fx.ribbon({
    name: 'sweepArc',
    path: (s, u) => {
      const aHead = needleAngle(u);
      const aTail = needleAngle(Math.max(0, u - 0.09));
      const a = aTail + (aHead - aTail) * s;
      const rTip = R * 0.76 * bodyScale(u);
      return [Math.cos(a) * rTip, Math.sin(a) * rTip];
    },
    width: (u) => ribbonW * arcFade(u),
    taper: (s) => Math.sin(s * Math.PI * 0.9) ** 0.6,
    color: ['primary', 'accent', 'core'],
    alpha: arcAlpha,
    glow: soft ? 0.95 : 0.24,
    segments: 16,
  });

  // ---- 3. Target weight reading notch & settle lock-on flash (`targetMark`) ----
  const targetPos = (u: number): Vec2 => {
    const sc = bodyScale(u);
    const rMark = R * 0.83 * sc;
    return [Math.cos(targetAng) * rMark, Math.sin(targetAng) * rMark];
  };
  fx.shape(dialTargetNotch, {
    name: 'targetMark',
    pos: targetPos,
    size: (u) => notchQuad * bodyScale(u) * (0.85 + 0.32 * Math.exp(-Math.pow((u - 0.56) / 0.12, 2))),
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.92 : 0.22,
    alpha: bodyAlpha,
    p: {
      size: 0.32,
      ring: (u) => 0.28 + 0.42 * ease.outCubic(clamp01((u - 0.26) / 0.38)),
      ringW: keys([0, 0], [0.24, 0], [0.3, 0.075], [0.54, 0.06], [0.64, 0]),
    },
  });
  fx.light({
    name: 'targetMark',
    dur: DUR * 0.86,
    color: 'accent',
    intensity: keys([0, 0.25], [0.32, 0.95 * dialGlow], [0.58, 1.35 * dialGlow], [1, 0]),
    radius: R * 2.4,
  });

  // ---- 4. Tapered brass indicator needle (`brassNeedle`) ----
  fx.shape(scaleBrassPointer, {
    name: 'brassNeedle',
    size: (u) => needleQuad * bodyScale(u),
    rot: needleAngle,
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.72 : 0.15,
    alpha: bodyAlpha,
    p: {
      length: 0.70,
      thick: 0.082 * (flat ? 1.15 : 1),
    },
  });

  // ---- 5. Metallic brass overshoot & settle glints (`brassGlints`) ----
  // Buoyant negative gravity lifts fine glints off the target rim when the needle swings past and settles.
  const glintCount = fx.p.glints * fx.intensity;
  const sparkSizeOver = pix
    ? keys([0, 0.45], [0.16, 1], [0.72, 0.82], [1, 0])
    : keys([0, 0.35], [0.16, 1], [1, 0.1]);
  const sparkAlphaOver = pix ? undefined : fade(0.08, 0.34);

  if (glintCount > 0) {
    const overAng = Math.max(maxAng, targetAng - overshoot * 0.75);
    const overPt: Vec2 = [Math.cos(overAng) * R * 0.78, Math.sin(overAng) * R * 0.78];
    const lockPt: Vec2 = [Math.cos(targetAng) * R * 0.8, Math.sin(targetAng) * R * 0.8];

    // Overshoot flash burst as the needle whips past the target mark.
    fx.sprites({
      name: 'brassGlints',
      at: DUR * 0.28,
      sprite: 'spark',
      count: Math.max(3, glintCount * 0.55),
      emit: 0.14,
      life: [0.22, 0.36],
      from: { shape: 'disc', r: R * 0.18, at: overPt },
      dir: Math.PI / 2,
      spread: 2.6,
      speed: [0.65, 1.5],
      gravity: -1.45,
      drag: 1.9,
      size: [0.046 * Math.sqrt(chunk), 0.078 * Math.sqrt(chunk)],
      aspect: [2.2, 3.8],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
    // Settle lock-on chime glints right on the settled reading mark.
    fx.sprites({
      name: 'brassGlints',
      at: DUR * 0.5,
      sprite: 'spark',
      count: Math.max(3, glintCount * 0.45),
      emit: 0.1,
      life: [0.2, 0.32],
      from: { shape: 'disc', r: R * 0.16, at: lockPt },
      dir: Math.PI / 2,
      spread: 2.8,
      speed: [0.55, 1.35],
      gravity: -1.4,
      drag: 1.85,
      size: [0.044 * Math.sqrt(chunk), 0.074 * Math.sqrt(chunk)],
      aspect: [2.2, 3.6],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 6. Travel-counter dust & hook-jolt motes (`counterDust`) ----
  // Real downward gravity lets the game's gravity & wind steer the dust shaken off the hanging hook.
  const dustCount = fx.p.counterDust * fx.intensity;
  const dustSizeOver = pix
    ? keys([0, 0.35], [0.16, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.25], [0.16, 1], [0.76, 0.8], [1, 0.12]);
  const dustAlphaOver = pix ? undefined : fade(0.12, 0.35);

  if (dustCount > 0) {
    fx.sprites({
      name: 'counterDust',
      at: 0.05,
      sprite: 'mote',
      count: Math.max(3, dustCount * 0.65),
      emit: 0.32,
      life: [0.34, 0.52],
      from: { shape: 'box', w: R * 1.15, h: R * 0.45, at: [0, -R * 0.82] },
      dir: -Math.PI / 2,
      spread: 2.1,
      speed: [0.28, 0.85],
      gravity: 0.95,
      drag: 1.15,
      size: [0.048 * Math.sqrt(chunk), 0.082 * Math.sqrt(chunk)],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      wobble: { amp: calm ? 0.03 : 0.1, freq: 1.1 },
      color: ['primary', 'secondary', 'secondary'],
      glow: soft ? 0.55 : 0.1,
    });
    fx.sprites({
      name: 'counterDust',
      at: 0.1,
      sprite: 'puff',
      count: Math.max(2, dustCount * 0.35),
      emit: 0.28,
      life: [0.32, 0.48],
      from: { shape: 'box', w: R * 0.85, h: R * 0.35, at: [0, -R * 0.95] },
      dir: -Math.PI / 2,
      spread: 1.9,
      speed: [0.25, 0.75],
      gravity: 0.85,
      drag: 1.2,
      size: [0.075 * (0.75 + 0.25 * R), 0.13 * (0.75 + 0.25 * R)],
      sizeOver: dustSizeOver,
      alphaOver: dustAlphaOver,
      color: ['secondary', 'primary', 'secondary'],
      glow: soft ? 0.25 : 0,
    });
  }

  // ---- Sound & camera feel ----
  fx.feel({ shake: 0.06, zoom: 0.012 });
  fx.sound('whoosh', { volume: 0.45 });
  fx.sound('coin', { at: DUR * 0.52, pitch: 0.95 + 0.25 * clampedWeight, volume: 0.5 });
}

export default defineEffect({
  id: 'ambient.luggage-scale-needle',
  title: 'Luggage Scale Needle',
  category: 'ambient',
  kind: 'hud',
  objects: ['scaleDial'],
  source: 'luggage-scale-needle/hook-scale-brass-needle-overshoot',
  use: 'A brass indicator needle on a round hanging check-in scale dial swings past its target weight mark, springs back once, and settles cleanly onto the reading.',
  find: {
    en: [
      'luggage scale needle',
      'hanging scale',
      'dial needle overshoot',
      'brass dial',
      'check in scale',
      'weight gauge',
      'spring needle',
      'analogue dial',
    ],
    zh: ['行李秤指针', '挂秤表盘', '黄铜指针过冲', '称重刻度', '机械表盘', '弹簧回弹', '机场秤'],
  },
  events: ['ui.confirm', 'ui.select', 'pickup.item'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  extentMax: 3.9,
  elemental: true,
  params: {
    dialRadius: {
      default: 1.45,
      min: 0.8,
      max: 2.3,
      about: 'Radius of the round hanging check-in scale dial in units.',
    },
    targetWeight: {
      default: 0.62,
      min: 0.22,
      max: 0.88,
      about: 'Where along the graduated dial arc the bag weight settles: 0.22 light carry-on, 0.88 heavy suitcase.',
    },
    overshootAngle: {
      default: 0.55,
      min: 0.12,
      max: 1.15,
      about: 'How far in radians the brass needle swings past the target mark before springing back.',
    },
    needleDamping: {
      default: 1.0,
      min: 0.4,
      max: 2.0,
      about: 'Spring damping on the needle swing: 0.4 lively multi-bounce oscillation, 2.0 tight single rebound.',
    },
    dialGlow: {
      default: 1.0,
      min: 0.2,
      max: 1.8,
      about: 'Brightness and spread of the warm dial backlight and target lock-on halo.',
    },
    ticks: {
      default: 12,
      min: 6,
      max: 20,
      about: 'Number of graduated weight division marks around the check-in dial; rounded to a whole number.',
    },
    glints: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Metallic brass glints flashing off the needle tip on overshoot and settle; 0 for none.',
    },
    counterDust: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Fine dust motes shaken loose from the hanging scale hook and drifting downward; 0 for none.',
    },
  },
  variants: {
    vintageBrass: {
      about: 'Classic railway check-in scale: warm burnished brass dial with a lively, heavy suitcase overshoot.',
      colors: ['#e0a848', '#5c3b1e', '#ff5b42'],
      params: { targetWeight: 0.72, overshootAngle: 0.85, needleDamping: 0.65, dialGlow: 1.25, ticks: 14, glints: 18 },
    },
    overweightAlarm: {
      about: 'An overloaded bag slamming into the red zone: wide scarlet-amber warning dial with intense sparks.',
      colors: ['#ff5c5c', '#5e1a28', '#ffd84a'],
      speed: 1.25,
      params: { dialRadius: 1.9, targetWeight: 0.86, overshootAngle: 1.05, needleDamping: 0.55, dialGlow: 1.65, glints: 30, counterDust: 22 },
    },
    carryOnLight: {
      about: 'A featherlight cabin bag: compact cool-silver dial settling briskly on a low mark with no falling dust.',
      colors: ['#8ce0ff', '#2c4c70', '#a8ffcf'],
      params: { dialRadius: 1.0, targetWeight: 0.28, overshootAngle: 0.22, needleDamping: 1.85, dialGlow: 0.65, ticks: 8, glints: 8, counterDust: 0 },
    },
    nightTerminal: {
      about: 'Late-night departures desk: glowing cobalt-indigo backlit dial swinging slowly with fine divisions and no sparks.',
      colors: ['#6b9cff', '#1f295c', '#7ef9ff'],
      speed: 0.78,
      params: { targetWeight: 0.58, overshootAngle: 0.65, dialGlow: 1.75, ticks: 18, glints: 0, counterDust: 20 },
    },
    redTremble: {
      about: 'A dial needle trembling in the red zone under an intense crimson glow, quivering tightly around a high reading with no sparks or dust.',
      colors: ['#ff2626', '#4a0810', '#ff3b2a'],
      speed: 1.15,
      glow: 1.45,
      params: { dialRadius: 1.45, targetWeight: 0.84, overshootAngle: 0.42, needleDamping: 0.4, dialGlow: 1.8, ticks: 16, glints: 0, counterDust: 0 },
    },
    goldGlintShake: {
      about: 'A golden weighing scale rattling through lively multi-bounce needle swings while bright gold glints and shimmering dust burst off the dial.',
      colors: ['#ffd700', '#4f3208', '#ffe866'],
      speed: 1.35,
      intensity: 1.25,
      glow: 1.15,
      params: { dialRadius: 1.55, targetWeight: 0.56, overshootAngle: 1.0, needleDamping: 0.4, dialGlow: 1.15, ticks: 16, glints: 34, counterDust: 26 },
      parts: {
        brassGlints: { colors: ['#fffbe0', '#ffd700', '#ffaa00'], size: 1.55, brightness: 1.25 },
        counterDust: { colors: ['#ffe45c', '#b37a10', '#fff4b0'], size: 1.25, brightness: 1.2 },
      },
    },
    brassTremble: {
      about: 'A warm brass dial needle quivering in quick tight trembles while shedding a constant spray of bright brass flecks, with no drifting dust.',
      colors: ['#e8b654', '#5c3b1e', '#ffe08a'],
      speed: 0.95,
      intensity: 1.25,
      glow: 1.0,
      params: { dialRadius: 1.45, targetWeight: 0.68, overshootAngle: 0.26, needleDamping: 0.4, dialGlow: 1.3, ticks: 14, glints: 34, counterDust: 0 },
      parts: {
        brassGlints: { colors: ['#ffd66b', '#d99a2e', '#b0731f'], size: 1.55, brightness: 1.05 },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
