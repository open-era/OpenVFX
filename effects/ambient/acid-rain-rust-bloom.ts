import { clamp01, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { rustBloom } from '../../shapes/ambient-acid-rain-rust-bloom.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'dropRate'
  | 'splashSize'
  | 'vapourRate'
  | 'vapourRise'
  | 'bloomRadius'
  | 'slant'
  | 'flakes'
  | 'hissPulse';

const UP = Math.PI / 2;
// Two seconds: exact whole frames in stepped themes (30 at 15 fps toon, 24 at 12 fps pixel) so loops never stutter.
const PERIOD = 2;
// Opening duration as the rust bloom spreads onto the hull plate.
const OPEN = 0.35;
// Release duration after stop() as rain halts, the bloom contracts, and final vapour clears.
const RELEASE = 0.7;
// Bloom radius as a fraction of its quad half-size, leaving margin for organic lobes and soft halo.
const BLOOM_INNER = 0.76;
// Vertical position of the dented hull plate in effect units: low in the frame so rain falls and vapour lifts above it.
const PLATE_Y = -0.7;
// Extra quad margin for soft rings so their outer glow never clips against quad edges.
const RING_ROOM = 1.2;

/** Shrink curve for the standing rust bloom over the release (0 at stop, 1 at end). */
function closeBloom(e: number): number {
  if (e < 0.14) return 1 + 0.04 * ease.out(e / 0.14);
  const t = clamp01((e - 0.14) / 0.72);
  return 1.04 * (1 - ease.inCubic(t));
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.bloomRadius;
  const k = fx.intensity;
  const splash = fx.p.splashSize;
  const rise = fx.p.vapourRise;
  const slant = calm ? fx.p.slant * 0.45 : fx.p.slant;
  const pulse = calm ? fx.p.hissPulse * 0.5 : fx.p.hissPulse;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const quad = R / BLOOM_INNER;
  const plateSpan = 1.85 * R;
  const rainHeight = 2.25 + 0.45 * R;
  const rainTop = PLATE_Y + rainHeight;

  // Over light backdrops, keep bright cores tied to accent/primary so highlights stay crisp on bright scenes.
  const hot: Role = onLight ? 'accent' : 'core';
  const rainPaint: readonly Role[] = onLight ? ['primary', 'accent'] : ['core', 'primary', 'accent'];
  const vapourPaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'accent', 'secondary'];
  const hissSpotPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent'];
  const hissDropPaint: readonly Role[] = ['accent', 'primary'];
  const flakePaint: readonly Role[] = ['secondary', 'primary'];

  // On flat/pixel themes, particles exit by shrinking to zero cleanly rather than alpha-dithering into checkerboards.
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const closeFlatBloom = (e: number): number => {
    const s = closeBloom(e);
    return s < 0.24 ? 0 : s;
  };
  const bloomClose = { size: flat ? closeFlatBloom : closeBloom };

  // ---- 1. Ground-plane rust bloom on the hull plate ----
  const bloomParams = { radius: BLOOM_INNER, pulse, bloom: soft ? 0.85 : 0 };
  // Opening spread onto the plate; steps aside at u === 1 where the standing loop takes over seamlessly.
  fx.shape(rustBloom, {
    name: 'bloom', loop: false, dur: OPEN, space: 'ground', pos: [0, PLATE_Y],
    size: (u) => quad * (0.2 + 0.8 * ease.outCubic(u)),
    color: 'primary', color2: 'secondary', color3: hot, glow: soft ? 0.4 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: bloomParams,
  });
  fx.shape(rustBloom, {
    name: 'bloom', at: OPEN, space: 'ground', pos: [0, PLATE_Y], size: quad,
    color: 'primary', color2: 'secondary', color3: hot, glow: soft ? 0.4 : 0,
    p: bloomParams, close: bloomClose,
  });

  // ---- 2. Soft caustic haze rising off the sizzling hull (soft themes only) ----
  if (soft) {
    fx.shape(glow, {
      name: 'haze', at: OPEN, pos: [0, PLATE_Y + 0.75 * rise],
      size: [1.15 * R, 1.15 * rise + 0.35],
      color: 'accent', color2: hot, glow: 0.8,
      alpha: (u) => 0.14 + 0.07 * Math.sin(u * Math.PI * 2),
      p: { power: 1.9 },
      close: { alpha: keys([0, 1], [0.68, 0]) },
    });
  }

  // ---- 3. Expanding sizzling contact ripples across the hull plate ----
  // Two ripples per 2 s period (dur = 1 s divides PERIOD cleanly).
  const rippleSize = R * (0.8 + 0.38 * splash);
  const rippleWidth = Math.max(0.06 * chunk * (0.7 + 0.3 * splash), pix ? 0.095 / Math.max(rippleSize, 0.4) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', loop: false, dur: 0.45, space: 'ground', pos: [0, PLATE_Y],
      size: rippleSize, color: 'accent', color2: 'primary', glow: 0,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(rippleWidth * 1.15, 0) },
    });
    fx.shape(solidRing, {
      name: 'ripples', at: OPEN, dur: 1, space: 'ground', pos: [0, PLATE_Y],
      size: rippleSize, color: 'accent', color2: 'primary', glow: 0,
      p: {
        radius: (u) => 0.24 + 0.72 * ease.outCubic(clamp01(u / 0.85)),
        width: keys([0, 0], [0.08, rippleWidth], [0.82, 0], [1, 0]),
      },
      close: bloomClose,
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', loop: false, dur: 0.45, space: 'ground', pos: [0, PLATE_Y],
      size: rippleSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
      alpha: keys([0, 0], [0.15, 0.82], [0.82, 0], [1, 0]),
      p: {
        radius: ramp(0.22 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic),
        width: ramp(0.12 / RING_ROOM, 0.035 / RING_ROOM, ease.out),
        bloom: 0.75,
      },
    });
    fx.shape(ring, {
      name: 'ripples', at: OPEN, dur: 1, space: 'ground', pos: [0, PLATE_Y],
      size: rippleSize * RING_ROOM, color: 'accent', color2: hot, glow: 1,
      alpha: keys([0, 0], [0.1, 0.78], [0.7, 0], [1, 0]),
      p: {
        radius: (u) => (0.24 + 0.68 * ease.outCubic(clamp01(u / 0.72))) / RING_ROOM,
        width: ramp(0.11 / RING_ROOM, 0.035 / RING_ROOM, ease.out),
        bloom: 0.75,
      },
      close: bloomClose,
    });
  }

  // ---- 4. Thin acid rain tapping down onto the hull plate ----
  // Uses real downward gravity so a game's gravity/wind/floor options steer the drops naturally.
  const dropDir = Math.atan2(-1, slant);
  const rainRate = fx.p.dropRate * k;
  const driftX = slant * rainHeight;
  const inked = fx.look.outline > 0;
  // Soft fade at spawn entry and right as a drop strikes the hull plate (never mutates x, y, or rgb).
  const rainClip = (p: Particle): void => {
    const enter = ease.smooth(clamp01((rainTop + 0.35 - p.y) / 0.5));
    const hit = ease.smooth(clamp01((p.y - (PLATE_Y - 0.12)) / 0.25));
    const edgeX = ease.smooth(clamp01((plateSpan * 0.72 + Math.abs(driftX) * 0.35 - Math.abs(p.x)) / 0.45));
    p.alpha *= enter * hit * edgeX;
  };
  fx.sprites({
    name: 'rain',
    sprite: inked && !pix ? 'disc' : 'streak',
    rate: rainRate,
    life: 0.5,
    from: { shape: 'box', w: plateSpan, h: 0.4, at: [-driftX * 0.55, rainTop] },
    dir: dropDir,
    spread: 0.04,
    speed: [3.8, 5.0],
    gravity: 15.5,
    drag: 1.15,
    size: pix ? [0.036, 0.05] : [0.038, 0.056],
    aspect: pix ? [3.4, 4.8] : inked ? [2.3, 3.2] : [6.2, 9.0],
    rot: 'velocity',
    sizeOver: pix ? keys([0, 0.7], [0.15, 1], [0.85, 1], [1, 0]) : 1,
    alpha: pix ? 1 : 0.85,
    alphaOver: 1,
    color: rainPaint,
    glow: soft ? 0.65 : 0,
    close: shrinkOut,
    each: rainClip,
  });

  // ---- 5. Sizzling contact hiss splashes on the hull plate ----
  const plateBox = { shape: 'box' as const, w: plateSpan * 0.82, h: 0.38, at: [0, PLATE_Y + 0.06] as const };
  const hissRate = (9 + 0.45 * fx.p.dropRate) * k;
  // Flat contact sizzle spots opening where drops hit the metal.
  fx.sprites({
    name: 'hiss', sprite: 'mote', rate: hissRate, life: [0.22, 0.4],
    from: plateBox, speed: 0,
    size: [0.065 * splash, 0.11 * splash],
    sizeOver: pix ? keys([0, 0.4], [0.3, 1], [0.75, 0.85], [1, 0]) : ramp(0.35, 1.05, ease.outCubic),
    aspect: 2.1, rot: 0,
    alpha: pix ? 1 : 0.84,
    alphaOver: pix ? undefined : fade(0.08, 0.55),
    color: hissSpotPaint, glow: soft ? 0.8 : 0, close: shrinkOut,
  });
  // Hopping micro-droplets kicked up by each sizzling strike, falling back under real gravity.
  fx.sprites({
    name: 'hiss', sprite: 'spark', rate: hissRate * 0.8, life: [0.2, 0.4],
    from: plateBox, dir: UP, spread: 1.35, speed: [1.5 * splash, 2.5 * splash],
    gravity: 11, drag: 1.05,
    size: [0.045 * Math.sqrt(splash), 0.072 * Math.sqrt(splash)],
    aspect: [1.6, 2.6], rot: 'velocity',
    sizeOver: pix ? keys([0, 0.6], [0.2, 1], [1, 0]) : keys([0, 0.5], [0.15, 1], [1, 0.25]),
    alphaOver: pix ? undefined : fade(0.05, 0.45),
    color: hissDropPaint, glow: soft ? 0.85 : 0, close: shrinkOut,
  });

  // ---- 6. Curling pale acid vapour lifting well above the plate and fading ----
  const vapourRate = fx.p.vapourRate * k;
  // Soft themes blur smoke puffs, so draw them slightly fuller there so curling vapour plumes read clearly.
  const softPlume = 1 + 0.45 * fx.look.edge;
  const vapourSize: readonly [number, number] = [
    0.125 * softPlume * (0.8 + 0.25 * splash),
    0.22 * softPlume * (0.8 + 0.25 * splash),
  ];
  const vapourSizeOver = pix
    ? keys([0, 0.4], [0.18, 0.95], [0.72, 1.2], [1, 0])
    : keys([0, 0.38], [0.2, 0.95], [0.75, 1.45], [1, 1.55]);
  const vapourAlphaOver = pix ? undefined : fade(0.1, 0.38);
  if (vapourRate > 0) {
    fx.sprites({
      name: 'vapour', sprite: 'puff', rate: vapourRate, life: [0.75, 1],
      from: { shape: 'box', w: plateSpan * 0.72, h: 0.28, at: [0, PLATE_Y + 0.14] },
      dir: UP, spread: 0.28, speed: [1.05 * rise, 1.75 * rise],
      gravity: -3.2 * rise, drag: 0.65,
      wobble: calm ? undefined : { amp: 0.27, freq: 1.75 },
      size: vapourSize, sizeOver: vapourSizeOver,
      rot: [-0.4, 0.4], spin: calm ? 0 : [-1.4, 1.4],
      alpha: pix ? 1 : 0.9, alphaOver: vapourAlphaOver,
      color: vapourPaint, glow: soft ? 0.78 : 0, close: shrinkOut,
    });
    // Final curl of residual vapour lifting cleanly off the hull plate when stopped.
    fx.sprites({
      name: 'vapour', when: 'stop', sprite: 'puff',
      count: Math.max(4, 0.45 * vapourRate), emit: 0.1, life: [0.24, 0.36],
      from: { shape: 'box', w: plateSpan * 0.58, h: 0.25, at: [0, PLATE_Y + 0.16] },
      dir: UP, spread: 0.35, speed: [1.8 * rise, 2.8 * rise],
      gravity: -3.2 * rise, drag: 0.75,
      size: vapourSize, sizeOver: keys([0, 0.85], [0.6, 1.0], [1, 0]),
      alpha: pix ? 1 : 0.85, alphaOver: pix ? undefined : fade(0.05, 0.3),
      color: vapourPaint, glow: soft ? 0.78 : 0,
    });
  }

  // ---- 7. Rust scale flakes fizzing off the corroded plate ----
  const flakeRate = fx.p.flakes * k;
  if (flakeRate > 0) {
    fx.sprites({
      name: 'flakes', sprite: 'shard', rate: flakeRate, life: [0.35, 0.5],
      from: { shape: 'disc', r: R * 0.8, at: [0, PLATE_Y + 0.08] },
      dir: UP, spread: 1.5, speed: [1.1, 2.2],
      gravity: 7.4, drag: 0.9,
      size: [0.055, 0.095], aspect: [1.1, 1.8],
      rot: [-3.14, 3.14], spin: calm ? 0 : [-6, 6],
      sizeOver: pix ? keys([0, 0.6], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.5], [0.2, 1], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: flakePaint, glow: soft ? 0.3 : 0, close: shrinkOut,
    });
  }

  // ---- 8. Lighting, subtle feel and timed sounds ----
  fx.light({
    name: 'light', at: OPEN, pos: [0, PLATE_Y + 0.5], color: 'primary',
    intensity: (u) => 0.55 + 0.2 * Math.sin(u * Math.PI * 2),
    radius: R * 2.8 + 0.8,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });
  fx.feel({ shake: 0.08, zoom: 0.015 });
  fx.sound('rain', { loop: true, volume: Math.min(1, 0.35 + 0.008 * fx.p.dropRate) });
  fx.sound('pop', { at: 0.14, volume: 0.3 });
  fx.sound('whoosh', { when: 'stop', volume: 0.45 });
}

