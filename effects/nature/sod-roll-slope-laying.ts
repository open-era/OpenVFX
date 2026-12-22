import { clamp01, defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { sodClayBank, sodCylinderRoll, sodTurfStrip } from '../../shapes/nature-sod-roll-slope-laying.ts';

type Params =
  | 'unrollSpeed'
  | 'rollDiameter'
  | 'stripLength'
  | 'slopeTilt'
  | 'matThickness'
  | 'waveBounce'
  | 'soilPuff'
  | 'bladeSpray';

const DURATION = 1.2;
const UP = Math.PI / 2;

/** Matches rollProgress in shapes/nature-sod-roll-slope-laying.ts. */
function rollProgress(u: number, pace: number): number {
  const raw = clamp01((u - 0.04) * (1.18 * Math.max(0.55, Math.min(1.75, pace))));
  return raw * raw * (3 - 2 * raw);
}

/** Converts slope-local (sx, sy) to world coordinates matching toSlope inverse. */
function fromSlope(sx: number, sy: number, tilt: number): Vec2 {
  const c = Math.cos(tilt);
  const s = Math.sin(tilt);
  return [sx * c + sy * s, -sx * s + sy * c];
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const pace = fx.p.unrollSpeed;
  const rollR = fx.p.rollDiameter;
  const len = fx.p.stripLength;
  const tilt = fx.p.slopeTilt;
  const thick = fx.p.matThickness;
  const wave = fx.p.waveBounce;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Unified quad centred at [0, 0] with generous margin for tilted strip ends and rolling cylinder height.
  const quadW = len + rollR + 0.56;
  const quadH = len * Math.sin(tilt) + rollR * 1.7 + thick + 0.62;

  const shared = {
    hx: quadW,
    hy: quadH,
    len,
    rollR,
    tilt,
    pace,
    thick,
    wave,
    solid: flat ? 1 : 0,
    calm: calm ? 1 : 0,
  };

  // ---- 1. Sloped bare clay embankment waiting beneath the rolling turf.
  fx.shape(sodClayBank, {
    name: 'clayBank',
    at: 0,
    dur: 1.14,
    pos: [0, 0, -0.05],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.25,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.74, 0.075 * Math.sqrt(chunk)], [0.95, 0]),
    },
  });

  // ---- 2. Freshly unrolled lush turf strip flipping open in a wave behind the roll and landing flat on the clay.
  fx.shape(sodTurfStrip, {
    name: 'turfStrip',
    at: 0,
    dur: 1.14,
    pos: [0, 0, 0],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.48,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.74, 0.075 * Math.sqrt(chunk)], [0.95, 0]),
    },
  });

  // ---- 3. Heavy spiral-wound cylinder of turf rolling downhill, spinning and shrinking as it unspools.
  fx.shape(sodCylinderRoll, {
    name: 'sodRoll',
    at: 0,
    dur: 1.06,
    pos: [0, 0, 0.045],
    facing: 'upright',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.42,
    p: {
      ...shared,
      width: keys([0, 0.08 * Math.sqrt(chunk)], [0.72, 0.075 * Math.sqrt(chunk)], [0.94, 0]),
    },
  });

  // ---- 4. Sunlit dew-and-grass sheen ribbon skimming along the top crest of the newly unrolled sod mat.
  const ribbonW = (0.068 + 0.045 * thick) * Math.sqrt(chunk);
  fx.ribbon({
    name: 'unrollCrest',
    at: 0.06,
    dur: 0.96,
    path: (s, u): [number, number, number] => {
      const prog = rollProgress(u, pace);
      const xHead = -len + 0.08 + (len * 2 - 0.08) * prog;
      const sx = -len + s * (xHead - -len);
      const distBehind = xHead - sx;
      const waveAmp = (calm ? 0.06 : 0.24 * wave) * (1 - clamp01((prog - 0.82) / 0.18));
      const lift = waveAmp * Math.exp(-(((distBehind - 0.44) / 0.38) ** 2)) * clamp01(distBehind / 0.18);
      const [rx, ry] = fromSlope(sx, lift + thick + 0.04, tilt);
      return [rx, ry, 0.025 + 0.02 * Math.sin(s * Math.PI)];
    },
    width: (u) => {
      const env = Math.sin(Math.min(1, u / 0.92) * Math.PI);
      const cut = flat && u > 0.86 ? 0 : 1;
      return ribbonW * env * cut;
    },
    taper: (s) => Math.sin(s * Math.PI),
    color: ['accent', 'core', 'primary'],
    alpha: flat ? keys([0, 1], [0.85, 1], [0.89, 0]) : keys([0, 0], [0.16, 0.9], [0.74, 0.62], [0.92, 0]),
    glow: 0.86,
    segments: 20,
  });

  const slopeStart = fromSlope(-len * 0.88, 0.08, tilt);
  const slopeEnd = fromSlope(len * 0.88, 0.08, tilt);

  // ---- 5. Puffs of loose clay soil lifting cleanly off the slope where the unspooling sod strip lands flat.
  const nPuffs = Math.round(fx.p.soilPuff * k);
  if (nPuffs > 0) {
    fx.sprites({
      name: 'soilPuffs',
      at: 0.08,
      sprite: 'mote',
      count: nPuffs,
      emit: 0.52,
      life: [0.32, 0.52],
      from: { shape: 'line', from: slopeStart, to: slopeEnd },
      depthOffset: (p) => -0.02 + (p.r[3] - 0.5) * 0.42,
      dir: UP + tilt * 0.6,
      spread: 0.85,
      speed: calm ? [0.18, 0.4] : [0.42, 0.92],
      gravity: calm ? -0.45 : -1.25,
      drag: 1.9,
      size: [0.09, 0.165],
      sizeOver: pix ? keys([0, 0.4], [0.16, 1], [0.78, 0.78], [1, 0]) : keys([0, 0.3], [0.16, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.08, 0.34),
      color: ['accent', 'secondary', 'core'],
      glow: 0.55,
    });
  }

  // ---- 6. Fresh grass blades & damp root crumbs flicking off the spinning roll and settling under real gravity.
  const nBlades = Math.round(fx.p.bladeSpray * k);
  if (nBlades > 0) {
    fx.sprites({
      name: 'grassBlades',
      at: 0.06,
      sprite: 'shard',
      count: nBlades,
      emit: 0.5,
      life: [0.34, 0.56],
      from: { shape: 'line', from: slopeStart, to: slopeEnd },
      depthOffset: (p) => 0.05 + (p.r[3] - 0.5) * 0.48,
      dir: UP - tilt * 0.5,
      spread: 1.35,
      speed: calm ? [0.25, 0.55] : [0.65, 1.35],
      gravity: calm ? 1.2 : 3.4,
      drag: 1.4,
      spin: calm ? undefined : [-4.5, 4.5],
      size: [0.075, 0.13],
      aspect: [1.3, 2.3],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.78, 0.8], [1, 0]) : keys([0, 0.35], [0.15, 1], [1, 0.18]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      color: ['primary', 'core', 'accent'],
      glow: 0.72,
    });
  }

  // ---- 7. Warm sunlit re-greening glow gliding downhill along the freshly laid turf strip.
  fx.light({
    name: 'slopeLight',
    at: 0,
    dur: 1.1,
    pos: [0, 0.15],
    color: 'accent',
    intensity: (u) => {
      const arc = Math.sin(Math.min(1, u / 0.95) * Math.PI);
      const settle = Math.exp(-(((u - 0.68) / 0.16) ** 2)) * 0.65;
      return 0.55 * arc + settle;
    },
    radius: len * 2.1 + 1.2,
  });

  // ---- Earthy unroll & settle feel + turf audio.
  fx.feel({ at: 0.14, shake: 0.03 });
  fx.feel({ at: Math.min(0.88, 0.68 / Math.max(0.7, pace)), shake: 0.055, zoom: 0.018 });
  fx.sound('whoosh', { at: 0.04, volume: 0.36, pitch: 0.76 });
  fx.sound('hit', { at: Math.min(0.88, 0.68 / Math.max(0.7, pace)), volume: 0.4, pitch: 0.65 });
  fx.sound('sparkle', { at: Math.min(0.92, 0.72 / Math.max(0.7, pace)), volume: 0.28, pitch: 1.15 });
}

