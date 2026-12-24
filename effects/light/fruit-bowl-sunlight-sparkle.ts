import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { tazzaRimBand, tazzaSunbeam, tazzaVessel } from '../../shapes/light-fruit-bowl-sunlight-sparkle.ts';

type Params =
  | 'rimWidth'
  | 'crawlSpeed'
  | 'glintCount'
  | 'bowlSize'
  | 'trailArc'
  | 'beamAngle'
  | 'beamGlow'
  | 'moteRate';

/** 3 s is a whole number of drawings in both 12 fps (pixel) and 15 fps (toon) stepped themes. */
const PERIOD = 3;
const RELEASE = 0.55;
const ATTACK = 0.24;
/** Flat themes: solid opening length so standing loops never draw half faded in. */
const OPEN = 0.25;

function make(fx: Fx<Params>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);

  const S = fx.p.bowlSize;
  const rimW = fx.p.rimWidth;
  const laps = calm ? 1 : Math.max(1, Math.round(fx.p.crawlSpeed));
  const trailArc = fx.p.trailArc;
  const tilt = fx.p.beamAngle;
  const beamW = fx.p.beamGlow;

  // Per-play starting point along the tazza's lip so each seed catches a different morning angle.
  const startAngle = fx.rand.angle();

  // Exact shared world coordinates of the footed tazza and its elliptical lip.
  const vesselHalfW = 1.46 * S;
  const vesselHalfH = 1.16 * S;
  const rimCY = 0.24 * vesselHalfH;
  const rimRX = 0.94 * vesselHalfH;
  const rimRY = 0.26 * vesselHalfH;

  // Crawling angle along the elliptical rim: integer laps per PERIOD so the loop closes seamlessly.
  // Reduced motion holds a gentle slow sway along the front lip instead of full laps.
  const angleAt = (u: number): number => (calm ? startAngle + 0.22 * Math.sin(u * TAU) : startAngle + u * laps * TAU);
  const rimPoint = (phi: number): Vec2 => [rimRX * Math.cos(phi), rimCY + rimRY * Math.sin(phi)];

  // Clean close envelopes over RELEASE: light bands and trail vanish off the lip first, then the vessel closes.
  // Flat themes stay alpha 1 while shrinking/thinning to 0, then cut alpha to 0 once width is 0 so no empty
  // zero-width ribbon vertices remain at the end of the release.
  const vesselClose = flat
    ? { size: keys([0, 1], [0.24, 1.03], [0.64, 0]) }
    : { size: keys([0, 1], [0.68, 0.92]), alpha: keys([0, 1], [0.68, 0]) };
  const bandClose = flat
    ? { size: keys([0, 1], [0.32, 0]), p: { width: keys([0, 1], [0.10, 1.2], [0.30, 0]) } }
    : { size: keys([0, 1], [0.56, 1.04]), alpha: keys([0, 1], [0.54, 0]), p: { width: keys([0, 1], [0.52, 0]) } };
  const trailClose = flat
    ? { size: keys([0, 1], [0.28, 0]), alpha: keys([0, 1], [0.28, 1], [0.29, 0]) }
    : { size: keys([0, 1], [0.48, 0]), alpha: keys([0, 1], [0.48, 0]) };
  const beamClose = flat
    ? { size: keys([0, 1], [0.34, 0]), p: { width: keys([0, 1], [0.32, 0]) } }
    : { size: keys([0, 1], [0.54, 0.96]), alpha: keys([0, 1], [0.52, 0]) };

  const growOpen = (u: number): number => 0.25 + 0.75 * ease.outBack(u);

  // ---- 1. sunbeam: slanting shaft of morning window light falling diagonally onto the bowl.
  const beamHalfW = 1.48 * S * (0.78 + 0.22 * beamW);
  const beamHalfH = 1.24 * S;
  const beamPos: Vec2 = [0, 0.42 * S];
  const beamParams = {
    tilt,
    width: 0.42 * beamW,
    drift: (u: number): number => (calm ? 0 : Math.sin(u * TAU) * 0.45),
    bloom: soft ? 0.65 * Math.min(1.25, 0.7 + 0.3 * beamW) : 0,
  };
  if (flat) {
    fx.shape(tazzaSunbeam, {
      name: 'sunbeam',
      loop: false,
      dur: OPEN,
      pos: beamPos,
      size: [(u) => beamHalfW * growOpen(u), (u) => beamHalfH * growOpen(u)],
      color: 'accent',
      color2: 'primary',
      glow: 0,
      p: { ...beamParams, drift: 0 },
      close: beamClose,
    });
  }
  fx.shape(tazzaSunbeam, {
    name: 'sunbeam',
    at: flat ? OPEN : 0,
    pos: beamPos,
    size: [beamHalfW, beamHalfH],
    color: 'accent',
    color2: 'primary',
    alpha: flat ? 1 : 0.78,
    glow: soft ? 0.8 : 0,
    p: beamParams,
    close: beamClose,
  });

  fx.light({
    name: 'sunbeam',
    pos: [0, rimCY],
    color: 'accent',
    radius: 2.6 * S,
    intensity: (u) => 0.7 + 0.25 * Math.sin(u * TAU),
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 2. tazza: the footed ceramic fruit bowl with nestled fruit silhouettes catching the light.
  if (flat) {
    fx.shape(tazzaVessel, {
      name: 'tazza',
      loop: false,
      dur: OPEN,
      size: [(u) => vesselHalfW * growOpen(u), (u) => vesselHalfH * growOpen(u)],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: { angle: startAngle, glaze: 0.8, bloom: 0 },
      close: vesselClose,
    });
  }
  fx.shape(tazzaVessel, {
    name: 'tazza',
    at: flat ? OPEN : 0,
    size: [vesselHalfW, vesselHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.25 : 0,
    p: { angle: angleAt, glaze: 0.85, bloom: soft ? 0.45 : 0 },
    close: vesselClose,
  });

  // ---- 3. rimTrail: short fading trail left behind along the elliptical lip wherever the sun band has passed.
  fx.ribbon({
    name: 'rimTrail',
    at: flat ? OPEN : 0,
    segments: 26,
    path: (s, u) => {
      const head = angleAt(u);
      const phi = head - (1 - s) * trailArc;
      return rimPoint(phi);
    },
    width: (pixel ? 0.088 : flat ? 0.08 : 0.075) * rimW * (0.75 + 0.25 * S),
    taper: (s) => (s ** 1.35) * (1 - 0.15 * s),
    color: ['secondary', 'primary', 'accent'],
    alpha: flat ? 1 : 0.88,
    glow: soft ? 0.82 : 0,
    close: trailClose,
  });

  // ---- 4. sunBand: the thin, bright band of morning light crawling around the lip of the tazza.
  const bandHalfW = rimRX * 1.36;
  const bandHalfH = rimRY * 2.15;
  const bandWidthUv = (pixel ? 0.092 : flat ? 0.082 : 0.078) * rimW;
  const bandSpecP = {
    angle: angleAt,
    width: bandWidthUv,
    arc: Math.min(2.6, 0.55 + trailArc * 0.48),
    bloom: soft ? 0.92 : 0,
  };
  if (flat) {
    fx.shape(tazzaRimBand, {
      name: 'sunBand',
      loop: false,
      dur: OPEN,
      pos: (u) => [0, rimCY * growOpen(u)],
      size: [(u) => bandHalfW * growOpen(u), (u) => bandHalfH * growOpen(u)],
      color: 'core',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      p: { ...bandSpecP, angle: startAngle },
      close: bandClose,
    });
  }
  fx.shape(tazzaRimBand, {
    name: 'sunBand',
    at: flat ? OPEN : 0,
    pos: [0, rimCY],
    size: [bandHalfW, bandHalfH],
    color: 'core',
    color2: 'primary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.95 : 0,
    p: bandSpecP,
    close: bandClose,
  });

  // ---- 5. glints: crisp sparkling morning glints popping along the lip and lifting gently upward.
  // Max life 0.75 s divides PERIOD 3 s evenly (4x), so the particle loop closes seamlessly.
  if (fx.p.glintCount >= 1) {
    const gRate = fx.p.glintCount * fx.intensity * (calm ? 0.5 : 1);
    const gScale = (0.72 + 0.28 * rimW) * (pixel ? 0.75 : 1);
    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: gRate,
      life: [0.32, 0.75],
      from: { shape: 'box', w: rimRX * 1.75, h: rimRY * 1.5, at: [0, rimCY] },
      dir: Math.PI / 2,
      spread: 1.4,
      speed: [0.15, 0.55],
      drag: 1.8,
      gravity: -0.9,
      size: [0.095 * gScale, 0.165 * gScale],
      sizeOver: flat ? keys([0, 0.25], [0.25, 1], [0.70, 0.5], [0.71, 0]) : bump(0.32),
      rot: pixel ? 0 : [0, 1.5],
      spin: calm || pixel ? 0 : [-2.4, 2.4],
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.35),
      glow: soft ? 0.95 : 0,
      close: { size: keys([0, 1], [0.42, 0]) },
    });

    // Brief parting sparkle pop on the rim when stopped.
    fx.sprites({
      name: 'glints',
      when: 'stop',
      sprite: 'flare',
      count: Math.max(2, Math.round(fx.p.glintCount * 0.45 * k)),
      life: [0.18, 0.34],
      from: { shape: 'box', w: rimRX * 1.6, h: rimRY * 1.2, at: [0, rimCY] },
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [0.4, 1.2],
      drag: 3.2,
      gravity: -0.9,
      size: [0.10 * gScale, 0.17 * gScale],
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.70, 0.5], [0.71, 0]) : fall(0.25),
      color: ['core', 'accent', 'primary'],
      alphaOver: flat ? fade(0, 0) : fall(0.35),
      glow: soft ? 0.95 : 0,
    });
  }

  // ---- 6. dustMotes: sunlit kitchen dust motes drifting downward under real gravity through the beam.
  // Max life 1.0 s divides PERIOD 3 s evenly (3x), so the particle loop closes seamlessly.
  if (fx.p.moteRate >= 1) {
    const mRate = fx.p.moteRate * fx.intensity * (calm ? 0.5 : 1);
    fx.sprites({
      name: 'dustMotes',
      sprite: 'mote',
      rate: mRate,
      life: [0.5, 1.0],
      from: { shape: 'box', w: rimRX * 1.9, h: 1.15 * S, at: [0, rimCY + 0.25 * S] },
      dir: -Math.PI / 2 + tilt * 0.45,
      spread: 1.5,
      speed: [0.12, 0.48],
      drag: 1.4,
      gravity: 1.45,
      wobble: calm ? undefined : { amp: 0.14, freq: 2.6 },
      size: [0.055, 0.09],
      sizeOver: flat ? keys([0, 0.3], [0.2, 1], [0.70, 0.5], [0.71, 0]) : keys([0, 0.3], [0.2, 1], [0.68, 0.85], [1, 0]),
      color: ['accent', 'secondary'],
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.35),
      glow: soft ? 0.82 : 0,
      close: { size: keys([0, 1], [0.42, 0]) },
    });
  }

  // ---- Sound & gentle camera feel.
  fx.sound('sparkle', { at: 0, pitch: 1.15, volume: 0.42 });
  fx.sound('heal', { loop: true, pitch: 1.38, volume: 0.24 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.26, volume: 0.45 });

  if (!calm) {
    fx.feel({ at: 0, zoom: 0.015 });
  }
}

