import { bump, clamp01, defineEffect, ease, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { casementFrame, linenPanel, morningRays } from '../../shapes/wind-open-window-fresh-breeze.ts';

type Param =
  | 'swellHeight'
  | 'gustPeriod'
  | 'hemWeight'
  | 'windowSize'
  | 'foldCount'
  | 'breezeRibbons'
  | 'petalRate'
  | 'sunlightGlow';

/** 2 s period divides cleanly into whole drawings in both 12 fps (pixel) and 15 fps (toon). */
const PERIOD = 2;
const ATTACK = 0.22;
const RELEASE = 0.52;

/**
 * Standing close curve over release e in 0..1: settles softly and shrinks cleanly to zero well before
 * the release ends (snapped to 0 below 0.26 in flat themes so no microscopic sliver remains).
 */
function makeClose(flat: boolean, finishAt = 0.58): (e: number) => number {
  return (e: number): number => {
    const raw = e < 0.14 ? 1 + 0.04 * ease.out(e / 0.14) : 1.04 * (1 - ease.in(clamp01((e - 0.14) / Math.max(0.2, finishAt - 0.14))));
    if (flat && raw < 0.30) return 0;
    return Math.max(0, raw);
  };
}

/**
 * Open Window Fresh Breeze: a pale pleated linen curtain in an open wooden casement swells outward
 * as a morning breeze pushes through the frame, lifting its hem and sinking back against the sill.
 */
function openWindowBreeze(fx: Fx<Param>, calm: boolean): void {
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const swell = calm ? fx.p.swellHeight * 0.55 : fx.p.swellHeight;
  // Whole number of gust cycles inside the 2 s period so every loop closes seamlessly.
  const gusts = calm ? 1 : Math.max(1, Math.min(3, Math.round(PERIOD / fx.p.gustPeriod)));
  const weight = fx.p.hemWeight;
  const W = fx.p.windowSize;
  const folds = Math.round(fx.p.foldCount);
  const ribStr = fx.p.breezeRibbons;
  const petalRate = fx.p.petalRate;
  const sunStr = fx.p.sunlightGlow;

  const quadW = 1.24 * W * k;
  const quadH = 1.24 * W * k;

  const closeMain = makeClose(flat, 0.58);
  const closeEarly = makeClose(flat, 0.42);
  const closeRibbon = { size: closeEarly, alpha: keys([0, 1], [0.40, 1], [0.43, 0]) };
  const shrinkSprites = { size: keys([0, 1], [0.34, 0]) };
  const growIn = (u: number): number => 0.30 + 0.70 * ease.outBack(u);
  const breathe = pulse(gusts);

  // 1. Open wooden casement window frame, mullions, brass rod and sunlit window sill.
  if (flat) {
    fx.shape(casementFrame, {
      name: 'windowFrame',
      loop: false,
      dur: ATTACK,
      size: [(u) => quadW * growIn(u), (u) => quadH * growIn(u)],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      glow: 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { glow: sunStr * 0.6 },
      close: { size: closeMain },
    });
  }
  fx.shape(casementFrame, {
    name: 'windowFrame',
    at: flat ? ATTACK : 0,
    size: [quadW, quadH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.25,
    p: { glow: Math.max(0.25, sunStr * 0.7) },
    close: { size: closeMain },
  });

  // 2. Slanted morning sunlight beams streaming through the open casement window.
  if (sunStr > 0.01) {
    const beamW = (0.28 + 0.14 * sunStr) * (flat ? 0.82 : 1);
    fx.shape(morningRays, {
      name: 'sunlight',
      at: flat ? ATTACK : 0,
      pos: [0.22 * W, 0.06 * W],
      size: [quadW * 1.08, quadH * 1.04],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      alpha: flat ? 1 : clamp01(0.28 + 0.24 * sunStr),
      glow: flat ? 0 : 0.52,
      p: {
        width: beamW,
        strength: clamp01(0.36 + 0.30 * sunStr),
        gusts,
      },
      close: { size: closeEarly },
    });
    fx.light({
      name: 'sunlight',
      at: flat ? ATTACK : 0,
      pos: [0.12 * W, 0.08 * W],
      color: 'primary',
      radius: 3.4 * W,
      intensity: (u) => (calm ? 0.75 : 1.05) * sunStr * (0.72 + 0.28 * breathe(u)),
      close: { alpha: keys([0, 1], [0.55, 0]) },
    });
  }

  // 3. Billowing pale pleated linen curtain panel swelling outward and lifting its hem off the sill.
  const clothParams = { swell, gusts, weight, folds };
  if (flat) {
    fx.shape(linenPanel, {
      name: 'curtainCloth',
      loop: false,
      dur: ATTACK,
      size: [(u) => quadW * growIn(u), (u) => quadH * growIn(u)],
      color: 'core',
      color2: 'primary',
      color3: 'secondary',
      glow: 0,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { ...clothParams, gusts: 0 },
      close: { size: closeMain },
    });
  }
  fx.shape(linenPanel, {
    name: 'curtainCloth',
    at: flat ? ATTACK : 0,
    size: [quadW, quadH],
    color: 'core',
    color2: 'primary',
    color3: 'secondary',
    glow: flat ? 0 : 0.18,
    p: clothParams,
    close: { size: closeMain },
  });

  // 4. Curling morning-breeze air-stream ribbons sweeping through the open frame and lifting past the hem.
  if (ribStr > 0.01) {
    const addBreezeRibbon = (yBase: number, phaseOff: number, amp: number, wScale: number): void => {
      const startX = -0.60 * W * k;
      const endX = (0.90 + 0.44 * swell) * W * k;
      const ribPath = (s: number, u: number): Vec2 => {
        const cyc = (u * gusts + phaseOff) % 1;
        const x = startX + (endX - startX) * s;
        const liftArch = Math.sin(s * Math.PI) * (0.30 + 0.24 * swell) * W * (0.45 + 0.55 * Math.sin(cyc * Math.PI));
        const curl = Math.sin(s * TAU * 1.2 - cyc * TAU) * amp * W * (calm ? 0.35 : 1);
        const y = yBase * W + liftArch + curl;
        return [x, y];
      };
      const baseW = (flat ? 0.11 : 0.095) * ribStr * wScale * Math.sqrt(W) * (pixel ? 1.15 : 1);
      fx.ribbon({
        name: 'breezeRibbons',
        at: flat ? ATTACK : 0,
        path: ribPath,
        head: (u) => clamp01(((u * gusts + phaseOff) % 1) * 1.25),
        tail: (u) => clamp01(((u * gusts + phaseOff) % 1) * 1.25 - 0.55),
        width: (u) => baseW * (0.35 + 0.65 * bump(0.5)((u * gusts + phaseOff) % 1)),
        taper: (s) => Math.sin(s * Math.PI),
        color: ['accent', 'accent', 'core'],
        alpha: flat ? 1 : 0.84,
        glow: flat ? 0 : 0.62,
        segments: 18,
        close: closeRibbon,
      });
    };

    addBreezeRibbon(-0.34, 0.0, 0.11, 1.0);
    addBreezeRibbon(0.14, 0.45, 0.09, 0.78);
  }

  // 5. Garden blossom petals lifting off the sunlit windowsill and drifting across the room under real gravity.
  if (petalRate >= 1) {
    const petalSz = pixel ? 0.085 : 0.095;
    const petalSizeOver = flat
      ? keys([0, 0.35], [0.18, 1], [0.74, 0.82], [0.88, 0.46], [0.881, 0])
      : keys([0, 0.3], [0.18, 1], [0.72, 0.86], [1, 0]);
    fx.sprites({
      name: 'sillPetals',
      sprite: 'petal',
      at: flat ? ATTACK : 0,
      rate: petalRate * n,
      life: [0.65, 1.0],
      from: { shape: 'line', from: [-0.52 * W, -0.68 * W], to: [0.36 * W, -0.58 * W] },
      dir: 0.42,
      spread: 0.85,
      speed: calm ? [0.65 * W, 1.15 * W] : [1.15 * W * (0.65 + 0.35 * swell), 2.15 * W * (0.65 + 0.35 * swell)],
      drag: 1.8,
      gravity: 1.45,
      size: [petalSz * 0.8, petalSz * 1.35],
      aspect: pixel ? [1.2, 1.6] : [1.5, 2.2],
      rot: pixel ? 0 : [0, TAU],
      spin: calm || pixel ? 0 : [-4.5, 4.5],
      sizeOver: petalSizeOver,
      alphaOver: flat ? fade(0, 0) : fade(0.12, 0.35),
      wobble: { amp: calm ? 0.05 : 0.14, freq: 2.2 },
      color: ['accent', 'accent', 'core'],
      glow: flat ? 0 : 0.62,
      close: shrinkSprites,
    });
  }

  // 6. Sunlit morning dust & pollen motes dancing buoyantly inside the fresh breeze.
  const moteSize = pixel ? 0.055 : 0.065;
  const moteSizeOver = flat
    ? keys([0, 0.38], [0.22, 1], [0.74, 0.8], [0.88, 0.48], [0.881, 0])
    : keys([0, 0.3], [0.2, 1], [0.72, 0.85], [1, 0]);
  fx.sprites({
    name: 'morningMotes',
    sprite: 'mote',
    at: flat ? ATTACK : 0,
    rate: (7 + 5 * sunStr) * n,
    life: [0.5, 1.0],
    from: { shape: 'box', w: 1.35 * W, h: 1.25 * W, at: [0.16 * W, 0] },
    dir: 0.25,
    spread: 1.4,
    speed: calm ? [0.25, 0.55] : [0.55, 1.25 * (0.7 + 0.3 * swell)],
    drag: 2.0,
    gravity: -0.65,
    size: [moteSize * 0.78, moteSize * 1.3],
    sizeOver: moteSizeOver,
    alphaOver: flat ? fade(0, 0) : fade(0.15, 0.38),
    wobble: { amp: calm ? 0.04 : 0.10, freq: 1.8 },
    color: ['core', 'primary', 'accent'],
    glow: flat ? 0 : 0.9,
    close: shrinkSprites,
  });

  // Gentle morning breeze loop audio + subtle sunlit chime.
  fx.sound('whoosh', { loop: true, pitch: 0.84, volume: 0.35 });
  fx.sound('sparkle', { at: 0.12, pitch: 1.22, volume: 0.22 });
}

export default defineEffect({
  id: 'wind.open-window-fresh-breeze',
  title: 'Open Window Fresh Breeze',
  category: 'wind',
  kind: 'strips',
  objects: ['windowFrame', 'curtainCloth'],
  source: 'open-window-fresh-breeze/casement-linen-swell',
  use: 'A pleated linen curtain in an open casement swells outward in a morning breeze and sinks back against the sill. Play it at a window or doorway and stop it when the air calms.',
  find: {
    en: ['open window fresh breeze', 'curtain billow', 'linen curtain', 'casement window', 'morning breeze', 'wind gust', 'sunbeam window', 'drapery swell'],
    zh: ['开窗微风', '窗帘飘动', '亚麻窗纱', '晨风拂面', '窗台花瓣', '微风循环'],
  },
  events: ['ambient.dust', 'buff.speed'],
  timing: 'loop',
  duration: PERIOD,
  attack: ATTACK,
  release: RELEASE,
  extent: 1.82,
  // At windowSize 1.6 and swellHeight 1.75, the frame, billowing ribbons and drifting petals reach about 2.4..2.8 units from center.
  extentMax: 2.9,
  center: [0.22, 0],
  elemental: true,
  params: {
    swellHeight: {
      default: 1,
      min: 0.3,
      max: 1.75,
      about: 'How far the linen panel billows outward and lifts its hem off the windowsill on each gust.',
    },
    gustPeriod: {
      default: 1,
      min: 0.67,
      max: 2,
      about: 'Seconds per breeze swell, snapped to fit cleanly inside the 2 s loop: 2 s slow breath, 1 s steady, 0.67 s brisk gusts.',
    },
    hemWeight: {
      default: 0.8,
      min: 0.15,
      max: 1.6,
      about: 'Weight of the linen hem: low values let the hem lift high and flutter freely, high values keep it anchored close to the sill.',
    },
    windowSize: {
      default: 1.1,
      min: 0.7,
      max: 1.6,
      about: 'Overall size of the open casement window frame, sunlit sill and linen curtain, in units.',
    },
    foldCount: {
      default: 5,
      min: 3,
      max: 9,
      about: 'How many vertical drapery pleats ripple across the billowing linen panel; rounded to a whole number.',
    },
    breezeRibbons: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Width and presence of the curling morning-breeze ribbons sweeping past the curtain hem; 0 for none.',
    },
    petalRate: {
      default: 7,
      min: 0,
      max: 20,
      about: 'Garden blossom petals lifting off the sunlit windowsill and drifting across the room each second; 0 for none.',
    },
    sunlightGlow: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Strength and width of the slanted morning sunlight shafts streaming through the casement; 0 for none.',
    },
  },
  variants: {
    sunlitLinen: {
      about: 'Warm ivory linen glowing in golden morning sunlight with pale apricot petals drifting off an oak sill.',
      colors: ['#e8d2ae', '#8f5d38', '#ffc95c', '#fff9eb'],
      params: { swellHeight: 1.15, sunlightGlow: 1.35, petalRate: 10, hemWeight: 0.65 },
    },
    coastalGale: {
      about: 'A brisk sea-spray breeze whipping sheer lightweight linen high in rapid gusts with bold wind ribbons.',
      colors: ['#4fd8ff', '#1d568a', '#b8f7ff', '#f2feff'],
      params: { swellHeight: 1.6, gustPeriod: 0.67, hemWeight: 0.2, breezeRibbons: 1.65, petalRate: 14 },
      speed: 1.2,
    },
    cherryMorning: {
      about: 'Rosy spring blossom petals streaming abundantly through a gentle sunlit casement.',
      colors: ['#ff8fb8', '#8a3c63', '#ffe0a3', '#fff5f8'],
      params: { petalRate: 18, swellHeight: 1.05, gustPeriod: 2, sunlightGlow: 1.35, foldCount: 6 },
    },
    stillDawn: {
      about: 'A hushed, heavy-hemmed linen curtain breathing slowly at first light with no wind ribbons or petals.',
      params: { swellHeight: 0.5, gustPeriod: 2, hemWeight: 1.5, breezeRibbons: 0, petalRate: 0, sunlightGlow: 0.7 },
      volume: 0.55,
    },
    tallCasement: {
      about: 'A grand tall French casement billowing softly with deep drapery pleats and wide sweeping breeze currents.',
      params: { windowSize: 1.48, foldCount: 8, swellHeight: 1.35, breezeRibbons: 1.35 },
      speed: 0.85,
    },
    doorwaySilk: {
      about: 'Loose sheer pearl-lilac silk billowing freely through a tall doorway opening in a slow breeze, its lightweight hem lifting high with glowing pleats.',
      colors: ['#d9c7f2', '#7b659f', '#ffd6a0', '#fff2fb'],
      params: { windowSize: 1.55, swellHeight: 1.7, hemWeight: 0.15, gustPeriod: 2, foldCount: 4, breezeRibbons: 1.2, petalRate: 0, sunlightGlow: 0.85 },
      speed: 0.95,
    },
    livingRoomDrape: {
      about: 'A warm terracotta living-room curtain billowing softly with no window frame or sunbeams, for a drape hanging over a couch.',
      colors: ['#c9723f', '#5a2e22', '#ffd27a', '#f7dfb8'],
      params: { windowSize: 1.25, swellHeight: 1.35, gustPeriod: 2, hemWeight: 0.5, foldCount: 8, breezeRibbons: 0, petalRate: 0, sunlightGlow: 0 },
      parts: { windowFrame: { off: true }, sunlight: { off: true }, curtainCloth: { offset: [0, -0.12], size: 1.06 } },
      speed: 0.85,
    },
    woolGoldenMotes: {
      about: 'A heavy oatmeal wool curtain breathing in broad slow folds while bright golden motes drift through warm sunbeams and no petals fall.',
      colors: ['#b9a382', '#584533', '#ffb21f', '#e9dcc4'],
      params: { swellHeight: 0.6, gustPeriod: 2, hemWeight: 1.55, foldCount: 4, breezeRibbons: 0.5, petalRate: 0, sunlightGlow: 1.5 },
      parts: {
        sillPetals: { off: true },
        curtainCloth: { saturation: 0.85, brightness: 0.95 },
        morningMotes: { colors: ['#ffe27a', '#ffc400', '#fff6c2'], size: 1.4, density: 1.9, glow: 1.2 },
      },
      speed: 0.85,
    },
  },
  build(fx) {
    openWindowBreeze(fx, false);
  },
  reduced(fx) {
    openWindowBreeze(fx, true);
  },
});