export default defineEffect({
  id: 'nature.sod-roll-slope-laying',
  title: 'Sod Roll Slope Laying',
  category: 'nature',
  source: 'sod-roll-slope-laying/sod-roll-unspool-cascade',
  use: 'A heavy spiral cylinder of green turf rolls downhill across a bare clay bank, unspooling a waving grass mat that slaps flat with puffs of soil. Place it along a hillside or terrain-restoration stripe.',
  find: {
    en: [
      'sod roll',
      'turf unroll',
      'slope laying',
      'hillside greening',
      'grass roll',
      'lawn strip',
      'clay bank',
      'turf cascade',
      're-greening',
    ],
    zh: ['草皮滚铺', '山坡铺草', '草卷展开', '绿化斜坡', '草坪铺设', '泥土坡面'],
  },
  events: ['spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  // At max params (stripLength 2.55, rollDiameter 0.92, slopeTilt 0.56): quadW 4.03, quadH 3.55; particles stay inside 4.4.
  extentMax: 4.4,
  elemental: true,
  params: {
    unrollSpeed: {
      default: 1,
      min: 0.55,
      max: 1.75,
      about: 'Pace at which the wound turf cylinder rolls downhill and unspools its grass strip along the clay bank.',
    },
    rollDiameter: {
      default: 0.68,
      min: 0.42,
      max: 0.92,
      about: 'Starting radius of the spiral-wound turf cylinder at the top of the slope, in units.',
    },
    stripLength: {
      default: 2.05,
      min: 1.3,
      max: 2.55,
      about: 'Half-length of the bare clay embankment and freshly unrolled turf strip, in units.',
    },
    slopeTilt: {
      default: 0.34,
      min: 0.05,
      max: 0.56,
      about: 'Downhill incline of the bare clay hillside bank, in radians.',
    },
    matThickness: {
      default: 0.34,
      min: 0.2,
      max: 0.48,
      about: 'Depth of the freshly unrolled grass turf mat and underlying clay bank edge, in units.',
    },
    waveBounce: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Amplitude of the flipping wave lifting the unspooling turf mat just behind the roll before it lands flat.',
    },
    soilPuff: {
      default: 20,
      min: 0,
      max: 44,
      about: 'Puffs of loose clay soil lifted along the slope where the unrolling turf mat lands; 0 for none.',
    },
    bladeSpray: {
      default: 18,
      min: 0,
      max: 40,
      about: 'Loose fresh grass blades and root crumbs flicking off the spinning roll onto the bank; 0 for none.',
    },
  },
  variants: {
    freshMeadow: {
      about: 'Spring-emerald turf unrolling across warm terracotta clay with sunlit dew highlights and lively soil puffs.',
      colors: ['#45c956', '#8a5a3c', '#c8ff6b'],
      params: { waveBounce: 1.25, soilPuff: 24 },
    },
    steepTerrace: {
      about: 'Steep embankment with a heavy oversized sod roll cascading briskly downhill and dense soil spray.',
      colors: ['#2fa84f', '#6b4735', '#ffe07d'],
      params: { slopeTilt: 0.54, rollDiameter: 0.88, unrollSpeed: 1.45, soilPuff: 38, bladeSpray: 34 },
    },
    goldenPrairie: {
      about: 'Sun-baked golden prairie grass mat unrolling along a wide ochre slope with fluttering loose blades.',
      colors: ['#d4a83b', '#6e4c2e', '#fff099'],
      params: { stripLength: 2.45, waveBounce: 1.5, bladeSpray: 32 },
    },
    flatLawnPatch: {
      about: 'Nearly level garden turf strip laying smoothly down with gentle wave bounce and no loose dust.',
      speed: 0.85,
      params: { slopeTilt: 0.06, stripLength: 1.5, waveBounce: 0.45, soilPuff: 0 },
      parts: { soilPuffs: { off: true } },
    },
    mossyBank: {
      about: 'Thick jade forest moss roll unspooling slowly down a shaded bank with soft luminous dew.',
      colors: ['#34d399', '#3b3a54', '#7ef9e0'],
      glow: 1.25,
      params: { unrollSpeed: 0.68, stripLength: 1.45, matThickness: 0.44, bladeSpray: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
