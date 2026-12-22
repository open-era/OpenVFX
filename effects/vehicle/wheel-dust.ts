import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { wheelPlume } from '../../shapes/wheel-dust.ts';

type Params = 'tailHeight' | 'dustAmount' | 'grit' | 'stones' | 'stoneSize' | 'trailLength' | 'puffSize' | 'arcAngle';

// One second: a whole number of drawings in stepped themes (15 at 15 fps toon, 12 at 12 fps pixel), so the loop never stutters.
const PERIOD = 1;
// Seconds for the contact spray plume to whip open from the tyre before handing off seamlessly to the 1 s loop.
const OPEN = 0.14;
// Seconds after stop() for the rooster tail to fall away and the trailing dust haze to thin out completely.
const RELEASE = 0.6;
const PI = Math.PI;

/** Shared builder for full and reduced-motion (`calm`) versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = fx.intensity;
  const tailH = fx.p.tailHeight;
  const dustAmt = fx.p.dustAmount;
  const gritRate = fx.p.grit;
  const stoneRate = fx.p.stones;
  const stoneSz = fx.p.stoneSize;
  const reach = fx.p.trailLength;
  const puffSz = fx.p.puffSize;
  const angle = calm ? fx.p.arcAngle * 0.82 : fx.p.arcAngle;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const puffScale = puffSz / Math.sqrt(fx.look.chunk);

  // Physics of the rooster-tail arc: independent vertical peak (tailHeight, sin(angle)) and horizontal throw
  // (trailLength, cos(angle)) combined into a clean launch vector under real downward gravity so the arc responds
  // naturally to every parameter as well as the game's gravity, wind and floor options.
  const grav = 16.5;
  const calmScale = calm ? 0.72 : 1;
  const vyLaunch = Math.sqrt(2 * grav * tailH * 1.25) * (0.56 + 0.64 * Math.sin(angle));
  const vxLaunch = (2.8 + 2.4 * reach) * (0.48 + 0.66 * Math.cos(angle));
  const launchDir = Math.atan2(vyLaunch, -vxLaunch);
  const baseSpeed = Math.hypot(vxLaunch, vyLaunch);

  // Colours: harmonious role splits so single-colour, 3-colour lists, and stops reach every part on dark and light
  // backdrops without interpolating complementary roles through muddy shades.
  const dustPaint: readonly Role[] = ['core', 'primary', 'secondary'];
  const hazePaint: readonly Role[] = ['primary', 'secondary', 'secondary'];
  const gritStreakPaint: readonly Role[] = ['core', 'primary', 'primary'];
  const gritFleckPaint: Role = 'accent';
  const stoneArcPaint: Role = 'accent';
  const stoneBouncePaint: readonly Role[] = ['accent', 'secondary'];

  // Clean endings on stop(): the rooster tail and stones fall away quickly; rolling dust and low haze thin smoothly.
  const tailClose = { size: keys([0, 1], [0.42, 0]) };
  const hazeClose = { size: keys([0, 1], [0.82, 0]) };
  const fadeSizeFlat = keys([0, 0.35], [0.2, 1], [0.72, 0.72], [1, 0]);
  const fadeSizeSoft = keys([0, 0.35], [0.24, 1], [0.82, 1.12], [1, 0.18]);

  // ---- 1. Long, low dust haze rolling and settling along the ground behind the wheel
  if (soft) {
    fx.shape(glow, {
      name: 'haze',
      pos: [-2.05 * reach, 0.2 * (0.65 + 0.35 * tailH)],
      size: [2.15 * reach * (0.75 + 0.25 * puffSz), 0.42 * (0.65 + 0.35 * puffSz)],
      color: 'secondary',
      color2: 'primary',
      alpha: 0.25 * Math.min(1.4, 0.55 + 0.45 * dustAmt),
      glow: 0.3,
      p: { radius: 0.92, power: 1.85 },
      close: { alpha: keys([0, 1], [0.82, 0]) },
    });
  }
  fx.sprites({
    name: 'haze',
    sprite: 'puff',
    rate: 15 * dustAmt * n,
    life: [0.7, 1],
    from: { shape: 'line', from: [-0.95 * reach, 0.08], to: [-2.4 * reach, 0.16] },
    dir: PI - 0.04,
    spread: 0.15,
    speed: [1.5 * reach * calmScale, 2.7 * reach * calmScale],
    drag: 0.95,
    gravity: 0.35,
    size: [0.24 * puffScale, 0.38 * puffScale],
    sizeOver: flat ? fadeSizeFlat : fadeSizeSoft,
    aspect: flat ? [1.55, 2.15] : [2.05, 2.85],
    rot: [-0.1, 0.1],
    spin: calm ? [-0.2, 0.2] : [-0.55, 0.55],
    color: hazePaint,
    alpha: flat ? 1 : 0.52,
    alphaOver: flat ? undefined : fade(0.18, 0.44),
    glow: flat ? 0 : 0.18,
    close: hazeClose,
  });

  // ---- 2. Contact scuff & churning rooster-tail spray fan anchored at (0, 0), tucked behind foreground dust puffs
  const plumeW = (0.76 + 0.5 * reach) * (0.84 + 0.16 * tailH);
  const plumeH = (0.56 + 0.5 * tailH) * (0.72 + 0.28 * Math.sin(angle));
  const plumeParams = {
    curve: Math.min(0.94, 0.44 + 0.36 * Math.sin(angle) + 0.14 * tailH),
    spread: 0.66 + 0.24 * dustAmt,
    ripples: calm ? 1 : 2,
  };
  fx.shape(wheelPlume, {
    name: 'scuff',
    loop: false,
    dur: OPEN,
    pos: (u) => {
      const s = 0.15 + 0.85 * ease.outCubic(u);
      return [-plumeW * 0.72 * s, plumeH * 0.66 * s];
    },
    size: [(u) => plumeW * (0.15 + 0.85 * ease.outCubic(u)), (u) => plumeH * (0.15 + 0.85 * ease.outCubic(u))],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? (u) => (u < 1 ? 1 : 0) : (u) => (u < 1 ? 0.7 * ease.out(u) : 0),
    glow: flat ? 0 : 0.36,
    p: plumeParams,
  });
  fx.shape(wheelPlume, {
    name: 'scuff',
    at: OPEN,
    pos: [-plumeW * 0.72, plumeH * 0.66],
    size: [plumeW, plumeH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    alpha: flat ? 1 : 0.7,
    glow: flat ? 0 : 0.36,
    p: plumeParams,
    close: { size: keys([0, 1], [0.42, 0]) },
  });
  fx.light({
    name: 'scuff',
    pos: [-0.35 * reach, 0.3],
    color: 'primary',
    intensity: (u) => 0.35 + 0.08 * Math.sin(u * 6.2831853 * 2),
    radius: 2.4 * reach,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 3. Rolling puffs of dust billowing out over the base of the rooster tail and settling into the haze
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    rate: 16 * dustAmt * n,
    life: [0.62, 1],
    from: { shape: 'line', from: [-0.18 * reach, 0.1], to: [-0.75 * reach, 0.22] },
    dir: PI - Math.min(0.32, angle * 0.38),
    spread: 0.26,
    speed: [2.6 * reach * calmScale, 4.3 * reach * calmScale],
    drag: 1.05,
    gravity: 1.0,
    size: [0.21 * puffScale, 0.35 * puffScale],
    sizeOver: flat ? keys([0, 0.32], [0.22, 1], [0.72, 0.76], [1, 0]) : keys([0, 0.32], [0.28, 1], [0.84, 1.18], [1, 0.2]),
    rot: [0, 6.28],
    spin: calm ? [-0.35, 0.35] : [-1.6, 1.6],
    wobble: calm ? undefined : { amp: 0.055, freq: 1.5 },
    color: dustPaint,
    alpha: flat ? 1 : 0.7,
    alphaOver: flat ? undefined : fade(0.12, 0.4),
    glow: flat ? 0 : 0.25,
    close: hazeClose,
  });

  // ---- 4. Rooster tail of flung grit (sweeping parabolic spray streaks + dense accent grit specks under gravity)
  const gritSizeFlat = pix ? keys([0, 0.65], [0.15, 1], [0.76, 0.75], [1, 0]) : keys([0, 0.55], [0.15, 1], [0.8, 0.7], [1, 0]);
  fx.sprites({
    name: 'roosterTail',
    sprite: 'spark',
    rate: gritRate * 0.56 * n,
    life: [0.36, 0.5],
    from: { shape: 'line', from: [0.05, 0.03], to: [-0.24, 0.1] },
    dir: launchDir,
    spread: calm ? 0.16 : 0.25,
    speed: [baseSpeed * 0.74 * calmScale, baseSpeed * 1.06 * calmScale],
    drag: 0.28,
    gravity: grav,
    size: [0.062, 0.098],
    aspect: flat ? [1.7, 2.7] : [2.4, 4.0],
    rot: 'velocity',
    sizeOver: flat ? gritSizeFlat : ramp(0.95, 0.4, ease.out),
    alpha: flat ? 1 : 0.96,
    alphaOver: flat ? undefined : fade(0.05, 0.28),
    color: gritStreakPaint,
    glow: flat ? 0 : 0.6,
    close: tailClose,
  });
  fx.sprites({
    name: 'roosterTail',
    sprite: 'mote',
    rate: gritRate * 0.44 * n,
    life: [0.34, 0.5],
    from: { shape: 'line', from: [0.03, 0.03], to: [-0.28, 0.12] },
    dir: launchDir,
    spread: calm ? 0.22 : 0.34,
    speed: [baseSpeed * 0.64 * calmScale, baseSpeed * 0.96 * calmScale],
    drag: 0.38,
    gravity: grav * 0.95,
    size: [0.068, 0.112],
    sizeOver: flat ? gritSizeFlat : keys([0, 0.6], [0.15, 1], [1, 0.28]),
    alpha: flat ? 1 : 0.92,
    alphaOver: flat ? undefined : fade(0.06, 0.3),
    color: gritFleckPaint,
    glow: flat ? 0 : 0.48,
    close: tailClose,
  });

  // ---- 5. Small stones flung high out of the rooster tail and bouncing down the dirt behind
  if (stoneRate > 0) {
    const stoneLifeClose = keys([0, 1], [0.46, 0]);
    const stoneSizeOver = flat ? keys([0, 0.72], [0.15, 1], [0.78, 0.85], [1, 0]) : keys([0, 0.78], [0.15, 1], [0.85, 0.82], [1, 0.2]);
    // Primary arcing gravel pebbles flung cleanly out of the rooster-tail crest
    fx.sprites({
      name: 'stones',
      sprite: 'shard',
      rate: stoneRate * 0.58 * n,
      life: [0.4, 0.5],
      from: { shape: 'line', from: [0.02, 0.05], to: [-0.22, 0.14] },
      dir: Math.max(PI * 0.56, launchDir - 0.12),
      spread: calm ? 0.2 : 0.32,
      speed: [baseSpeed * 0.86 * calmScale, baseSpeed * 1.16 * calmScale],
      drag: 0.2,
      gravity: grav * 1.02,
      size: [0.088 * stoneSz, 0.14 * stoneSz],
      aspect: [1.05, 1.45],
      rot: [0, 6.28],
      spin: calm ? [-2, 2] : [-10, 10],
      sizeOver: stoneSizeOver,
      alpha: flat ? 1 : 1,
      alphaOver: flat ? undefined : fade(0.04, 0.22),
      color: stoneArcPaint,
      glow: flat ? 0 : 0.5,
      close: { size: stoneLifeClose },
    });
    // Secondary hopping pebbles bouncing off the dirt behind where the rooster tail lands
    fx.sprites({
      name: 'stones',
      sprite: 'shard',
      rate: stoneRate * 0.42 * n,
      life: [0.3, 0.5],
      from: { shape: 'line', from: [-1.2 * reach, 0.05], to: [-2.6 * reach, 0.06] },
      dir: PI - 0.94,
      spread: 0.36,
      speed: [2.5 * reach * calmScale, 3.9 * reach * calmScale],
      drag: 0.28,
      gravity: grav * 1.12,
      size: [0.075 * stoneSz, 0.118 * stoneSz],
      aspect: [1.0, 1.35],
      rot: [0, 6.28],
      spin: calm ? [-2, 2] : [-12, 12],
      sizeOver: stoneSizeOver,
      alpha: flat ? 1 : 0.96,
      alphaOver: flat ? undefined : fade(0.04, 0.24),
      color: stoneBouncePaint,
      glow: flat ? 0 : 0.44,
      close: { size: stoneLifeClose },
    });
  }

  // ---- Feel & sound: subtle gravel rumble on start, continuous dirt hiss while rolling, soft whoosh as tail drops
  if (!calm) {
    fx.feel({ shake: 0.08 });
  }
  fx.sound('rain', { loop: true, pitch: 0.65, volume: Math.min(1, 0.38 + 0.24 * dustAmt) });
  fx.sound('whoosh', { when: 'stop', pitch: 0.78, volume: 0.35 });
}

export default defineEffect({
  id: 'vehicle.wheel-dust',
  title: 'Wheel dust',
  category: 'vehicle',
  kind: 'vapour',
  objects: [],
  use: 'Dust, grit and pebbles kicked up in a rooster tail behind a wheel on dirt, sand or gravel. Place at the tyre contact point facing +x and stop it when the wheel slows.',
  find: {
    en: ['wheel dust', 'rooster tail', 'dirt spray', 'gravel kickup', 'offroad dust', 'car dust', 'tyre grit', 'rally dust', 'sand plume'],
    zh: ['车轮扬尘', '泥土飞溅', '车轮尘土', '越野沙尘', '碎石飞溅', '尾尘'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.12,
  extent: 2.35,
  center: [-1.85, 0.65],
  extentMax: 5.8,
  elemental: true,
  params: {
    tailHeight: { default: 1.15, min: 0.5, max: 2.0, about: 'Peak height of the rooster tail arc flung up behind the wheel, in units.' },
    dustAmount: { default: 1, min: 0.35, max: 2.0, about: 'Density of the rolling dust puffs and low trailing haze: 0.35 is light dust, 2 a thick cloud.' },
    grit: { default: 42, min: 10, max: 80, about: 'Grit specks and streaks sprayed per second in the rooster tail.' },
    stones: { default: 16, min: 0, max: 32, about: 'Small stones flung out of the rooster tail and bouncing behind per second; 0 for none.' },
    stoneSize: { default: 1, min: 0.55, max: 1.8, about: 'Size of the bouncing gravel stones, as a share of the usual pebble size.' },
    trailLength: { default: 1, min: 0.5, max: 1.75, about: 'How far back along -x the rooster tail and low dust haze stretch behind the wheel.' },
    puffSize: { default: 1, min: 0.55, max: 1.65, about: 'Size of the rolling dust puffs and low haze clouds.' },
    arcAngle: { default: 0.72, min: 0.35, max: 0.95, about: 'Launch angle of the rooster tail above the ground in radians: 0.35 is a low flat spray, 0.95 a steep plume.' },
  },
  variants: {
    sand: {
      about: 'Dry desert sand: warm golden spray with a tall, billowing dust cloud and few stones.',
      colors: ['#f2c46d', '#c9883b', '#ffe6a8'],
      params: { tailHeight: 1.45, dustAmount: 1.6, puffSize: 1.25, stones: 3, grit: 56 },
    },
    gravel: {
      about: 'Coarse rally gravel: heavy chunks of rock and sharp grit bouncing hard, with lighter dust.',
      colors: ['#c8b89d', '#7c6e5b', '#f0dc9c'],
      params: { stones: 28, stoneSize: 1.55, grit: 62, dustAmount: 0.55, arcAngle: 0.78 },
    },
    mud: {
      about: 'Wet mud splatter: heavy brown clods flung in a steep arc with no dry trailing haze.',
      colors: ['#9e6838', '#6e4522', '#d4a36a'],
      params: { stones: 24, stoneSize: 1.6, tailHeight: 1.5, arcAngle: 0.88, dustAmount: 0.4 },
      parts: { haze: { off: true } },
      speed: 0.85,
    },
    snow: {
      about: 'Powder snow rooster tail: crisp pale icy spray arching high with a bright frosty plume.',
      colors: ['#b8e4ff', '#4ea8de', '#e0f4ff'],
      params: { tailHeight: 1.65, dustAmount: 1.45, grit: 58, stones: 8, trailLength: 1.3 },
    },
    subtle: {
      about: 'Light dirt track dust: a compact, low-angled puff of trail dust for slow cruising or small wheels.',
      params: { tailHeight: 0.62, dustAmount: 0.75, grit: 18, stones: 5, trailLength: 0.78, puffSize: 0.85, arcAngle: 0.45 },
    },
    landing: {
      about: 'Aircraft wheel touchdown: pale loose dust shaken off the spinning wheel in a soft cloud around the hub, with no stones, scuff or dirt trail.',
      colors: ['#d9c8a6', '#97866a', '#f6edd8'],
      params: { tailHeight: 0.5, dustAmount: 2, grit: 10, stones: 0, trailLength: 0.62, puffSize: 1.5, arcAngle: 0.35 },
      parts: {
        haze: { off: true },
        scuff: { off: true },
        roosterTail: { off: true },
        stones: { off: true },
        dust: { offset: [0.15, 0.55] },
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
