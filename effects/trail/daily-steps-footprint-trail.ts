import { clamp01, defineEffect, ease, fade, fall, keys, lerp, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { dewFootprint, dewMeadowField, dewSparkleStar, sunriseHedgeWash } from '../../shapes/trail-daily-steps-footprint-trail.ts';

type Params =
  | 'printCount'
  | 'dewSparkle'
  | 'stepGap'
  | 'printSize'
  | 'strideWidth'
  | 'pathCurve'
  | 'sunRays'
  | 'dewDrops';

const DURATION = 1.65;

function fieldReveal(u: number, flat: boolean): number {
  if (u < 0.11) {
    const k = ease.outCubic(u / 0.11);
    return flat && k < 0.22 ? 0 : k;
  }
  if (u < 0.87) return 1;
  if (u < 0.96) {
    const k = 1 - ease.inCubic((u - 0.87) / 0.09);
    return flat && k < 0.22 ? 0 : k;
  }
  return 0;
}

function buildTrail(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const count = Math.round(fx.p.printCount);
  const gap = fx.p.stepGap;
  const halfSpan = 0.5 * (count - 1) * gap;
  const pSize = fx.p.printSize;
  const strideW = fx.p.strideWidth;
  const curveAmp = fx.p.pathCurve;
  const sparkleScale = fx.p.dewSparkle * (calm ? 0.68 : 1);
  const rayStrength = fx.p.sunRays * (calm ? 0.72 : 1);

  // Helper for the gentle curved meadow path along +x.
  const pathCenterY = (x: number): number => {
    const nx = x / Math.max(halfSpan + 0.55, 0.8);
    return Math.sin(nx * 2.2) * curveAmp * 0.48;
  };
  const pathAngle = (x: number): number => {
    const dx = 0.08;
    return Math.atan2(pathCenterY(x + dx) - pathCenterY(x - dx), 2 * dx);
  };

  // Steady beat across all footprints: prints press in one after another from 0.08 s to 0.74 s,
  // and the final print holds & sparkles longest (until 1.42 s) with spotless empty margin before 1.65 s!
  const firstStepAt = 0.08;
  const lastStepAt = 0.74;
  const stepBeat = count > 1 ? (lastStepAt - firstStepAt) / (count - 1) : 0;

  // 1. First-light sunrise disc clearing the low hedge BEHIND the meadow and footprints.
  const fieldDur = 1.50;
  const fieldHalfW = (halfSpan + 0.82) / 0.78;
  const fieldHalfH = Math.max(0.94, 0.60 + Math.abs(curveAmp) * 0.50 + strideW * 0.58);
  const rayDur = 1.38;
  const rayHalfW = Math.max(fieldHalfW * 0.92, 2.0);
  const rayHalfH = Math.max(1.22, fieldHalfH * 1.12);
  fx.shape(sunriseHedgeWash, {
    name: 'sunriseWash',
    at: 0.02,
    dur: rayDur,
    pos: [0, 0.46, -1.55],
    facing: 'upright',
    size: [rayHalfW, rayHalfH],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: calm ? 0.42 : 0.72,
    alpha: flat ? 1 : fade(0.14, 0.26),
    p: {
      sweep: ramp(0, 1, ease.inOut),
      strength: (u) => {
        const env = u < 0.18 ? ease.outCubic(u / 0.18) : u < 0.74 ? 1 : 1 - ease.inCubic((u - 0.74) / 0.26);
        const v = env * Math.min(1, rayStrength * 0.78);
        return flat && v < 0.20 ? 0 : v;
      },
    },
  });

  // 2. Morning dew-covered meadow grass field beneath the walking trail.
  fx.shape(dewMeadowField, {
    name: 'dewField',
    space: 'ground',
    at: 0,
    dur: fieldDur,
    pos: [0, -0.10],
    size: [fieldHalfW, fieldHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.20,
    alpha: flat ? 1 : fade(0.08, 0.18),
    p: {
      curve: curveAmp,
      sweep: ramp(0, 1, ease.outCubic),
      reveal: (u) => fieldReveal(u, flat),
      warmth: rayStrength,
    },
  });

  // 3. Delicate glistening dew thread connecting the stepping prints along the morning grass path.
  const wakeDur = Math.max(0.58, lastStepAt - firstStepAt + 0.34);
  const wakeW = (0.075 + 0.036 * sparkleScale) * (pixel ? 1.15 : 1);
  fx.ribbon({
    name: 'stepTrail',
    space: 'ground',
    at: firstStepAt,
    dur: wakeDur,
    segments: 28,
    path: (s) => {
      const x = lerp(-halfSpan - 0.08, halfSpan + 0.08, s);
      // Dew thread hovers just above the meadow floor: z is height in ground space.
      const lift = 0.05 + 0.075 * Math.sin(clamp01(s) * Math.PI);
      return [x, pathCenterY(x) - 0.10, lift];
    },
    head: ramp(0.06, 1, ease.out),
    tail: ramp(0, 0.96, ease.inOut),
    width: (u) => {
      const env = u < 0.14 ? ease.out(u / 0.14) : u < 0.70 ? 1 : 1 - ease.in((u - 0.70) / 0.30);
      const w = wakeW * env * (calm ? 0.65 : 1);
      return flat && w < 0.032 ? 0 : w;
    },
    taper: (s) => Math.sin(clamp01(s) * Math.PI),
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : fade(0.08, 0.26),
    glow: 0.72,
  });

  // 4 & 5. Bold sequential alternating pressed footprints + pinned sunrise dew sparkles (last print sparkles longest!).
  const printBox = 0.56 * pSize * (pixel ? 1.06 : 1);
  const baseSparkle = (0.34 + 0.08 * pSize) * sparkleScale * (pixel ? 0.95 : 1) * k;
  const rotJitter = fx.rand.range(-0.14, 0.14);

  for (let i = 0; i < count; i += 1) {
    const isLast = i === count - 1;
    const px = -halfSpan + i * gap;
    const side = i % 2 === 0 ? 1 : -1;
    const py = pathCenterY(px) - 0.10 + side * strideW * 0.5;
    const ang = pathAngle(px) + side * 0.07;
    const stepAt = firstStepAt + i * stepBeat;

    // Earlier prints hold cleanly for a few beats then fade into the grass; the final print holds longest
    // while finishing safely before the meadow closes so it always settles into the grass!
    const printDur = isLast
      ? Math.min(0.62, 1.36 - stepAt)
      : Math.min(0.56, Math.max(0.40, 1.24 - stepAt));

    fx.shape(dewFootprint, {
      name: 'footprints',
      space: 'ground',
      at: stepAt,
      dur: printDur,
      pos: [px, py],
      size: printBox,
      rot: ang,
      color: 'primary',
      color2: 'accent',
      color3: 'core',
      glow: isLast ? 0.64 : 0.46,
      alpha: flat ? 1 : fade(0.08, 0.26),
      p: {
        side,
        press: (u) => {
          const v = u < 0.16 ? ease.outBack(u / 0.16) : u < 0.70 ? 1 : 1 - ease.inCubic((u - 0.70) / 0.30);
          const clamped = clamp01(v);
          return flat && clamped < 0.24 ? 0 : clamped;
        },
        catchLight: (u) => {
          if (isLast) {
            const env = u < 0.15 ? ease.out(u / 0.15) : u < 0.74 ? 0.84 + 0.16 * Math.sin(u * 14) : 1 - (u - 0.74) / 0.26;
            return clamp01(env);
          }
          return clamp01(u < 0.2 ? ease.out(u / 0.2) : 1 - (u - 0.2) / 0.8);
        },
      },
    });

    // Sunlit dewdrop sparkle star on each footprint's sunlit rim — the last print sparkles bigger and much longer!
    const sparkDur = isLast ? Math.min(0.60, 1.35 - stepAt) : 0.28;
    const sparkSize = baseSparkle * (isLast ? 1.50 : 0.92);
    const rimOffX = Math.cos(ang) * printBox * 0.28 - Math.sin(ang) * printBox * 0.14;
    const rimOffY = Math.sin(ang) * printBox * 0.28 + Math.cos(ang) * printBox * 0.14;

    fx.shape(dewSparkleStar, {
      name: 'dewSparkles',
      space: 'ground',
      facing: 'camera',
      at: stepAt + 0.02,
      dur: sparkDur,
      pos: [px + rimOffX, py + rimOffY, 0.09],
      size: sparkSize,
      rot: calm ? 0 : ramp(rotJitter - 0.22, rotJitter + (isLast ? 0.65 : 0.28), ease.outCubic),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 1,
      alpha: flat ? 1 : fade(0.08, 0.28),
      p: {
        open: (u) => {
          if (isLast) {
            const rise = u < 0.14 ? ease.outCubic(u / 0.14) : 1;
            const fallOut = u > 0.68 ? 1 - ease.inCubic((u - 0.68) / 0.32) : 1;
            const twinkle = calm ? 0.92 : 0.74 + 0.26 * Math.cos((u - 0.14) * Math.PI * 3.5);
            const v = rise * fallOut * twinkle;
            return flat && v < 0.24 ? 0 : v;
          }
          const v = u < 0.24 ? ease.outCubic(u / 0.24) : 1 - ease.in((u - 0.24) / 0.76);
          return flat && v < 0.24 ? 0 : v;
        },
        pulse: (u) => (isLast ? 0.5 + 0.5 * Math.sin(u * 12) : 1 - u),
      },
    });
  }

  // 6. Glittering kicked-up dew droplets (real gravity & floor bounce) + rising dawn mist motes.
  const dropTotal = fx.p.dewDrops * fx.intensity * (calm ? 0.45 : 1);
  if (dropTotal >= 0.5) {
    const dropletCount = Math.max(1, dropTotal * 0.6);
    const mistCount = Math.max(1, dropTotal * 0.4);
    const emitWin = Math.max(0.32, lastStepAt - firstStepAt + 0.08);
    const dropSizeCurve = flat
      ? keys([0, 0.45], [0.22, 1], [0.70, 0.55], [0.701, 0])
      : keys([0, 0.4], [0.2, 1], [1, 0]);
    const mistSizeCurve = flat
      ? keys([0, 0.5], [0.25, 1], [0.72, 0.5], [0.721, 0])
      : keys([0, 0.4], [0.25, 1], [1, 0]);

    // Falling dew droplets kicked off the grass blades by each step.
    fx.sprites({
      name: 'dewDrops',
      sprite: 'spark',
      at: firstStepAt + 0.02,
      emit: emitWin,
      count: dropletCount,
      life: [0.28, 0.48],
      from: { shape: 'line', from: [-halfSpan, pathCenterY(-halfSpan)], to: [halfSpan, pathCenterY(halfSpan)] },
      depthOffset: (p) => (p.r[3] - 0.5) * 0.8 * p.u,
      dir: Math.PI * 0.45,
      spread: 1.4,
      speed: [0.75, 1.85],
      drag: 1.8,
      gravity: 4.6,
      size: [0.06, 0.105],
      aspect: pixel ? [1, 1.2] : [1.3, 2.0],
      sizeOver: dropSizeCurve,
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      glow: 0.92,
    });

    // Buoyant warm morning mist motes rising gently off the sunlit dew field.
    fx.sprites({
      name: 'dewDrops',
      sprite: 'mote',
      at: firstStepAt,
      emit: emitWin + 0.14,
      count: mistCount,
      life: [0.34, 0.54],
      from: { shape: 'box', w: halfSpan * 1.9, h: 0.55, at: [0, 0.06] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0 * p.u,
      dir: Math.PI * 0.5,
      spread: 1.8,
      speed: [0.22, 0.72],
      drag: 2.2,
      gravity: -0.95,
      size: [0.065, 0.115],
      sizeOver: mistSizeCurve,
      color: ['accent', 'primary', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.15, 0.35),
      glow: 0.78,
    });
  }

  // 7. Morning sunrise light, subtle final-step feel, and steady rhythmic step + dew sparkle audio.
  const lastX = halfSpan;
  const lastY = pathCenterY(lastX);
  fx.light({
    name: 'dawnLight',
    at: firstStepAt,
    dur: 1.38,
    pos: [lastX * 0.35, lastY + 0.15],
    color: 'accent',
    intensity: (u) => 1.35 * fade(0.16, 0.32)(u),
    radius: 4.6,
  });

  if (!calm) {
    fx.feel({ at: lastStepAt, shake: 0.03, zoom: 0.015 });
  }

  // Steady rhythmic soft dew step beats + bright sunrise sparkle chime on the final long-sparkling footprint.
  const beatSamples = Math.min(4, count);
  for (let b = 0; b < beatSamples; b += 1) {
    const f = beatSamples > 1 ? b / (beatSamples - 1) : 1;
    fx.sound('pop', {
      at: lerp(firstStepAt, lastStepAt, f),
      pitch: 0.84 + f * 0.24,
      volume: 0.30,
    });
  }
  fx.sound('sparkle', { at: lerp(firstStepAt, lastStepAt, 0.5), pitch: 1.05, volume: 0.28 });
  fx.sound('sparkle', { at: lastStepAt + 0.03, pitch: 1.32, volume: 0.48 });
}

export default defineEffect({
  id: 'trail.daily-steps-footprint-trail',
  title: 'Daily Steps Footprint Trail',
  category: 'trail',
  kind: 'trace',
  objects: [],
  use: 'A steady chain of alternating footprints presses into sunrise-lit morning dew, with the final print sparkling longest.',
  find: {
    en: ['footprint trail', 'daily steps', 'morning dew', 'sunrise footprints', 'walking path', 'dew sparkle', 'step tracker'],
    zh: ['每日步数足迹', '晨露脚印', '日出足迹链', '步伐轨迹', '露珠闪光'],
  },
  events: ['footstep', 'dash', 'checkpoint'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  extentMax: 4.35,
  source: 'daily-steps-footprint-trail/sunrise-dew-footprint-chain',
  params: {
    printCount: { default: 6, min: 3, max: 8, about: 'How many alternating footprints press into the dewy meadow along the trail, from 3 to 8.' },
    dewSparkle: { default: 1, min: 0.45, max: 1.8, about: 'Size and prominence of the sunrise dew sparkles catching on each print and lingering on the last one.' },
    stepGap: { default: 0.62, min: 0.42, max: 0.84, about: 'Forward stride distance between consecutive footprints along the trail, in units.' },
    printSize: { default: 1, min: 0.65, max: 1.45, about: 'Scale of each pressed footprint oval in the morning dew.' },
    strideWidth: { default: 0.34, min: 0.14, max: 0.62, about: 'Lateral separation between alternating left and right footprints, in units.' },
    pathCurve: { default: 0.35, min: -0.75, max: 0.75, about: 'Gentle vertical curve of the walking trail across the dew meadow; 0 walks straight.' },
    sunRays: { default: 1, min: 0.35, max: 1.75, about: 'Strength and reach of the first-light sunrise rays slanting across the dewy grass.' },
    dewDrops: { default: 18, min: 0, max: 36, about: 'How many glittering dew droplets and morning mist motes lift off the steps; 0 for none.' },
  },
  variants: {
    goldenDawn: {
      about: 'Warm honey-gold sunrise rays and abundant sparkling dew across a long eight-step morning walk.',
      colors: ['#ffd970', '#2f6e49', '#fff2b0', '#ffffff'],
      params: { printCount: 8, dewSparkle: 1.45, sunRays: 1.5, dewDrops: 30, pathCurve: 0.5 },
      glow: 1.2,
    },
    frostMeadow: {
      about: 'Crisp pale-blue frosted grass with brisk, wide-spaced boot prints and sharp icy rim sparkles.',
      colors: ['#9be3ff', '#315382', '#e0f7ff', '#ffffff'],
      params: { printCount: 5, stepGap: 0.78, printSize: 1.25, dewSparkle: 1.35, dewDrops: 12 },
      speed: 1.2,
    },
    roseHorizon: {
      about: 'Soft pink-amber daybreak curving gently across a wide meadow with slow, lingering final sparkles.',
      colors: ['#ff9ec4', '#5c3c6b', '#ffe08a', '#fff9eb'],
      params: { printCount: 6, pathCurve: -0.6, strideWidth: 0.52, sunRays: 1.45, dewDrops: 22 },
      speed: 0.8,
    },
    dryPath: {
      about: 'Compact, brisk four-step trail with subtle glints and no airborne dew spray for clean UI step feedback.',
      colors: ['#8ef0b2', '#265947', '#d8ffd1', '#ffffff'],
      params: { printCount: 4, stepGap: 0.52, printSize: 0.85, sunRays: 0.55, dewDrops: 0 },
      parts: { dewDrops: { off: true } },
      speed: 1.35,
      volume: 0.7,
    },
    dewSparkleGrass: {
      about: 'Softly fading silver-mint dew sparkles and drifting mist motes scattered across lush green meadow grass without footprints.',
      colors: ['#5ec97e', '#1f6638', '#d6fff2', '#ffffff'],
      params: { printCount: 7, dewSparkle: 1.3, stepGap: 0.54, strideWidth: 0.62, pathCurve: -0.25, sunRays: 0.4, dewDrops: 34 },
      parts: {
        footprints: { off: true },
        stepTrail: { off: true },
        sunriseWash: { off: true },
        dewField: { stretch: [0.95, 1.38] },
        dewSparkles: { colors: ['#b8f6ff', '#e8ffff', '#ffffff'], size: 0.98 },
      },
      speed: 0.8,
      glow: 1.1,
    },
    meadowGlintTrail: {
      about: 'A bright curving dew-glint ribbon and tight line of sunlit sparkles sweeping across meadow grass without footprints.',
      colors: ['#a8f078', '#2a753c', '#f2ffba', '#ffffff'],
      params: { printCount: 7, dewSparkle: 1.05, stepGap: 0.64, strideWidth: 0.14, pathCurve: 0.68, sunRays: 0.75, dewDrops: 26 },
      parts: {
        footprints: { off: true },
        sunriseWash: { off: true },
        stepTrail: { size: 1.85, colors: ['#e8ff9e', '#469e4d', '#ffffff'] },
      },
      speed: 1.15,
      glow: 1.25,
    },
  },
  build(fx) {
    buildTrail(fx, false);
  },
  reduced(fx) {
    buildTrail(fx, true);
  },
});
