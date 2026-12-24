import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { shimmerWave, sulfideChimney } from '../../shapes/poison-hydrothermal-vent-shimmer.ts';

type Param =
  | 'wallThickness'
  | 'growthRate'
  | 'fluidTint'
  | 'chimneyHeight'
  | 'tiers'
  | 'plumeRate'
  | 'bubbles'
  | 'flakes';

const UP = Math.PI / 2;
/** Two seconds: whole frames at 15 fps (30) and 12 fps (24), and divides cleanly by 1.0 s particle max lives. */
const PERIOD = 2;
/** Seconds the initial sulfide spire accretion takes before handing off to the standing loop. */
const GROW = 0.4;
/** Seconds the chimney takes to seal and subside cleanly on stop(). */
const RELEASE = 0.6;
/** Extra quad margin for soft ground rings so glow never touches the border. */
const ROOM = 1.22;

/** Closing envelope over release (0..1): brief mineral swell, then seals cleanly shut well before the end. */
function closeSpire(e: number): number {
  if (e < 0.14) return 1 + 0.07 * ease.out(e / 0.14);
  return 1.07 * (1 - ease.in(Math.min(1, (e - 0.14) / 0.72)));
}

/** Chimney height multiplier during release so the spire sinks down into its seafloor mound instead of floating. */
function closeHeight(e: number): number {
  if (e < 0.12) return 1 + 0.06 * ease.out(e / 0.12);
  return Math.max(0.05, 1.06 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.62))));
}

