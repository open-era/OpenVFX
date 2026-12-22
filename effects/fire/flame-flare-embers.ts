import { clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { flameFlare } from '../../shapes/flame-flare.ts';

type Param = 'flare' | 'flarePulse' | 'embers' | 'dust' | 'sparks' | 'fallSpeed' | 'wind' | 'spread' | 'emberSize';

// Two seconds: exact integer steps in both stepped themes (30 at 15 fps toon, 24 at 12 fps pixel).
const PERIOD = 2;
// Seconds for the flare to collapse and in-flight embers/dust to clear after stop().
const RELEASE = 0.8;
// Air drag governing terminal fall velocity (v_term = g / DRAG).
const DRAG = 2.0;
// Total in-air particle cap so max density + max intensity stays comfortably inside budget.
const MOST = 580;

/** Shared builder for both normal and reduced-motion versions. */
function make(fx: Fx<Param>, calm: boolean): void {
  const flareAmt = fx.p.flare;
  const flareMix = clamp01(flareAmt);
  const pls = calm ? fx.p.flarePulse * 0.24 : fx.p.flarePulse;
  const spread = fx.p.spread;
  const fall = fx.p.fallSpeed * (calm ? 0.65 : 1);
  // Combine parameter wind with Styling.wind so both bend the flame flare and embers together.
  const wind = Math.max(-1.25, Math.min(1.25, fx.p.wind + fx.look.wind * 0.05));
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const isPixel = fx.look.theme.pixel > 0;
  // Flat and pixel themes enlarge small marks via chunk and draw solid silhouettes, so thin them slightly to stay crisp.
  const flatDensity = isPixel ? 0.52 : flat ? 0.74 : 1;
  const pSize = fx.p.emberSize * (calm ? 1.15 : 1) * (isPixel ? 0.8 : flat ? 0.9 : 1);
  // Soft themes blur sprite edges and have chunk 1 (vs 1.5-1.7 in flat themes), so lift size slightly there.
  const softBoost = 1 + 0.5 * fx.look.edge;

  // Curtain bounds for falling embers, sparks and luminous dust.
  const clipX = 2.55 * spread;
  const topY = Math.max(2.65, 0.24 * flareAmt + 2.38 * flareAmt);
  const botY = -2.72 * (0.86 + 0.14 * fx.p.fallSpeed);

  // Smooth boundary clipping: shrinks cleanly in flat themes (zero ghosts/checkers), softens alpha in soft themes.
  // Never writes p.x or p.y, leaving gravity, wind and floor intact.
  const sideBand = Math.min(0.65, clipX * 0.22);
  const vertBand = 0.55;
  const clipEdge = (p: Particle): void => {
    const ex = clamp01((clipX - Math.abs(p.x)) / sideBand);
    const eTop = clamp01((topY - p.y) / vertBand);
    const eBot = clamp01((p.y - botY) / vertBand);
    const edge = ease.smooth(ex) * ease.smooth(eTop) * ease.smooth(eBot);
    if (flat) {
      p.size *= edge;
      if (edge < 0.08) p.alpha = 0;
    } else {
      p.alpha *= edge;
    }
  };

  // Shrink particles crisply on stop in flat themes so no checker or stray pixel lingers; soft themes fade smoothly.
  const particleClose = flat
    ? { size: keys([0, 1], [0.3, 0]) }
    : { size: keys([0, 1], [0.75, 0.28], [0.92, 0]), alpha: keys([0, 1], [0.65, 0.32], [0.9, 0]) };

  const sizeLife = flat
    ? keys([0, 0], [0.1, 1], [0.8, 0.88], [1, 0])
    : keys([0, 0.45], [0.12, 1.05], [0.78, 0.88], [1, 0.22]);
  const alphaLife = flat ? 1 : fade(0.1, 0.28);

  // Real downward gravity so Styling.gravity: 0 stops the fall and Styling.wind pushes everything naturally.
  const gEmber = 6.6 * fall;
  const gDust = 3.8 * fall;
  const gSpark = 9.4 * fall;
  const flutter = calm ? 0 : 1;

  // Particle budget normalisation across all streams.
  const areaScale = Math.sqrt(spread) * flatDensity;
  const shardRate = 16 * fx.p.embers * areaScale;
  const moteRate = 19 * fx.p.embers * areaScale;
  const dustRate = 26 * fx.p.dust * areaScale;
  const sparkRate = 19 * fx.p.sparks * areaScale;
  const crownRate = flareAmt > 0 ? (calm ? 4 : 11) * Math.sqrt(flareAmt) * (isPixel ? 0.68 : 1) : 0;

  const rawInAir = (
    shardRate * 2 + moteRate * 2 + dustRate * 2 + sparkRate * 1 + crownRate * 0.5
  ) * fx.intensity;
  const k = fx.intensity * Math.min(1, MOST / Math.max(1e-6, rawInAir));

  // Spawn geometry: embers and sparks shed from the upper flare zone and cascade down into the lower frame;
  // when flare is 0 (fallingEmbers variant), they fill the whole falling curtain evenly from top to bottom.
  const driftX = wind * 1.55 * fall;
  const spawnW = clipX * (1.28 + 0.52 * (1 - flareMix)) + Math.abs(driftX) * 0.45;
  const spawnH = 1.85 + 2.0 * (1 - flareMix);
  const spawnY = 1.48 * flareMix + 0.88 * (1 - flareMix);
  const spawnAt: [number, number] = [-driftX * 0.34 + wind * 0.24 * flareMix, spawnY];

  // ---- 1. Central flame flare: soft outer heat corona, hot base anchor, surging flame plume and crest wisps.
  if (flareAmt > 0) {
    const fS = flareAmt * (0.86 + 0.14 * Math.min(1.8, fx.intensity));
    const widthRoom = 0.72 * Math.sqrt(spread) + 0.4 * Math.abs(wind) + 0.36;
    const flameHalfW = 1.46 * fS * widthRoom;
    const flameHalfH = 1.68 * fS;
    const quadShiftX = wind * 0.32 * fS;
    const baseY = 0.22 * fS;
    const uvAnchor = -quadShiftX / Math.max(flameHalfW, 0.01);
    const uvSpread = Math.sqrt(spread) / widthRoom;
    const uvWind = wind / widthRoom;

    if (soft) {
      fx.shape(glow, {
        name: 'flare',
        pos: [quadShiftX * 0.7, baseY + flameHalfH * 0.46],
        size: [1.85 * fS * Math.sqrt(spread), 1.9 * fS],
        color: 'secondary',
        color2: 'primary',
        glow: 1,
        alpha: (u) => Math.min(0.75, 0.44 * (0.82 + 0.18 * pls * Math.sin(u * TAU + phase * TAU))),
        p: { power: 1.75 },
        close: { size: keys([0, 1], [0.58, 0.25], [0.78, 0]), alpha: keys([0, 1], [0.62, 0]) },
      });
    }

    // Hot flaring base pool tucked beneath the flame plume; closes right with the flame so nothing lingers alone.
    const baseR = 0.42 * fS * Math.sqrt(spread);
    fx.shape(disc, {
      name: 'flare',
      space: 'ground',
      pos: [0, baseY + 0.12 * fS],
      size: [baseR, baseR * 0.58],
      color: 'primary',
      color2: 'core',
      glow: flat ? 0 : 0.88,
      alpha: flat ? 1 : (u) => 0.82 + 0.14 * Math.sin(u * TAU + phase * TAU),
      p: { radius: 0.76, hole: -0.45, bloom: soft ? 0.55 : 0 },
      close: { size: keys([0, 1], [0.4, 0.45], [0.54, 0]) },
    });

    // Main surging flame flare plume.
    const sinkTall = keys([0, 1], [0.52, 0]);
    const sinkQuad = keys([0, 1], [0.52, 1], [0.56, 0]);
    fx.shape(flameFlare, {
      name: 'flare',
      pos: [quadShiftX, baseY + flameHalfH * 0.54],
      size: [flameHalfW, flameHalfH],
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: flat ? 0 : 0.94,
      p: {
        tall: 1,
        spread: uvSpread,
        wind: uvWind,
        anchor: uvAnchor,
        pulse: pls,
        bloom: soft ? 1 : 0,
        phase,
      },
      close: { p: { tall: sinkTall }, size: sinkQuad },
    });

    // Bright accent flare wisps licking upward off the crest before curling outward; life 0.5 divides PERIOD = 2.
    fx.sprites({
      name: 'flare',
      sprite: 'flare',
      rate: crownRate * k,
      life: [0.3, 0.5],
      from: { shape: 'box', w: 0.82 * fS * Math.sqrt(spread), h: 0.38 * fS, at: [quadShiftX * 0.9, baseY + flameHalfH * 0.86] },
      dir: Math.PI / 2,
      spread: 0.82,
      speed: [0.65 * fS, 1.35 * fS],
      gravity: [wind * 2.4 * fS, -2.2 * fS],
      drag: 1.4,
      size: [0.075 * Math.sqrt(fS) * softBoost, 0.13 * Math.sqrt(fS) * softBoost],
      sizeOver: flat ? keys([0, 0.4], [0.2, 1], [0.74, 0.4], [0.88, 0], [1, 0]) : keys([0, 0.45], [0.22, 1], [1, 0.1]),
      alphaOver: flat ? 1 : fade(0.1, 0.42),
      color: ['core', 'accent', 'accent'],
      glow: 0.95,
      each: clipEdge,
      close: particleClose,
    });
  }

  // ---- 2. Falling luminous dust: fine warm glowing motes drifting gently downward across the curtain.
  if (fx.p.dust > 0) {
    fx.sprites({
      name: 'dust',
      sprite: 'mote',
      rate: dustRate * k,
      life: [1.3, PERIOD],
      from: { shape: 'box', w: spawnW * 1.12, h: spawnH * 1.25, at: [spawnAt[0], spawnAt[1] - 0.1] },
      dir: Math.atan2(-1, wind * 0.65),
      spread: 0.42,
      speed: [0.24, 0.55],
      gravity: [wind * gDust, -gDust],
      drag: DRAG * 1.18,
      size: [0.056 * pSize * softBoost, 0.088 * pSize * softBoost],
      aspect: [1.05, 1.35],
      sizeOver: sizeLife,
      rot: [0, TAU],
      spin: [-1.2 * flutter, 1.2 * flutter],
      wobble: flutter > 0 ? { amp: 0.28, freq: 1.35 } : undefined,
      color: ['accent', 'accent', 'secondary'],
      alpha: flat ? 1 : 0.78,
      alphaOver: alphaLife,
      glow: 0.6,
      each: clipEdge,
      close: particleClose,
    });
  }

  // ---- 3. Hero falling glowing embers: tumbling incandescent shards + bright glowing ember motes.
  fx.sprites({
    name: 'embers',
    sprite: 'shard',
    rate: shardRate * k,
    life: [1.2, PERIOD],
    from: { shape: 'box', w: spawnW, h: spawnH, at: spawnAt },
    dir: Math.atan2(-1, wind * 0.75),
    spread: 0.36,
    speed: [0.36, 0.8],
    gravity: [wind * gEmber, -gEmber],
    drag: DRAG,
    size: [0.072 * pSize * softBoost, 0.122 * pSize * softBoost],
    aspect: [1.35, 2.0],
    sizeOver: sizeLife,
    rot: [0, TAU],
    spin: [-2.6 * flutter, 2.6 * flutter],
    wobble: flutter > 0 ? { amp: 0.24, freq: 1.65 } : undefined,
    color: ['core', 'accent', 'primary', 'secondary'],
    alpha: 1,
    alphaOver: alphaLife,
    glow: 0.96,
    each: clipEdge,
    close: particleClose,
  });

  fx.sprites({
    name: 'embers',
    sprite: 'mote',
    rate: moteRate * k,
    life: [1.1, PERIOD],
    from: { shape: 'box', w: spawnW * 0.96, h: spawnH, at: spawnAt },
    dir: Math.atan2(-1, wind * 0.7),
    spread: 0.4,
    speed: [0.3, 0.72],
    gravity: [wind * gEmber * 0.92, -gEmber * 0.92],
    drag: DRAG,
    size: [0.058 * pSize * softBoost, 0.095 * pSize * softBoost],
    sizeOver: sizeLife,
    wobble: flutter > 0 ? { amp: 0.22, freq: 1.9 } : undefined,
    color: ['core', 'primary', 'primary', 'secondary'],
    alpha: 1,
    alphaOver: alphaLife,
    glow: 1,
    each: clipEdge,
    close: particleClose,
  });

  // Final dying shower of embers on stop(), finishing cleanly before RELEASE = 0.8 s.
  const stopEmbers = Math.max(4, Math.round(9 * fx.p.embers * flatDensity * fx.intensity));
  fx.sprites({
    name: 'embers',
    when: 'stop',
    sprite: 'mote',
    count: stopEmbers,
    emit: 0.14,
    life: [0.24, 0.44],
    from: { shape: 'box', w: clipX * 0.85, h: 1.3, at: [0, 0.4 * flareMix] },
    dir: Math.atan2(-1, wind * 0.6),
    spread: 0.65,
    speed: [0.4, 0.9],
    gravity: [wind * gEmber * 0.85, -gEmber * 0.85],
    drag: DRAG,
    size: [0.058 * pSize * softBoost, 0.09 * pSize * softBoost],
    sizeOver: flat ? keys([0, 0.7], [0.2, 1], [0.74, 0.45], [0.88, 0], [1, 0]) : keys([0, 0.6], [0.2, 1], [1, 0.1]),
    alphaOver: flat ? 1 : fade(0.06, 0.4),
    color: ['core', 'primary', 'secondary'],
    glow: 1,
    each: clipEdge,
  });

  // ---- 4. Bright streaking sparks shooting downward through the ember curtain (life 1 divides PERIOD = 2).
  if (fx.p.sparks > 0) {
    fx.sprites({
      name: 'sparks',
      sprite: 'spark',
      rate: sparkRate * k,
      life: [0.55, 1],
      from: { shape: 'box', w: spawnW * 0.92, h: spawnH * 0.9, at: [spawnAt[0], spawnAt[1] + 0.15] },
      dir: Math.atan2(-1, wind * 0.8),
      spread: 0.34,
      speed: [0.65, 1.35],
      gravity: [wind * gSpark, -gSpark],
      drag: DRAG * 0.78,
      size: [0.062 * pSize * softBoost, 0.095 * pSize * softBoost],
      aspect: [2.2, 3.3],
      sizeOver: flat
        ? keys([0, 0], [0.12, 1], [0.74, 0.68], [0.9, 0], [1, 0])
        : keys([0, 0.45], [0.14, 1.05], [0.72, 0.75], [1, 0.18]),
      alphaOver: flat ? 1 : fade(0.08, 0.32),
      color: ['core', 'accent', 'accent', 'accent'],
      glow: 1,
      each: clipEdge,
      close: particleClose,
    });
  }

  // ---- 5. Warm pulsing light and steady roaring flame/ember sound.
  fx.light({
    name: 'light',
    pos: [wind * 0.2 * flareMix, 0.65 * flareMix],
    color: 'primary',
    intensity: (u) => (0.42 + 0.62 * flareMix) * (0.84 + 0.16 * pls * pulse(2)(u)),
    radius: 3.4 + 1.4 * flareAmt,
    close: { alpha: keys([0, 1], [0.68, 0]) },
  });

  fx.sound('whoosh', {
    loop: true,
    pitch: 0.56 + 0.14 * Math.min(1.5, flareAmt),
    volume: Math.min(1, 0.24 + 0.28 * flareMix + 0.12 * fx.p.embers),
  });
  fx.sound('whoosh', { when: 'stop', pitch: 0.86, volume: 0.28 });
}

export default defineEffect({
  id: 'fire.flame-flare-embers',
  title: 'Flame flare falling embers',
  category: 'fire',
  kind: 'flame',
  objects: [],
  use: 'A surging flame flare shedding a continuous shower of falling glowing embers, streaks and luminous dust; place it at the fire source or centre of the ember fall and stop it to extinguish.',
  find: {
    en: [
      'flame flare falling embers', 'flame flare', 'falling embers', 'falling glowing embers',
      'falling glowing embers and dust', 'ember shower', 'ember rain', 'flare embers',
      'flaming embers', 'glowing ember dust', 'cinder shower', 'fire flare',
    ],
    zh: [
      '火焰耀斑飘落余烬', '火焰爆发余烬', '飘落余烬', '发光余烬与尘埃',
      '余烬雨', '火光余烬', '火星飘落', '灼热尘埃',
    ],
  },
  events: ['fire.burn', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.0,
  // At all-max parameters (flare 1.6, spread 1.6, fallSpeed 1.9, emberSize 1.75, wind 1), outer bounds stay within 4.7 units.
  extentMax: 4.8,
  elemental: true,
  params: {
    flare: { default: 1, min: 0, max: 1.6, about: 'Height and intensity of the central flame flare; 0 for none, leaving only falling embers and dust.' },
    flarePulse: { default: 1, min: 0.2, max: 2, about: 'How strongly the flame surges and licks during each flare cycle.' },
    embers: { default: 1, min: 0.25, max: 2.2, about: 'Density of the falling glowing embers raining down across the scene.' },
    dust: { default: 1, min: 0, max: 2.2, about: 'Amount of fine luminous dust drifting downward with the embers; 0 for none.' },
    sparks: { default: 1, min: 0, max: 2.2, about: 'Density of bright streaking sparks falling through the ember shower; 0 for none.' },
    fallSpeed: { default: 1, min: 0.45, max: 1.9, about: 'How briskly the embers, sparks and dust fall under gravity.' },
    wind: { default: 0.25, min: -1, max: 1, about: 'Sideways drift of the flame flare and falling embers: negative blows left, positive blows right.' },
    spread: { default: 1, min: 0.55, max: 1.6, about: 'Horizontal width of the falling ember and dust curtain.' },
    emberSize: { default: 1, min: 0.55, max: 1.75, about: 'Size of the falling glowing embers, streaks and luminous dust.' },
  },
  variants: {
    fallingEmbers: {
      about: 'A gentle curtain of falling glowing embers and warm luminous dust drifting downward with no flame flare.',
      colors: ['#ff9838', '#c84214', '#ffe082'],
      params: { flare: 0, embers: 1.75, dust: 1.9, sparks: 0.7, fallSpeed: 0.72, spread: 1.45, emberSize: 1.15, wind: 0.35 },
    },
    goldCascade: {
      about: 'Golden sparks cascade from a mountain peak down both slopes.',
      colors: ['#ffb517', '#ed790e', '#ffca28', '#fff1a0'],
      intensity: 1.85,
      glow: 1.35,
      params: { flare: 1, embers: 1.5, dust: 1.2, sparks: 2.2, fallSpeed: 1.4, wind: 0, spread: 0.55, emberSize: 1.55 },
      parts: {
        flare: { off: true }, light: { off: true },
        dust: { stretch: [0.4, 1], rotation: 0.68, offset: [1.28, 0] },
        sparks: { size: 0.84, stretch: [0.4, 1], rotation: 0.68, offset: [1.28, 0] },
        embers: { stretch: [0.4, 1], rotation: -0.68, offset: [-1.28, 0] },
      },
    },
    wildfireFlare: {
      about: 'A fierce wind-driven blaze surging high and raining fast glowing sparks and dense embers.',
      colors: ['#ff5e14', '#a81408', '#ffd954'],
      glow: 1.25,
      volume: 1.3,
      params: { flare: 1.45, flarePulse: 1.7, embers: 1.8, dust: 0.85, sparks: 1.9, fallSpeed: 1.45, wind: 0.85, spread: 1.25 },
    },
    blueFlare: {
      about: 'A white-hot sapphire flame flare shedding electric cyan sparks and cool shimmering dust.',
      colors: ['#38c6ff', '#1c44e0', '#b8f4ff'],
      shapes: { mote: 'diamond' },
      params: { flare: 1.2, flarePulse: 1.5, embers: 1.25, dust: 1.4, sparks: 1.65, fallSpeed: 1.15, emberSize: 0.85, wind: -0.3 },
    },
    cinderDrizzle: {
      about: 'A low dying flame shedding sparse heavy embers through slow hazy golden-amber dust.',
      colors: ['#e07020', '#7a2c14', '#d8a860'],
      speed: 0.75,
      glow: 0.75,
      volume: 0.55,
      params: { flare: 0.55, flarePulse: 0.45, embers: 0.6, dust: 1.65, sparks: 0, fallSpeed: 0.55, spread: 1.35, emberSize: 1.35, wind: 0.1 },
    },
    emeraldHex: {
      about: 'An eerie emerald flame flare raining toxic chartreuse embers and glowing arcane dust.',
      colors: ['#48ff78', '#0c7c48', '#d8ff58'],
      params: { flare: 1.15, flarePulse: 1.4, embers: 1.4, dust: 1.5, sparks: 1.2, fallSpeed: 0.85, spread: 1.15, wind: -0.45 },
    },
    ceilingHearth: {
      about: 'A banked hearth overhead sheds slow drifting embers and warm luminous dust downward with no upright flame.',
      colors: ['#ff7326', '#962c10', '#ffb957', '#ffe4a8'],
      glow: 1.05,
      intensity: 1.12,
      params: { flare: 0, embers: 1.85, dust: 1.6, sparks: 0.3, fallSpeed: 0.45, wind: -0.35, spread: 0.72, emberSize: 1.3 },
      parts: {
        flare: { off: true },
        light: { offset: [0, 2.5] },
        embers: { offset: [0, 0.75], stretch: [1, 0.78] },
        dust: { offset: [0, 0.75], stretch: [1, 0.78] },
        sparks: { offset: [0, 0.75], stretch: [1, 0.78] },
      },
    },
    blackoutEmbers: {
      about: 'Glowing embers fall across a dimming stage as a dark multiplying smoke veil spreads and the warm flare light fades.',
      colors: ['#bc4a16', '#64200e', '#f6a83e', '#ffd998'],
      glow: 0.78,
      intensity: 1.1,
      light: 0.15,
      params: { flare: 0.95, flarePulse: 0.75, embers: 1.55, dust: 2.1, sparks: 0.6, fallSpeed: 0.78, wind: 0.15, spread: 1.4, emberSize: 1.1 },
      parts: {
        flare: { blend: 'multiply', colors: ['#614836', '#3e2c20', '#755848'], opacity: 0.74 },
        dust: { blend: 'multiply', colors: ['#4a3523', '#281b12'], size: 1.7, opacity: 0.56 },
      },
    },
    pineNeedleFall: {
      about: 'Glowing green-gold pine needles and fine luminous dust tumble and drift slowly downward with no upright flame.',
      colors: ['#4fbf3e', '#1a6b3a', '#a6f062', '#d8ff8a'],
      glow: 1.35,
      intensity: 1.2,
      light: 0.35,
      shapes: { shard: 'drop', spark: 'drop' },
      params: { flare: 0, embers: 2.1, dust: 0.85, sparks: 1.3, fallSpeed: 0.5, wind: 0.3, spread: 1.4, emberSize: 0.95 },
      parts: { flare: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
