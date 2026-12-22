import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { screenTint } from '../../shapes/basic.ts';
import { airRipple, colorFlash } from '../../shapes/air-ripple-flash.ts';
import { ripple } from '../../shapes/warp.ts';

type Params = 'radius' | 'ripples' | 'flashSize' | 'flashStrength' | 'thickness' | 'flarePoints' | 'streaks' | 'motes';

/** Total duration in seconds; all layers finish cleanly before 0.56 s with no lingering ghost. */
const DURATION = 0.56;
/** Outer radius fraction of the ripple inside its quad, leaving margin for soft bloom. */
const WAVE_R = 0.88;

function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const R = fx.p.radius * k;
  const flashR = fx.p.flashSize * k;
  const flashAmp = fx.p.flashStrength;
  const thick = fx.p.thickness;
  const ripCount = fx.p.ripples;
  const flarePts = Math.round(fx.p.flarePoints);
  const streakCount = fx.p.streaks;
  const moteCount = fx.p.motes;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const quad = R / WAVE_R;

  // 1. Prismatic color flash: opens at the origin with sleek chromatic rays and settles smoothly so rapid repeats do not strobe.
  const flashDur = calm ? 0.34 : 0.3;
  const flashRadiusCurve = (u: number): number => {
    const open = calm ? ease.out(Math.min(1, u / 0.3)) : ease.outCubic(Math.min(1, u / 0.24));
    const close = u < 0.56 ? 1 : Math.max(0, 1 - ease.in((u - 0.56) / 0.32));
    return (0.28 + 0.38 * open) * close;
  };
  const flashWidthCurve = (u: number): number => {
    const env = keys([0, 0.8], [0.22, 1], [0.64, 0.56], [0.88, 0])(u);
    return (0.075 + 0.052 * Math.min(1.6, flashAmp)) * env;
  };
  const flashInner = 0.1 + 0.06 * Math.min(1.8, flashAmp);
  const flashCoreColor = fx.recoloured('flash', true) ? 'primary' : 'core';

  fx.shape(colorFlash, {
    name: 'flash',
    facing: 'upright',
    dur: flashDur,
    size: flashR * (1.1 + 0.14 * Math.min(1.8, flashAmp)),
    rot: fx.rand.angle(),
    color: flashCoreColor,
    color2: 'primary',
    color3: 'accent',
    glow: soft ? (calm ? 0.34 : Math.min(0.46, 0.38 * Math.sqrt(flashAmp))) : 0.12,
    alpha: flat
      ? 1
      : calm
        ? keys([0, 0.38], [0.22, 0.58], [0.72, 0.36], [0.92, 0])
        : keys([0, 0.54], [0.18, Math.min(0.76, 0.62 + 0.08 * flashAmp)], [0.68, 0.44], [0.92, 0]),
    p: {
      radius: flashRadiusCurve,
      points: flarePts,
      sharp: calm ? 2.6 : 3.3,
      width: flashWidthCurve,
      inner: flashInner,
      bloom: soft ? (calm ? 0.38 : Math.min(0.7, 0.48 * Math.sqrt(flashAmp))) : 0,
    },
  });

  // Bright color flash wash across the air (marked flash: true so the safety limiter and reduced motion guard it).
  if (!calm) {
    const washPeak = Math.min(0.3, 0.2 * flashAmp);
    fx.post(screenTint, {
      name: 'flash',
      anchored: true,
      flash: true,
      dur: 0.16,
      color: 'accent',
      alpha: keys([0, washPeak * 0.92], [0.2, washPeak], [0.65, washPeak * 0.38], [1, 0]),
      p: { radial: 0.28 },
    });
  }

  // 2. Concentric chromatic air ripples expanding outward across the air.
  const waveDur = calm ? 0.48 : 0.46;
  const waveRadius = (u: number): number => 0.16 + (WAVE_R - 0.16) * (calm ? ease.out(u) : ease.outCubic(u));
  const waveWidth = (u: number): number => {
    const env = keys([0, 0.7], [0.16, 1], [0.66, 0.68], [0.86, 0])(u);
    const base = soft ? 0.135 : 0.12;
    return base * thick * Math.min(1.26, 0.88 + 0.12 * chunk) * env;
  };
  fx.shape(airRipple, {
    name: 'ripples',
    facing: 'floor',
    pos: [0, 0, 0],
    at: 0.015,
    dur: waveDur,
    size: quad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? (calm ? 0.4 : 0.74) : 0.15,
    alpha: flat
      ? 1
      : calm
        ? keys([0, 0.3], [0.2, 0.62], [0.7, 0.44], [0.9, 0])
        : keys([0, 0.7], [0.12, 0.95], [0.7, 0.66], [0.9, 0]),
    p: {
      radius: waveRadius,
      width: waveWidth,
      rings: ripCount,
      shimmer: calm ? 0.2 : 0.65,
      bloom: soft ? (calm ? 0.45 : 0.9) : 0,
    },
  });

  // Refractive optical air warp bending the scene image behind the expanding crest.
  if (!calm) {
    fx.post(ripple, {
      name: 'ripples',
      anchored: true,
      at: 0.015,
      dur: waveDur,
      alpha: keys([0, 0.5], [0.14, 1], [0.7, 0.65], [0.9, 0]),
      fallback: 'none',
      p: {
        radius: (u) => R * (0.16 + 0.84 * ease.outCubic(u)),
        width: ramp(0.4 * thick, 0.72 * thick, ease.out),
        strength: 0.14 * Math.min(1.3, R / 3.2),
      },
    });
  }

  // 3. Delayed secondary chromatic echo ring (uses airRipple with 1 band for crisp flat-theme cutoff with zero ghosts).
  const echoDur = calm ? 0.4 : 0.38;
  fx.shape(airRipple, {
    name: 'echoRing',
    facing: 'floor',
    pos: [0, 0, 0],
    at: 0.09,
    dur: echoDur,
    size: quad * 0.76,
    color: 'secondary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft ? (calm ? 0.32 : 0.66) : 0.12,
    alpha: flat
      ? 1
      : calm
        ? keys([0, 0.2], [0.2, 0.56], [0.68, 0.38], [0.88, 0])
        : keys([0, 0.56], [0.16, 0.9], [0.66, 0.58], [0.88, 0]),
    p: {
      radius: ramp(0.18, 0.86, calm ? ease.out : ease.outCubic),
      width: (u) => {
        const env = keys([0, 0.74], [0.18, 1], [0.64, 0.66], [0.84, 0])(u);
        return (soft ? 0.145 : 0.13) * thick * env;
      },
      rings: 1,
      shimmer: calm ? 0.12 : 0.35,
      bloom: soft ? (calm ? 0.38 : 0.76) : 0,
    },
  });

  // 4. Crisp radial air-rush streaks darting across the expanding ripple bands.
  if (streakCount >= 1) {
    const topSpeed = (calm ? 2.2 : 4.0) * R;
    fx.sprites({
      name: 'streaks',
      sprite: 'spark',
      at: 0.02,
      count: streakCount * n,
      emit: 0.07,
      life: [0.16, 0.29],
      from: { shape: 'ring', r: R * 0.26 },
      depth: R * 0.85,
      depthOffset: p => (p.r[2] - 0.5) * R * 0.9,
      speed: [topSpeed * 0.62, topSpeed],
      drag: 4.6,
      size: [0.075, 0.13],
      aspect: [2.8, 5.2],
      rot: 'velocity',
      sizeOver: keys([0, 0.58], [0.16, 1], [0.7, 0.74], [1, 0]),
      alphaOver: fall(0.4, ease.out),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.94 : 0.15,
    });
  }

  // 5. Shimmering chromatic motes drifting upward with buoyant gravity in the disturbed air wake.
  if (moteCount >= 1) {
    fx.sprites({
      name: 'shimmer',
      sprite: 'mote',
      at: 0.05,
      count: moteCount * n,
      emit: 0.1,
      life: [0.2, 0.34],
      from: { shape: 'disc', r: R * 0.72 },
      depth: R * 0.9,
      depthOffset: p => (p.r[2] - 0.5) * R * 0.9,
      speed: [R * 0.28, R * 0.7],
      drag: 3.4,
      gravity: calm ? -1.6 : -3.6,
      size: [0.09, 0.155],
      sizeOver: keys([0, 0.38], [0.2, 1], [0.68, 0.82], [1, 0]),
      alphaOver: fade(0.1, 0.28),
      color: ['secondary', 'accent', 'primary'],
      glow: soft ? 0.92 : 0.15,
    });
  }

  // Dynamic light, crisp sonic-pop + shimmer audio, and tactile camera kick.
  fx.light({
    name: 'flash',
    dur: 0.25,
    color: 'accent',
    radius: Math.max(R, flashR) * 1.45,
    intensity: calm
      ? keys([0, 0], [0.2, 0.85], [1, 0])
      : keys([0, 1.55 * Math.min(1.6, flashAmp)], [0.18, 0.95], [1, 0]),
  });
  fx.sound('pop', { volume: 0.85, pitch: 1.15 });
  fx.sound('whoosh', { at: 0.02, volume: 0.72, pitch: 1.1 });
  fx.sound('sparkle', { at: 0.06, volume: 0.55, pitch: 1.05 });
  if (!calm) {
    fx.feel({ shake: 0.24, zoom: 0.032, hitstop: 26 });
  } else {
    fx.feel({ hitstop: 16 });
  }
}

