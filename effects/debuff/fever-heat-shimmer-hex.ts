import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Paint } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { feverCrown, hexSigil, shimmerVeil } from '../../shapes/debuff-fever-heat-shimmer-hex.ts';
import { heatBlur, shockLens } from '../../shapes/lens.ts';
import { haze, ripple } from '../../shapes/warp.ts';

type Params =
  | 'strength'
  | 'scale'
  | 'speed'
  | 'rise'
  | 'regionShape'
  | 'ringMode'
  | 'chromaticSplit'
  | 'blur'
  | 'veilTint'
  | 'embers'
  | 'ashFlakes'
  | 'glints';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
/** Two seconds: a whole number of drawings in both stepped themes (30 at 15 fps, 24 at 12 fps). */
const PERIOD = 2;
/** Seconds for the fever heat hex to kindle up along the afflicted figure's silhouette. */
const OPEN = 0.26;
/** Seconds for the heat veil, crown halo and ground sigil to cool cleanly on stop(). */
const RELEASE = 0.48;
/** Share of the release at which standing shapes finish closing to zero. */
const GONE = 0.74;

/** Smooth heat-dissipation close curve over the release: crisp cool-down with zero ghosts. */
function coolDown(e: number): number {
  const x = Math.min(1, e / GONE);
  return 1 - ease.inCubic(x);
}

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const strength = fx.p.strength;
  const W = fx.p.scale;
  const rate = Math.round(fx.p.speed);
  const rise = fx.p.rise;
  const H = 0.8 + 0.55 * rise;
  const region = fx.p.regionShape;
  const ring = fx.p.ringMode;
  const chroma = fx.p.chromaticSplit;
  const blur = fx.p.blur;
  const tint = fx.p.veilTint;
  const warp = (calm ? 0.25 : 1) * (0.14 * strength);
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const veilW = 1.18 * W;
  const veilH = 1.16 * H;
  const veilY = 0.06 * H;
  const crownY = 0.88 * H;
  const sigilY = -0.78 * H;
  const crownQuad = 0.94 * W;
  const sigilQuad = 1.18 * W;

  const blurSize = 0.86 + 0.4 * blur;
  const blurAlpha = Math.min(1.45, 0.58 + 1.2 * blur);
  const blurPower = 2.2 - 1.15 * blur;

  const breath = (u: number): number => 0.5 - 0.5 * Math.cos(u * TAU * rate);
  const tintAt = (u: number): number => tint * (0.82 + 0.28 * breath(u));

  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };
  const emberSize = pix ? keys([0, 0.55], [0.22, 1], [0.74, 0.82], [1, 0]) : keys([0, 0.38], [0.2, 1], [0.74, 0.85], [1, 0.15]);
  const ashSize = pix ? keys([0, 0.58], [0.25, 1], [0.76, 0.78], [1, 0]) : keys([0, 0.45], [0.24, 1], [0.78, 0.8], [1, 0.15]);
  const glintSize = pix ? keys([0, 0.45], [0.28, 1], [0.74, 0.82], [1, 0]) : bump(0.4);
  const emberPaint: Paint = 'primary';
  const ashPaint: Paint = 'secondary';
  const glintPaint: Paint = 'accent';

  // ---- 0. Screen-space refraction warp layers (drawn when host supplies scene image, skipped in reduced motion)
  if (!calm) {
    fx.post(haze, {
      name: 'shimmerVeil',
      anchored: true,
      fallback: 'none',
      p: {
        width: W * 1.12,
        height: H * 1.05,
        lift: 0.06 * H,
        amount: 0.08 * strength * Math.min(1.4, k) * (1 - 0.35 * region),
        grain: Math.max(0.24, 0.42 * W),
        rise: 0.55 * rate * (0.25 + rise),
      },
      alpha: (u) => (u < 0.08 ? ease.out(u / 0.08) : 1),
      close: { alpha: coolDown },
    });
    if (region > 0.08 || ring > 0.08) {
      fx.post(ripple, {
        name: 'shimmerVeil',
        anchored: true,
        fallback: 'none',
        p: {
          radius: (u) => (ring > 0.15 ? W * (0.2 + 0.85 * ((u * rate) % 1)) : W * (0.34 + 0.08 * Math.sin(u * TAU * rate))),
          width: ring > 0.15 ? 0.42 * W : 0.72 * W,
          strength: 0.14 * strength * Math.min(1.4, k) * Math.max(region, ring),
        },
        close: { alpha: coolDown },
      });
    }
    if (blur > 0.02) {
      fx.post(heatBlur, {
        name: 'shimmerVeil',
        anchored: true,
        fallback: 'none',
        p: {
          width: W * 1.15,
          height: H * 1.08,
          grain: Math.max(0.26, 0.38 * W),
          rise: 0.55 * rate * (0.25 + rise),
          strength: 0.095 * blur * Math.min(1.4, k),
        },
        close: { alpha: coolDown },
      });
    }
    if (chroma > 0.02) {
      fx.post(shockLens, {
        name: 'shimmerVeil',
        anchored: true,
        fallback: 'none',
        p: {
          start: 0.22 * W,
          end: 0.92 * W,
          width: 0.52 * W,
          strength: 0.11 * chroma * Math.min(1.4, k),
        },
        close: { alpha: coolDown },
      });
    }
  }

  // ---- 1. Warm shimmering copper air haze pool rising behind the silhouette (`shimmerVeil`, soft themes only)
  if (soft) {
    fx.shape(glow, {
      name: 'shimmerVeil',
      loop: false,
      dur: OPEN,
      pos: [0, veilY],
      size: [
        (u) => W * blurSize * (0.55 + 0.58 * ease.outCubic(u)),
        (u) => H * blurSize * (0.62 + 0.58 * ease.outCubic(u)),
      ],
      color: 'secondary',
      color2: 'primary',
      glow: 0.88,
      alpha: (u) => (u < 1 ? 0.34 * Math.min(tint, 1.25) * blurAlpha * ease.out(u) : 0),
      p: { power: blurPower },
    });
    fx.shape(glow, {
      name: 'shimmerVeil',
      at: OPEN,
      pos: [0, veilY],
      size: [
        (u) => W * blurSize * (1.1 + 0.12 * breath(u)),
        (u) => H * blurSize * (1.18 + 0.12 * breath(u)),
      ],
      color: 'secondary',
      color2: 'primary',
      glow: 0.88,
      alpha: (u) => Math.min(0.68, (0.26 + 0.12 * breath(u)) * Math.min(tint, 1.25) * blurAlpha),
      p: { power: blurPower },
      close: { size: coolDown, alpha: coolDown },
    });
  }

  // ---- 2. Ground-plane fever hex brand ring under the afflicted figure's feet (`hexSigil`)
  const sigilWidth = Math.max(0.135 * Math.min(chunk, 1.35), pix ? 0.155 : 0);
  const sigilBase = { radius: 0.68, width: sigilWidth, rate, bloom: 0.9, ring, chroma, blur };
  fx.shape(hexSigil, {
    name: 'hexSigil',
    loop: false,
    dur: OPEN,
    pos: [0, sigilY],
    size: [
      (u) => sigilQuad * (0.52 + 0.48 * ease.outBack(u)),
      (u) => sigilQuad * 0.55 * (0.52 + 0.48 * ease.outBack(u)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.86,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...sigilBase, tint: (u) => tint * ease.out(u) },
  });
  fx.shape(hexSigil, {
    name: 'hexSigil',
    at: OPEN,
    pos: [0, sigilY],
    size: [sigilQuad, sigilQuad * 0.55],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.86,
    p: { ...sigilBase, tint: tintAt },
    close: flat
      ? {
          size: (e) => (coolDown(e) < 0.32 ? 0 : coolDown(e)),
          p: { width: (e) => 1 / Math.max(coolDown(e), 0.32) },
        }
      : { size: coolDown, alpha: coolDown },
  });

  // ---- 3. Multi-mode shimmer refraction veil (`shimmerVeil`: curtains, lens bulge, droplet cluster, ripple rings)
  const bandW = Math.max(0.15 * Math.min(chunk, 1.32), pix ? 0.17 : 0);
  const veilBase = { warp, rate, bandW, bloom: 0.95, rise, region, ring, chroma, blur };
  const roundOpen = region > 0.2 || ring > 0.2;
  fx.shape(shimmerVeil, {
    name: 'shimmerVeil',
    loop: false,
    dur: OPEN,
    pos: [0, veilY],
    size: [
      (u) => veilW * (roundOpen ? 0.48 + 0.52 * ease.outCubic(u) : 0.62 + 0.38 * ease.outCubic(u)),
      (u) => veilH * (roundOpen ? 0.48 + 0.52 * ease.outCubic(u) : 0.35 + 0.65 * ease.outCubic(u)),
    ],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.92,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { ...veilBase, tint: (u) => tint * (0.35 + 0.65 * ease.out(u)) },
  });
  fx.shape(shimmerVeil, {
    name: 'shimmerVeil',
    at: OPEN,
    pos: [0, veilY],
    size: [veilW, veilH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.92,
    p: { ...veilBase, tint: tintAt },
    close: flat
      ? {
          size: (e) => (coolDown(e) < 0.32 ? 0 : coolDown(e)),
          p: { bandW: (e) => 1 / Math.max(coolDown(e), 0.32) },
        }
      : { size: coolDown, alpha: coolDown },
  });

  // Flickering fever aura light paired with `shimmerVeil`.
  fx.light({
    name: 'shimmerVeil',
    loop: false,
    dur: OPEN,
    pos: [0, veilY],
    color: 'primary',
    intensity: ramp(0.2, 1.1 * tint, ease.out),
    radius: 2.0 * W + 1.0,
  });
  fx.light({
    name: 'shimmerVeil',
    at: OPEN,
    pos: [0, veilY],
    color: 'primary',
    intensity: (u) => (0.82 + 0.32 * breath(u)) * tint,
    radius: 2.0 * W + 1.0,
    close: { alpha: coolDown },
  });

  // ---- 4. Wobbling scorched heat-mirage crown halo hovering above the shoulders (`feverCrown`)
  const crownW = Math.max(0.145 * Math.min(chunk, 1.32), pix ? 0.165 : 0);
  const crownBase = { radius: 0.6, width: crownW, warp, rate, bloom: 0.95, ring, chroma, blur };
  fx.shape(feverCrown, {
    name: 'feverCrown',
    loop: false,
    dur: OPEN,
    pos: [0, crownY],
    size: [
      (u) => crownQuad * (0.45 + 0.55 * ease.outBack(u)),
      (u) => crownQuad * 0.52 * (0.45 + 0.55 * ease.outBack(u)),
    ],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.95,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: crownBase,
  });
  fx.shape(feverCrown, {
    name: 'feverCrown',
    at: OPEN,
    pos: (u) => [0, crownY + (calm ? 0 : 0.05 * H * Math.sin(u * TAU * rate))],
    size: [crownQuad, crownQuad * 0.52],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.95,
    p: crownBase,
    close: flat
      ? {
          size: (e) => (coolDown(e) < 0.32 ? 0 : coolDown(e)),
          p: { width: (e) => 1 / Math.max(coolDown(e), 0.32) },
        }
      : { size: coolDown, alpha: coolDown },
  });

  // ---- 5. Rising copper fever sparks curling upward off the shoulders (`embers`)
  if (fx.p.embers > 0) {
    fx.sprites({
      name: 'embers',
      loop: false,
      at: 0.03,
      sprite: 'spark',
      count: Math.max(3, fx.p.embers * 0.4 * k),
      emit: 0.14,
      life: [0.35, 0.58],
      from: { shape: 'box', w: 1.05 * W, h: 0.45 * H, at: [0, -0.1 * H] },
      dir: UP,
      spread: 0.85,
      speed: [0.45 * H, 1.05 * H],
      gravity: -1.15,
      drag: 1.1,
      wobble: calm ? undefined : { amp: 0.16 * W, freq: 2.1 },
      size: [0.068, 0.125],
      sizeOver: emberSize,
      aspect: [1.8, 3.0],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.08, 0.3),
      color: emberPaint,
      glow: 1,
    });
    fx.sprites({
      name: 'embers',
      sprite: 'spark',
      rate: fx.p.embers * n,
      life: [0.55, 1],
      from: { shape: 'ring', r: 0.68 * W, at: [0, -0.18 * H] },
      dir: UP,
      spread: 0.75,
      speed: [0.34 * H, 0.74 * H],
      gravity: -1.25,
      drag: 0.95,
      wobble: calm ? undefined : { amp: 0.18 * W, freq: 1.8 },
      size: [0.065, 0.12],
      sizeOver: emberSize,
      aspect: [1.8, 3.0],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.1, 0.34),
      color: emberPaint,
      glow: 1,
      close: shrinkOut,
    });
    fx.sprites({
      name: 'embers',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(3, fx.p.embers * 0.35 * k),
      emit: 0.05,
      life: [0.14, 0.22],
      from: { shape: 'box', w: 0.95 * W, h: 0.55 * H, at: [0, 0.1 * H] },
      dir: UP,
      spread: 1.0,
      speed: [0.55 * H, 1.1 * H],
      gravity: -1.2,
      drag: 1.4,
      size: [0.065, 0.115],
      sizeOver: keys([0, 1], [0.6, 0.85], [1, 0]),
      aspect: [1.7, 2.8],
      rot: 'velocity',
      alphaOver: pix ? undefined : fade(0.05, 0.22),
      color: emberPaint,
      glow: 1,
    });
  }

  // ---- 6. Scorched ash flakes tumbling downward off the fevered cloak under gravity (`ashFlakes`)
  if (fx.p.ashFlakes > 0) {
    fx.sprites({
      name: 'ashFlakes',
      sprite: 'mote',
      rate: fx.p.ashFlakes * n,
      life: [0.55, 1],
      from: { shape: 'ring', r: 0.74 * W, at: [0, 0.12 * H] },
      dir: DOWN,
      spread: 0.95,
      speed: [0.15, 0.42],
      gravity: 2.15,
      drag: 0.85,
      wobble: calm ? undefined : { amp: 0.12 * W, freq: 1.4 },
      size: [0.068, 0.118],
      sizeOver: ashSize,
      alphaOver: pix ? undefined : fade(0.1, 0.32),
      color: ashPaint,
      glow: 0.86,
      close: shrinkOut,
    });
  }

  // ---- 7. Refracted torchlight glints dancing along the shimmering veil outline (`glints`)
  if (fx.p.glints > 0) {
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: fx.p.glints * n,
      life: [0.5, 1],
      from: { shape: 'ring', r: 0.78 * W, at: [0, 0.18 * H] },
      dir: UP,
      spread: 1.25,
      speed: [0.16, 0.42],
      gravity: -0.65,
      drag: 0.9,
      wobble: calm ? undefined : { amp: 0.14 * W, freq: 1.6 },
      size: [0.085, 0.155],
      sizeOver: glintSize,
      alphaOver: pix ? undefined : bump(0.4),
      spin: calm ? 0 : [-2.6, 2.6],
      color: glintPaint,
      glow: 1,
      close: shrinkOut,
    });
  }

  // ---- Audio & subtle fever-shimmer feel
  fx.sound('whoosh', { volume: 0.52, pitch: 0.92 });
  fx.sound('charge', { loop: true, volume: 0.18, pitch: 0.68 });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.72 });
  if (!calm) {
    fx.feel({ zoom: 0.008 });
    fx.feel({ when: 'stop', zoom: 0.006 });
  }
}

