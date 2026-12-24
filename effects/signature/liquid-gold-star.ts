import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { liquidCrown, moltenCoin, moltenStar, starGlint } from '../../shapes/liquid-gold-star.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params = 'crownHeight' | 'droplets' | 'cusps' | 'starSize' | 'points' | 'dropDepth' | 'glintSize' | 'floorRipple';

const DURATION = 1.2;
const UP = Math.PI / 2;
const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/**
 * Vertical path of the cast star from coalescence (u = 0) down onto the floor at -dropDepth,
 * with a crisp little bounce at u ≈ 0.44 before resting to glint and fade.
 */
function starDropY(dropDepth: number, calm: boolean): (u: number) => number {
  const startY = calm ? 0.1 : 0.2;
  const landAt = 0.44;
  const bounceEnd = 0.62;
  const bounceH = calm ? 0.04 : 0.14 * Math.min(1.2, dropDepth);
  return (u) => {
    if (u < landAt) {
      const t = u / landAt;
      return startY + (-dropDepth - startY) * (t * t);
    }
    if (u < bounceEnd) {
      const t = (u - landAt) / (bounceEnd - landAt);
      return -dropDepth + bounceH * 4 * t * (1 - t);
    }
    return -dropDepth;
  };
}

/** Subtle landing squash as the freshly cast star hits the floor. */
function starSquash(calm: boolean): (u: number) => number {
  if (calm) return () => 1;
  return keys([0, 1.06], [0.16, 1], [0.42, 1.08], [0.46, 0.78], [0.54, 1.06], [0.64, 1], [1, 1]);
}

