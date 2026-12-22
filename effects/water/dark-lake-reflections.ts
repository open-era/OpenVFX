import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  blurryDarkReflections,
  darkLakeBasin,
  lakeRippleStreaks,
  lakeShoreBank,
} from '../../shapes/water-dark-lake-reflections.ts';

type Params = 'lakeWidth' | 'lakeHeight' | 'blur' | 'darkness' | 'waveAmp' | 'waveFreq' | 'glitter' | 'mist';

// Three seconds: a whole number of drawings in both stepped themes (45 at 15 fps toon, 36 at 12 fps pixel)
// and cleanly divisible by every particle layer's longest life (1.5 s and 1 s).
const PERIOD = 3;
const RELEASE = 0.7;
const UP = Math.PI / 2;

/** Close curve over the release: shrinks cleanly to 0 before the end, snapping off in flat themes to avoid ghosts. */
function closeLake(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.76));
    return flat && s < 0.16 ? 0 : s;
  };
}

/** Shared builder for both normal and reduced-motion versions so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const w = fx.p.lakeWidth;
  const h = fx.p.lakeHeight;
  const blur = fx.p.blur;
  const darkness = fx.p.darkness;
  const amp = calm ? fx.p.waveAmp * 0.35 : fx.p.waveAmp;
  const freq = fx.p.waveFreq;
  // Integer cycle count per 3 s period so the animated water wave closes seamlessly with zero jump.
  const cycles = calm ? 0 : Math.round(freq);
  const glitter = fx.p.glitter;
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const quadW = w * 1.1;
  const quadH = h * 1.12;
  const shut = closeLake(flat);
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const solidFlag = flat ? 1 : 0;

  // ---- 1. Deep organic dark lake water surface with twilight sheen and rolling swells.
  fx.shape(darkLakeBasin, {
    name: 'waterBasin',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.12,
    p: { darkness, amp, freq, cycles, solid: solidFlag },
    close: { size: shut },
  });

  // ---- 2. Blurry, horizontally wave-sheared dark inverted reflections hanging into the water.
  // glow: 0 keeps the reflections opaque/darkening in soft themes rather than adding light over the lake.
  fx.shape(blurryDarkReflections, {
    name: 'darkReflections',
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { blur, darkness, amp, freq, cycles, solid: solidFlag },
    close: { size: shut },
  });

  // ---- 3. Horizontal water-ripple streaks, drifting surface swell ribbon and dim ambient lake sheen.
  fx.shape(lakeRippleStreaks, {
    name: 'rippleStreaks',
    size: [quadW, quadH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.72,
    p: { blur, amp, freq, cycles, glitter, solid: solidFlag },
    close: { size: shut },
  });

  const ribbonW = (0.036 + 0.046 * glitter + 0.025 * blur) * Math.sqrt(fx.look.chunk);
  fx.ribbon({
    name: 'rippleStreaks',
    path: (s, u): Vec2 => {
      const span = 0.56;
      const cx = calm ? 0 : -0.38 + 0.76 * u;
      const nx = Math.max(-0.74, Math.min(0.74, cx + (s - 0.5) * span));
      const yBase = -h * 0.22 + h * 0.24 * Math.sin(phase * TAU + (calm ? 0 : u * TAU));
      const wave = 0.04 * amp * h * Math.sin(nx * (4 + freq * 2.2) - (calm ? 0 : u * TAU * cycles) + phase * TAU);
      return [nx * w, yBase + wave];
    },
    width: calm ? ribbonW * 0.7 : (u) => ribbonW * (0.2 + 0.8 * Math.sin(u * Math.PI)),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['primary', 'accent', 'core'],
    alpha: flat ? 1 : (u) => (calm ? 0.42 : (0.32 + 0.42 * glitter) * Math.sin(u * Math.PI)),
    glow: 0.75,
    segments: 16,
    close: { size: keys([0, 1], [0.24, 0]), alpha: keys([0, 1], [0.24, 1], [0.26, 0]) },
  });

  const breathe = pulse(1);
  fx.light({
    name: 'rippleStreaks',
    pos: [0, 0.02],
    color: 'accent',
    intensity: (u) => (calm ? 0.32 : (0.28 + 0.26 * glitter) * (0.7 + 0.3 * breathe(u))),
    radius: Math.max(w, h) * 1.9,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 4. Silhouetted far shoreline bank & pines along the upper waterline (object part; turns off with objects: false).
  fx.shape(lakeShoreBank, {
    name: 'shoreBank',
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { darkness, solid: solidFlag },
    close: { size: shut },
  });

  // ---- 5. Cold mist wisps drifting and rising slowly off the dark waterline (real negative gravity).
  const mistRate = fx.p.mist * (flat ? 0.32 : 0.9) * fx.intensity;
  const mistSize: [number, number] = flat
    ? [0.062, 0.092]
    : [0.22 + 0.12 * blur, 0.36 + 0.18 * blur];
  fx.sprites({
    name: 'lakeMist',
    sprite: 'puff',
    rate: mistRate,
    life: [0.9, 1.5],
    from: { shape: 'line', from: [-w * 0.68, h * 0.32], to: [w * 0.68, h * 0.32] },
    dir: UP,
    spread: 1.15,
    speed: calm ? [0.03, 0.08] : [0.06, 0.18],
    gravity: calm ? -0.14 : -0.38,
    drag: 1.9,
    size: mistSize,
    aspect: flat ? [2.6, 3.8] : [2.0, 3.0],
    rot: 0,
    sizeOver: pix ? keys([0, 0.35], [0.25, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.55], [0.3, 1], [0.75, 1], [1, 0.35]),
    alphaOver: pix ? undefined : fade(0.28, 0.38),
    alpha: flat ? 1 : 0.30,
    color: ['secondary', 'accent'],
    glow: 0.24,
    close: shrinkOut,
  });

  // ---- 6. Sleek horizontal reflected water glints drifting gently over the ripples (scales with glitter).
  const glintRate = (2.2 + glitter * 6.5) * fx.intensity;
  fx.sprites({
    name: 'dimGlints',
    sprite: 'mote',
    rate: glintRate,
    life: [0.55, 1],
    from: { shape: 'box', w: w * 1.1, h: h * 0.56, at: [0, -h * 0.24] },
    dir: UP,
    spread: 1.35,
    speed: calm ? [0.02, 0.06] : [0.05, 0.14],
    gravity: calm ? -0.1 : -0.26,
    drag: 2.0,
    size: [0.05, 0.072],
    aspect: [2.8, 4.4],
    rot: 0,
    sizeOver: pix ? keys([0, 0.35], [0.25, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.2], [0.3, 1], [0.75, 0.9], [1, 0.1]),
    alphaOver: pix ? undefined : fade(0.2, 0.35),
    color: ['accent', 'primary', 'core'],
    glow: 0.80,
    close: shrinkOut,
  });

  // ---- Quiet dark-water ambience and gentle fade-out sound.
  fx.sound('rain', { loop: true, volume: 0.14, pitch: 0.56 });
  fx.sound('whoosh', { when: 'stop', volume: 0.16, pitch: 0.54 });
}

export default defineEffect({
  id: 'water.dark-lake-reflections',
  title: 'Blurry Dark Lake Reflections',
  category: 'water',
  use: 'A moody dark lake surface where overhanging trees and crags cast blurry, wave-sheared dark reflections broken by slow horizontal ripples and drifting mist. Place it over a pond, marsh or night-time lake and stop it when the scene changes.',
  find: {
    en: [
      'blurry dark reflections in lake',
      'dark lake reflections',
      'blurry water reflection',
      'dark pond reflection',
      'murky lake',
      'rippled dark water',
      'shadowy water reflection',
      'night lake',
      'blurred silhouettes in water',
      'twilight pond',
    ],
    zh: ['湖面模糊暗影倒影', '深色湖面倒影', '模糊水面反射', '暗水倒影', '夜湖波纹', '朦胧水影'],
  },
  events: ['weather.fog', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.7,
  // At lakeWidth 3.3 and lakeHeight 2.1, quadW reaches 3.63 and quadH 2.35; mist stays well inside 3.85.
  extentMax: 3.85,
  elemental: true,
  kind: 'reflect',
  objects: ['shoreBank'],
  params: {
    lakeWidth: {
      default: 2.3,
      min: 1.4,
      max: 3.3,
      about: 'Half-width of the dark lake surface in units: 1.4 for a narrow cove, 3.3 for a wide lake.',
    },
    lakeHeight: {
      default: 1.45,
      min: 0.9,
      max: 2.1,
      about: 'Half-height of the dark lake surface in units: 0.9 for a flat distant view, 2.1 for a deep pool.',
    },
    blur: {
      default: 0.68,
      min: 0.15,
      max: 1,
      about: 'How blurry and smeared the dark reflections appear: 0.15 sharper silhouettes, 1 heavily diffused shadows.',
    },
    darkness: {
      default: 0.65,
      min: 0.25,
      max: 0.95,
      about: 'Depth and shadow weight of the dark water and reflections: 0.25 pale twilight haze, 0.95 deep ink-black gloom.',
    },
    waveAmp: {
      default: 0.55,
      min: 0.08,
      max: 1,
      about: 'How strongly horizontal water ripples shear and break up the blurry reflections.',
    },
    waveFreq: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Wave density and ripple cycles per 3 s loop; temporal cycles round to a whole number for seamless looping.',
    },
    glitter: {
      default: 0.55,
      min: 0.1,
      max: 1,
      about: 'Strength of the broken horizontal water-ripple streaks and dim reflected specks across the dark lake.',
    },
    mist: {
      default: 5,
      min: 0,
      max: 14,
      about: 'Puffs of cold mist rising softly off the dark lake per second; 0 for none.',
    },
  },
  variants: {
    abyssal: {
      about: 'An ink-deep midnight tarn with heavily blurred dark silhouettes, slow oily swells and minimal surface sheen.',
      colors: ['#3b6998', '#1c3354', '#82b6e0'],
      params: { blur: 0.92, darkness: 0.92, waveAmp: 0.32, glitter: 0.18, mist: 3 },
    },
    stormRippled: {
      about: 'Wind-whipped dark water tearing the blurry reflections into fast, jagged horizontal streaks under heavy mist.',
      colors: ['#4c8296', '#213e52', '#a8e0ed'],
      speed: 1.35,
      params: { waveAmp: 0.96, waveFreq: 4, blur: 0.82, glitter: 0.88, mist: 12 },
    },
    moorland: {
      about: 'A murky woodland peat-pond veiled in thick low mist with soft, hazy dark shadows.',
      colors: ['#5d9472', '#264736', '#b8e0a8'],
      params: { blur: 0.9, darkness: 0.72, waveAmp: 0.4, mist: 13, glitter: 0.35 },
    },
    moonlitGloom: {
      about: 'A wide, calm dark lake under dim silver moonlight with clearer gloomy silhouettes and pale ripple sheen.',
      colors: ['#6d89cc', '#233261', '#e0ecff'],
      params: { lakeWidth: 3, lakeHeight: 1.8, blur: 0.22, darkness: 0.82, waveAmp: 0.18, glitter: 0.94 },
      parts: { lakeMist: { off: true } },
    },
    crimsonDusk: {
      about: 'A compact twilight cove reflecting shadowy pines in deep crimson and plum tones.',
      colors: ['#d14b60', '#4d1b33', '#ffa88a'],
      params: { lakeWidth: 1.75, lakeHeight: 1.15, blur: 0.55, darkness: 0.76, waveFreq: 3, glitter: 0.72 },
    },
    faintRipples: {
      about: 'Faint, slow horizontal water ripples drifting softly across calm water and fading to stillness without shoreline or mist.',
      colors: ['#2c6b8a', '#1a4259', '#64aed0'],
      speed: 0.55,
      intensity: 0.9,
      glow: 0.22,
      params: { lakeWidth: 3.2, lakeHeight: 1.75, blur: 0.85, darkness: 0.25, waveAmp: 0.16, waveFreq: 1, glitter: 0.75, mist: 0 },
      parts: {
        shoreBank: { off: true },
        darkReflections: { off: true },
        waterBasin: { off: true },
        lakeMist: { off: true },
        dimGlints: { off: true },
      },
    },
    moonlitSwell: {
      about: 'A broad swell rolls slowly across dark blue water, lifting a band of silver moonlight.',
      colors: ['#517db4', '#13234b', '#e5f3ff'],
      speed: 0.5,
      glow: 0.8,
      params: {
        lakeWidth: 2.75,
        lakeHeight: 2.05,
        blur: 0.7,
        darkness: 0.62,
        waveAmp: 1,
        waveFreq: 1,
        glitter: 0.58,
        mist: 0,
      },
      parts: {
        shoreBank: { off: true },
        lakeMist: { off: true },
        dimGlints: { off: true },
      },
    },
    starReflections: {
      about: 'Reflected stars twinkle in short silver flecks across the ripples of a dark blue lake.',
      colors: ['#1c396b', '#090f29', '#456ca5'],
      speed: 0.48,
      density: 3,
      intensity: 1.65,
      glow: 1.15,
      params: { lakeWidth: 2.65, lakeHeight: 1.9, blur: 0.18, darkness: 0.88, waveAmp: 0.22, waveFreq: 1, glitter: 1, mist: 0 },
      parts: {
        shoreBank: { off: true },
        darkReflections: { off: true },
        lakeMist: { off: true },
        rippleStreaks: { colors: ['#172e50', '#294777', '#325585', '#426293'] },
        dimGlints: { colors: ['#ceeaff', '#ffffff', '#fff1cb'], size: 0.85 },
      },
    },
    brokenMoonlight: {
      about: 'A bright silver moonlight reflection on open dark water that repeatedly breaks apart into rippling horizontal streaks and reforms, without shoreline or mist.',
      colors: ['#9bc0fa', '#0c152e', '#f5faff'],
      glow: 1.35,
      params: {
        lakeWidth: 1.85,
        lakeHeight: 1.55,
        blur: 0.22,
        darkness: 0.88,
        waveAmp: 0.68,
        waveFreq: 2,
        glitter: 1,
        mist: 0,
      },
      parts: {
        shoreBank: { off: true },
        lakeMist: { off: true },
      },
    },
    blueGlass: {
      about: 'Fine ripples bend blurred reflections across a smooth sheet of blue glass.',
      colors: ['#62baff', '#2464c9', '#a5e2ff', '#e4f9ff'],
      speed: 0.6,
      glow: 0.48,
      params: { lakeWidth: 2.7, lakeHeight: 2, blur: 1, darkness: 0.25, waveAmp: 0.4, waveFreq: 3, glitter: 0.49, mist: 0 },
      parts: {
        shoreBank: { off: true },
        lakeMist: { off: true },
        dimGlints: { off: true },
      },
    },
    stillMirror: {
      about: 'Mirrored cliffs stand sharp in still dark water while one slow ripple breaks their reflection.',
      colors: ['#6fa3db', '#1d375e', '#dcf0ff'],
      speed: 0.42,
      glow: 1.2,
      params: {
        lakeWidth: 2.45,
        lakeHeight: 1.65,
        blur: 0.15,
        darkness: 0.56,
        waveAmp: 0.08,
        waveFreq: 1,
        glitter: 0.1,
        mist: 0,
      },
      parts: {
        lakeMist: { off: true },
        dimGlints: { off: true },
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
