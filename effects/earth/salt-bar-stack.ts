import { bump, clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { saltBarCourse, saltCourseGlint, saltSandRamp } from '../../shapes/earth-salt-bar-stack.ts';

type Params =
  | 'barCount'
  | 'slideLength'
  | 'dustPuff'
  | 'rampSlope'
  | 'barThickness'
  | 'rockBounce'
  | 'streakWidth'
  | 'glintStrength';

/** Shared builder for both full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const bars = Math.round(fx.p.barCount);
  const halfW = fx.p.slideLength;
  const halfH = 1.32;
  const dust = fx.p.dustPuff;
  const slope = fx.p.rampSlope;
  const thick = fx.p.barThickness;
  const rock = calm ? 0.15 : fx.p.rockBounce;
  const streakW = fx.p.streakWidth;
  const glintW = fx.p.glintStrength;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // World-space landmarks aligned cleanly with saltSandRamp & saltBarCourse (uv * 1.22)
  const rampTopX = (-0.86 / 1.22) * halfW;
  const rampTopY = ((-0.32 + 0.56 * slope) / 1.22) * halfH;
  const rampBotX = (-0.22 / 1.22) * halfW;
  const rampBotY = (-0.34 / 1.22) * halfH;
  const sandTopY = (-0.32 / 1.22) * halfH;
  const rowLeftX = (-0.18 / 1.22) * halfW;
  const rowRightX = (0.86 / 1.22) * halfW;
  const barTopY = sandTopY + ((0.23 * thick) / 1.22) * halfH;

  // ---- 1. Sun-rippled desert sand flat & wooden caravan loading ramp (clears by 1.48 s)
  const rampEnv = (u: number): number => {
    if (u < 0.08) return 0.35 + 0.65 * ease.outCubic(u / 0.08);
    if (u < 0.85) return 1;
    if (u < 0.96) return 1 - ease.in((u - 0.85) / 0.11);
    return 0;
  };
  fx.shape(saltSandRamp, {
    name: 'sandRamp',
    dur: 1.52,
    pos: [0, 0, -0.04],
    facing: 'upright',
    size: [(u) => halfW * rampEnv(u), (u) => halfH * rampEnv(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 0.85], [0.08, 1], [0.85, 1], [0.96, 0]),
    glow: flat ? 0 : 0.3,
    p: {
      slope,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Pale salt-chalk slide streak trailing down the wooden ramp surface while bars slide
  if (streakW > 0) {
    fx.ribbon({
      name: 'slideStreak',
      at: 0.05,
      dur: 0.90,
      segments: 14,
      path: (s) => [
        rampTopX + (rampBotX + 0.18 * halfW - rampTopX) * s,
        s < 0.72
          ? rampTopY + (rampBotY + 0.06 - rampTopY) * (s / 0.72) + 0.05
          : sandTopY + 0.04,
        0.04,
      ],
      head: ramp(0.08, 1, ease.outCubic),
      tail: keys([0, 0], [0.68, 0.04], [0.95, 1], [1, 1]),
      width: (u) => 0.14 * streakW * fall(0.68, ease.out)(u) * k,
      taper: (s) => ease.out(clamp01(s / 0.18)) * (1 - 0.45 * s),
      color: ['core', 'primary', 'accent'],
      alpha: flat ? keys([0, 1], [0.85, 1], [0.96, 0]) : fall(0.70, ease.out),
      glow: flat ? 0 : 0.65,
    });
  }

  // ---- 3. Pale chiseled rectangular salt bars sliding down the ramp, rocking gently & settling flush
  // Keep quad anchored to sandTopY while bars shrink cleanly down into the sand ahead of ramp retraction
  fx.shape(saltBarCourse, {
    name: 'saltBars',
    at: 0.02,
    dur: 1.36,
    pos: [0, 0, 0.06],
    facing: 'upright',
    size: [halfW, halfH],
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: flat ? 1 : keys([0, 1], [0.84, 1], [0.96, 0]),
    glow: flat ? 0 : 0.48,
    p: {
      bars,
      slope,
      thick,
      rock,
      progress: (u) => clamp01(u / 0.78),
      weight: (u) => keys([0, 1], [0.84, 1], [0.96, 0])(u),
      solid: flat ? 1 : 0,
    },
  });

  // ---- 4. Soft white salt-dust puffs & sand grains kicked up as each bar lands and rocks (real gravity)
  if (dust > 0) {
    // Soft billowing salt-dust puffs blooming up from the sand landing line
    fx.sprites({
      name: 'dustPuffs',
      at: 0.18,
      emit: 0.72,
      sprite: 'puff',
      count: (10 + bars * 2.6) * dust * fx.intensity,
      life: [0.28, 0.46],
      from: { shape: 'line', from: [rowLeftX, sandTopY + 0.05], to: [rowRightX, sandTopY + 0.05] },
      depthOffset: (p) => 0.08 + (p.r[3] - 0.5) * 0.9 * Math.min(1, p.u * 2),
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.75, 1.75],
      drag: 3.2,
      gravity: 3.0,
      size: pixel ? [0.10, 0.16] : flat ? [0.095, 0.155] : [0.14, 0.23],
      sizeOver: keys([0, 0.45], [0.28, 1], [0.76, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.78,
      alphaOver: fall(0.42),
      glow: flat ? 0 : 0.4,
    });
    // Fine sparkling salt & sand grains hopping up and settling back under gravity
    fx.sprites({
      name: 'dustPuffs',
      at: 0.20,
      emit: 0.70,
      sprite: 'mote',
      count: (6 + bars * 2.0) * dust * fx.intensity,
      life: [0.22, 0.40],
      from: { shape: 'line', from: [rowLeftX, sandTopY + 0.04], to: [rowRightX, sandTopY + 0.04] },
      depthOffset: (p) => 0.08 + (p.r[3] - 0.5) * 1.1 * Math.min(1, p.u * 1.8),
      dir: Math.PI / 2,
      spread: 2.4,
      speed: [0.95, 2.2],
      drag: 2.6,
      gravity: 6.4,
      size: pixel ? [0.052, 0.076] : flat ? [0.042, 0.064] : [0.048, 0.075],
      sizeOver: fall(0.32, ease.out),
      color: ['accent', 'secondary'],
      alpha: flat ? 1 : 0.88,
      alphaOver: fall(0.45),
      glow: flat ? 0 : 0.65,
    });
  }

  // ---- 5. Desert crystal sun-glint sweeping across the settled salt bar base row
  if (glintW > 0) {
    fx.shape(saltCourseGlint, {
      name: 'sunGlint',
      at: 0.94,
      dur: 0.42,
      pos: [0.28 * halfW, barTopY, 0.12],
      facing: 'upright',
      size: [halfW * 0.72, 0.48 * Math.min(1.5, glintW)],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat ? 1 : keys([0, 0.2], [0.2, 1], [0.78, 0.85], [0.96, 0]),
      glow: flat ? 0 : 0.88,
      p: {
        sweep: ramp(0, 1, ease.inOut),
        weight: (u) => glintW * keys([0, 0.25], [0.22, 1], [0.74, 0.92], [0.96, 0])(u),
        solid: flat ? 1 : 0,
      },
    });
  }
  fx.light({
    name: 'sunGlint',
    at: 0.94,
    dur: 0.42,
    pos: [0.24 * halfW, barTopY],
    color: 'primary',
    intensity: (u) => bump(0.35)(u) * (0.4 + 0.55 * glintW) * k,
    radius: halfW * 1.4,
  });

  // ---- Audio & grounded settling feel
  fx.sound('pop', { at: 0.22, volume: 0.48, pitch: 0.82 });
  fx.sound('pop', { at: 0.52, volume: 0.50, pitch: 0.86 });
  fx.sound('hit', { at: 0.84, volume: 0.42, pitch: 0.78 });
  fx.sound('sparkle', { at: 0.98, volume: 0.48, pitch: 1.15 });
  if (!calm) {
    fx.feel({ at: 0.86, shake: 0.04 });
  }
}

export default defineEffect({
  id: 'earth.salt-bar-stack',
  title: 'Salt bar stack',
  category: 'earth',
  kind: 'debris',
  objects: ['sandRamp'],
  source: 'salt-bar-stack/salt-bar-first-course-slide',
  use: 'Pale rectangular salt bars slide down a wooden caravan ramp one by one, landing on desert sand with soft white dust puffs and a brief rock before lying still in a flat base row.',
  find: {
    en: ['salt bar', 'salt stack', 'caravan', 'wooden ramp', 'desert sand', 'dust puff', 'base course', 'brick slide', 'earth stack'],
    zh: ['盐砖堆叠', '盐块', '木坡滑落', '沙地尘雾', '商队盐砖', '基底层'],
  },
  events: ['item.drop', 'land'],
  elemental: true,
  timing: 'once',
  duration: 1.65,
  center: [0, -0.06],
  extent: 1.82,
  extentMax: 2.85,
  params: {
    barCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of pale rectangular salt bars sliding down the wooden ramp to form the base row; rounded to a whole number.',
    },
    slideLength: {
      default: 1.6,
      min: 1.0,
      max: 2.25,
      about: 'Half-width of the wooden loading ramp and flat desert sand course the bars slide across, in units.',
    },
    dustPuff: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Volume and density of the white salt-dust puffs and sand grains kicked up as each bar lands; 0 for none.',
    },
    rampSlope: {
      default: 1,
      min: 0.5,
      max: 1.6,
      about: 'Steepness and height of the wooden loading ramp feeding salt bars onto the sand flat.',
    },
    barThickness: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Vertical thickness and slab height of each chiseled rectangular salt bar.',
    },
    rockBounce: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength of the brief rocking wobble each salt bar makes as it settles against its neighbour; 0 lands flat at once.',
    },
    streakWidth: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Width of the pale salt-chalk slide streak trailing down the wooden ramp; 0 for none.',
    },
    glintStrength: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Size and brightness of the desert crystal sun-glint sweeping across the settled base row; 0 for none.',
    },
  },
  variants: {
    caravanSalt: {
      about: 'Sun-bleached ivory salt bars sliding down a warm cedar ramp onto ochre desert sand with soft white dust puffs.',
      colors: ['#f5efe0', '#9e6238', '#f0c26e'],
      params: { barCount: 5, dustPuff: 1.25, glintStrength: 1.3 },
    },
    longCourse: {
      about: 'A wide seven-bar trading course sliding briskly across a long sand bed with lively rocking and billowing dust.',
      colors: ['#e8f4f8', '#78563c', '#d4a96a'],
      params: { barCount: 7, slideLength: 2.15, dustPuff: 1.8, rockBounce: 1.5 },
    },
    steepChute: {
      about: 'Heavy thick pink-halite slabs shooting down a tall steep wooden ramp with bold dust clouds and chalk streaks.',
      colors: ['#ffb8c6', '#6b4238', '#ffd999'],
      params: { barCount: 4, rampSlope: 1.55, barThickness: 1.4, dustPuff: 1.75, streakWidth: 1.65 },
    },
    quietStack: {
      about: 'Three neat slender bars sliding gently onto cool evening sand with no dust puffs, streaks or sun glint.',
      colors: ['#c8d9f0', '#4a556e', '#94b0cf'],
      params: { barCount: 3, dustPuff: 0, streakWidth: 0, glintStrength: 0, rockBounce: 0.35, barThickness: 0.78 },
      volume: 0.5,
    },
    duneGold: {
      about: 'Blazing amber-gold mineral bricks settling under fierce desert glare with wide streaks and bright crystal glints.',
      colors: ['#ffe066', '#8a4f24', '#ff9b42'],
      params: { barCount: 6, glintStrength: 1.75, streakWidth: 1.5, dustPuff: 1.4, rampSlope: 1.2 },
      glow: 1.3,
    },
    cargoCrates: {
      about: 'Four wooden crates slide down a loading ramp one by one and rock to a stop in a row.',
      colors: ['#d58a43', '#87604a', '#928579'],
      scale: 1.18,
      params: {
        barCount: 4,
        slideLength: 1.7,
        rampSlope: 1.28,
        barThickness: 1.43,
        rockBounce: 0.75,
        dustPuff: 0,
        streakWidth: 0,
        glintStrength: 0,
      },
      speed: 0.85,
      glow: 0,
      parts: {},
    },
    metalBlocks: {
      about: 'Heavy steel-grey metal blocks sliding down an iron chute and stacking with a lively bounce and crisp metallic sheen.',
      colors: ['#8e9cad', '#3d4552', '#d8e8fa'],
      params: {
        barCount: 5,
        slideLength: 1.55,
        rampSlope: 1.15,
        barThickness: 1.42,
        rockBounce: 1.8,
        dustPuff: 0.7,
        streakWidth: 0.5,
        glintStrength: 1.7,
      },
      speed: 1.1,
      glow: 1.15,
    },
    glassyRockSlide: {
      about: 'Four glassy blue-green rock blocks slide down a steep ramp and catch a bright glint as they settle in a row.',
      colors: ['#37cdd2', '#203555', '#37628a'],
      scale: 1.23,
      params: {
        barCount: 4,
        slideLength: 1.92,
        rampSlope: 1.48,
        barThickness: 1.4,
        rockBounce: 0.46,
        dustPuff: 0,
        streakWidth: 0.24,
        glintStrength: 0.85,
      },
      speed: 0.85,
      glow: 0.16,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