/** Shared builder for both normal and reduced-motion versions so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  const crownH = fx.p.crownHeight * (calm ? 0.72 : 1);
  const dropCount = fx.p.droplets * fx.intensity;
  const cusps = Math.round(fx.p.cusps);
  const starR = fx.p.starSize;
  const points = Math.round(fx.p.points);
  const dropDepth = fx.p.dropDepth;
  const glintSize = fx.p.glintSize;
  const floorRipple = fx.p.floorRipple;

  // Plain play stays pure radiant 24K liquid gold (`gold` + burnished `gold` shadow + bright specular highlight)
  // across every theme (avoiding deep-ink `core` smudges over light backgrounds), while any game recolour (one colour,
  // a multi-colour list or per-part colours) seamlessly opens all three slots (`gold`, `secondary`, `accent`).
  const hotPlain: Role = lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';
  const shadeRole = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'gold');
  const sheenRole = (part: string): Role => (fx.recoloured(part) ? 'accent' : hotPlain);
  const shadeDim = (part: string): number => (fx.recoloured(part) ? 1 : 0.62);

  const dropSizeOver = pix
    ? keys([0, 0.7], [0.15, 1], [0.74, 0.78], [1, 0])
    : keys([0, 0.55], [0.15, 1], [0.76, 0.8], [1, 0]);
  const dropAlphaOver = flat ? undefined : fade(0.05, 0.28);

  // ---- Act 1 (0.00 - 0.24 s): The collected coin softens into a molten bead of liquid gold and squashes to splash.
  const coinQuad = 0.54 * k * (0.78 + 0.36 * starR);
  fx.shape(moltenCoin, {
    name: 'coinBead',
    at: 0,
    dur: 0.24,
    pos: (u) => [0, calm ? 0 : 0.06 * Math.sin(u * Math.PI) - 0.08 * ease.in(u)],
    size: coinQuad,
    color: 'gold',
    color2: shadeRole('coinBead'),
    color3: sheenRole('coinBead'),
    glow: flat ? 0 : 0.7,
    alpha: flat ? 1 : keys([0, 1], [0.78, 1], [1, 0]),
    p: {
      radius: keys([0, 0.58], [0.35, 0.62], [0.72, 0.64], [1, 0]),
      melt: ramp(0, 1, ease.inOut),
      squash: calm ? 1 : keys([0, 1.05], [0.45, 0.96], [0.78, 0.68], [1, 1.15]),
      shadeDim: shadeDim('coinBead'),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- Act 2 (0.16 - 0.60 s): Molten gold splashes upward into a scalloped crown of droplets, then falls back together.
  const crownQuad = Math.max(0.75, crownH * 0.92) * k;
  const crownCenterY = 0.34 * crownH * k;
  fx.shape(liquidCrown, {
    name: 'crown',
    at: 0.16,
    dur: 0.44,
    pos: (u) => [0, crownCenterY * keys([0, 0.45], [0.38, 1], [0.68, 0.9], [1, 0.48])(u)],
    size: crownQuad,
    color: 'gold',
    color2: shadeRole('crown'),
    color3: sheenRole('crown'),
    glow: flat ? 0 : 0.72,
    alpha: flat ? 1 : keys([0, 0.85], [0.16, 1], [0.84, 0.95], [1, 0]),
    p: {
      height: keys([0, 0.18], [0.36, 1.08], [0.58, 0.96], [0.84, 0.46], [1, 0]),
      baseW: keys([0, 0.24], [0.34, 0.34], [0.78, 0.28], [1, 0]),
      topW: keys([0, 0.28], [0.38, 0.7], [0.62, 0.62], [0.86, 0.3], [1, 0]),
      cusps,
      beadLift: calm ? keys([0, 0], [0.4, 0.06], [1, 0]) : keys([0, 0], [0.42, 0.14], [0.7, 0.05], [1, 0]),
      beadR: keys([0, 0.05], [0.36, 0.095], [0.75, 0.075], [1, 0]),
      gather: keys([0, 0], [0.48, 0], [1, 1]),
      shadeDim: shadeDim('crown'),
      bloom: soft ? 1 : 0,
    },
  });

  // Molten droplets splashing upward from the crown rim and arcing back down under real gravity.
  const spraySpeed = (2.8 + 2.0 * crownH) * (calm ? 0.68 : 1);
  const dropRecol = fx.recoloured('droplets');
  fx.sprites({
    name: 'droplets',
    at: 0.17,
    sprite: 'drop',
    count: dropCount * 0.62,
    emit: 0.08,
    life: [0.38, 0.56],
    from: { shape: 'arc', r: 0.24 * crownH, a0: 0.25, a1: Math.PI - 0.25, at: [0, 0.08 * crownH] },
    dir: UP,
    spread: 1.55,
    speed: [spraySpeed * 0.6, spraySpeed],
    drag: 0.8,
    gravity: 9.2,
    size: [0.065, 0.115],
    aspect: [1.1, 1.55],
    rot: 'velocity',
    sizeOver: dropSizeOver,
    alphaOver: dropAlphaOver,
    color: dropRecol ? ['gold', 'secondary', 'secondary'] : [hotPlain, 'gold', 'gold'],
    glow: flat ? 0 : 0.78,
  });

  // Gleaming smaller droplets dancing along the outer crown tips.
  fx.sprites({
    name: 'droplets',
    at: 0.19,
    sprite: 'mote',
    count: dropCount * 0.38,
    emit: 0.09,
    life: [0.34, 0.54],
    from: { shape: 'arc', r: 0.3 * crownH, a0: 0.15, a1: Math.PI - 0.15, at: [0, 0.14 * crownH] },
    dir: UP,
    spread: 1.75,
    speed: [spraySpeed * 0.52, spraySpeed * 0.92],
    drag: 0.9,
    gravity: 9.2,
    size: [0.058, 0.098],
    sizeOver: dropSizeOver,
    alphaOver: dropAlphaOver,
    color: dropRecol ? ['accent', 'accent', 'gold'] : [hotPlain, 'gold'],
    glow: flat ? 0 : 0.85,
  });

  // ---- Floor landing ripple (drawn underneath the landed star so the star sits cleanly on top).
  // Uses `gold` + `secondary` on the thin outer rim so `secondary` is always registered as a colour slot.
  if (floorRipple > 0.05) {
    const rippleQuad = floorRipple * 1.1 * k;
    const floorPos: readonly [number, number] = [0, -dropDepth - starR * 0.44];
    const poolRecol = fx.recoloured('floorPool');
    if (flat) {
      fx.shape(solidRing, {
        name: 'floorPool',
        at: 0.78,
        dur: 0.32,
        space: 'ground',
        pos: floorPos,
        size: rippleQuad,
        color: poolRecol ? 'secondary' : 'gold',
        color2: poolRecol ? 'gold' : 'secondary',
        glow: 0,
        p: {
          radius: ramp(0.18, 0.84, ease.outCubic),
          width: keys([0, 0.18], [0.25, 0.14], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'floorPool',
        at: 0.78,
        dur: 0.32,
        space: 'ground',
        pos: floorPos,
        size: rippleQuad,
        color: poolRecol ? 'secondary' : 'gold',
        color2: poolRecol ? 'gold' : 'secondary',
        glow: 0.7,
        alpha: keys([0, 0.85], [0.4, 0.65], [1, 0]),
        p: {
          radius: ramp(0.18, 0.84, ease.outCubic),
          width: ramp(0.14, 0.025, ease.out),
          bloom: 0.65,
        },
      });
    }

    // Tiny molten beads popping off the floor around the star's landing spot.
    fx.sprites({
      name: 'floorPool',
      at: 0.78,
      sprite: 'mote',
      count: Math.max(3, Math.round(dropCount * 0.25)),
      emit: 0.03,
      life: [0.22, 0.34],
      from: { shape: 'line', from: [-0.22 * floorRipple, -dropDepth - starR * 0.32], to: [0.22 * floorRipple, -dropDepth - starR * 0.32] },
      dir: UP,
      spread: 1.9,
      speed: [1.1 * floorRipple, 2.3 * floorRipple],
      drag: 2.8,
      gravity: 7.5,
      size: [0.05, 0.082],
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      color: poolRecol ? ['secondary', 'gold'] : [hotPlain, 'gold'],
      glow: flat ? 0 : 0.75,
    });
  }

  // ---- Act 3 (0.48 - 1.14 s): The falling crown sets into a crisp bevelled star, drops onto the floor, glints and fades.
  const starQuad = starR * 1.38 * k;
  const dropY = starDropY(dropDepth, calm);
  const starScale = keys([0, 0.44], [0.18, 1], [0.76, 1], [0.94, 0], [1, 0]);
  fx.shape(moltenStar, {
    name: 'star',
    at: 0.48,
    dur: 0.66,
    pos: (u) => [0, dropY(u)],
    size: (u) => starQuad * starScale(u),
    rot: calm ? 0 : keys([0, -0.32], [0.42, 0.06], [0.54, 0], [1, 0]),
    color: 'gold',
    color2: shadeRole('star'),
    color3: sheenRole('star'),
    glow: flat ? 0 : 0.78,
    alpha: flat ? 1 : keys([0, 0.9], [0.12, 1], [0.74, 1], [1, 0]),
    p: {
      radius: 0.74,
      morph: keys([0, 0.14], [0.24, 1], [1, 1]),
      points,
      squash: starSquash(calm),
      sheen: keys([0, -1.6], [0.46, -1.4], [0.76, 1.4], [1, 1.6]),
      glint: keys([0, 0], [0.48, 0], [0.6, 1], [0.78, 0], [1, 0]),
      shadeDim: shadeDim('star'),
      bloom: soft ? 1 : 0,
    },
  });

  // ---- Act 4 (0.83 - 1.10 s): Crisp metallic glint perched on the landed star's upper-right tip + subtle sparkle flares.
  // Keeps `accent` on `color3` (subtle tip tint in plain gold, vivid when recoloured) so `accent` is always a colour slot.
  if (glintSize > 0.05) {
    const glintPos: readonly [number, number] = [starR * 0.4, -dropDepth + starR * 0.38];
    const glintRecol = fx.recoloured('glint');
    fx.shape(starGlint, {
      name: 'glint',
      at: 0.83,
      dur: 0.27,
      pos: glintPos,
      size: glintSize * 0.52 * k,
      rot: calm ? 0 : ramp(-0.2, 0.26, ease.outCubic),
      color: glintRecol ? 'accent' : hotPlain,
      color2: hotPlain,
      color3: 'accent',
      glow: flat ? 0 : 0.95,
      alpha: flat ? 1 : keys([0, 0.95], [0.45, 1], [1, 0]),
      p: {
        reach: keys([0, 0.18], [0.36, 0.82], [0.65, 0.72], [1, 0]),
        pinch: keys([0, 0.1], [0.36, 0.14], [0.7, 0.08], [1, 0]),
        rimTint: glintRecol ? 0.85 : 0.08,
        bloom: soft ? 1 : 0,
      },
    });

    if (soft) {
      fx.shape(glow, {
        name: 'glint',
        at: 0.84,
        dur: 0.24,
        pos: glintPos,
        size: glintSize * 0.42 * k,
        color: glintRecol ? 'accent' : 'gold',
        color2: hotPlain,
        glow: 0.9,
        alpha: keys([0, 0], [0.35, 0.7], [1, 0]),
        p: { radius: 0.88, power: 2.2 },
      });
    }

    fx.sprites({
      name: 'glint',
      at: 0.84,
      sprite: 'flare',
      count: Math.max(3, Math.round(4 * fx.intensity * glintSize)),
      emit: 0.06,
      life: [0.22, 0.32],
      from: { shape: 'ring', r: starR * 0.56, at: [0, -dropDepth] },
      dir: UP,
      spread: 2.2,
      speed: [0.7, 1.6],
      drag: 2.5,
      gravity: -1.4,
      size: [0.08 * glintSize, 0.14 * glintSize],
      sizeOver: dropSizeOver,
      alphaOver: dropAlphaOver,
      rot: [0, 1.5],
      spin: calm ? [-0.6, 0.6] : [-2.5, 2.5],
      color: glintRecol ? ['accent', 'accent', 'core'] : [hotPlain, 'gold'],
      glow: flat ? 0 : 0.9,
    });
  }

  // ---- Warm golden light following the molten coin -> crown, then the landed star glint.
  fx.light({
    name: 'light',
    dur: 0.62,
    pos: [0, 0.22 * crownH],
    color: 'gold',
    intensity: keys([0, 0.75], [0.42, 1.15], [1, 0]),
    radius: (2.2 + 0.6 * crownH) * k,
  });
  fx.light({
    name: 'light',
    at: 0.56,
    dur: 0.58,
    pos: [0, -dropDepth],
    color: 'gold',
    intensity: keys([0, 0], [0.35, 0.75], [0.55, 1.1], [1, 0]),
    radius: (1.8 + 0.6 * starR) * k,
  });

  if (!calm) {
    fx.feel({ shake: 0.08, zoom: 0.016 });
  }
  fx.sound('coin', { at: 0, volume: 0.75, pitch: 1 });
  fx.sound('pop', { at: 0.17, volume: 0.48, pitch: 1.2 });
  fx.sound('sparkle', { at: 0.82, volume: 0.72, pitch: 1.15 });
}

export default defineEffect({
  id: 'signature.liquid-gold-star',
  title: 'Liquid gold coin',
  category: 'signature',
  kind: 'liquid',
  objects: ['coinBead', 'star'],
  use: 'A collected coin melts into a bead of liquid gold that splashes up into a crown of droplets, coalesces into a star, drops onto the floor and glints once.',
  find: {
    en: ['liquid gold', 'melting coin', 'coin to star', 'gold splash', 'molten coin', 'golden star', 'signature pickup', 'liquid crown'],
    zh: ['液态金星', '融化金币', '金币变星', '熔金水冠', '金色拾取', '液金皇冠'],
  },
  events: ['pickup.coin'],
  timing: 'once',
  duration: DURATION,
  extent: 1.82,
  center: [0, -0.06],
  extentMax: 2.95,
  source: 'platformers/liquid-gold-star',
  params: {
    crownHeight: { default: 1.05, min: 0.55, max: 1.8, about: 'Peak height of the molten liquid crown splash in units.' },
    droplets: { default: 16, min: 4, max: 36, about: 'Number of molten droplets splashing upward from the crown and arcing down under gravity.' },
    cusps: { default: 5, min: 3, max: 7, about: 'Number of scalloped liquid cusps around the splashing crown; rounded to a whole number.' },
    starSize: { default: 0.62, min: 0.35, max: 1.05, about: 'Radius of the newly cast star in units.' },
    points: { default: 5, min: 4, max: 7, about: 'Number of points on the cast star; rounded to a whole number.' },
    dropDepth: { default: 0.72, min: 0.3, max: 1.35, about: 'Distance in units the newly cast star drops down onto the floor.' },
    glintSize: { default: 0.75, min: 0, max: 1.4, about: 'Size of the metallic glint flare on the landed star; 0 for none.' },
    floorRipple: { default: 0.76, min: 0, max: 1.5, about: 'Radius of the ground ripple ring where the star lands; 0 for none.' },
  },
  variants: {
    mercury: {
      about: 'Liquid silver mercury: cool metallic chrome splashing high into a crisp six-pointed star.',
      colors: ['#96b8d9', '#496482', '#70e4ff'],
      params: { crownHeight: 1.35, points: 6, cusps: 6, droplets: 22 },
    },
    ruby: {
      about: 'Molten ruby gem: rich crimson liquid erupting into a dense droplet shower and a bold four-pointed star.',
      colors: ['#ff365e', '#8c1234', '#ffd06b'],
      params: { points: 4, droplets: 28, crownHeight: 1.3, starSize: 0.8 },
    },
    jackpot: {
      about: 'Grand treasure star: tall seven-cusp molten crown, dense droplet fountain, big seven-pointed star and wide floor ripple.',
      shake: 1.8,
      params: { crownHeight: 1.55, droplets: 32, cusps: 7, starSize: 0.92, points: 7, glintSize: 1.25, floorRipple: 1.35 },
    },
    tiny: {
      about: 'Quick compact pickup: small low splash, few droplets and a nimble star dropping fast with no floor ripple.',
      scale: 0.72,
      speed: 1.25,
      params: { crownHeight: 0.65, droplets: 6, starSize: 0.44, dropDepth: 0.45, floorRipple: 0 },
    },
    emerald: {
      about: 'Alchemical emerald: luminous jade-and-teal liquid pouring slowly into a gleaming star with a broad glint.',
      colors: ['#2ee88a', '#0f7352', '#ffe052'],
      speed: 0.82,
      params: { cusps: 6, glintSize: 1.2, droplets: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