/** Build the growing sulfide chimney, heat shimmer, rising mineral plume and bubbles. `calm` is reduced motion. */
function buildVent(fx: Fx<Param>, calm: boolean): void {
  const H = fx.p.chimneyHeight;
  const wall = fx.p.wallThickness;
  const growth = fx.p.growthRate;
  const fluid = fx.p.fluidTint;
  const tiers = Math.round(fx.p.tiers);
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Per-part recolour helper: when a game recolours a single part, paint its bright throat/crest in `primary`
  // instead of near-white `core` so the requested colour dominates that part.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  // Chimney quad sits firmly on the seafloor origin (0, 0) and rises upward; baseY = -0.68 in uv lands at y = 0.
  const spireHalfH = (H / 1.25) * k;
  const spireHalfW = Math.max(1.0, H * 0.78) * k;
  const spireY = spireHalfH * 0.68;
  // Mouth height in world units where shimmer, plumes and bubbles issue from.
  const mouthY = spireY + spireHalfH * 0.56;
  const riseScale = 0.68 + 0.42 * (H / 1.5);

  // Seamless periodic breath (0 at u=0 and u=1, 1 at u=0.5) scaled by growthRate.
  const breathe = pulse(1);
  const growPulse = (u: number): number => 0.18 + 0.65 * Math.min(1.2, growth * 0.7) * breathe(u);
  const standingH = (u: number): number => Math.min(1, 0.74 + 0.18 * Math.min(1.4, growth * 0.75) * breathe(u));

  // Flat themes end by shrinking solid; particles vanish within the first third of the release.
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const closeFlat = flat
    ? { size: (e: number) => (closeSpire(e) < 0.28 ? 0 : closeSpire(e)) }
    : { size: closeSpire };
  const closeShimmer = { size: keys([0, 1], [0.42, 0]) };
  const closeChimney = flat
    ? { size: (e: number) => (closeSpire(e) < 0.28 ? 0 : closeSpire(e)), p: { height: closeHeight } }
    : { size: closeSpire, p: { height: closeHeight } };
  const riseSize = pix
    ? keys([0, 0.4], [0.16, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.35], [0.18, 1], [0.74, 0.82], [1, 0.18]);
  const riseAlpha = pix ? undefined : fade(0.12, 0.32);

  // ---- 1. Ground thermal seep ring around the seafloor mound (space: 'ground').
  const moundR = (0.82 + wall * 1.4) * k;
  if (flat) {
    fx.shape(solidRing, {
      name: 'moundRing',
      loop: false,
      space: 'ground',
      dur: 0.55,
      size: moundR * 1.12,
      color: 'primary',
      color2: hot('moundRing'),
      color3: 'secondary',
      glow: 0,
      p: { radius: ramp(0.22, 0.9, ease.outCubic), width: ramp(0.1 * chunk, 0) },
    });
    fx.shape(solidRing, {
      name: 'moundRing',
      at: GROW,
      space: 'ground',
      size: moundR,
      color: 'primary',
      color2: hot('moundRing'),
      color3: 'secondary',
      glow: 0,
      p: {
        radius: (u) => 0.45 + 0.46 * ease.out(u),
        width: keys([0, 0], [0.1, 0.08 * chunk], [0.85, 0]),
      },
      close: closeFlat,
    });
  } else {
    fx.shape(ring, {
      name: 'moundRing',
      loop: false,
      space: 'ground',
      dur: 0.55,
      size: moundR * 1.12 * ROOM,
      color: 'primary',
      color2: hot('moundRing'),
      color3: 'secondary',
      alpha: keys([0, 0.15], [0.22, 0.72], [1, 0]),
      glow: 0.8,
      p: { radius: ramp(0.22 / ROOM, 0.9 / ROOM, ease.outCubic), width: ramp(0.12 / ROOM, 0.025 / ROOM, ease.out) },
    });
    fx.shape(ring, {
      name: 'moundRing',
      at: GROW,
      space: 'ground',
      size: moundR * ROOM,
      color: 'primary',
      color2: hot('moundRing'),
      color3: 'secondary',
      alpha: keys([0, 0], [0.2, 0.55], [0.85, 0]),
      glow: 0.78,
      p: {
        radius: (u) => (0.45 + 0.46 * ease.out(u)) / ROOM,
        width: ramp(0.1 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.7,
      },
      close: { size: closeSpire },
    });
    fx.shape(glow, {
      name: 'moundRing',
      at: GROW,
      space: 'ground',
      size: moundR * 0.95,
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => 0.3 + 0.22 * breathe(u),
      glow: 0.85,
      p: { power: 1.7 },
      close: { size: closeSpire, alpha: keys([0, 1], [0.8, 0]) },
    });
  }

  // ---- 2. Terraced metal-sulfide chimney spire: opening accretion handing off cleanly into the standing loop.
  const chimneyShared = {
    wall,
    tiers,
    fluid,
    bloom: soft ? 0.8 : 0,
  };
  fx.shape(sulfideChimney, {
    name: 'chimney',
    loop: false,
    dur: GROW,
    pos: [0, spireY],
    size: [spireHalfW, spireHalfH],
    color: 'primary',
    color2: hot('chimney'),
    color3: 'secondary',
    alpha: (u) => (u < 1 ? (flat ? 1 : keys([0, 0.55], [0.3, 1], [1, 1])(u)) : 0),
    glow: 0.58,
    p: {
      ...chimneyShared,
      height: ramp(0.22, 0.74, ease.outCubic),
      pulse: ramp(0, 0.18),
    },
  });
  fx.shape(sulfideChimney, {
    name: 'chimney',
    at: GROW,
    pos: [0, spireY],
    size: [spireHalfW, spireHalfH],
    color: 'primary',
    color2: hot('chimney'),
    color3: 'secondary',
    glow: 0.58,
    p: {
      ...chimneyShared,
      height: standingH,
      pulse: calm ? 0.25 : growPulse,
    },
    close: closeChimney,
  });

  // ---- 3. Wavering hydrothermal fluid shimmer rising directly above the chimney throat.
  const shimW = (0.64 + 0.42 * fluid) * k;
  const shimH = (1.02 + 0.36 * H) * k;
  const shimPosY = mouthY + shimH * 0.42;
  fx.shape(shimmerWave, {
    name: 'shimmer',
    loop: false,
    dur: GROW,
    pos: [0, shimPosY],
    size: (u) => shimW * (0.28 + 0.72 * ease.outCubic(u)),
    color: own('shimmer') ? 'primary' : 'accent',
    color2: hot('shimmer'),
    color3: own('shimmer') ? 'secondary' : 'accent',
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.84 * ease.out(u)) : 0),
    glow: 0.9,
    p: {
      width: Math.min(0.64, 0.28 + 0.16 * fluid),
      sway: calm ? 0.04 : 0.15,
      phase: (u) => u * 0.35,
      bands: 3,
      bloom: soft ? 0.85 : 0,
    },
  });
  fx.shape(shimmerWave, {
    name: 'shimmer',
    at: GROW,
    pos: [0, shimPosY],
    size: [shimW, shimH],
    color: own('shimmer') ? 'primary' : 'accent',
    color2: hot('shimmer'),
    color3: own('shimmer') ? 'secondary' : 'accent',
    alpha: flat ? 1 : (u) => 0.74 + 0.24 * breathe(u),
    glow: 0.92,
    p: {
      width: Math.min(0.64, 0.28 + 0.16 * fluid),
      sway: calm ? 0.04 : 0.15 + 0.04 * growth,
      // Whole number of phase wraps per PERIOD (2 wraps) so the loop closes seamlessly.
      phase: calm ? 0 : (u) => u * 2,
      bands: 3,
      bloom: soft ? 0.85 : 0,
    },
    close: closeShimmer,
  });

  // ---- 4. Rising mineral sulfide plume clouds: buoyant negative gravity, max life 1.0 divides PERIOD = 2.
  const plumePaint: readonly Role[] = own('plume') ? ['primary', 'secondary'] : ['secondary', 'primary'];
  const puffBoost = soft ? 1.52 : 1.05;
  const puffSize: readonly [number, number] = [0.14 * puffBoost * (0.85 + 0.45 * wall), 0.28 * puffBoost * (0.85 + 0.45 * wall)];

  // Opening mineral puff burst as the chimney cracks open.
  fx.sprites({
    name: 'plume',
    loop: false,
    sprite: 'puff',
    at: 0.05,
    emit: 0.16,
    count: Math.max(4, Math.round(fx.p.plumeRate * 0.45 * n)),
    life: [0.55, 0.95],
    from: { shape: 'box', w: wall * 1.7 + 0.15, h: 0.22, at: [0, mouthY * 0.72] },
    dir: UP,
    spread: 0.85,
    speed: [0.75 * riseScale, 1.55 * riseScale],
    gravity: -1.3 * riseScale,
    drag: 0.6,
    size: puffSize,
    sizeOver: riseSize,
    alphaOver: riseAlpha,
    spin: [-1.4, 1.4],
    wobble: { amp: calm ? 0.06 : 0.2, freq: 1.6 },
    color: plumePaint,
    glow: 0.3,
  });

  // Standing buoyant mineral plume stream.
  fx.sprites({
    name: 'plume',
    sprite: 'puff',
    rate: fx.p.plumeRate * n,
    life: [0.65, 1.0],
    from: { shape: 'box', w: wall * 1.6 + 0.16, h: 0.22, at: [0, mouthY] },
    dir: UP,
    spread: 0.72,
    speed: [0.6 * riseScale, 1.35 * riseScale],
    gravity: -1.48 * riseScale,
    drag: 0.58,
    size: puffSize,
    sizeOver: riseSize,
    alphaOver: riseAlpha,
    spin: [-1.6, 1.6],
    wobble: { amp: calm ? 0.05 : 0.22, freq: 1.8 },
    color: plumePaint,
    glow: 0.42,
    close: shrinkOut,
  });

  // Closing last puff on stop() so the vent seals cleanly with zero late stray pixels.
  fx.sprites({
    name: 'plume',
    when: 'stop',
    sprite: 'puff',
    count: Math.max(3, Math.round(fx.p.plumeRate * 0.35 * n)),
    emit: 0.08,
    life: [0.22, 0.34],
    from: { shape: 'box', w: wall * 1.3, h: 0.18, at: [0, mouthY] },
    dir: UP,
    spread: 0.75,
    speed: [1.4 * riseScale, 2.4 * riseScale],
    gravity: -1.35 * riseScale,
    drag: 1.2,
    size: puffSize,
    sizeOver: keys([0, 1], [0.68, 0.85], [1, 0]),
    alphaOver: pix ? undefined : fade(0.05, 0),
    color: plumePaint,
    glow: 0.3,
  });

  // ---- 5. Buoyant hydrothermal gas bubbles rising in a shimmering ladder out of the vent throat.
  const bubblePaint: readonly Role[] = own('bubbles') ? ['primary', 'secondary'] : [hot('bubbles'), 'accent', 'accent'];
  fx.sprites({
    name: 'bubbles',
    sprite: 'mote',
    rate: fx.p.bubbles * n,
    life: [0.55, 1.0],
    from: { shape: 'box', w: wall * 1.35 + 0.24, h: 0.24, at: [0, mouthY - 0.06] },
    dir: UP,
    spread: 0.48,
    speed: [0.65 * riseScale, 1.3 * riseScale],
    gravity: -1.95 * riseScale,
    drag: 0.28,
    size: [0.075, 0.14],
    sizeOver: riseSize,
    alphaOver: riseAlpha,
    wobble: { amp: calm ? 0.05 : 0.2, freq: 2.6 },
    color: bubblePaint,
    glow: 0.9,
    close: shrinkOut,
  });

  // ---- 6. Precipitated metal-sulfide flakes popping off the rim and gently sinking around the spire (positive gravity).
  if (fx.p.flakes >= 1) {
    const flakePaint: readonly Role[] = own('flakes') ? ['primary', 'secondary'] : ['accent', 'accent', 'primary'];
    fx.sprites({
      name: 'flakes',
      sprite: 'shard',
      rate: fx.p.flakes * n,
      life: [0.5, 1.0],
      from: { shape: 'box', w: wall * 2.1 + 0.36, h: 0.35, at: [0, mouthY * 0.92] },
      dir: UP,
      spread: 1.85,
      speed: [0.55, 1.35],
      gravity: 2.1,
      drag: 1.2,
      size: [0.058, 0.102],
      aspect: pix ? [1, 1.2] : [1.4, 2.2],
      sizeOver: pix ? keys([0, 0.5], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.16, 1], [0.78, 0.85], [1, 0.15]),
      alphaOver: riseAlpha,
      rot: [0, Math.PI * 2],
      spin: calm ? [-0.8, 0.8] : [-2.8, 2.8],
      color: flakePaint,
      glow: 0.75,
      close: shrinkOut,
    });
  }

  // ---- 7. Breathing thermal vent light & sound.
  fx.light({
    name: 'light',
    at: GROW,
    pos: [0, mouthY],
    color: 'primary',
    intensity: (u) => 0.65 + 0.45 * fluid * breathe(u),
    radius: (2.2 + H * 1.1) * k,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: GROW + 0.15,
    pos: [0, mouthY * 0.75],
    color: 'primary',
    intensity: keys([0, 0.25], [0.65, 1.0], [1, 0]),
    radius: (2.0 + H) * k,
  });

  fx.feel({ at: 0.06, shake: 0.12 });
  fx.sound('rise', { loop: false, volume: 0.55, pitch: 0.75 });
  fx.sound('rain', { loop: true, volume: 0.42, pitch: 0.65 });
  fx.sound('pop', { when: 'stop', volume: 0.5, pitch: 0.8 });
}

