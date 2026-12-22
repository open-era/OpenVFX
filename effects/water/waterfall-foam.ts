import { clamp01, defineEffect, ease, fade, keys, parseColor, pulse, TAU } from '../../core/index.ts';
import type { Fx, Particle, Rgb, Role } from '../../core/index.ts';
import { waterfallBoil, waterfallRipples } from '../../shapes/waterfall-foam.ts';

type Params = 'width' | 'mist' | 'foam' | 'droplets' | 'leap' | 'ripples' | 'churn' | 'boil';

const UP = Math.PI / 2;
/** Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Release time after stop() while the churning boil settles, ripples thin out and spray lands. */
const RELEASE = 0.65;
/** Hue of aerated water in degrees, used only when plain themes have no element or recolour. */
const WATER_HUE = 205;

/** Distance of a colour's hue from WATER_HUE in degrees; 180 for grey. */
function dry(c: Rgb): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.15) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const d = Math.abs((((h * 60) % 360) + 360) % 360 - WATER_HUE);
  return Math.min(d, 360 - d);
}

/** Smoothly shrinks the standing foam cushion shut on stop(), staying solid on flat themes. */
function closeBoil(flat: boolean): (e: number) => number {
  return (e) => {
    const s = 1 - ease.in(clamp01(e / 0.7));
    return flat && s < 0.28 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions so both stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const W = fx.p.width;
  const halfW = W * 0.5;
  const n = fx.intensity;
  const leap = fx.p.leap;
  const foamScale = fx.p.foam;
  const rippleScale = fx.p.ripples;
  const boilScale = fx.p.boil;
  const churn = calm ? fx.p.churn * 0.25 : fx.p.churn;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';
  const chunk = fx.look.chunk;

  // Pick the theme's most watery colour for unrecoloured plain themes (cyan in neon, sky blue in toon & pixel),
  // while letting any game recolour or element paint directly with primary, secondary, accent and core.
  const ownRgb = (r: Role): Rgb =>
    parseColor((onDark ? undefined : fx.look.theme.onLight?.[r]) ?? fx.look.theme.roles[r]) ?? fx.look.rgb[r];
  const wet = (['primary', 'secondary', 'accent'] as const).map((r) => ({ r, d: dry(ownRgb(r)) })).sort((a, b) => a.d - b.d);
  const water: Role = wet[0]?.r ?? 'accent';
  const deeper: Role = wet[1] && wet[1].d <= 65 ? wet[1].r : water;
  const hasEl = fx.look.element !== null;

  const custom = (part: string): boolean => hasEl || fx.recoloured(part);
  // Over a dark backdrop, `core` is the frothy white highlight; over light, plain toon/pixel turn `core` amber,
  // so plain light mode stays on `water` while recoloured/elemental light uses `accent` / `primary`.
  const hotPlain: Role = onDark ? 'core' : water;

  // Flat themes shrink particles cleanly to 0 instead of fading through grey ghosts or pixel checkerboards.
  const puffSizeOver = flat
    ? keys([0, 0.36], [0.22, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.38], [0.26, 1.02], [0.7, 1.18], [1, 0.82]);
  const puffAlphaOver = flat ? undefined : fade(0.14, 0.42);
  const mistSizeOver = flat
    ? keys([0, 0.34], [0.24, 1], [0.68, 0.82], [1, 0])
    : keys([0, 0.45], [0.4, 1.15], [1, 1.6]);
  const mistAlphaOver = flat ? undefined : fade(0.22, 0.48);
  const dropSizeOver = flat
    ? keys([0, 0.72], [0.16, 1], [0.78, 0.86], [1, 0])
    : keys([0, 0.65], [0.15, 1], [0.75, 0.82], [1, 0.28]);
  const dropAlphaOver = flat ? undefined : fade(0.05, 0.26);

  // Stop-time shrinking for all in-flight particles so nothing hangs as a speck or checker after stop().
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  // Fade/shrink leaping droplets smoothly if they dip back beneath the pool surface, without touching p.x or p.y.
  const poolSurface = (p: Particle): void => {
    if (p.y < -0.18) {
      const keep = clamp01((p.y + 0.46) / 0.28);
      if (flat) p.size *= keep;
      else p.alpha *= keep;
    }
  };

  // ---- 1. Broken surface ripples pushing out from the horizontal impact line across the pool (ground space).
  if (rippleScale > 0) {
    const ripHalfW = halfW + 0.92 * rippleScale;
    const ripHalfH = 0.66 * rippleScale + 0.16;
    const ripSeg = clamp01((halfW * 0.8) / Math.max(ripHalfW, 0.2));
    const ripCustom = custom('ripples');
    fx.shape(waterfallRipples, {
      name: 'ripples',
      space: 'ground',
      pos: [0, -0.18],
      size: [ripHalfW, ripHalfH],
      color: ripCustom ? 'secondary' : deeper,
      color2: ripCustom ? 'accent' : hotPlain,
      // Unused by waterfallRipples; registers `primary` so multi-colour lists always map all three slots.
      color3: 'primary',
      glow: flat ? 0 : 0.42,
      alpha: flat ? 1 : 0.74,
      p: {
        seg: ripSeg,
        inner: 0.18,
        outer: 0.84,
        width: (pix ? 0.056 : flat ? 0.048 : 0.042) * (0.78 + 0.22 * rippleScale) * Math.min(chunk, 1.35),
        waves: calm ? 1 : 2,
        scale: 1,
      },
      close: {
        size: keys([0, 1], [0.6, 1], [0.76, 0]),
        p: { scale: keys([0, 1], [0.58, 0]) },
      },
    });
  }

  // ---- 2. Constant cool mist rolling upward and outward from the line and fading a short way up.
  if (fx.p.mist > 0) {
    const mistCustom = custom('mist');
    // Soft themes use themed 'mote' (silky glowing vapour); flat themes use themed 'puff' (crisp cel/pixel clouds)
    // at a slightly lighter density so solid clouds stay airy and never bury the foam base.
    const mistRate = (calm ? 8 : flat ? 12 : 18) * fx.p.mist * (0.65 + 0.22 * W) * n;
    const mistRise = (calm ? 0.78 : 1.15) * leap;
    fx.sprites({
      name: 'mist',
      sprite: soft ? 'mote' : 'puff',
      rate: mistRate,
      life: [0.85, 1.0],
      from: { shape: 'box', w: W * 0.96, h: 0.24, at: [0, flat ? 0.36 : 0.28] },
      dir: UP,
      spread: flat ? 1.55 : 1.75,
      speed: [0.95 * mistRise, 1.85 * mistRise],
      // Negative gravity = gentle buoyant lift; scales with the game's gravity option.
      gravity: -1.1 * mistRise,
      drag: 1.55,
      wobble: { amp: calm ? 0.05 : 0.16, freq: 1.0 },
      size: flat ? [0.13, 0.21] : [0.46, 0.76],
      sizeOver: mistSizeOver,
      rot: [0, TAU],
      spin: calm ? [-0.2, 0.2] : [-0.7, 0.7],
      color: mistCustom
        ? ['secondary', 'accent']
        : (onDark ? ['core', water, deeper] : [water, deeper]),
      alpha: flat ? 1 : onDark ? 0.36 : 0.42,
      alphaOver: mistAlphaOver,
      glow: flat ? 0 : 0.35,
      close: shrinkOut,
    });
  }

  // ---- 3. Standing churning white-water boil cushion right along the horizontal impact line.
  if (boilScale > 0) {
    const boilHalfW = halfW + 0.56;
    const boilHalfH = 0.6 * boilScale + 0.26;
    const boilSeg = clamp01((halfW * 0.88) / Math.max(boilHalfW, 0.2));
    const boilCustom = custom('boil');
    const useTri = boilCustom || deeper !== water;
    fx.shape(waterfallBoil, {
      name: 'boil',
      pos: [0, 0.15 * boilScale],
      size: [boilHalfW, boilHalfH],
      color: boilCustom ? 'primary' : water,
      color2: boilCustom ? (onDark ? 'core' : 'accent') : hotPlain,
      // Registers `secondary` for slotsOf even when plain toon/pixel keeps tri: 0.
      color3: boilCustom ? 'secondary' : deeper === water ? 'secondary' : deeper,
      glow: flat ? 0 : 0.52,
      alpha: 1,
      p: {
        seg: boilSeg,
        height: 0.46 * (0.78 + 0.22 * boilScale),
        churn,
        cycles: calm ? 0 : 2,
        tri: useTri ? 1 : 0,
        bloom: soft ? 1 : 0,
      },
      close: { size: closeBoil(flat) },
    });
  }

  // ---- 4. Foam puffs blooming and breaking along the impact line, rolling outward and settling back.
  const foamCustom = custom('foam');
  const foamRate = (calm ? 9 : flat ? 16 : 22) * foamScale * (0.55 + 0.28 * W) * n;
  fx.sprites({
    name: 'foam',
    sprite: soft ? 'mote' : 'puff',
    rate: foamRate,
    life: [0.45, 0.5],
    from: { shape: 'box', w: W * 0.94, h: 0.18, at: [0, 0.1] },
    dir: UP,
    spread: 2.05,
    speed: [0.7 * churn, 1.55 * churn],
    // Real downward gravity so blooming puffs heave up and settle back into the boil.
    gravity: 3.1 * (0.7 + 0.3 * churn),
    drag: 1.45,
    size: flat ? [0.12 * foamScale, 0.21 * foamScale] : [0.22 * foamScale, 0.38 * foamScale],
    sizeOver: puffSizeOver,
    rot: [0, TAU],
    spin: calm ? [-0.3, 0.3] : [-1.4, 1.4],
    color: foamCustom
      ? (onDark ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'])
      : (onDark ? ['core', water] : [water]),
    alpha: flat ? 1 : onDark ? 0.62 : 0.72,
    alphaOver: puffAlphaOver,
    glow: flat ? 0 : 0.45,
    each: poolSurface,
    close: shrinkOut,
  });

  // ---- 5. Droplets leaping up in vivid arcs and falling back along the churning line.
  if (fx.p.droplets > 0) {
    const dropCustom = custom('droplets');
    const dropRate = fx.p.droplets * (calm ? 0.45 : 1) * (0.65 + 0.2 * W) * n;
    const dropColor: readonly Role[] = dropCustom
      ? (onDark ? ['accent', 'core', 'accent'] : ['accent', 'primary'])
      : (onDark ? ['core', water] : [water]);

    // Energetic leaping spray streaks (themed 'spark').
    fx.sprites({
      name: 'droplets',
      sprite: 'spark',
      rate: dropRate * 0.56,
      life: [0.42, 0.5],
      from: { shape: 'box', w: W * 0.94, h: 0.16, at: [0, 0.14] },
      dir: UP,
      spread: 1.35,
      speed: [(calm ? 2.2 : 3.8) * leap, (calm ? 3.2 : 5.6) * leap],
      gravity: (calm ? 8.0 : 14.5) * leap,
      drag: 0.35,
      size: pix ? [0.065, 0.095] : [0.06, 0.095],
      aspect: flat ? [1.3, 1.85] : [1.8, 2.8],
      rot: 'velocity',
      sizeOver: dropSizeOver,
      alpha: flat ? 1 : 0.95,
      alphaOver: dropAlphaOver,
      color: dropColor,
      glow: flat ? 0 : 0.78,
      each: poolSurface,
      close: shrinkOut,
    });

    // Higher arcing bead droplets falling back into the pool (themed 'mote').
    fx.sprites({
      name: 'droplets',
      sprite: 'mote',
      rate: dropRate * 0.44,
      life: [0.78, 1.0],
      from: { shape: 'box', w: W * 0.9, h: 0.16, at: [0, 0.16] },
      dir: UP,
      spread: 1.25,
      speed: [(calm ? 2.5 : 4.2) * leap, (calm ? 3.6 : 5.8) * leap],
      gravity: (calm ? 5.8 : 10.2) * leap,
      drag: 0.3,
      size: [0.068, 0.11],
      sizeOver: dropSizeOver,
      alpha: flat ? 1 : 0.92,
      alphaOver: dropAlphaOver,
      color: dropColor,
      glow: flat ? 0 : 0.82,
      each: poolSurface,
      close: shrinkOut,
    });
  }

  // ---- 6. Subtle water-shimmer light pulsing along the impact base.
  const shimmer = pulse(2);
  fx.light({
    name: 'light',
    pos: [0, 0.25],
    color: custom('light') ? 'primary' : water,
    intensity: (u) => (calm ? 0.55 : 0.65 + 0.18 * shimmer(u)),
    radius: W * 1.1 + 1.4,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Continuous rushing water sound, pitching slightly deeper on wider falls.
  const vol = Math.min(1, 0.4 + 0.1 * W + 0.12 * fx.p.mist);
  const pitch = clamp01((5.5 - W) / 4.5) * 0.24 + 0.86;
  fx.sound('rain', { loop: true, volume: vol, pitch });
}

export default defineEffect({
  id: 'water.waterfall-foam',
  title: 'Waterfall foam',
  category: 'water',
  kind: 'bubbles',
  objects: [],
  use: 'Churning white-water foam, leaping droplets, rolling mist and spreading surface ripples where a waterfall hits a pool; place along the impact line at the base of the fall.',
  find: {
    en: ['waterfall', 'waterfall foam', 'waterfall base', 'cascade', 'plunge pool', 'churning water', 'rapids', 'water mist', 'spray zone'],
    zh: ['瀑布', '瀑布水花', '水花', '瀑布水雾', '激流', '水沫'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 3.0,
  center: [0, 0.55],
  // Covers width 5.5 with ripples 1.8, mist 2.2, leap 1.8 and boil 1.6 all active together.
  extentMax: 5.8,
  elemental: true,
  params: {
    width: { default: 2.6, min: 1.0, max: 5.5, about: 'Width of the waterfall impact line in units; 2.6 suits a medium cascade.' },
    mist: { default: 1, min: 0, max: 2.2, about: 'Amount of cool mist rolling upward and outward from the base; 0 for none.' },
    foam: { default: 1, min: 0.4, max: 2.0, about: 'Size and density of the foam puffs blooming and breaking along the impact line.' },
    droplets: { default: 28, min: 0, max: 64, about: 'Water droplets leaping upward and falling back per second; 0 for none.' },
    leap: { default: 1, min: 0.5, max: 1.8, about: 'How high the leaping spray droplets and rising mist climb above the pool.' },
    ripples: { default: 1, min: 0, max: 1.8, about: 'Reach and thickness of the surface ripples pushing outward across the pool; 0 for none.' },
    churn: { default: 1, min: 0.4, max: 1.8, about: 'How vigorously the foam cushion heaves and churns at the impact line.' },
    boil: { default: 1, min: 0, max: 1.6, about: 'Height of the standing white-water foam cushion along the base; 0 for none.' },
  },
  variants: {
    rapids: {
      about: 'Turbulent white-water rapids: faster churning boil, dense spray droplets and lively high leaps.',
      speed: 1.25,
      params: { width: 3.4, foam: 1.5, droplets: 52, leap: 1.45, churn: 1.6, boil: 1.35 },
    },
    trickle: {
      about: 'A gentle narrow stream entering a quiet pool: small width, light mist and soft low spray.',
      params: { width: 1.1, mist: 0.45, foam: 0.65, droplets: 12, leap: 0.65, ripples: 0.75, churn: 0.6, boil: 0.65 },
      volume: 0.55,
    },
    lava: {
      about: 'A molten magma plunge pool: glowing orange-red boil, leaping fiery sparks and thick rising steam.',
      colors: ['#ff8a1f', '#b81d00', '#ffe04a'],
      glow: 1.3,
      params: { width: 3.0, mist: 1.4, droplets: 38, leap: 1.3, churn: 1.35 },
    },
    toxic: {
      about: 'A caustic acid outfall: vivid green and violet churning froth with bubbling droplets and heavy mist.',
      colors: ['#8dff2b', '#6d22cc', '#e8ff6e'],
      shapes: { spark: 'disc', mote: 'disc' },
      params: { width: 2.8, mist: 1.8, foam: 1.3, droplets: 32, ripples: 1.3 },
    },
    cascade: {
      about: 'A wide, majestic misty waterfall: broad impact line wrapped in thick rolling mist and wide surface ripples.',
      params: { width: 4.6, mist: 2.0, foam: 1.25, droplets: 44, leap: 1.4, ripples: 1.45, boil: 1.25 },
    },
    glowworm: {
      about: 'A dark cave waterfall where clusters of tiny blue-green glowworm lights drift through thick glowing mist.',
      backdrop: 'dark',
      colors: ['#1fb898', '#082a36', '#e4ffc4'],
      glow: 2.4,
      gravity: 0.5,
      speed: 0.6,
      params: { width: 2.5, mist: 2.0, foam: 0.8, droplets: 64, leap: 0.9, ripples: 0.8, churn: 0.8, boil: 0.85 },
      parts: {
        droplets: { sprite: 'disc', size: 0.95, colors: ['#e8ff7a', '#7dffd0'], glow: 2.4 },
        mist: { colors: ['#5fffd0', '#146b70'], opacity: 1.0, glow: 1.6 },
        foam: { opacity: 0.68, brightness: 0.85 },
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