export default defineEffect({
  id: 'energy.air-ripple-flash',
  title: 'Air ripple and color flash',
  category: 'energy',
  use: 'A sudden burst of concentric air ripples paired with a vivid chromatic color flash for parries, sonic snaps, phase shifts or magic discharges: play at the burst origin.',
  find: {
    en: [
      'air ripple and color flash',
      'air ripple',
      'color flash',
      'chromatic ripple',
      'prism flash',
      'air wave flash',
      'sonic color burst',
      'shimmer shockwave',
      'refraction flash',
    ],
    zh: ['空气涟漪与色彩闪光', '空气波纹闪光', '彩色闪光波纹', '气浪闪光', '棱镜闪光涟漪', '空气涟漪'],
  },
  events: ['charge.release', 'spell.cast', 'hit.blocked', 'shield.hit'],
  timing: 'once',
  duration: DURATION,
  extent: 4.1,
  // At radius 5.2, the ripple quad reaches 5.2 / 0.88 = 5.91 units; streaks and buoyant motes stay within 6.4 units.
  extentMax: 6.4,
  elemental: true,
  kind: 'rings',
  objects: [],
  needs: ['scene-image'],
  params: {
    radius: { default: 3.4, min: 1.8, max: 5.2, about: 'How far the concentric air ripples expand outward in units.' },
    ripples: { default: 3, min: 1, max: 5, about: 'Number of concentric harmonic air rings trailing the main wave crest.' },
    flashSize: { default: 2.7, min: 1.1, max: 4.0, about: 'Radius of the central chromatic color flash star and prism halo in units.' },
    flashStrength: { default: 1, min: 0.35, max: 1.8, about: 'Intensity and fullness of the central color flash and brief screen wash.' },
    thickness: { default: 1, min: 0.5, max: 1.8, about: 'Thickness of the expanding air ripple bands and echo ring.' },
    flarePoints: { default: 6, min: 4, max: 10, about: 'Number of radial light rays on the central prismatic color flash.' },
    streaks: { default: 14, min: 0, max: 30, about: 'Number of crisp air-rush streaks darting behind the ripple crest; 0 for none.' },
    motes: { default: 16, min: 0, max: 34, about: 'Number of buoyant shimmering chromatic motes drifting up in the wake; 0 for none.' },
  },
  variants: {
    prism: {
      about: 'A dazzling rainbow-bright prism discharge with five tight ripples and a dense cloud of floating shimmer motes.',
      colors: ['#2ef2ff', '#ff3df0', '#ffe04d'],
      params: { ripples: 5, flashSize: 3.3, flashStrength: 1.45, flarePoints: 8, motes: 28 },
      pitch: 1.18,
    },
    sonicPop: {
      about: 'A razor-fast ice-blue air snap with thin crisp ripples, a sharp four-point flash and no lingering motes.',
      colors: ['#a8e8ff', '#3a7bff', '#ffffff'],
      params: { ripples: 2, thickness: 0.6, flarePoints: 4, flashSize: 2.2, streaks: 22, motes: 0 },
      parts: { shimmer: { off: true } },
      speed: 1.32,
      pitch: 1.34,
    },
    solarFlare: {
      about: 'A bold warm golden-crimson flash wave with thick sunlit ripples, wide flare rays and heavy streaks.',
      colors: ['#ffbe3b', '#ff4d2e', '#fff29c'],
      params: { radius: 4.1, flashSize: 3.6, flashStrength: 1.6, thickness: 1.5, flarePoints: 8, streaks: 24 },
      pitch: 0.86,
      shake: 1.4,
    },
    parry: {
      about: 'A tight high-contrast emerald-white counter flash with rapid twin ripples and crisp streaks for a clean deflect.',
      colors: ['#4dff9e', '#00a878', '#e8fff3'],
      params: { radius: 2.3, ripples: 2, flashSize: 2.8, flarePoints: 4, streaks: 18, motes: 0 },
      parts: { shimmer: { off: true } },
      speed: 1.25,
      pitch: 1.42,
      hitstop: 1.3,
    },
    voidPulse: {
      about: 'A slow, heavy violet-magenta chromatic wave with thick rippling bands, abundant shimmer and no radial streaks.',
      colors: ['#9b4dff', '#3c187a', '#ff52c8'],
      params: { radius: 3.8, ripples: 4, thickness: 1.48, flashStrength: 1.25, streaks: 0, motes: 28 },
      parts: { streaks: { off: true } },
      speed: 0.78,
      pitch: 0.74,
    },
    brassWave: {
      about: 'A single brass ring expands through the air, bending the scene along its polished edge.',
      colors: ['#bf9034', '#634017', '#fff2ae'],
      params: { radius: 3.8, ripples: 1, thickness: 1.05, streaks: 0, motes: 0 },
      parts: { flash: { off: true }, echoRing: { off: true } },
      speed: 0.76,
      glow: 0.25,
      pitch: 0.82,
      shake: 0,
      hitstop: 0,
      zoom: 0,
    },
    pondTap: {
      about: 'Gentle concentric chromatic ripples expanding softly without a starburst flash, for tapping a pond or water surface.',
      colors: ['#2fd8e8', '#8e6bff', '#ffd95e'],
      params: { radius: 3.8, ripples: 4, thickness: 0.58, streaks: 0, motes: 0 },
      parts: {
        flash: { off: true },
        streaks: { off: true },
        shimmer: { off: true },
        echoRing: { colors: ['#ff6eb8', '#ffd95e', '#4ce6ff'], delay: 0.03 },
      },
      speed: 0.6,
      glow: 0.65,
      pitch: 0.92,
      shake: 0,
      hitstop: 0,
      zoom: 0,
    },
    claspGlint: {
      about: 'A four-point silver glint flashes on a tray clasp as shallow amber ripples spread across the drink to its right.',
      colors: ['#d97922', '#742e16', '#ffd479'],
      params: { radius: 2.35, ripples: 2, thickness: 0.95, flarePoints: 4, flashSize: 1.55, flashStrength: 0.5, streaks: 0, motes: 0 },
      parts: {
        flash: { colors: ['#e1f3ff', '#435f81', '#83a8ce'], offset: [-1.85, 0.55], speed: 1.35, stretch: [1.18, 0.8] },
        ripples: { offset: [1.3, -0.5], stretch: [1, 0.5], delay: 0.045 },
        echoRing: { colors: ['#ffc36d', '#ae4b16', '#ffe0a4'], offset: [1.3, -0.5], stretch: [1, 0.5], delay: 0.075 },
      },
      speed: 0.8,
      glow: 0.38,
      shake: 0,
      hitstop: 0,
      zoom: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
