import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { oilSlick, seepVeins } from '../../shapes/liquid-oil-sheen-track-rainbow.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'slickSpread'
  | 'filmThickness'
  | 'seepRate'
  | 'crackReach'
  | 'sheenGain'
  | 'lobeJitter'
  | 'drips'
  | 'glints';

// Two seconds: 30 frames in toon (15 fps) and 24 in pixel (12 fps), so the sustained sheen loop never stutters.
const PERIOD = 2;
const OPEN = 0.38;
const RELEASE = 0.6;
const DOWN = -Math.PI / 2;

/** Solid shrink-shut curve over the release: slight settle then draws cleanly inward to zero before the release ends. */
function closeShut(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.12) return 1 + 0.04 * ease.out(e / 0.12);
    const v = 1.04 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.64)));
    if (flat && v < 0.24) return 0;
    return v > 0 ? v : 0;
  };
}

/** Shared builder for normal and reduced-motion versions so they stay visually aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.slickSpread;
  const k = Math.sqrt(fx.intensity);
  const bands = fx.p.filmThickness;
  const cycles = calm ? 1 : Math.max(1, Math.round(fx.p.seepRate));
  const crackR = fx.p.crackReach;
  const sheen = fx.p.sheenGain;
  const jitter = fx.p.lobeJitter;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const shut = closeShut(flat);

  const ripplePhase = (u: number): number => {
    const p = u * cycles;
    return p - Math.floor(p);
  };
  const breathe = pulse(cycles);

  // ---- 1. Meandering capillary oil veins creeping outward along the pit-apron cracks.
  const crackSize = R * (0.95 + 0.35 * crackR) * k;
  const crackW = flat ? 0.042 * Math.min(chunk, 1.35) : 0.032;
  const crackParams = { reach: 0.8, width: crackW, cycles, calm: calm ? 1 : 0 };
  fx.shape(seepVeins, {
    name: 'cracks', loop: false, dur: OPEN, space: 'ground', pos: [0, 0],
    size: (u) => crackSize * (0.25 + 0.75 * ease.outCubic(u)),
    color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.28 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: crackParams,
  });
  fx.shape(seepVeins, {
    name: 'cracks', at: OPEN, space: 'ground', pos: [0, 0], size: crackSize,
    color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.28 : 0,
    p: crackParams,
    close: { size: shut },
  });

  // ---- 2. Main seeping iridescent oil slick on the asphalt, spreading from the drip point.
  const slickParams = { radius: 0.64, jitter, bands, cycles, sheen, calm: calm ? 1 : 0 };
  fx.shape(oilSlick, {
    name: 'slick', loop: false, dur: OPEN, space: 'ground', pos: [0, 0],
    size: (u) => R * 1.18 * k * (0.2 + 0.8 * ease.outCubic(u)),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.24 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: slickParams,
  });
  fx.shape(oilSlick, {
    name: 'slick', at: OPEN, space: 'ground', pos: [0, 0], size: R * 1.18 * k,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.24 : 0,
    p: slickParams,
    close: { size: shut },
  });

  // ---- 3. Concentric surface drip ripples widening inside the glistening oil film.
  const rippleSize = R * 0.84 * k;
  const rippleClose = { size: keys([0, 1], [0.45, 0]), alpha: keys([0, 1], [0.45, 0]) };
  if (flat) {
    fx.shape(solidRing, {
      name: 'ripples', at: OPEN, space: 'ground', pos: [0, 0], size: rippleSize,
      color: 'accent', color2: 'core', glow: 0,
      p: {
        radius: (u) => 0.12 + 0.72 * ease.outCubic(ripplePhase(u)),
        width: (u) => (0.11 * Math.min(chunk, 1.35)) * keys([0, 0], [0.12, 1], [0.82, 0])(ripplePhase(u)),
      },
      close: { size: keys([0, 1], [0.45, 0]) },
    });
    fx.shape(solidRing, {
      name: 'ripples', loop: false, dur: 0.44, space: 'ground', pos: [0, 0], size: rippleSize * 0.9,
      color: 'accent', color2: 'core', glow: 0,
      p: { radius: ramp(0.12, 0.84, ease.outCubic), width: ramp(0.13 * Math.min(chunk, 1.35), 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'ripples', at: OPEN, space: 'ground', pos: [0, 0], size: rippleSize,
      color: 'accent', color2: 'core', glow: 0.75,
      alpha: (u) => Math.min(0.95, 0.45 + 0.3 * sheen) * keys([0, 0], [0.12, 1], [0.92, 0])(ripplePhase(u)),
      p: {
        radius: (u) => 0.12 + 0.72 * ease.outCubic(ripplePhase(u)),
        width: (u) => 0.08 * ramp(1, 0.25, ease.out)(ripplePhase(u)),
        bloom: 0.7 * sheen,
      },
      close: rippleClose,
    });
    fx.shape(ring, {
      name: 'ripples', loop: false, dur: 0.46, space: 'ground', pos: [0, 0], size: rippleSize * 0.9,
      color: 'accent', color2: 'core', glow: 0.78, alpha: keys([0, 0], [0.14, 0.8], [1, 0]),
      p: { radius: ramp(0.12, 0.84, ease.outCubic), width: ramp(0.12, 0.03, ease.out), bloom: 0.75 },
    });
  }

  // ---- 4. Weeping gearbox oil drops falling straight down into the slick under real downward gravity.
  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const dropSize = pix ? keys([0, 0.55], [0.2, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.45], [0.18, 1], [0.8, 0.85], [1, 0]);
  fx.sprites({
    name: 'drips', sprite: 'drop', rate: fx.p.drips * fx.intensity, life: [0.32, 0.5],
    from: { shape: 'box', w: 0.24 * R, h: 0.12 * R, at: [0, 0.95 * R] },
    dir: DOWN, spread: 0.18, speed: [0.3, 0.75], drag: 0.2, gravity: 10.5,
    size: [0.065, 0.115], aspect: [1.3, 1.8], sizeOver: dropSize,
    alphaOver: flat ? undefined : fade(0.08, 0.25),
    color: ['secondary', 'primary', 'accent'], glow: soft ? 0.55 : 0.08, close: shrinkOut,
  });

  // ---- 5. Pit-lane floodlight specular glints twinkling across the wet iridescent oil film.
  const glintSize = pix ? keys([0, 0.4], [0.24, 1], [0.72, 0.7], [1, 0]) : keys([0, 0.2], [0.28, 1.05], [0.78, 0.75], [1, 0]);
  fx.sprites({
    name: 'glints', sprite: 'flare', rate: fx.p.glints * fx.intensity, life: [0.5, 1.0],
    from: { shape: 'disc', r: 0.68 * R, at: [0, 0] }, dir: Math.PI / 2, spread: 1.6,
    speed: [0.08, 0.28], drag: 1.2, gravity: -0.55, wobble: { amp: calm ? 0.01 : 0.06, freq: 0.9 },
    size: [0.08, 0.15], rot: pix ? 0 : [0, 1.5], spin: calm || pix ? 0 : [-2.2, 2.2],
    sizeOver: glintSize, alphaOver: flat ? undefined : fade(0.18, 0.36),
    color: ['core', 'accent', 'primary'], glow: soft ? 0.95 : 0.15, close: shrinkOut,
  });

  // ---- Light & wet pit-apron sounds (seep hum, opening drip pop, clean stop whoosh).
  fx.light({
    name: 'light', color: 'accent', pos: [0, 0.1 * R],
    intensity: (u) => (0.45 + 0.45 * sheen) * (0.72 + 0.28 * breathe(u)),
    radius: 2.6 * R,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  fx.sound('rain', { loop: true, volume: 0.32, pitch: 0.72 });
  fx.sound('pop', { at: 0, volume: 0.45, pitch: 0.88 });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.85 });
}

export default defineEffect({
  id: 'liquid.oil-sheen-track-rainbow',
  title: 'Oil Sheen Track Rainbow',
  category: 'liquid',
  kind: 'creep',
  objects: [],
  use: 'A weeping gearbox or tank leaks an iridescent oil slick across cracked asphalt; place on the ground where thin-film rainbow bands shimmer and drip ripples spread until cleared.',
  find: {
    en: ['oil slick', 'oil sheen', 'rainbow puddle', 'track spill', 'iridescent oil', 'asphalt leak', 'gearbox drip', 'petrol sheen', 'pit lane'],
    zh: ['油膜彩虹', '漏油油渍', '赛道油斑', '彩虹油光', '沥青油膜'],
  },
  events: ['slide', 'debuff.slow'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.25,
  extent: 2.0,
  center: [0, 0.05],
  // At slickSpread 2.1 and crackReach 1.65, the outer capillary crack channels and falling drips reach ~3.3 units.
  extentMax: 3.4,
  elemental: true,
  source: 'oil-sheen-track-rainbow/kestrel-ring-slick-seep',
  params: {
    slickSpread: { default: 1.35, min: 0.75, max: 2.1, about: 'Radius of the spreading oil slick puddle across the asphalt, in units.' },
    filmThickness: { default: 1.0, min: 0.35, max: 2.0, about: 'Density of the shimmering thin-film rainbow contour bands across the slick.' },
    seepRate: {
      default: 2, min: 1, max: 4,
      about: 'Drip ripple beats and thin-film sheen cycles per 2 s period; rounded to a whole number so the loop has no jump.',
    },
    crackReach: { default: 1.0, min: 0.45, max: 1.65, about: 'How far the branching capillary oil veins creep out along the asphalt cracks.' },
    sheenGain: { default: 1.0, min: 0.3, max: 1.9, about: 'Brightness of the floodlight wet-gloss reflection and iridescent band contrast.' },
    lobeJitter: { default: 0.65, min: 0.15, max: 1.2, about: 'Irregularity of the creeping puddle outline as it spreads unevenly across tarmac.' },
    drips: { default: 10, min: 0, max: 28, about: 'Weeping sump oil drops falling onto the slick per second; 0 for none.' },
    glints: { default: 12, min: 0, max: 32, about: 'Floodlight specular glints twinkling across the wet oil film per second; 0 for none.' },
  },
  variants: {
    trackRainbow: {
      about: 'A vivid petrol-teal, violet and amber-gold pit-apron oil rainbow shimmering under bright track floodlights.',
      colors: ['#32e6d1', '#7d3cff', '#ffb833', '#ffffff'],
      params: { filmThickness: 1.55, sheenGain: 1.45, glints: 20 },
    },
    heavyCrude: {
      about: 'A wide, slow-creeping dark gearbox leak with heavy drops, deep irregular lobes and subdued sheen.',
      colors: ['#4b6b8a', '#1f2940', '#9b6bff', '#d8e8ff'],
      speed: 0.72,
      params: { slickSpread: 1.8, filmThickness: 0.55, seepRate: 1, lobeJitter: 1.1, drips: 22 },
    },
    wetApron: {
      about: 'A rain-thinned cyan and magenta oil sheen racing far along asphalt cracks with brisk ripples and bright glints.',
      colors: ['#38d9ff', '#ff47b6', '#ffe85c', '#ffffff'],
      params: { crackReach: 1.55, seepRate: 4, sheenGain: 1.75, glints: 28 },
    },
    drySeep: {
      about: 'A quiet, compact pit-box oil spot with fine rainbow contours, no falling drips and no expanding ripples.',
      params: { slickSpread: 0.85, filmThickness: 1.25, drips: 0, glints: 8 },
      parts: { ripples: { off: true } },
    },
    clearDripGlint: {
      about: 'Clear glossy oil drops falling into delicate translucent ripples with crisp specular glints.',
      colors: ['#b8e2ff', '#6b9ec4', '#e4f4ff', '#ffffff'],
      params: { slickSpread: 1.15, filmThickness: 0.35, seepRate: 3, sheenGain: 1.85, lobeJitter: 0.15, drips: 22, glints: 28 },
      parts: {
        cracks: { off: true },
        slick: { off: true },
        ripples: { size: 0.9, colors: ['#8bc0e0', '#eef8ff'] },
        drips: { size: 1.7 },
        glints: { size: 1.55, offset: [0, 0.38] },
      },
    },
    mistyRainbowWater: {
      about: 'A soft misty film drifting over and dimming a calm, pastel-prismatic pool of rainbow water.',
      colors: ['#5cb5cc', '#8f77bd', '#cfa77e', '#d6e6f0'],
      speed: 0.65,
      glow: 0.4,
      params: { slickSpread: 1.65, filmThickness: 1.55, seepRate: 1, sheenGain: 0.35, lobeJitter: 0.45, drips: 0, glints: 20 },
      parts: {
        cracks: { off: true },
        slick: {},
        ripples: { colors: ['#c8e2ee', '#e4f0f5'] },
        glints: {
          sprite: 'glow',
          size: 5.5,
          glow: 0,
          blend: 'normal',
          colors: ['#c4d8e6', '#9db5c8', '#dce8f0'],
        },
      },
    },
    amberResin: {
      about: 'Shifting rainbow reflections sweep across a smooth piece of translucent honey amber.',
      colors: ['#ffc43c', '#c45116', '#a5e4cf', '#fff3cb'],
      speed: 0.75,
      glow: 0.32,
      params: { slickSpread: 1.35, filmThickness: 1.85, seepRate: 1, sheenGain: 1.05, lobeJitter: 0.15, drips: 0, glints: 16 },
      parts: {
        cracks: { off: true },
        ripples: { off: true },
        slick: { stretch: [1.02, 1.4] },
        glints: { size: 1.85, colors: ['#fff4cf', '#85baff', '#ff8fd8'] },
      },
    },
    shiftingSoapFilm: {
      about: 'A translucent iridescent soap film shimmering with smoothly shifting rainbow interference bands and delicate pearlescent glints.',
      colors: ['#5ef2ff', '#ff70e8', '#ffe966', '#ffffff'],
      glow: 0.85,
      params: { slickSpread: 1.4, filmThickness: 1.95, seepRate: 3, sheenGain: 1.65, lobeJitter: 0.15, drips: 0, glints: 12 },
      parts: {
        cracks: { off: true },
        ripples: { off: true },
        slick: { stretch: [1.05, 1.38], glow: 0.85 },
        glints: { size: 0.85, stretch: [1.0, 1.25] },
      },
    },
    glassPaneDrift: {
      about: 'A wide, thin iridescent rainbow film drifting slowly across a smooth pane of glass, with fine pastel cyan, pink and gold interference bands and no drips or ripples.',
      colors: ['#7fe9ff', '#ff8fe0', '#ffe58a', '#f4fcff'],
      speed: 0.5,
      glow: 0.12,
      params: { slickSpread: 1.6, filmThickness: 2, seepRate: 1, sheenGain: 1.15, lobeJitter: 0.15, drips: 0, glints: 8 },
      parts: {
        cracks: { off: true },
        ripples: { off: true },
        slick: { stretch: [1.65, 0.85], glow: 0.16 },
        glints: { size: 0.65, glow: 0.15, colors: ['#e8fbff', '#ffd6f2', '#fff0c0'] },
      },
    },
    unrollingFilm: {
      about: 'A glossy rainbow-sheened film strip unrolling smoothly across the floor into a long prismatic sheet with fine interference bands and no drips, ripples or asphalt cracks.',
      colors: ['#58e1ff', '#b26bff', '#ffe15c', '#ffffff'],
      speed: 0.3,
      stretch: [2.05, 0.68],
      glow: 0.42,
      params: { slickSpread: 1.1, filmThickness: 1.95, seepRate: 2, sheenGain: 1.55, lobeJitter: 0.15, drips: 0, glints: 14 },
      parts: {
        cracks: { off: true },
        ripples: { off: true },
        slick: { glow: 0.4 },
        glints: { size: 0.85, glow: 0.2, colors: ['#f0fbff', '#ffd7f4', '#fff2c4'] },
      },
    },
    clearPlasticBands: {
      about: 'Broad full-spectrum rainbow bands glowing through a clear plastic sheet, with bold magenta, yellow and cyan ribbons and soft plastic gloss.',
      colors: ['#ff3d8a', '#2fe8ff', '#ffe23d', '#f2fbff'],
      speed: 0.6,
      glow: 0.28,
      params: { slickSpread: 1.5, filmThickness: 1.0, seepRate: 1, sheenGain: 1.6, lobeJitter: 0.15, drips: 0, glints: 10 },
      parts: {
        cracks: { off: true },
        ripples: { off: true },
        slick: { stretch: [1.3, 1.12], glow: 0.08 },
        glints: { size: 0.7, glow: 0.2, colors: ['#f2fbff', '#ffd6ee', '#fff3c4'] },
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
