import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { sporePod } from '../../shapes/spore-pod.ts';

type Params = 'count' | 'height' | 'spread' | 'sway' | 'sporeSize' | 'fall' | 'podSize' | 'puff';

const UP = Math.PI / 2;
const DURATION = 2.95;
// Moment the contracting pod snaps open and puffs out the spore fountain.
const POP = 0.14;

/**
 * Shared builder for normal and reduced-motion plays. `calm` keeps the pod and rising spore fountain soft and
 * legible while removing the snappy squeeze, lateral sway, twinkling modulation and camera feel.
 */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const H = fx.p.height;
  const spread = fx.p.spread;
  const sway = calm ? 0 : fx.p.sway;
  const sporeSz = fx.p.sporeSize;
  const fallRate = fx.p.fall;
  const podSz = fx.p.podSize;
  const puffCount = fx.p.puff;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Flat themes shrink particles away cleanly instead of dithering or leaving grey ghosts; zero glow avoids
  // premultiplied-alpha translucency in pixel art. Soft-edged themes blur small motes, so boost their size slightly.
  const spriteGlow = flat ? 0 : 0.95;
  const twinkleGlow = flat ? 0 : 1;
  const mistGlow = flat ? 0 : 0.48;
  const softBoost = soft ? 1.54 : 1;
  // Flat themes draw the accent flares small beside the discs; a larger flare keeps the third colour of a list seen.
  const twinkleBoost = flat ? 1.7 : 1;
  const flatShrink = keys([0, 0.28], [0.08, 1], [0.80, 0.88], [0.94, 0.35], [1, 0]);
  const softSize = keys([0, 0.32], [0.09, 1], [0.80, 0.92], [1, 0.28]);
  const hasPod = podSz > 0.01;
  const popAt = hasPod ? POP : 0;
  const ventY = hasPod ? 0.44 * podSz : 0.12;

  // ---- 1. Fungus cap / spore pod at the origin: contracts, pops open, then deflates cleanly to zero.
  if (hasPod) {
    const podBase = 0.98 * podSz * (0.9 + 0.1 * k);
    const podScale = calm
      ? keys([0, 0.86], [0.22, 1.0], [0.70, 0.9], [1, 0])
      : keys([0, 0.86], [0.22, 1.02], [0.36, 1.15], [0.72, 0.88], [1, 0]);
    const podRx = calm
      ? keys([0, 0.56], [0.35, 0.60], [1, 0.48])
      : keys([0, 0.54], [0.22, 0.68], [0.36, 0.45], [0.58, 0.58], [1, 0.48]);
    const podRy = calm
      ? keys([0, 0.42], [0.35, 0.46], [1, 0.38])
      : keys([0, 0.44], [0.22, 0.29], [0.36, 0.57], [0.58, 0.40], [1, 0.34]);
    const podVent = keys([0, 0], [0.20, 0.14], [0.34, 1.0], [0.64, 0.78], [1, 0.2]);
    const podCharge = keys([0, 0.38], [0.24, 1.0], [0.56, 0.68], [1, 0.15]);

    fx.shape(sporePod, {
      name: 'pod',
      at: 0,
      dur: 0.66,
      pos: [0, 0.30 * podSz],
      size: (u) => podBase * podScale(u),
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: 1,
      glow: flat ? 0 : 0.36,
      p: { rx: podRx, ry: podRy, vent: podVent, charge: podCharge },
    });
  }

  // ---- 2. Brief expulsion puff & ring from the pod crown when it pops (light mist, not a heavy gas cloud).
  if (puffCount >= 0.5) {
    const puffScale = 0.6 + 0.4 * Math.min(1.5, puffCount / 6);
    const ringSize = (0.68 + 0.24 * H) * (0.75 + 0.25 * Math.max(podSz, 0.5)) * puffScale;
    if (flat) {
      fx.shape(solidRing, {
        name: 'puff',
        at: popAt,
        dur: 0.38,
        pos: [0, ventY],
        size: ringSize,
        color: 'secondary',
        color2: 'accent',
        alpha: 1,
        glow: 0,
        p: { radius: ramp(0.14, 0.78, ease.outCubic), width: ramp(0.17, 0) },
      });
    } else {
      fx.shape(ring, {
        name: 'puff',
        at: popAt,
        dur: 0.42,
        pos: [0, ventY],
        size: ringSize,
        color: 'secondary',
        color2: 'accent',
        alpha: fall(0.22, ease.out),
        glow: 0.72,
        p: { radius: ramp(0.12, 0.76, ease.outCubic), width: ramp(0.14, 0.03, ease.out), bloom: 0.7 },
      });
    }
    if (soft) {
      fx.shape(glow, {
        name: 'puff',
        at: popAt,
        dur: 0.36,
        pos: [0, ventY + 0.22],
        size: ramp(0.55 * H * 0.5, 1.15 * H * 0.55, ease.outCubic),
        color: 'secondary',
        color2: 'core',
        alpha: keys([0, 0], [0.16, 0.72], [1, 0]),
        glow: 0.92,
        p: { radius: 0.85, power: 1.85 },
      });
    }

    const puffBase = 0.26 / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'puff',
      sprite: 'puff',
      at: popAt,
      count: puffCount * k,
      emit: 0.1,
      life: [0.38, 0.66],
      from: { shape: 'disc', r: 0.2 * Math.max(podSz, 0.6), at: [0, ventY] },
      dir: UP,
      spread: Math.min(2.2, spread * 0.95),
      speed: calm ? [1.0 * H, 1.7 * H] : [1.55 * H, 2.65 * H],
      drag: 3.4,
      gravity: 0.5 * fallRate,
      size: [0.75 * puffBase, 1.25 * puffBase],
      sizeOver: flat ? keys([0, 0.35], [0.22, 1], [0.68, 0.72], [1, 0]) : keys([0, 0.35], [0.25, 1], [1, 0.45]),
      rot: [0, TAU],
      spin: calm ? 0 : [-0.8, 0.8],
      color: ['core', 'secondary', 'secondary'],
      alpha: flat ? 1 : 0.82,
      alphaOver: flat ? 1 : fade(0.08, 0.52),
      glow: mistGlow,
    });
  }

  // Gentle slow twinkle (< 2 Hz, WCAG-safe). Modulates size in every theme and alpha only in soft themes.
  const twinkleMain = calm
    ? undefined
    : (p: Particle): void => {
      const wave = 0.5 + 0.5 * Math.sin(p.age * (6.8 + 4.2 * p.r[0]) + p.r[1] * TAU);
      p.size *= 0.82 + 0.28 * wave;
      if (!flat) p.alpha *= 0.78 + 0.22 * wave;
    };
  const twinkleAccent = calm
    ? undefined
    : (p: Particle): void => {
      const wave = 0.5 + 0.5 * Math.sin(p.age * (7.6 + 4.8 * p.r[1]) + p.r[2] * TAU);
      p.size *= 0.74 + 0.38 * wave;
      if (!flat) p.alpha *= 0.72 + 0.28 * wave;
    };

  const launchScale = calm ? 0.76 : 1;
  const sporeDrag = 2.35;
  const mainCount = Math.max(4, Math.round(fx.p.count * 0.46 * n));
  const accentCount = Math.max(3, Math.round(fx.p.count * 0.30 * n));
  const driftCount = Math.max(3, Math.round(fx.p.count * 0.28 * n));
  const mainWobble = sway > 0.01 ? { amp: 0.30 * sway, freq: 1.35 } : undefined;
  const accentWobble = sway > 0.01 ? { amp: 0.36 * sway, freq: 1.5 } : undefined;
  const driftWobble = sway > 0.01 ? { amp: 0.26 * sway, freq: 1.15 } : undefined;
  const canopyPeak = fx.look.backdrop === 'light' ? 0.14 : 0.28;

  // ---- 3. Main glowing spore fountain (primary body with hot core launch).
  if (soft) {
    fx.shape(glow, {
      name: 'spores',
      at: popAt + 0.04,
      dur: 2.42,
      pos: (u) => [0, ventY + 0.98 * H * ease.outCubic(Math.min(1, u * 2.1)) - 0.68 * fallRate * Math.max(0, u - 0.32)],
      size: [0.85 * H * (0.55 + 0.32 * spread), 0.88 * H],
      color: 'primary',
      color2: 'secondary',
      alpha: keys([0, 0], [0.16, canopyPeak], [0.58, canopyPeak * 0.78], [1, 0]),
      glow: 0.85,
      p: { radius: 0.88, power: 1.9 },
    });
  }
  fx.sprites({
    name: 'spores',
    sprite: 'mote',
    at: popAt,
    count: mainCount,
    emit: 0.16,
    life: [2.05, 2.54],
    from: { shape: 'disc', r: 0.18 * Math.max(podSz, 0.5), at: [0, ventY] },
    dir: UP,
    spread,
    speed: [2.55 * H * launchScale, 3.95 * H * launchScale],
    drag: sporeDrag,
    gravity: 2.12 * fallRate,
    wobble: mainWobble,
    size: [0.082 * sporeSz * softBoost, 0.138 * sporeSz * softBoost],
    sizeOver: flat ? flatShrink : softSize,
    alphaOver: flat ? 1 : fade(0.05, 0.26),
    color: ['core', 'primary', 'primary', 'primary'],
    glow: spriteGlow,
    each: twinkleMain,
  });

  // ---- 4. Shimmering accent spores: spread slightly wider and twinkle like firefly-spores as they fall.
  fx.sprites({
    name: 'twinkles',
    sprite: 'flare',
    at: popAt + 0.02,
    count: accentCount,
    emit: 0.18,
    life: [1.98, 2.5],
    from: { shape: 'disc', r: 0.2 * Math.max(podSz, 0.5), at: [0, ventY] },
    dir: UP,
    spread: Math.min(2.6, spread * 1.18),
    speed: [2.35 * H * launchScale, 3.75 * H * launchScale],
    drag: sporeDrag,
    gravity: 1.92 * fallRate,
    wobble: accentWobble,
    size: [0.090 * sporeSz * softBoost * twinkleBoost, 0.144 * sporeSz * softBoost * twinkleBoost],
    sizeOver: flat ? flatShrink : softSize,
    rot: [0, TAU],
    spin: calm ? 0 : [-1.1, 1.1],
    alphaOver: flat ? 1 : fade(0.06, 0.26),
    color: 'accent',
    glow: twinkleGlow,
    each: twinkleAccent,
  });

  // ---- 5. Deeper lower-canopy drifting spores (secondary colour) billowing softly beneath the main crown.
  fx.sprites({
    name: 'drift',
    sprite: 'mote',
    at: popAt + 0.04,
    count: driftCount,
    emit: 0.2,
    life: [1.9, 2.44],
    from: { shape: 'disc', r: 0.24 * Math.max(podSz, 0.5), at: [0, ventY * 0.9] },
    dir: UP,
    spread: Math.min(2.7, spread * 1.3),
    speed: [1.8 * H * launchScale, 2.85 * H * launchScale],
    drag: sporeDrag,
    gravity: 2.22 * fallRate,
    wobble: driftWobble,
    size: [0.078 * sporeSz * softBoost, 0.130 * sporeSz * softBoost],
    sizeOver: flat ? flatShrink : softSize,
    alphaOver: flat ? 1 : fade(0.06, 0.28),
    color: 'secondary',
    glow: spriteGlow,
    each: twinkleMain,
  });

  // ---- 6. Soft rising bioluminescent scene light, gentle pop feel, and organic sounds.
  fx.light({
    name: 'light',
    at: hasPod ? 0.04 : 0,
    dur: 2.35,
    pos: [0, ventY + 0.62 * H],
    color: 'primary',
    intensity: keys([0, 0.2], [0.08, 1.25], [0.35, 0.75], [1, 0]),
    radius: 2.4 * H + 1,
  });

  if (!calm) {
    fx.feel({ at: popAt, shake: 0.08, zoom: 0.015 });
  }
  fx.sound('pop', { at: popAt, pitch: 0.85, volume: 0.7 });
  fx.sound('whoosh', { at: popAt + 0.02, pitch: 1.25, volume: 0.45 });
  fx.sound('sparkle', { at: popAt + 0.32, pitch: 1.12, volume: 0.38 });
}

