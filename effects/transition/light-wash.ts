import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { lightWashCorona, lightWashHeart, lightWashRays, lightWashVeil } from '../../shapes/light-wash.ts';

type Param = 'hold' | 'balance' | 'curve' | 'centerX' | 'centerY' | 'feather' | 'rays' | 'rim';

const DUR = 1.5;
const EXTENT = 4;
/** Half-height in effect units at the preview framing (extent with 8% margin), used to scale details with play scale. */
const UNITS = EXTENT * 1.08;
// Small clean margin at both ends of the clock so `t = 0` and `t = duration - 2 ms` always leave zero pixels on screen.
const PAD = 0.014;

/**
 * Shared builder for normal and reduced-motion plays. `calm` swaps the expanding radial light surge for a gentle,
 * non-flashing cross-fade veil with a small quiet centre motif so light-sensitive players never see a screen flash.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const { hold, balance, curve, centerX, centerY, feather, rim } = fx.p;
  const rays = Math.round(fx.p.rays);
  const px = fx.look.theme.pixel;
  // Over a light backdrop some themes darken `core` into deep ink; keep the light wash luminous in primary there unless recoloured.
  const hot: Role = !fx.recoloured() && fx.look.backdrop === 'light' ? 'primary' : 'core';

  const a = (1 - hold) * balance;
  const b = a + hold;
  /** Smooth zero-slope S-curve: never jumps at start, peak or end. */
  const easePow = (x: number): number =>
    x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 0.5 * (2 * x) ** curve : 1 - 0.5 * (2 * (1 - x)) ** curve;

  /** Normalised bloom progress: 0 at both ends, smoothly swelling to 1 over the hold, then receding back to 0. */
  const bloom = (u: number): number => {
    const t = clamp01((u - PAD) / (1 - 2 * PAD));
    if (t <= 0 || t >= 1) return 0;
    if (t < a) return easePow(t / Math.max(a, 1e-4));
    if (t > b) return 1 - easePow((t - b) / Math.max(1 - b, 1e-4));
    return 1;
  };

  /** Layer alpha stays strictly 0 outside the active window so the first and last frames are spotless. */
  const envAlpha = (u: number): number => {
    const k = bloom(u);
    return k <= 0.002 ? 0 : Math.min(1, k * 6);
  };

  const shared = {
    bloom,
    cx: centerX,
    cy: centerY,
    px,
    calm: calm ? 1 : 0,
    units: UNITS,
  };

  // Main swelling light flood: primary body, secondary outer halo, radiant core heart.
  fx.post(lightWashVeil, {
    name: 'wash',
    anchored: true,
    color: 'primary',
    color2: 'secondary',
    color3: hot,
    alpha: envAlpha,
    p: { ...shared, feather },
  });

  // Radial light rays fanning out from the focal point during the bloom and hold.
  if (rays > 0) {
    fx.post(lightWashRays, {
      name: 'rays',
      anchored: true,
      color: 'accent',
      color2: hot,
      color3: 'primary',
      alpha: envAlpha,
      p: { ...shared, rays },
    });
  }

  // Luminous accent wave crest sweeping along the expanding and receding light frontier.
  if (rim > 0) {
    fx.post(lightWashCorona, {
      name: 'corona',
      anchored: true,
      color: 'accent',
      color2: 'primary',
      color3: 'secondary',
      alpha: envAlpha,
      p: { ...shared, rim, feather },
    });
  }

  // Radiant focal orb and delicate four-point star glint at the origin.
  fx.post(lightWashHeart, {
    name: 'heart',
    anchored: true,
    color: hot,
    color2: 'primary',
    color3: 'accent',
    alpha: envAlpha,
    p: shared,
  });

  const holdMid = PAD + (1 - 2 * PAD) * ((a + b) * 0.5);
  const holdEnd = PAD + (1 - 2 * PAD) * b;
  fx.signal('covered', fx.duration * holdMid);
  fx.sound('rise', { at: 0, pitch: 1.05, volume: 0.72 });
  fx.sound('sparkle', { at: fx.duration * holdMid, pitch: 1.15, volume: 0.45 });
  fx.sound('sweep', { at: fx.duration * holdEnd, pitch: 1.25, volume: 0.5 });
}