export default defineEffect({
  id: 'debuff.fever-heat-shimmer-hex',
  title: 'Fever Heat Shimmer Hex',
  source: 'fever-heat-shimmer-hex/ember-veil-silhouette',
  category: 'debuff',
  kind: 'shimmer',
  objects: [],
  use: 'A sustained refraction shimmer effect: defaults to a fever heat-haze curse with thermal ribbons, crown halo and hex ring, and widens into heat haze, mirage, convex lens bulge, concentric ripple wave and droplet lens distortion.',
  find: {
    en: [
      'fever heat shimmer hex',
      'heat shimmer debuff',
      'ember veil silhouette',
      'heat haze curse',
      'mirage hex',
      'fever debuff',
      'scorched halo',
      'thermal shimmer aura',
      'lens bulge refraction',
      'ripple wave distortion',
      'droplet lens shimmer',
    ],
    zh: ['高热虚影诅咒', '热浪折射减益', '炽热诅咒', '灼烧光环', '海市蜃楼咒印', '透镜折射扭曲', '水滴透镜波纹'],
  },
  events: ['debuff.burn', 'debuff.curse', 'debuff.confuse'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  center: [0, 0.08],
  extentMax: 3.7,
  elemental: true,
  needs: ['scene-image'],
  params: {
    strength: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'Refraction and mirage bend strength across the shimmer veil, crown halo and scene warp.',
    },
    scale: {
      default: 1.05,
      min: 0.65,
      max: 1.5,
      about: 'Spatial scale and breadth of the refraction region, silhouette veil, crown halo and hex ring, in units.',
    },
    speed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Shimmer wave and ripple cycles per 2 s loop; rounded to a whole number for seamless wrapping.',
    },
    rise: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Upward thermal drift and vertical reach of the shimmer: 0 holds a compact centred lens, higher values climb taller.',
    },
    regionShape: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Refraction region profile: 0 for rising silhouette curtains, 0.5 for a convex lens bulge, 1 for a droplet lens cluster.',
    },
    ringMode: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Concentric ripple-wave ring mode: 0 for smooth refraction veil, 1 for expanding concentric ripple rings.',
    },
    chromaticSplit: {
      default: 0,
      min: 0,
      max: 1,
      about: 'Prismatic dispersion splitting refracted edges across colour roles and scene channels: 0 for unified edges, 1 for wide split.',
    },
    blur: {
      default: 0.35,
      min: 0,
      max: 1,
      about: 'Optical defocus and haze softness across the refraction veil and scene blur: 0 for crisp glass, 1 for heavy mist blur.',
    },
    veilTint: {
      default: 0.78,
      min: 0.25,
      max: 1.25,
      about: 'Richness and thickness of the tinted air haze along the refraction veil and hex ring.',
    },
    embers: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Rising copper fever sparks curling upward off the hexed shoulders per second; 0 for none.',
    },
    ashFlakes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Scorched ash flakes tumbling downward off the fevered cloak under gravity per second; 0 for none.',
    },
    glints: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Refracted torchlight glints dancing along the shimmering veil outline per second; 0 for none.',
    },
  },
  variants: {
    copperFever: {
      about: 'Classic pale-copper heat-haze curse curling steadily up the figure with glowing torchlight glints.',
      colors: ['#ff8c42', '#7a3319', '#ffe082'],
      params: { rise: 1.24, veilTint: 0.96, strength: 1.28, embers: 20 },
    },
    desertMirage: {
      about: 'A blistering midday kiln-heat mirage with violent sideways shimmer ripples, blurred haze, towering veil and dense sparks.',
      colors: ['#ffb82e', '#9e3c10', '#fff4a3'],
      params: { rise: 1.65, speed: 4, strength: 1.85, blur: 0.65, chromaticSplit: 0.35, embers: 32, glints: 24 },
      speed: 1.2,
    },
    sicklyMiasma: {
      about: 'A venomous swamp-fever hex shimmering in toxic green-gold waves with heavy falling ash and soft haze blur.',
      colors: ['#9be838', '#24522e', '#d9ff70'],
      params: { veilTint: 1.05, ashFlakes: 24, embers: 8, strength: 1.42, blur: 0.6 },
      speed: 0.8,
    },
    frostbiteBurn: {
      about: 'A paradoxical cold-burn chill hex with icy-violet prismatic refraction waves, bright glints and zero falling ash.',
      colors: ['#63d8ff', '#382a7a', '#d6f7ff'],
      params: { rise: 0.73, veilTint: 0.68, chromaticSplit: 0.45, ashFlakes: 0, glints: 20 },
      parts: { ashFlakes: { off: true } },
    },
    lowSimmer: {
      about: 'A subtle low-grade fever curse with a compact silhouette haze, slow single-wave pulse and light sparks.',
      params: { rise: 0.22, scale: 0.78, speed: 1, veilTint: 0.45, embers: 8, ashFlakes: 6, glints: 6 },
      volume: 0.65,
    },
    metalHeatDistortion: {
      about: 'Tight, rapid brass-tinted heat-shimmer distortion waves rippling around hot metal with sharp specular glints.',
      colors: ['#d9a55b', '#755336', '#fff0c4'],
      params: {
        rise: 0.58,
        scale: 0.92,
        veilTint: 0.82,
        speed: 3,
        strength: 1.5,
        embers: 0,
        ashFlakes: 0,
        glints: 14,
      },
      parts: {
        hexSigil: { off: true },
        feverCrown: { off: true },
        embers: { off: true },
        ashFlakes: { off: true },
      },
      speed: 1.25,
      glow: 0.8,
    },
    hotMetalShimmer: {
      about: 'Tall, slow-rising silver-amber thermal shimmer waves drifting upward off a cooling hot metal surface.',
      colors: ['#a4b2c0', '#695b4e', '#f7dba0'],
      params: {
        rise: 1.8,
        scale: 1.42,
        veilTint: 0.48,
        speed: 1,
        strength: 1.07,
        blur: 0.55,
        embers: 0,
        ashFlakes: 0,
        glints: 0,
      },
      parts: {
        hexSigil: { off: true },
        feverCrown: { off: true },
        embers: { off: true },
        ashFlakes: { off: true },
        glints: { off: true },
      },
      speed: 0.75,
      glow: 0.6,
    },
    underwaterThermalDrift: {
      about: 'Turquoise heat ripples drift up through deep blue water with scattered glints of light.',
      colors: ['#179fc4', '#10477b', '#86fce4'],
      params: {
        rise: 1.72,
        scale: 1.28,
        veilTint: 0.48,
        speed: 1,
        strength: 1.1,
        chromaticSplit: 0.3,
        embers: 0,
        ashFlakes: 0,
        glints: 5,
      },
      parts: { hexSigil: { off: true }, feverCrown: { off: true } },
      speed: 0.68,
      glow: 0.52,
      volume: 0,
    },
    lensBulge: {
      about: 'A curved convex refraction lens bulge with prismatic caustic rim and clean optical magnification.',
      colors: ['#8ef2ff', '#2b6cb0', '#ffffff'],
      params: {
        regionShape: 0.5,
        ringMode: 0,
        rise: 0,
        scale: 1.15,
        strength: 1.35,
        speed: 1,
        chromaticSplit: 0.75,
        blur: 0.2,
        veilTint: 0.9,
        embers: 0,
        ashFlakes: 0,
        glints: 8,
      },
      parts: {
        hexSigil: { off: true },
        feverCrown: { off: true },
        embers: { off: true },
        ashFlakes: { off: true },
      },
    },
    rippleWave: {
      about: 'Expanding concentric refraction ripple rings radiating across a circular distortion field.',
      colors: ['#74e8ff', '#1b5f8c', '#e6fbff'],
      params: {
        regionShape: 0.5,
        ringMode: 1,
        rise: 0,
        scale: 1.25,
        strength: 1.4,
        speed: 3,
        chromaticSplit: 0.55,
        blur: 0.15,
        veilTint: 0.92,
        embers: 0,
        ashFlakes: 0,
        glints: 6,
      },
      parts: {
        hexSigil: { off: true },
        feverCrown: { off: true },
        embers: { off: true },
        ashFlakes: { off: true },
      },
    },
    dropletLens: {
      about: 'A cluster of glossy refractive water-droplet lenses with sharp specular crescents and crisp prism edges.',
      colors: ['#b5f7ff', '#2d7ea8', '#ffffff'],
      params: {
        regionShape: 1,
        ringMode: 0,
        rise: 0,
        scale: 1.1,
        strength: 1.15,
        speed: 1,
        chromaticSplit: 0.65,
        blur: 0.05,
        veilTint: 0.95,
        embers: 0,
        ashFlakes: 0,
        glints: 10,
      },
      parts: {
        hexSigil: { off: true },
        feverCrown: { off: true },
        embers: { off: true },
        ashFlakes: { off: true },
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
