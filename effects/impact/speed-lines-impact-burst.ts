import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import {
  boContactStar,
  boRadialSpeedFan,
  boShieldPad,
  boStaffTip,
} from '../../shapes/impact-speed-lines-impact-burst.ts';

type Params =
  | 'rayCount'
  | 'rayLength'
  | 'fadeSpeed'
  | 'fanSpread'
  | 'rayThickness'
  | 'padRecoil'
  | 'sparkCount'
  | 'dustCount';

const DURATION = 0.72;

/** Shared builder for full and reduced-motion versions (`calm` softens recoil shudder and omits camera shake/zoom). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { rayCount, rayLength: rayLen, fadeSpeed: fadeSpd, fanSpread: spread, rayThickness: thick, padRecoil: recoil, sparkCount, dustCount } = fx.p as Record<Params, number>;
  const rays = Math.max(4, Math.round(rayCount));
  const height = 1.36;
  const inset = height * (2 - Math.sqrt(3));
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Contact point is at [0, 0]; bo staff thrusts in along +x and stops dead against the padded shield on the right.
  // Ray fan lifetime shortens cleanly with higher fadeSpeed, always finishing cleanly before DURATION (0.72 s).
  const rayDur = Math.max(0.24, Math.min(0.58, 0.48 / fadeSpd));
  const sceneOpen = keys([0, 0.25], [0.06, 1], [0.66, 1], [0.80, 0]);
  const shapeSizeEnv = keys([0, 1], [0.78, 1], [0.86, 0]);
  const shapeAlphaEnv = keys([0, 1], [0.79, 1], [0.86, 0]);

  // ---- 1. Curved padded sparring shield absorbing the dead-stop strike (`paddedShield`)
  const shieldPosAt = (u: number): Vec3 => {
    const push = 0.12 * recoil * keys([0, 0], [0.08, 1], [0.35, 0.82], [1, 0.48])(u);
    const vib = calm ? 0 : (u > 0.04 && u < 0.28 ? Math.sin(u * 90) * 0.018 * recoil : 0);
    return [0.28 + push + vib, height, 0.14 * padScale(u) - inset];
  };
  const padScale = (u: number) => (0.24 + 0.76 * sceneOpen(u)) * shapeSizeEnv(u);
  const shieldDent = keys([0, 0.15], [0.07, 1], [0.32, 0.72], [0.82, 0.2], [1, 0]);
  fx.mesh({
    name: 'paddedShield', dur: DURATION, color: 'secondary', fallback: 'none',
    pos: [0, inset, height], radius: u => shieldPosAt(u)[0]!, rot: 0, variation: 0,
    size: padScale, alpha: u => shapeAlphaEnv(u) * sceneOpen(u),
    geometry: { kind: 'extrude', depth: 0.27, bevel: 0.035, outline: [
      [-0.19, -0.52], [-0.12, -0.64], [0.15, -0.64], [0.24, -0.54], [0.3, -0.23], [0.32, 0],
      [0.3, 0.23], [0.24, 0.54], [0.15, 0.64], [-0.12, 0.64], [-0.19, 0.52], [-0.1, 0],
    ] },
  });
  fx.shape(boShieldPad, {
    facing: 'upright',
    name: 'paddedShield',
    dur: DURATION,
    pos: shieldPosAt,
    size: [
      (u) => 0.52 * shapeSizeEnv(u),
      (u) => 0.88 * shapeSizeEnv(u),
    ],
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlphaEnv,
    glow: flat ? 0.1 : 0.42,
    p: {
      dent: (u) => shieldDent(u) * Math.min(1.2, 0.65 + 0.35 * recoil),
      open: sceneOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Bo staff tip snapping in from -x and stopping dead at [0, 0] (`boStaff`)
  const staffPosAt = (u: number): Vec3 => {
    // Thrusts sharply forward to contact right against the shield face at u = 0.06, stops dead, then withdraws.
    const thrust = keys([0, -0.32], [0.06, 0], [0.64, -0.02], [0.86, -0.22], [1, -0.26])(u);
    const jar = calm ? 0 : (u > 0.06 && u < 0.24 ? Math.sin(u * 105) * 0.015 : 0);
    return [-0.62 + thrust, height + jar, 0.05 * staffScale(u) - inset];
  };
  const staffScale = (u: number) => (0.22 + 0.78 * sceneOpen(u)) * shapeSizeEnv(u);
  fx.mesh({
    name: 'boStaff', dur: DURATION, color: 'primary', fallback: 'none',
    pos: [-1, inset, height], radius: u => 1 + staffPosAt(u)[0]!, rot: 0, variation: 0,
    size: staffScale, alpha: u => shapeAlphaEnv(u) * sceneOpen(u),
    geometry: { kind: 'extrude', depth: 0.09, bevel: 0.018,
      outline: [[-0.69, -0.06], [0.63, -0.038], [0.63, 0.038], [-0.69, 0.06]] },
  });
  fx.shape(boStaffTip, {
    facing: 'upright',
    name: 'boStaff',
    dur: DURATION,
    pos: staffPosAt,
    size: [
      (u) => 0.84 * shapeSizeEnv(u),
      (u) => 0.32 * shapeSizeEnv(u),
    ],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: shapeAlphaEnv,
    glow: flat ? 0.12 : 0.58,
    p: {
      flash: keys([0, 0.2], [0.06, 1], [0.32, 0.45], [0.85, 0]),
      open: sceneOpen,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 3. Curved compression shock arcs hugging the shield face (`shockArc`)
  const arcDur = Math.min(0.56, rayDur * 0.95);
  const arcWidthEnv = keys([0, 0.2], [0.10, 1], [0.62, 0.65], [0.90, 0], [1, 0]);
  const arcAlphaEnv = keys([0, 1], [0.88, 1], [0.96, 0]);
  const makeArcPath = (xOff: number, spanY: number, bowAmt: number) => (s: number, u: number): Vec3 => {
    const t = s * 2 - 1; // -1..+1 vertically
    const exp = ease.outCubic(u);
    const x = xOff + (0.08 + 0.18 * recoil) * exp + bowAmt * (1 - t * t);
    const y = t * spanY * (0.62 + 0.44 * exp);
    return [x, height + y, 0.16 + bowAmt * (1 - t * t) * exp - inset];
  };
  fx.ribbon({
    name: 'shockArc',
    at: 0.02,
    dur: arcDur,
    path: makeArcPath(0.06, 0.78, -0.14),
    head: 1,
    tail: 0,
    width: (u) => (flat ? 0.085 : 0.115) * thick * arcWidthEnv(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'accent'],
    alpha: (u) => (flat ? 1 : 0.85) * arcAlphaEnv(u),
    glow: flat ? 0.15 : 0.95,
    segments: 14,
  });
  fx.ribbon({
    name: 'shockArc',
    at: 0.04,
    dur: arcDur - 0.02,
    path: makeArcPath(0.16, 0.62, -0.10),
    head: 1,
    tail: 0,
    width: (u) => (flat ? 0.065 : 0.085) * thick * arcWidthEnv(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['primary', 'secondary'],
    alpha: (u) => (flat ? 1 : 0.72) * arcAlphaEnv(u),
    glow: flat ? 0.12 : 0.78,
    segments: 12,
  });

  // ---- 4. Stepped radial speed-line fan snapping out from the contact point (`radialRays`)
  const fanQuad = 1.50 * rayLen;
  const fanThin = keys([0, 0.25], [0.10, 1], [0.42, 0.85], [0.88, 0], [1, 0]);
  const fanSizeEnv = keys([0, 1], [0.86, 1], [0.95, 0]);
  const fanAlphaEnv = keys([0, 1], [0.88, 1], [0.95, 0]);
  for (const group of [0, 1, 2]) {
    const turn = (group - 1) * 0.29 * spread;
    fx.shape(boRadialSpeedFan, {
      name: 'radialRays',
      at: 0.02,
      dur: rayDur,
      pos: [0, height, 0.07 - inset], facing: [turn, -turn * 0.6, 1],
      size: (u) => fanQuad * fanSizeEnv(u),
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      alpha: fanAlphaEnv,
      glow: flat ? 0.15 : 0.95,
      p: {
        rays, group,
        spread: Math.min(2.65, 1.85 * spread),
        reach: ramp(0.12, 1.0, ease.outExpo),
        thin: fanThin,
        thick,
        phase,
        solid: flat ? 1 : 0,
      },
    });
  }

  // ---- 5. Crisp contact starburst flash & light at [0, 0] (`impactFlash`)
  const flashDur = Math.max(0.18, Math.min(0.32, 0.25 / fadeSpd));
  fx.shape(boContactStar, {
    name: 'impactFlash',
    at: 0.01,
    dur: flashDur,
    pos: [0.02, height, 0.15 - inset], facing: 'upright',
    size: (u) => (0.56 + 0.18 * rayLen) * keys([0, 1], [0.82, 1], [0.95, 0])(u),
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: keys([0, 1], [0.82, 1], [0.96, 0]),
    glow: flat ? 0.15 : 1,
    p: {
      radius: ramp(0.28, 0.72, ease.outCubic),
      open: keys([0, 0.3], [0.15, 1], [0.75, 0.5], [0.92, 0], [1, 0]),
      solid: flat ? 1 : 0,
    },
  });
  fx.light({
    name: 'impactFlash',
    at: 0.01,
    dur: Math.min(0.45, rayDur),
    pos: [0, height],
    color: 'core',
    intensity: (u) => 1.35 * keys([0, 0.4], [0.12, 1], [1, 0])(u) * fx.intensity,
    radius: 2.2 * rayLen,
  });

  // ---- 6. Sharp kinetic sparks snapping out along the fan rays (`hitSparks`)
  if (sparkCount > 0) {
    const sparkLifeMax = Math.max(0.22, Math.min(0.56, 0.44 / fadeSpd));
    const sparkSizeOver = keys([0, 1], [0.65, 0.75], [1, 0]);
    fx.sprites({
      name: 'hitSparks',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(2, Math.round(sparkCount * 0.6 * k)),
      emit: 0.03,
      life: [sparkLifeMax * 0.55, sparkLifeMax],
      from: { shape: 'point', at: [0, height] },
      depthOffset: p => 0.07 - inset + (p.r[3]! - 0.5) * rayLen * ease.outCubic(p.u),
      dir: Math.PI,
      spread: Math.min(4.8, 3.2 * spread),
      speed: [2.2 * rayLen, 4.4 * rayLen],
      gravity: 3.8,
      drag: 4.8,
      size: [0.044, 0.078],
      aspect: pix ? [1.1, 1.5] : [2.4, 4.2],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'primary'],
      glow: flat ? 0.15 : 1,
    });
    fx.sprites({
      name: 'hitSparks',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(2, Math.round(sparkCount * 0.4 * k)),
      emit: 0.03,
      life: [sparkLifeMax * 0.5, sparkLifeMax * 0.92],
      from: { shape: 'point', at: [0, height] },
      depthOffset: p => 0.07 - inset + (p.r[3]! - 0.5) * rayLen * ease.outCubic(p.u),
      dir: Math.PI,
      spread: Math.min(4.8, 3.0 * spread),
      speed: [1.8 * rayLen, 3.8 * rayLen],
      gravity: 3.8,
      drag: 4.5,
      size: [0.042, 0.072],
      aspect: pix ? [1.0, 1.4] : [2.2, 3.8],
      sizeOver: sparkSizeOver,
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 1,
    });
  }

  // ---- 7. Chalk & padding dust motes knocked off the shield face (`padMotes`)
  if (dustCount > 0) {
    const dustLifeMax = Math.max(0.24, Math.min(0.54, 0.44 / fadeSpd));
    const dustSizeOver = keys([0, 0.4], [0.22, 1], [0.75, 0.78], [1, 0]);
    fx.sprites({
      name: 'padMotes',
      at: 0.06,
      sprite: 'puff',
      count: Math.max(2, Math.round(dustCount * 0.55 * k)),
      emit: 0.05,
      life: [dustLifeMax * 0.55, dustLifeMax],
      from: { shape: 'line', from: [0.10, height - 0.40], to: [0.10, height + 0.40] },
      depthOffset: p => 0.14 - inset + (p.r[3]! - 0.5) * recoil * 0.4 * p.u,
      dir: Math.PI,
      spread: 2.0,
      speed: [0.95 * recoil, 1.85 * recoil],
      gravity: 2.6,
      drag: 3.4,
      size: [0.052, 0.088],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.1, 0.4),
      color: ['secondary', 'core'],
      glow: flat ? 0.1 : 0.55,
    });
    fx.sprites({
      name: 'padMotes',
      at: 0.05,
      sprite: 'mote',
      count: Math.max(2, Math.round(dustCount * 0.45 * k)),
      emit: 0.06,
      life: [dustLifeMax * 0.5, dustLifeMax * 0.9],
      from: { shape: 'disc', r: 0.24, at: [0.08, height] },
      depthOffset: p => 0.1 - inset + (p.r[3]! - 0.5) * recoil * 0.52 * p.u,
      dir: Math.PI,
      spread: 2.6,
      speed: [1.0 * recoil, 2.1 * recoil],
      gravity: 2.8,
      drag: 3.2,
      size: [0.038, 0.066],
      sizeOver: dustSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.38),
      color: ['core', 'accent'],
      glow: flat ? 0.15 : 0.85,
    });
  }

  // ---- Audio & punchy martial-arts impact feel
  fx.sound('hit', { at: 0.01, pitch: 1.05, volume: 0.7 });
  fx.sound('heavy', { at: 0.02, pitch: 0.85, volume: 0.45 });
  fx.sound('whoosh', { at: 0.03, pitch: 1.55, volume: 0.35 });
  if (!calm) {
    fx.feel({ at: 0.01, shake: 0.14, hitstop: 42, zoom: 0.035 });
  }
}

export default defineEffect({
  id: 'impact.speed-lines-impact-burst',
  title: 'Speed Lines Impact Burst',
  category: 'impact',
  kind: 'spray',
  center: [0, 1.36],
  objects: ['paddedShield', 'boStaff'],
  source: 'speed-lines-impact-burst/bo-staff-tip-radial-rays',
  use: 'A bo staff tip stops dead against a padded shield and snaps out a stepped fan of thin radial speed rays that rapidly thin away; play for blocked strikes, counters, or crisp comic hits.',
  find: {
    en: [
      'speed lines',
      'impact burst',
      'bo staff',
      'radial rays',
      'padded shield',
      'block hit',
      'comic impact',
      'martial arts',
      'parry burst',
    ],
    zh: ['速度线', '冲击爆发', '长棍撞击', '放射射线', '护盾格挡', '漫画打击', '武术反击'],
  },
  events: ['hit.blocked', 'hit.heavy', 'shield.hit'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.65,
  elemental: true,
  params: {
    rayCount: {
      default: 11,
      min: 6,
      max: 18,
      about: 'Number of stepped radial speed rays snapping out from the staff-tip contact point; rounded to a whole number.',
    },
    rayLength: {
      default: 1.0,
      min: 0.55,
      max: 1.55,
      about: 'Reach of the stepped radial speed-line fan outward from the contact point.',
    },
    fadeSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'How quickly the snapped radial speed-line fan thins away to nothing after impact.',
    },
    fanSpread: {
      default: 1.0,
      min: 0.55,
      max: 1.45,
      about: 'Angular spread of the radial speed-line fan around the contact point.',
    },
    rayThickness: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'Thickness of the individual radial speed lines before they thin away.',
    },
    padRecoil: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'How deeply the padded sparring shield bows and recoils from the dead-stop strike.',
    },
    sparkCount: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Kinetic sparks snapping outward along the speed-line fan; 0 for none.',
    },
    dustCount: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Chalk and pad dust motes knocked loose from the shield face; 0 for none.',
    },
  },
  variants: {
    mangaInk: {
      about: 'High-contrast cobalt, gold and crisp white comic impact rays with dense needles and sharp hitstop.',
      colors: ['#38b6ff', '#2d3b66', '#ffd447'],
      params: { rayCount: 16, rayLength: 1.35, rayThickness: 0.75, sparkCount: 24, padRecoil: 1.35 },
      hitstop: 1.4,
      shake: 1.3,
    },
    heavyParry: {
      about: 'A thick crimson-and-amber heavy parry burst with wide fan spread, deep pad recoil and heavy sparks.',
      colors: ['#ff5c47', '#6e2c3b', '#ffcf4d'],
      params: { rayCount: 9, rayLength: 1.45, rayThickness: 1.65, fanSpread: 1.35, padRecoil: 1.7, sparkCount: 32 },
      pitch: 0.8,
      shake: 1.6,
    },
    jadeDojo: {
      about: 'A clean jade-green sparring counter with crisp medium rays and brisk, tidy thinning.',
      colors: ['#4ee8a8', '#2a5e52', '#ffe97d'],
      params: { rayCount: 12, fadeSpeed: 1.6, rayLength: 0.9, dustCount: 16, sparkCount: 14 },
      pitch: 1.15,
    },
    cleanSnap: {
      about: 'Pure graphic speed lines and contact burst with no flying sparks or pad dust, for ultra-crisp comic reads.',
      colors: ['#a8d8ff', '#4b5575', '#ff6ba8'],
      params: { rayCount: 14, rayThickness: 1.15, sparkCount: 0, dustCount: 0 },
      parts: { hitSparks: { off: true }, padMotes: { off: true } },
      volume: 0.75,
    },
    whiteFlashArc: {
      about: 'A white contact flash fades to a curved white line with a charcoal shadow.',
      colors: ['#3b4351', '#222a37', '#ffffff'],
      scale: 1.55,
      params: { rayLength: 0.95, rayThickness: 1.25, padRecoil: 1.8, fadeSpeed: 0.9, sparkCount: 0, dustCount: 0 },
      parts: { paddedShield: { off: true }, boStaff: { off: true }, radialRays: { off: true } },
      glow: 1.15,
      shake: 0,
      zoom: 0,
    },
    slowImpact: {
      about: 'Dramatic slow-motion violet-and-cyan staff collision holding the stepped ray fan wide before thinning.',
      colors: ['#b46cff', '#3d336e', '#5cf2ff'],
      speed: 0.65,
      params: { rayCount: 15, rayLength: 1.48, fadeSpeed: 0.6, fanSpread: 1.3, padRecoil: 1.5 },
      zoom: 1.5,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
