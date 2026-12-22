import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { meltingClockFace, meltingClockHands, meltingPuddle } from '../../shapes/liquid-melting-clock-dream-drip.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'clockSize'
  | 'sagDepth'
  | 'numeralSlide'
  | 'handDroop'
  | 'puddleSpread'
  | 'dripCount'
  | 'rippleCount'
  | 'shimmer';

// Total length in seconds: slow enough to savour the wax slump, crisp enough for game VFX.
const DURATION = 1.8;
// Clock radius inside its quad, leaving room below for sagging wax lobes without clipping.
const CLOCK_RAD = 0.52;
// Puddle radius inside its quad, leaving room for organic wavy rim and soft gleam.
const PUDDLE_RAD = 0.76;
// Margin on soft ring quads so glow never hits a square edge.
const ROOM = 1.25;

/** Shared builder; `calm` is the reduced-motion version: gentler slump, steady hands, no camera motion. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.clockSize;
  const sag = fx.p.sagDepth * (calm ? 0.65 : 1);
  const slide = fx.p.numeralSlide;
  const droop = fx.p.handDroop;
  const spread = fx.p.puddleSpread;
  const ripples = Math.round(fx.p.rippleCount);
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const clockQuad = (R / CLOCK_RAD) * (1 + 0.16 * Math.max(0, sag - 1));
  const clockY = 0.42 * R;
  const puddleY = -0.74 * R;
  const puddleQuad = spread / PUDDLE_RAD;
  const rippleQuad = spread * 1.38 * ROOM;

  // Clock life: 0..1.28 s — hangs above, softens into warm wax lobes, settles cleanly into the shining puddle.
  const clockDur = 1.28;
  const clockPos = (u: number): [number, number] => {
    const drop = ease.in(Math.max(0, (u - 0.34) / 0.66));
    return [0, clockY + (puddleY - clockY) * 0.85 * drop];
  };
  const clockRadCurve = (u: number): number => {
    if (u < 0.12) return CLOCK_RAD * (0.38 + 0.62 * ease.outBack(u / 0.12));
    if (u < 0.72) return CLOCK_RAD;
    if (u < 0.9) return CLOCK_RAD * (1 - ease.in((u - 0.72) / 0.18));
    return 0;
  };
  const meltCurve = (u: number): number => ease.inOut(Math.max(0, Math.min(1, (u - 0.14) / 0.62)));
  const flattenCurve = (u: number): number => ease.in(Math.max(0, Math.min(1, (u - 0.48) / 0.44)));
  const bezelW = Math.max(0.088 * (0.85 + 0.15 * chunk), pix ? 0.1 / clockQuad : 0);
  const clockAlpha = flat ? 1 : keys([0, 0.5], [0.07, 1], [0.76, 1], [0.95, 0], [1, 0]);

  // ---- Shining flat puddle on the ground: forms below the sagging rim, swells wide as the face settles, then contracts away.
  const puddleStart = 0.42;
  const puddleDur = 1.32;
  const puddleRadCurve = (u: number): number => {
    if (u < 0.36) return PUDDLE_RAD * ease.outCubic(u / 0.36);
    if (u < 0.76) return PUDDLE_RAD * (1 + 0.05 * Math.sin(((u - 0.36) / 0.4) * Math.PI));
    if (u < 0.96) return PUDDLE_RAD * (1 - ease.in((u - 0.76) / 0.2));
    return 0;
  };
  fx.shape(meltingPuddle, {
    name: 'puddle',
    at: puddleStart,
    dur: puddleDur,
    space: 'ground',
    pos: [0, puddleY],
    size: puddleQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.32,
    alpha: flat ? 1 : keys([0, 0], [0.16, 0.96], [0.76, 0.96], [0.96, 0], [1, 0]),
    p: {
      radius: puddleRadCurve,
      wobble: 0.13,
      gloss: 1.1,
      phase,
      shimmer: calm ? 0.25 : ramp(0, 1),
    },
  });

  // ---- Slow time-warp ripples expanding outward past the shining puddle rim as the drips land.
  const rippleWindow = 0.6;
  const flatRippleW = Math.max(0.075 * chunk, pix ? 0.105 / rippleQuad : 0);
  for (let i = 0; i < ripples; i += 1) {
    const t0 = 0.48 + (i / Math.max(ripples, 1)) * rippleWindow;
    const dur = Math.min(0.68, DURATION - t0 - 0.04);
    if (flat) {
      fx.shape(solidRing, {
        name: 'ripples',
        at: t0,
        dur,
        space: 'ground',
        pos: [0, puddleY],
        size: rippleQuad,
        color: 'accent',
        color2: 'accent',
        glow: 0,
        p: {
          radius: ramp(0.32 / ROOM, 0.94 / ROOM, ease.outCubic),
          width: keys([0, 0], [0.16, flatRippleW], [0.7, flatRippleW * 0.72], [0.86, 0], [1, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'ripples',
        at: t0,
        dur,
        space: 'ground',
        pos: [0, puddleY],
        size: rippleQuad,
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: keys([0, 0], [0.18, 0.85], [0.85, 0.08], [1, 0]),
        p: {
          radius: ramp(0.32 / ROOM, 0.94 / ROOM, ease.outCubic),
          width: ramp(0.072 / ROOM, 0.02 / ROOM, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- Round brass mantel clock face sagging downward like warm wax (low glow so dial & hands stay razor-legible).
  fx.shape(meltingClockFace, {
    name: 'clockFace',
    at: 0,
    dur: clockDur,
    pos: clockPos,
    size: clockQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.16,
    alpha: clockAlpha,
    p: {
      radius: clockRadCurve,
      bezel: bezelW,
      melt: meltCurve,
      sag,
      flatten: flattenCurve,
      phase,
    },
  });

  // ---- Twelve sliding hour marks and drooping hands riding directly on the melting dial.
  fx.shape(meltingClockHands, {
    name: 'clockHands',
    at: 0,
    dur: clockDur,
    pos: clockPos,
    size: clockQuad,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.72,
    alpha: clockAlpha,
    p: {
      radius: clockRadCurve,
      bezel: bezelW,
      melt: meltCurve,
      sag,
      flatten: flattenCurve,
      slide: (u) => slide * ease.inOut(Math.max(0, Math.min(1, (u - 0.16) / 0.64))),
      droop: (u) => droop * ease.inOut(Math.max(0, Math.min(1, (u - 0.18) / 0.62))),
      tick: calm ? 0 : ramp(0, 0.55, ease.out),
      phase,
    },
  });

  // ---- Thick molten beads dripping off the sagging bottom rim under real gravity down into the puddle.
  fx.sprites({
    name: 'drips',
    at: 0.3,
    sprite: 'drop',
    count: fx.p.dripCount * k,
    emit: 0.68,
    life: [0.34, 0.56],
    from: { shape: 'line', from: [-0.65 * R, clockY - 0.45 * R], to: [0.65 * R, clockY - 0.45 * R] },
    dir: -Math.PI / 2,
    spread: 0.34,
    speed: [0.3, 0.9],
    gravity: 4.8,
    drag: 0.35,
    rot: 'velocity',
    size: [0.072, 0.135],
    aspect: [1.35, 2.25],
    sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.8, 0.85], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.82, 0.75], [1, 0]),
    alphaOver: pix ? undefined : fade(0.08, 0.2),
    color: ['accent', 'primary', 'secondary'],
    glow: 0.85,
  });

  // ---- Dreamlike shimmering motes and glints rising gently off the warm melting pool.
  fx.sprites({
    name: 'glints',
    at: 0.32,
    sprite: 'mote',
    count: fx.p.shimmer * 0.65 * k,
    emit: 0.78,
    life: [0.42, 0.64],
    from: { shape: 'box', w: spread * 1.85, h: 0.55 * R, at: [0, puddleY + 0.25] },
    dir: Math.PI / 2,
    spread: 0.7,
    speed: [0.45, 1.05],
    gravity: -1.1,
    drag: 0.75,
    wobble: calm ? undefined : { amp: 0.15, freq: 1.8 },
    size: [0.07, 0.125],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.78, 0.8], [1, 0]) : bump(0.32),
    alphaOver: pix ? undefined : fade(0.14, 0.35),
    color: ['accent', 'core', 'secondary'],
    glow: 1,
  });
  fx.sprites({
    name: 'glints',
    at: 0.48,
    sprite: 'flare',
    count: fx.p.shimmer * 0.35 * k,
    emit: 0.68,
    life: [0.32, 0.54],
    from: { shape: 'box', w: spread * 1.7, h: 0.4 * R, at: [0, puddleY + 0.15] },
    dir: Math.PI / 2,
    spread: 0.55,
    speed: [0.28, 0.68],
    gravity: -0.75,
    drag: 1.1,
    spin: calm ? 0 : [-2.5, 2.5],
    size: [0.1, 0.175],
    sizeOver: bump(0.35),
    alphaOver: pix ? undefined : fade(0.12, 0.35),
    color: ['core', 'accent'],
    glow: 1,
  });

  // ---- Dynamic warm light following the melting clock down to the shining puddle.
  fx.light({
    name: 'light',
    at: 0,
    dur: 1.72,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.3], [0.16, 1.15], [0.62, 1.35], [0.85, 0.7], [1, 0]),
    radius: (R + spread) * 1.9,
  });

  // ---- Audio and subtle camera feel
  fx.sound('sparkle', { at: 0.02, volume: 0.55, pitch: 0.82 });
  fx.sound('whoosh', { at: 0.5, volume: 0.48, pitch: 0.68 });
  fx.sound('pop', { at: 0.82, volume: 0.5, pitch: 0.76 });
  if (!calm) {
    fx.feel({ at: 0.04, zoom: 0.015 });
    fx.feel({ at: 0.8, shake: 0.05 });
  }
}

export default defineEffect({
  id: 'liquid.melting-clock-dream-drip',
  title: 'Melting Clock Dream Drip',
  category: 'liquid',
  kind: 'deform',
  objects: ['clockFace', 'clockHands'],
  source: 'melting-clock-dream-drip/mantel-clock-face-slumps',
  use: 'A surreal time-melt moment: a round brass mantel clock sags downward like warm wax as its numerals slide, hands droop, and the face settles into a flat shining puddle.',
  find: {
    en: ['melting clock', 'dream drip', 'time melt', 'surreal clock', 'wax clock', 'slumping dial', 'time warp', 'mantel clock', 'liquid time'],
    zh: ['融化时钟', '梦境融化', '时间融化', '软化钟表', '超现实钟面', '滴落时钟', '时间扭曲'],
  },
  events: ['teleport.out'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, -0.25],
  // At max params (clockSize 1.55, sagDepth 1.9, puddleSpread 2.1, dripCount 36), puddle ripples and drips reach ~4.2 units.
  extentMax: 4.3,
  elemental: true,
  params: {
    clockSize: { default: 0.95, min: 0.55, max: 1.55, about: 'Radius of the round mantel clock before it begins to slump, in units.' },
    sagDepth: { default: 1.0, min: 0.35, max: 1.9, about: 'How deeply the brass clock dial bulges downward into warm wax lobes as it melts.' },
    numeralSlide: { default: 1.0, min: 0.25, max: 1.8, about: 'How far the twelve hour marks slide downhill toward the bottom rim during the melt.' },
    handDroop: { default: 1.0, min: 0.25, max: 1.9, about: 'How heavily the hour and minute hands bend downward under their own weight.' },
    puddleSpread: { default: 1.25, min: 0.7, max: 2.1, about: 'Horizontal reach of the shining flat puddle the clock settles into, in units.' },
    dripCount: { default: 16, min: 0, max: 36, about: 'Thick liquid drops that break off the sagging rim and fall into the puddle; 0 for none.' },
    rippleCount: { default: 2, min: 1, max: 4, about: 'Slow time-warp ripples expanding across the shining puddle as the face settles; rounded to a whole number.' },
    shimmer: { default: 14, min: 0, max: 32, about: 'Dreamlike luminous motes and glints rising off the warm melting pool; 0 for none.' },
  },
  variants: {
    gildedWax: {
      about: 'Warm honey-brass clockwork that slumps heavily into a wide golden pool with thick dripping beads.',
      colors: ['#f5b83d', '#9e5214', '#fff2b0'],
      params: { sagDepth: 1.55, handDroop: 1.5, puddleSpread: 1.65, dripCount: 28, shimmer: 20 },
    },
    midnightMercury: {
      about: 'A cool silver-indigo dream clock melting slowly into a shimmering quicksilver pool with triple ripples.',
      colors: ['#7aa8ff', '#2c3570', '#d8f0ff'],
      speed: 0.75,
      pitch: 0.8,
      params: { numeralSlide: 1.6, puddleSpread: 1.75, rippleCount: 3, shimmer: 26 },
    },
    pocketWatch: {
      about: 'A brisk, compact pocket watch slump with tight puddle spread and delicate light drips.',
      colors: ['#e0a96d', '#734427', '#ffe8c2'],
      speed: 1.3,
      volume: 0.7,
      params: { clockSize: 0.65, sagDepth: 0.75, puddleSpread: 0.85, dripCount: 8, shimmer: 8 },
    },
    feverDream: {
      about: 'A surreal magenta-violet time warp with extreme dial sag, steep numeral slide and four rolling ripples.',
      colors: ['#ff3b9a', '#6818a8', '#ffe45e'],
      glow: 1.25,
      params: { clockSize: 1.25, sagDepth: 1.8, numeralSlide: 1.75, handDroop: 1.8, rippleCount: 4, dripCount: 30 },
    },
    meltingWax: {
      about: 'Soft ivory wax stretches downward in thick lobes and drips into a small pool.',
      colors: ['#ffdfaa', '#d99b52', '#fff2d7'],
      speed: 0.62,
      glow: 0,
      volume: 0,
      params: { clockSize: 1.35, sagDepth: 1.9, puddleSpread: 0.85, dripCount: 8, shimmer: 0 },
      parts: {
        clockFace: { size: 0.61 },
        drips: { size: 1.8 },
        clockHands: { off: true },
        ripples: { off: true },
        glints: { off: true },
        light: { off: true },
      },
    },
    stillPool: {
      about: 'A quiet, serene melt with no falling drips or rising glints, leaving only the sagging face and flat mirror pool.',
      colors: ['#4fd1c5', '#1d5e6b', '#d4fff8'],
      volume: 0.55,
      params: { sagDepth: 1.15, handDroop: 0.85, puddleSpread: 1.55, dripCount: 0, shimmer: 0 },
      parts: { drips: { off: true }, glints: { off: true } },
    },
    milkRipple: {
      about: 'A large, barely drooping clock dial above a wide pale milky pool as four milky ripples sweep outward across the face.',
      colors: ['#d9c59a', '#9a855f', '#4a657c', '#f5e7c4'],
      speed: 0.85,
      glow: 0.45,
      params: { clockSize: 1.55, sagDepth: 0.35, numeralSlide: 0.25, handDroop: 0.25, puddleSpread: 2.1, dripCount: 0, rippleCount: 4, shimmer: 8 },
      parts: { ripples: { size: 1.25, colors: ['#b3cde0', '#fff9ec'] }, glints: { opacity: 0.75 } },
    },
    embossedWax: {
      about: 'A raised crimson sealing-wax emblem with a crisp embossed ring and hour marks softens and spreads into a wide flat pool.',
      colors: ['#c22e2a', '#6b1412', '#ff9b7d'],
      speed: 0.8,
      glow: 0,
      volume: 0,
      params: { clockSize: 1.25, sagDepth: 1.45, numeralSlide: 0.5, handDroop: 1.0, puddleSpread: 1.7, dripCount: 0, rippleCount: 1, shimmer: 0 },
      parts: {
        drips: { off: true },
        glints: { off: true },
        light: { off: true },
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