export default defineEffect({
  id: 'light.fruit-bowl-sunlight-sparkle',
  title: 'Fruit Bowl Sunlight Sparkle',
  category: 'light',
  kind: 'rim',
  objects: ['tazza'],
  use: 'Morning sunlight sits in a thin glowing band on the lip of a footed tazza fruit bowl, crawling slowly around the rim with a fading trail and kitchen sparkles until stopped.',
  find: {
    en: ['fruit bowl', 'tazza', 'sunlight', 'sparkle', 'morning light', 'rim gleam', 'still life', 'glaze', 'sunbeam', 'glint'],
    zh: ['果盘', '高脚盘', '晨光', '阳光闪烁', '杯沿高光', '静物', '光带', '微光'],
  },
  events: ['ambient.fireflies', 'ambient.dust', 'buff.luck'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 1.9,
  center: [0, 0.12],
  // At max bowlSize 1.45, beamGlow 1.8, rimWidth 1.9.
  extentMax: 2.85,
  elemental: true,
  source: 'fruit-bowl-sunlight-sparkle/tazza-rim-sun-crawl',
  params: {
    rimWidth: { default: 1, min: 0.45, max: 1.9, about: 'Thickness of the morning light band and fading trail riding along the lip of the tazza.' },
    crawlSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Full laps the morning light band slides around the rim each 3 s period; rounded to a whole number.',
    },
    glintCount: { default: 8, min: 0, max: 20, about: 'Sparkling glints emitted per second along the sunlit rim; 0 for none.' },
    bowlSize: { default: 1, min: 0.65, max: 1.45, about: 'Overall radius and stature of the footed tazza fruit bowl.' },
    trailArc: { default: 1.65, min: 0.55, max: 3.2, about: 'Angular length in radians of the fading light trail left behind on the rim.' },
    beamAngle: { default: 0.42, min: -0.75, max: 0.75, about: 'Tilt angle in radians of the slanting morning window sunbeam falling onto the bowl.' },
    beamGlow: { default: 1, min: 0.25, max: 1.8, about: 'Width and presence of the slanting morning sunbeam shaft.' },
    moteRate: { default: 8, min: 0, max: 22, about: 'Sunlit kitchen dust motes drifting downward through the beam per second; 0 for none.' },
  },
  variants: {
    morningGold: {
      about: 'Warm honey-gold morning sunlight across a cream-and-amber tazza with long trails and rich floating dust.',
      colors: ['#ffd25a', '#b86e24', '#fff2b2', '#ffffff'],
      params: { rimWidth: 1.25, trailArc: 2.4, glintCount: 12, moteRate: 14, beamGlow: 1.35 },
    },
    cobaltGlaze: {
      about: 'Cool porcelain blue and crisp silver rim light crawling swiftly around a slender tazza with lively sparkles.',
      colors: ['#5ca8ff', '#1e428a', '#9bf0ff', '#f2fbff'],
      params: { crawlSpeed: 3, rimWidth: 0.85, glintCount: 16, beamAngle: -0.45, bowlSize: 0.9 },
    },
    stillNoon: {
      about: 'A high, quiet midday gleam on a broad tazza with a slow sun crawl and no slanting sunbeam or dust motes.',
      params: { bowlSize: 1.32, crawlSpeed: 1, rimWidth: 1.45, beamAngle: 0.05, moteRate: 0, glintCount: 5 },
      parts: { sunbeam: { off: true } },
      speed: 0.75,
    },
    citrusBurst: {
      about: 'Vibrant citrus-tangerine and lime still-life glints racing around a compact bowl in a bright diagonal shaft.',
      colors: ['#ff8c38', '#8a3418', '#b8f242', '#fffbe0'],
      params: { crawlSpeed: 4, trailArc: 2.8, glintCount: 18, beamAngle: 0.65, bowlSize: 0.82 },
      particleSize: 1.2,
    },
    orangeSilver: {
      about: 'A broad shaft of orange light floods a silver bowl and sweeps a bright reflection around its rim.',
      colors: ['#ff5308', '#d63c08', '#ff8614', '#ffdc9c'],
      parts: {
        tazza: { colors: ['#dce5f1', '#536175', '#ff8426', '#ffffff'] },
        sunbeam: { size: 1.25, colors: ['#ff5900', '#ec4200', '#ff7800', '#ffc06c'] },
      },
      params: { beamGlow: 1.8, beamAngle: 0.16, rimWidth: 1.55, trailArc: 3, crawlSpeed: 1, glintCount: 4, moteRate: 10 },
      speed: 0.8,
    },
    branchShiver: {
      about: 'Rapid shivering leaf-green and gold glints flicker around a slender sunlit fruit bowl, as if light trembles through a leafy fruit branch.',
      colors: ['#58ad36', '#1f5220', '#ffc23a', '#fff9dd'],
      params: { crawlSpeed: 4, rimWidth: 0.95, trailArc: 1.1, glintCount: 20, bowlSize: 0.8, beamAngle: 0.62, beamGlow: 1, moteRate: 12 },
      speed: 1.4,
      particleSize: 0.9,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