export default defineEffect({
  id: 'transition.light-wash',
  title: 'Light wash',
  category: 'transition',
  kind: 'wash',
  objects: [],
  use: 'Flood the screen smoothly with light from a focal point for a teleport, dream sequence or revival; swap scenes on the "covered" signal.',
  find: {
    en: ['light wash', 'whiteout transition', 'light transition', 'bloom transition', 'teleport transition', 'dream transition', 'revival flash', 'radiant wipe'],
    zh: ['光晕转场', '白光转场', '强光过渡', '传送转场', '梦境转场', '复活转场', '圣光过渡'],
  },
  events: ['scene.change', 'respawn'],
  timing: 'transition',
  duration: DUR,
  extent: EXTENT,
  elemental: true,
  params: {
    hold: { default: 0.16, min: 0.05, max: 0.55, about: 'Share of the transition held at full brightness while the scene swaps.' },
    balance: { default: 0.5, min: 0.2, max: 0.8, about: 'Share of the moving time spent swelling outward rather than receding: low blooms briskly and clears slowly, high builds slowly and clears fast.' },
    curve: { default: 1.8, min: 1.2, max: 4, about: 'Smoothness of the bloom easing: lower swells steadily, higher lingers softly at both ends and never jumps.' },
    centerX: { default: 0, min: -0.75, max: 0.75, about: 'Horizontal shift of the light source from the play origin, as a share of half the screen width.' },
    centerY: { default: 0, min: -0.75, max: 0.75, about: 'Vertical shift of the light source from the play origin, as a share of half the screen height.' },
    feather: { default: 0.55, min: 0.15, max: 1.1, about: 'Softness of the expanding light wave: low gives a firmer luminous front, high a wide dreamy bloom.' },
    rays: { default: 8, min: 0, max: 14, about: 'Number of radial light rays fanning out from the focal point; rounded to a whole number, 0 for none.' },
    rim: { default: 0.22, min: 0, max: 0.45, about: 'Width of the luminous accent wave crest riding the expanding edge of the light; 0 for none.' },
  },
  variants: {
    revival: {
      about: 'A golden heavenly revival: warm amber-gold light blooming gently from above centre with twelve broad sunbeams and a longer hold.',
      colors: ['#ffd15c', '#ff9436', '#fff2b2'],
      speed: 0.85,
      params: { hold: 0.3, centerY: 0.2, rays: 12, feather: 0.75, rim: 0.3 },
    },
    teleport: {
      about: 'A brisk sci-fi warp: vibrant cyan-violet light surging quickly from the centre with a crisp edge and bright magenta crest.',
      colors: ['#2ee6ff', '#5b4bff', '#ff5ce1'],
      speed: 1.45,
      params: { hold: 0.12, balance: 0.4, feather: 0.25, rays: 6, rim: 0.36 },
    },
    dream: {
      about: 'A slow pastel dream fade: deeply feathered lavender-rose light drifting from the upper corner with no sunbeams.',
      colors: ['#c49bff', '#6c5ce7', '#ffb8e0'],
      speed: 0.75,
      params: { hold: 0.28, centerX: -0.3, centerY: 0.35, feather: 1.05, rays: 0, rim: 0.14, curve: 3.2 },
    },
    dawn: {
      about: 'A warm horizon sunrise wash: apricot and violet light swelling upward from the lower border with sweeping sunbeams.',
      colors: ['#ffaa5a', '#b85dff', '#ffe066'],
      params: { centerY: -0.65, rays: 10, feather: 0.8, balance: 0.62, rim: 0.26 },
    },
    quick: {
      about: 'A brisk, clean light wipe at nearly twice the speed, with a brief hold and no outer wave crest.',
      speed: 1.75,
      params: { hold: 0.08, feather: 0.4, rays: 4, rim: 0 },
    },
    snowFlash: {
      about: 'A brief pale ice-white lightning flash that spreads as bright rays and a glowing ring, lighting the scene without covering it.',
      colors: ['#b8e6ff', '#1452e0', '#3f8cff'],
      speed: 1.35,
      params: { hold: 0.05, balance: 0.45, curve: 1.2, feather: 0.15, rays: 10, rim: 0.36 },
      parts: { wash: { off: true } },
    },
    amberGong: {
      about: 'A warm amber light wave and broad golden sunbeams spreading outward from a gong strike, lighting the camp without covering it.',
      colors: ['#ffbf00', '#c26700', '#ffd34d'],
      speed: 1.15,
      params: { hold: 0.14, balance: 0.55, curve: 1.6, feather: 0.4, rays: 12, rim: 0.42 },
      parts: { wash: { off: true } },
    },
    inkFlood: {
      about: 'A rising tide of dark ink: deep indigo-black ink surging up from the lower edge with a firm wet sheen crest and no sunbeams.',
      colors: ['#0c1830', '#03060f', '#3c78b8', '#0a1424'],
      speed: 0.95,
      params: { hold: 0.22, balance: 0.62, curve: 1.8, centerY: -0.75, feather: 0.22, rays: 0, rim: 0.45 },
      parts: { heart: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