export default defineEffect({
  id: 'nature.spores',
  title: 'Spore burst',
  category: 'nature',
  kind: 'motes',
  objects: ['pod'],
  use: 'A fungus cap or plant pod contracts and puffs a soft fountain of glowing spores upward that spread, sway and drift slowly down. Play it at the base of the plant or creature.',
  find: {
    en: ['spore burst', 'spores', 'mushroom', 'fungus', 'puffball', 'pollen', 'nature puff', 'forest spores', 'bioluminescent'],
    zh: ['孢子爆发', '孢子', '蘑菇', '菌类', '花粉', '发光孢子', '自然'],
  },
  events: ['death.enemy', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  center: [0, 0.9],
  // At height 2.8, spread 2.2, sway 2 and fall 1.8 together, the outer drifting canopy reaches ~4.1 units from center.
  extentMax: 4.4,
  elemental: true,
  params: {
    count: { default: 36, min: 12, max: 72, about: 'Number of glowing spores puffed upward into the fountain and drifting canopy.' },
    height: { default: 1.8, min: 0.9, max: 2.8, about: 'Height the spore fountain reaches before arching outward and drifting down, in units.' },
    spread: { default: 1.35, min: 0.5, max: 2.2, about: 'Width of the upward fountain cone in radians: narrow is a tall plume, wide is a broad umbrella.' },
    sway: { default: 1, min: 0, max: 2, about: 'How much the drifting spores sway from side to side as they fall; 0 for a straight fall.' },
    sporeSize: { default: 1, min: 0.6, max: 1.65, about: 'Size of the glowing spores and twinkling flecks.' },
    fall: { default: 1, min: 0.4, max: 1.8, about: 'How quickly the spores drift downward after cresting: low floats almost weightless, high settles briskly.' },
    podSize: { default: 1, min: 0, max: 1.6, about: 'Size of the contracting fungus cap at the origin; 0 for none.' },
    puff: { default: 6, min: 0, max: 16, about: 'Small expulsion mist puffs and ring released when the pod pops; 0 for none.' },
  },
  variants: {
    bioluminescent: {
      about: 'A glowing cavern mushroom: emerald-teal and chartreuse spores rising high in a wide twinkling canopy.',
      colors: ['#1affb2', '#0b7a75', '#a6ff4d'],
      params: { count: 54, height: 2.3, spread: 1.75, sway: 1.4, sporeSize: 1.15 },
    },
    toxic: {
      about: 'A venomous toadstool puff: acid-green and violet spores with a thick expulsion mist that settles quickly.',
      colors: ['#a8f02a', '#6d28d9', '#f0ff6b'],
      params: { count: 44, height: 1.5, fall: 1.55, puff: 14, podSize: 1.35 },
    },
    pollen: {
      about: 'A sun-warmed meadow bloom: golden pollen drifting gently downward on a breeze with no fungus pod.',
      colors: ['#ffd84d', '#f59e0b', '#fff5b8'],
      wind: 1.1,
      params: { count: 42, height: 2.0, fall: 0.55, sway: 1.7, podSize: 0, puff: 3 },
    },
    fairy: {
      about: 'A tiny woodland puffball: a compact burst of rose and mint sparkles that linger lightly.',
      colors: ['#ff7ac8', '#52e6a8', '#fff08a'],
      scale: 0.72,
      params: { count: 24, height: 1.3, spread: 1.1, fall: 0.5, sporeSize: 1.25 },
      parts: { drift: { off: true } },
    },
    giant: {
      about: 'A colossal cavern shroom: a huge cap erupting a dense, towering umbrella of slow-falling spores.',
      colors: ['#7c5cff', '#2b1b78', '#5ef2d6'],
      params: { count: 64, height: 2.6, spread: 2.0, podSize: 1.55, puff: 12, fall: 0.7 },
    },
    footstepPuff: {
      about: 'A footstep kicks up a low puff of glowing mint spores that spread and settle quickly.',
      colors: ['#16df93', '#085e79', '#a0ef43'],
      scale: 0.88,
      speed: 3.4,
      glow: 1.25,
      params: { count: 32, height: 0.95, spread: 2.2, sway: 0.35, sporeSize: 1.28, fall: 0.6, podSize: 0, puff: 14 },
      parts: { puff: { size: 0.84 }, spores: { size: 1.15 } },
    },
    blueBurst: {
      about: 'Glowing blue particles burst upward in a wide fan and quickly fade.',
      colors: ['#1275ff', '#2749ff', '#56caff'],
      speed: 5,
      glow: 1.45,
      params: { count: 31, height: 2.05, spread: 2.2, sway: 0, sporeSize: 1.15, fall: 0.45, podSize: 0, puff: 0 },
    },
    kelpSpores: {
      about: 'Loose kelp spores drifting wide and slow on a soft current off a reel, with no cap or puff.',
      colors: ['#7fc45a', '#2f6b4f', '#e8c15a'],
      wind: 1,
      glow: 0.85,
      params: { count: 34, height: 1.05, spread: 2.2, sway: 2, sporeSize: 0.95, fall: 0.4, podSize: 0, puff: 0 },
    },
    snowDrift: {
      about: 'Luminous pale-cyan spores drift among white snowflakes falling slowly on a cold winter breeze.',
      colors: ['#8ef2ff', '#dff6ff', '#ffffff'],
      wind: 0.9,
      glow: 1.15,
      params: { count: 58, height: 1.35, spread: 2.05, sway: 1.5, sporeSize: 1.2, fall: 0.45, podSize: 0, puff: 0 },
      parts: {
        spores: { colors: ['#4fdcff', '#e8fdff'], glow: 1.25 },
        twinkles: { sprite: 'star', colors: '#ffffff', glow: 0.65, size: 1.35, density: 1.2, offset: [0, 1.15] },
        drift: { sprite: 'diamond', colors: '#d6eeff', glow: 0.5, size: 1.35, density: 1.2, offset: [0, 1.15] },
      },
    },
    leafLitter: {
      about: 'A low woodland puffball scatters warm amber and russet spores that settle quickly in a wide dusty blanket over fallen leaves.',
      colors: ['#d9a23f', '#7a4a1f', '#f5e2a5'],
      glow: 0.72,
      speed: 0.85,
      params: { count: 68, height: 0.9, spread: 2.2, sway: 0.2, sporeSize: 1.35, fall: 1.8, podSize: 0.85, puff: 4 },
      parts: { spores: { size: 1.12 }, twinkles: { size: 0.78 }, drift: { size: 1.2 } },
    },
    goldFlecks: {
      about: 'A sunlit golden cap sheds small gold flecks that blow sideways off swaying vines in a strong warm breeze.',
      colors: ['#ffd700', '#b8791b', '#fff3b0'],
      wind: 2.4,
      speed: 0.88,
      glow: 1.1,
      params: { count: 52, height: 1.45, spread: 1.9, sway: 2, sporeSize: 0.92, fall: 0.45, podSize: 1.05, puff: 4 },
      parts: { twinkles: { sprite: 'diamond', size: 0.85 }, drift: { sprite: 'diamond', size: 0.9 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
