import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  bannerBacklight,
  bannerCloth,
  bannerCrossbar,
  bannerRays,
  bannerRimGlow,
} from '../../shapes/backlit-banner-silhouette-glow.ts';

type Params =
  | 'bannerScale'
  | 'aspect'
  | 'notchDepth'
  | 'rimWidth'
  | 'glowSpread'
  | 'sway'
  | 'rays'
  | 'motes';

// Two seconds: an exact whole number of steps in both toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
const RELEASE = 0.55;
const OPEN = 0.36;

/** Closing scale curve over release (0 at stop, 1 at end): shrinks cleanly to 0 before the release ends. */
function closeShut(e: number): number {
  if (e > 0.60) return 0;
  return 1 - ease.in(e / 0.60);
}

/** Backlight and rays extinguish slightly ahead of the banner silhouette. */
function closeGlow(e: number): number {
  if (e > 0.50) return 0;
  return 1 - ease.in(e / 0.50);
}

/** Shared builder for both normal and reduced-motion (calm) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const scale = fx.p.bannerScale;
  const aspect = fx.p.aspect;
  const notch = fx.p.notchDepth;
  const rim = fx.p.rimWidth;
  const spread = fx.p.glowSpread;
  const sway = calm ? 0 : fx.p.sway;
  const rayCount = Math.round(fx.p.rays);
  const moteRate = fx.p.motes;

  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // When a single part is recoloured on its own, map hot core to primary so the requested colour shows clearly.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Subtle per-play tilt so seeds vary while keeping the hanging banner silhouette upright.
  const tilt = calm ? 0 : fx.rand.range(-0.07, 0.07);

  const S = scale * k;
  const glowS = S * spread;

  // Seamless periodic curves: u = 0 and u = 1 both evaluate to pulse = 0.5, phase = 0.
  const breathe = (u: number): number => (calm ? 0.5 : 0.5 + 0.5 * Math.sin(u * Math.PI * 2));
  const phase = (u: number): number => (calm ? 0 : u);
  const introScale = (u: number): number => 0.22 + 0.78 * ease.outCubic(u);
  const introPulse = (u: number): number => 0.15 + 0.35 * ease.outCubic(u);

  const bannerClose = { size: closeShut };
  const haloClose = { size: closeGlow };

  // ---- 1. Radiant vertical backlight pool behind the banner silhouette
  fx.shape(bannerBacklight, {
    name: 'backlight', loop: false, dur: OPEN, rot: tilt,
    size: (u) => glowS * introScale(u),
    color: 'primary', color2: 'secondary', color3: hot('backlight'),
    glow: soft ? 0.85 : 0.12,
    p: { aspect, pulse: introPulse, glow: soft ? 0.9 : 0 },
    close: haloClose,
  });
  fx.shape(bannerBacklight, {
    name: 'backlight', at: OPEN, rot: tilt,
    size: glowS,
    color: 'primary', color2: 'secondary', color3: hot('backlight'),
    glow: soft ? 0.9 : 0.14,
    p: { aspect, pulse: breathe, glow: soft ? 0.95 : 0 },
    close: haloClose,
  });

  // ---- 2. Volumetric radial light shafts fanning out from behind the banner
  fx.shape(bannerRays, {
    name: 'rays', loop: false, dur: OPEN, rot: tilt,
    size: (u) => glowS * 0.98 * introScale(u),
    color: 'accent', color2: 'primary', color3: hot('rays'),
    glow: soft ? 0.82 : 0.1,
    p: { rays: rayCount, phase: 0, pulse: introPulse, glow: soft ? 0.85 : 0 },
    close: haloClose,
  });
  fx.shape(bannerRays, {
    name: 'rays', at: OPEN, rot: tilt,
    size: glowS * 0.98,
    color: 'accent', color2: 'primary', color3: hot('rays'),
    glow: soft ? 0.86 : 0.12,
    p: { rays: rayCount, phase, pulse: breathe, glow: soft ? 0.9 : 0 },
    close: haloClose,
  });

  // ---- 3. Luminous silhouette rim hugging the waving banner outline & swallowtail notch
  fx.shape(bannerRimGlow, {
    name: 'rimGlow', loop: false, dur: OPEN, rot: tilt,
    size: (u) => S * introScale(u),
    color: hot('rimGlow'), color2: 'primary', color3: 'accent',
    glow: soft ? 0.98 : 0.22,
    p: { aspect, notch, rim, sway, phase: 0, pulse: introPulse },
    close: bannerClose,
  });
  fx.shape(bannerRimGlow, {
    name: 'rimGlow', at: OPEN, rot: tilt,
    size: S,
    color: hot('rimGlow'), color2: 'primary', color3: 'accent',
    glow: soft ? 1 : 0.25,
    p: { aspect, notch, rim, sway, phase, pulse: breathe },
    close: bannerClose,
  });

  // ---- 4. Silhouetted hanging heraldic cloth banner (object part)
  fx.shape(bannerCloth, {
    name: 'banner', loop: false, dur: OPEN, rot: tilt,
    size: (u) => S * introScale(u),
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.18 : 0,
    p: { aspect, notch, sway, phase: 0, pulse: introPulse },
    close: bannerClose,
  });
  fx.shape(bannerCloth, {
    name: 'banner', at: OPEN, rot: tilt,
    size: S,
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.22 : 0,
    p: { aspect, notch, sway, phase, pulse: breathe },
    close: bannerClose,
  });

  // ---- 5. Mounting crossbar pole, finials and hanging cord (object part)
  fx.shape(bannerCrossbar, {
    name: 'crossbar', loop: false, dur: OPEN, rot: tilt,
    size: (u) => S * introScale(u),
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.16 : 0,
    p: { aspect, pulse: introPulse },
    close: bannerClose,
  });
  fx.shape(bannerCrossbar, {
    name: 'crossbar', at: OPEN, rot: tilt,
    size: S,
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.2 : 0,
    p: { aspect, pulse: breathe },
    close: bannerClose,
  });

  // ---- 6. Lit dust motes drifting upward through the backlight (max life 1 s divides PERIOD 2 s)
  const particleClose = { size: keys([0, 1], [0.35, 0]) };
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes', sprite: 'mote',
      rate: moteRate * n, life: [0.5, 1],
      from: { shape: 'box', w: S * 1.15, h: S * 1.05, at: [0, -S * 0.18] },
      dir: Math.PI / 2, spread: 0.75,
      speed: [0.22, 0.52],
      gravity: -1.4,
      drag: 1.05,
      wobble: calm ? undefined : { amp: 0.1, freq: 1.5 },
      size: [0.055 * k, 0.105 * k],
      sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.84], [1, 0]) : keys([0, 0.25], [0.22, 1], [0.74, 0.82], [1, 0]),
      alphaOver: pix ? undefined : fade(0.14, 0.3),
      rot: [-0.35, 0.35],
      spin: calm ? 0 : [-1.2, 1.2],
      color: own('motes') ? ['primary', 'accent', 'secondary'] : ['core', 'accent', 'primary'],
      glow: soft ? 0.95 : 0.22,
      close: particleClose,
    });

    // Brief closing mote puff when the backlight extinguishes.
    fx.sprites({
      name: 'motes', when: 'stop', sprite: 'flare',
      count: Math.max(4, Math.round(moteRate * 0.4)) * n, emit: 0.08,
      life: [0.16, 0.28],
      from: { shape: 'box', w: S * 0.85, h: S * 0.9, at: [0, 0] },
      dir: Math.PI / 2, spread: 0.9,
      speed: [0.55, 1.25],
      gravity: -1.5,
      drag: 1.4,
      size: [0.06 * k, 0.095 * k],
      sizeOver: keys([0, 0.5], [0.2, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: own('motes') ? ['primary', 'accent'] : ['core', 'primary', 'accent'],
      glow: soft ? 0.92 : 0.2,
    });
  }

  // ---- Scene light & sounds
  fx.light({
    name: 'backlight', at: OPEN, pos: [0, 0],
    color: 'primary',
    intensity: (u) => (0.65 + 0.35 * spread) * (0.85 + 0.25 * breathe(u)),
    radius: glowS * 1.45,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  fx.sound('sparkle', { at: 0.04, pitch: 0.96, volume: 0.38 });
  fx.sound('charge', { loop: true, pitch: 0.78, volume: 0.24 });
  fx.sound('whoosh', { when: 'stop', pitch: 0.9, volume: 0.42 });
}

export default defineEffect({
  id: 'light.backlit-banner-silhouette-glow',
  title: 'Backlit banner silhouette glow',
  category: 'light',
  use: 'Place behind a hanging wall banner, faction standard or objective emblem to silhouette it against a radiant pulsing backlight and glowing rim.',
  find: {
    en: [
      'backlit banner silhouette glow',
      'banner rim light',
      'silhouette glow',
      'backlit pennant',
      'glowing castle banner',
      'heraldic banner backlight',
      'lit flag silhouette',
    ],
    zh: ['旗帜背光剪影', '挂旗轮廓光', '条幅背光发光', '纹章旗剪影光晕', '背光旗帜'],
  },
  events: ['objective', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 1.9,
  extentMax: 2.95,
  elemental: true,
  kind: 'rim',
  objects: ['banner', 'crossbar'],
  params: {
    bannerScale: {
      default: 1.5, min: 1.05, max: 1.85,
      about: 'Overall size of the hanging banner silhouette and its crossbar in units.',
    },
    aspect: {
      default: 0.62, min: 0.44, max: 0.85,
      about: 'Width-to-height proportion of the hanging banner cloth, from slender pennant to broad standard.',
    },
    notchDepth: {
      default: 0.32, min: 0.05, max: 0.52,
      about: 'Depth of the swallowtail V-notch cut into the bottom edge of the banner.',
    },
    rimWidth: {
      default: 0.16, min: 0.06, max: 0.3,
      about: 'Thickness of the bright backlit silhouette rim hugging the banner outline.',
    },
    glowSpread: {
      default: 1.32, min: 1.05, max: 1.62,
      about: 'How far the backlight halo and radial light shafts extend beyond the banner.',
    },
    sway: {
      default: 0.35, min: 0.05, max: 0.7,
      about: 'Amplitude of the slow cloth billow rippling down the hanging banner silhouette.',
    },
    rays: {
      default: 8, min: 4, max: 14,
      about: 'Number of radial backlight shafts fanning out behind the banner silhouette.',
    },
    motes: {
      default: 14, min: 0, max: 32,
      about: 'Lit dust motes drifting upward through the backlight per second; 0 for none.',
    },
  },
  variants: {
    royalGold: {
      about: 'Warm cathedral sunlight pouring behind a broad crimson-and-gold royal standard with dense shafts.',
      colors: ['#ffbf3c', '#5e1726', '#ffe785'],
      params: { aspect: 0.8, rays: 12, glowSpread: 1.55, rimWidth: 0.2 },
    },
    moonlitPennant: {
      about: 'Slender silver-blue night pennant with a deep swallowtail notch, crisp rim and calm sway.',
      colors: ['#74c8ff', '#16284a', '#d2f0ff'],
      params: { aspect: 0.46, notchDepth: 0.5, rimWidth: 0.1, sway: 0.12, motes: 8 },
    },
    emberWarband: {
      about: 'Fiery battle-standard silhouette framed by a wide flaring rim, heavy cloth billow and rising embers.',
      colors: ['#ff5c2b', '#471514', '#ffd066'],
      params: { rimWidth: 0.28, sway: 0.65, glowSpread: 1.5, motes: 30 },
    },
    starkOutline: {
      about: 'High-contrast emerald-lit silhouette focused purely on the crisp rim glow without rays or motes.',
      colors: ['#3ef0a5', '#103b31', '#c7ff8c'],
      params: { rimWidth: 0.22, glowSpread: 1.12, motes: 0 },
      parts: { rays: { off: true }, motes: { off: true } },
    },
    sunsetCloth: {
      about: 'Warm sunset-orange and coral rim glowing behind a broad, softly draped plum cloth with a straight hem and drifting warm motes.',
      colors: ['#ff8738', '#4a1e3a', '#ff6b5e'],
      params: { aspect: 0.84, notchDepth: 0.06, rimWidth: 0.22, sway: 0.62, glowSpread: 1.42, rays: 6, motes: 18 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