export default defineEffect({
  id: 'ambient.acid-rain-rust-bloom',
  title: 'Acid Rain Rust Bloom',
  category: 'ambient',
  kind: 'creep',
  objects: [],
  source: 'acid-rain-rust-bloom/greywick-hull-drop-hiss',
  use: 'Acid rain taps onto a dented steel hull plate, spreading a sizzling rust bloom and curling pale vapour off the metal. Place it on a hull, deck or scrap surface and stop it when the squall passes.',
  find: {
    en: [
      'acid rain', 'rust bloom', 'acid hiss', 'corrosion', 'rust', 'toxic rain', 'acid vapour',
      'hull hiss', 'wasteland rain', 'chemical mist', 'sizzling metal',
    ],
    zh: ['酸雨', '锈蚀', '铁锈', '腐蚀', '酸雾', '蒸汽', '废土', '嘶嘶声'],
  },
  events: ['weather.rain', 'debuff.poison', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.75,
  center: [0, 0.25],
  extentMax: 5.2,
  elemental: true,
  params: {
    dropRate: { default: 28, min: 8, max: 64, about: 'Acid raindrops tapping onto the hull plate per second.' },
    splashSize: { default: 1, min: 0.5, max: 2, about: 'Size of the sizzling contact splashes, ripples and vapour puffs.' },
    vapourRate: { default: 18, min: 0, max: 40, about: 'Curls of pale hiss vapour lifting off the plate per second; 0 for none.' },
    vapourRise: { default: 1, min: 0.5, max: 1.7, about: 'How high the curling vapour plumes climb before fading, as a share of the default height.' },
    bloomRadius: { default: 1.25, min: 0.7, max: 2.1, about: 'Radius of the corroded rust bloom patch on the hull plate, in units.' },
    slant: { default: 0.18, min: -0.65, max: 0.65, about: 'Sideways slant of the falling acid rain; negative blows left, 0 falls straight down.' },
    flakes: { default: 10, min: 0, max: 28, about: 'Rust scale flakes fizzing off the corroded plate per second; 0 for none.' },
    hissPulse: { default: 1, min: 0.25, max: 2, about: 'Intensity of the rust crust jaggedness and sizzling corrosion pits pulsing across the bloom.' },
  },
  variants: {
    acidDownpour: {
      about: 'A driving toxic squall: heavy green slanted rain, big sizzling splashes and thick rising vapour.',
      colors: ['#8dff3a', '#347d26', '#e6ff99'],
      params: { dropRate: 54, slant: 0.45, splashSize: 1.5, vapourRate: 30 },
      volume: 1.3,
    },
    rustCrust: {
      about: 'A wide, aggressively flaking oxide bloom under sparse drizzle, shedding bright orange scale chips.',
      colors: ['#e86d24', '#822c10', '#ffc973'],
      params: { bloomRadius: 1.9, flakes: 24, dropRate: 14, hissPulse: 1.75 },
    },
    greywickDrizzle: {
      about: 'Quiet, pale industrial drizzle tapping gently onto a compact hull plate with no flaking crust.',
      colors: ['#9ab8c4', '#4d6572', '#e4f5fa'],
      speed: 0.75,
      params: { dropRate: 12, splashSize: 0.72, vapourRate: 11, bloomRadius: 0.9, flakes: 0 },
    },
    sumpBoil: {
      about: 'A fierce chemical vent reaction with dense, tall vapour curls and broad ripples, with the rain turned off.',
      colors: ['#d4e82a', '#6b8c18', '#fff8a8'],
      params: { vapourRate: 36, vapourRise: 1.5, splashSize: 1.55, hissPulse: 1.7 },
      parts: { rain: { off: true } },
    },
    corrosiveSpot: {
      about: 'A tight, fast-hissing corrosion leak suited to a single damaged hull seam or pipe.',
      speed: 1.3, glow: 1.25,
      params: { bloomRadius: 0.75, dropRate: 18, splashSize: 1.3, vapourRise: 0.7 },
    },
    sunsetRustMist: {
      about: 'Warm rose-gold sunset mist drifting upward and oxidising into a spreading burnt-rust bloom and flakes, with rain turned off.',
      colors: ['#b8461e', '#5e1f0e', '#f58c78', '#ffdcb0'],
      speed: 0.6,
      glow: 0.65,
      params: {
        dropRate: 8,
        splashSize: 2,
        vapourRate: 40,
        vapourRise: 1.35,
        bloomRadius: 1.75,
        flakes: 14,
        hissPulse: 0.3,
      },
      parts: {
        rain: { off: true },
        hiss: { off: true },
        ripples: { off: true },
        vapour: {
          size: 1.7,
          stretch: [1.55, 0.92],
          blend: 'normal',
          colors: [
            { at: 0, color: '#ffe0b3' },
            { at: 0.3, color: '#f2827a' },
            { at: 0.65, color: '#b54520' },
            { at: 1, color: '#6b2210' },
          ],
        },
        haze: {
          size: 1.4,
          stretch: [1.75, 1.2],
          colors: ['#ff9478', '#ffe6ba'],
        },
        bloom: {
          colors: ['#a83e18', '#541a0b', '#c7592c'],
        },
      },
    },
    armorRainPits: {
      about: 'Cold rain hammering bare steel armor, each drop leaving a small fresh pit and bright splash on the pitted plate.',
      colors: ['#6a8496', '#24313c', '#a9c9dd', '#dff1ff'],
      params: { dropRate: 52, splashSize: 1.2, vapourRate: 0, bloomRadius: 1.5, slant: 0.08, flakes: 0, hissPulse: 2 },
      parts: {
        haze: { off: true },
        vapour: { off: true },
        flakes: { off: true },
        ripples: { off: true },
        rain: { size: 1.25 },
        hiss: { size: 1.45 },
      },
    },
    rivetRustStreaks: {
      about: 'Heavy straight-down rain streaking a tall, narrow vertical band of rust down the hull plate.',
      colors: ['#c05a22', '#55200c', '#f28a38', '#ffd8ac'],
      glow: 0.65,
      params: {
        dropRate: 52,
        slant: 0,
        splashSize: 0.78,
        vapourRate: 7,
        vapourRise: 1.05,
        bloomRadius: 0.95,
        flakes: 0,
        hissPulse: 0.65,
      },
      parts: {
        bloom: {
          stretch: [0.5, 2.1],
          offset: [0, 0.65],
          colors: ['#b04b1b', '#451708', '#f29a4c'],
        },
        haze: {
          stretch: [0.55, 1.7],
          offset: [0, 0.45],
          colors: ['#f08d4a', '#ffd8b0'],
        },
        ripples: { off: true },
        flakes: { off: true },
        rain: { size: 1.2 },
        hiss: { size: 0.8 },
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