export default defineEffect({
  id: 'poison.hydrothermal-vent-shimmer',
  title: 'Hydrothermal Vent Shimmer',
  category: 'poison',
  kind: 'shimmer',
  objects: ['chimney'],
  source: 'hydrothermal-vent-shimmer/sulfide-spire-slow-growth',
  use: 'A toxic seafloor sulfide chimney grows layer by layer, venting wavering heat shimmer, mineral plumes and rising bubbles until stopped. Place at the seafloor base.',
  find: {
    en: ['hydrothermal vent', 'sulfide spire', 'black smoker', 'poison vent', 'vent shimmer', 'toxic geyser', 'seafloor chimney', 'mineral plume'],
    zh: ['热液喷口', '硫化物烟囱', '海底毒泉', '热浪微光', '黑烟囱', '毒雾喷口', '矿物烟柱'],
  },
  events: ['debuff.poison', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.85,
  // At max params (chimneyHeight 2.3, wallThickness 0.46, fluidTint 2, plumeRate 36, bubbles 34), rising plumes and
  // bubbles climb to ~5.4 units above origin (~4.25 above center [0, 1.15]).
  extentMax: 4.5,
  center: [0, 1.15],
  elemental: true,
  params: {
    wallThickness: { default: 0.3, min: 0.14, max: 0.46, about: 'Width of the mineral sulfide chimney walls and base mound.' },
    growthRate: { default: 1, min: 0.4, max: 2, about: 'Strength of the chimney accretion pulse and upward growth sway each cycle.' },
    fluidTint: { default: 1, min: 0.3, max: 2, about: 'Strength and width of the shimmering hydrothermal fluid glow rising from the throat.' },
    chimneyHeight: { default: 1.5, min: 0.85, max: 2.3, about: 'Height of the mineral sulfide spire in units.' },
    tiers: { default: 5, min: 2, max: 8, about: 'Number of hardened sulfide mineral rims stacked along the chimney; rounded to a whole number.' },
    plumeRate: { default: 16, min: 4, max: 36, about: 'Billowing sulfide mineral clouds rising from the vent mouth per second.' },
    bubbles: { default: 14, min: 4, max: 34, about: 'Buoyant hydrothermal gas bubbles rising in a shimmering column per second.' },
    flakes: { default: 10, min: 0, max: 28, about: 'Precipitated sulfide mineral flakes settling around the spire per second; 0 for none.' },
  },
  variants: {
    blackSmoker: {
      about: 'A heavy abyssal black smoker: thick rust-and-plum mineral chimney erupting dense clouds and falling sulfide flakes.',
      colors: ['#e06828', '#422652', '#ffbc42', '#fff1cc'],
      params: { wallThickness: 0.42, chimneyHeight: 1.9, plumeRate: 32, flakes: 22 },
    },
    acidSeep: {
      about: 'A caustic green acid vent: tall slender spire venting bright chartreuse fluid shimmer and rapid rising bubbles.',
      colors: ['#7dff2b', '#1b6b3a', '#c9ff66', '#f2ffd6'],
      params: { wallThickness: 0.18, chimneyHeight: 2.0, fluidTint: 1.75, bubbles: 30 },
    },
    whiteChimney: {
      about: 'A calm pale calcitic spire: many delicate tiers glowing soft cyan with slow vapour, no flakes and no ground ring.',
      colors: ['#7ce2ff', '#2e6685', '#d6f7ff', '#ffffff'],
      speed: 0.72,
      params: { tiers: 8, wallThickness: 0.2, plumeRate: 8, flakes: 0 },
      parts: { moundRing: { off: true } },
    },
    boilingFissure: {
      about: 'A low, furiously surging rift mound: squat thick chimney pulsing fast in crimson-amber with vigorous bubbles.',
      colors: ['#ff4d6d', '#6e1640', '#ffbe3b', '#fff5d6'],
      speed: 1.35,
      params: { chimneyHeight: 0.95, wallThickness: 0.44, growthRate: 1.85, fluidTint: 1.65, bubbles: 28 },
    },
  },
  build(fx) {
    buildVent(fx, false);
  },
  reduced(fx) {
    buildVent(fx, true);
  },
});
