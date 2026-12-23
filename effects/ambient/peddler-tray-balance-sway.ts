import { bump, clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle } from '../../core/index.ts';
import { peddlerClayCups, peddlerKerchiefRing, peddlerWoodenTray } from '../../shapes/ambient-peddler-tray-balance-sway.ts';

type Params =
  | 'ringThickness'
  | 'bounceDamping'
  | 'trayWidth'
  | 'cupCount'
  | 'stepRate'
  | 'swayAngle'
  | 'dustRate'
  | 'steamMotes';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Two seconds: exact whole number of frames in toon (30 at 15 fps) and pixel (24 at 12 fps).
const PERIOD = 2;
// Opening lift into balance before handing off seamlessly to the standing loop at U = 0.
const OPEN = 0.30;
// Clean closing set-down after stop().
const RELEASE = 0.55;

/** Soft pale flour tint: lightens and softens saturation while keeping any game recolour intact on dark & light. */
function flourPale(p: Particle, lightBg: boolean): void {
  const l = 0.2126 * p.rgb[0] + 0.7152 * p.rgb[1] + 0.0722 * p.rgb[2];
  const target = lightBg ? Math.max(0.24, l * 0.68) : Math.min(0.96, l * 0.46 + 0.48);
  const amt = 0.34 * ease.smooth(clamp01(0.2 + p.u));
  p.rgb[0] = p.rgb[0] + (target - p.rgb[0]) * amt;
  p.rgb[1] = p.rgb[1] + (target - p.rgb[1]) * amt;
  p.rgb[2] = p.rgb[2] + (target - p.rgb[2]) * amt;
}

/** Smooth closing scale over release e in 0..1: shrinks cleanly to zero well before the end. */
function closeScale(e: number): number {
  const x = clamp01(e / 0.78);
  return 1 - ease.inCubic(x);
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const thick = fx.p.ringThickness;
  const damping = fx.p.bounceDamping;
  const trayW = fx.p.trayWidth;
  const cups = Math.round(fx.p.cupCount);
  const steps = Math.round(fx.p.stepRate);
  const sway = calm ? 0 : fx.p.swayAngle;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  // Vertical layout: kerchief cushion hugs the hairline below; tray rests flush on its top; clay cups sit inside its rim.
  const ringHalfH = 0.44;
  const ringHalfW = Math.min(trayW * 0.68, 1.02);
  const ringBaseUvH = Math.min(0.72, Math.max(0.26, 0.46 * thick));
  const trayHalfH = 0.34;
  const trayBottomOff = 0.35 * trayHalfH;
  const trayTopOff = 0.27 * trayHalfH;
  const baseTrayY = -0.18;
  const cupHalfH = 0.52;
  const cupBottomOff = 0.56 * cupHalfH;
  const cupDy = trayTopOff + cupBottomOff - 0.02;
  const baseCupY = baseTrayY + cupDy;
  const baseRingY = baseTrayY - trayBottomOff - ringBaseUvH * ringHalfH + 0.025;
  const trayQuadW = trayW + 0.24;
  // Span of the cups along the tray in isotropic cup-quad coordinates (worldSpan / cupHalfH).
  const cupSpanWorld = Math.max(0.72, (trayW - 0.36) * 1.56);
  const cupSpanIso = cupSpanWorld / cupHalfH;
  const cupQuadW = Math.max(trayQuadW, cupSpanWorld * 0.5 + 0.48);

  // Rhythmic walking footfalls over the 2 s period (0 at U = 0 and U = 1 for seamless hand-off & looping):
  // High bounceDamping means the kerchief ring squashes deeply from below while the tray & cups stay nearly level.
  const stepPhase = (u: number): number => (calm ? 0.16 * (0.5 - 0.5 * Math.cos(u * TAU)) : 0.5 - 0.5 * Math.cos(u * TAU * steps));
  const ringSquash = (u: number): number => stepPhase(u) * (0.30 + 0.70 * damping);
  // Residual tray rise/fall after kerchief ring damping: minimal at high damping, lively at low damping.
  const trayBob = (u: number): number => (calm ? 0.015 : 0.28 * (1 - 0.84 * damping)) * stepPhase(u);
  const trayTilt = (u: number): number => sway * (1 - 0.58 * damping) * Math.sin(u * TAU);
  const trayYAt = (u: number): number => baseTrayY - trayBob(u);
  const ringYAt = (u: number): number => trayYAt(u) - trayBottomOff - ringBaseUvH * (1 - 0.30 * ringSquash(u)) * ringHalfH + 0.025;

  const grow = (u: number): number => 0.12 + 0.88 * ease.outCubic(u);
  const introOpen = (u: number): number => (u < 1 ? grow(u) : 0);
  const closeCut = flat ? 0.34 : 0.14;
  const closeSize = (e: number): number => {
    const s = closeScale(e);
    return s < closeCut ? 0 : s;
  };
  const closeObj = { size: closeSize };
  const shrinkParticle = { size: keys([0, 1], [0.32, 0]) };

  // ---- 1. Opening settle (0 .. OPEN): scales together around the tray line, arriving seamlessly at U = 0 with zero double-draw.
  fx.shape(peddlerKerchiefRing, {
    name: 'kerchiefRing', loop: false, dur: OPEN,
    pos: (u) => [0, baseTrayY + (baseRingY - baseTrayY) * grow(u)],
    size: [ringHalfW, ringHalfH], color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.24 : 0,
    p: { thickness: thick, squash: 0, open: introOpen },
  });
  fx.shape(peddlerWoodenTray, {
    name: 'trayPlatter', loop: false, dur: OPEN, pos: [0, baseTrayY],
    size: [trayQuadW, trayHalfH], color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
    p: { open: introOpen },
  });
  fx.shape(peddlerClayCups, {
    name: 'clayCups', loop: false, dur: OPEN,
    pos: (u) => [0, baseTrayY + (baseCupY - baseTrayY) * grow(u)],
    size: [cupQuadW, cupHalfH], color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.28 : 0.06,
    p: { cups, span: cupSpanIso, open: introOpen },
  });

  // ---- 2. Standing balanced sway (at OPEN, looping seamlessly every PERIOD = 2 s).
  fx.shape(peddlerKerchiefRing, {
    name: 'kerchiefRing', at: OPEN,
    pos: (u) => [0, ringYAt(u)],
    size: [ringHalfW, ringHalfH], color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.24 : 0,
    p: { thickness: thick, squash: ringSquash, open: 1 },
    close: closeObj,
  });
  fx.shape(peddlerWoodenTray, {
    name: 'trayPlatter', at: OPEN,
    pos: (u) => [0, trayYAt(u)],
    rot: trayTilt,
    size: [trayQuadW, trayHalfH], color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.18 : 0,
    p: { open: 1 },
    close: closeObj,
  });
  fx.shape(peddlerClayCups, {
    name: 'clayCups', at: OPEN,
    pos: (u) => {
      const a = trayTilt(u);
      return [-Math.sin(a) * cupDy, trayYAt(u) + Math.cos(a) * cupDy];
    },
    rot: trayTilt,
    size: [cupQuadW, cupHalfH], color: 'primary', color2: 'core', color3: 'secondary', glow: soft ? 0.28 : 0.06,
    p: { cups, span: cupSpanIso, open: 1 },
    close: closeObj,
  });

  // ---- 3. Faint cloud of flour dust settling around the hairline under real downward gravity (max life 1.0 divides PERIOD = 2).
  if (fx.p.dustRate > 0) {
    const dustScale = (soft ? 0.24 : 0.15) / Math.sqrt(fx.look.chunk);
    const dustSizeOver = pix
      ? keys([0, 0.35], [0.22, 0.92], [0.74, 0.95], [1, 0])
      : keys([0, 0.35], [0.25, 0.96], [0.78, 1.25], [1, 0.65]);
    const hairlineR = ringHalfW * 0.92;
    const hairlineCenterY = baseRingY - ringBaseUvH * ringHalfH - hairlineR + 0.06;
    fx.sprites({
      name: 'flourDust', sprite: 'puff', rate: fx.p.dustRate * fx.intensity, life: [0.60, 1.0],
      from: { shape: 'arc', r: hairlineR, a0: Math.PI * 0.22, a1: Math.PI * 0.78, at: [0, hairlineCenterY] },
      dir: DOWN, spread: 1.85, speed: [0.24, 0.58],
      gravity: calm ? 0.55 : 1.20, drag: 1.4,
      size: [dustScale * 0.74, dustScale * 1.24], sizeOver: dustSizeOver,
      rot: [0, TAU], spin: calm ? 0 : [-0.7, 0.7],
      wobble: calm ? undefined : { amp: 0.12, freq: 1.2 },
      color: ['accent', 'primary'],
      alpha: flat ? 0.62 : 0.58,
      alphaOver: pix ? undefined : fade(0.16, 0.38),
      glow: soft ? 0.20 : 0.04,
      each: (p) => flourPale(p, lightBg),
      close: shrinkParticle,
    });
  }

  // ---- 4. Gentle warm morning-lane dust motes lifting softly above the level clay cups (negative buoyant gravity).
  if (fx.p.steamMotes > 0) {
    const moteSize: readonly [number, number] = soft ? [0.072, 0.115] : [0.058, 0.092];
    const moteSizeOver = pix
      ? keys([0, 0.4], [0.2, 1], [0.76, 0.75], [1, 0])
      : bump(0.32);
    fx.sprites({
      name: 'stepMotes', sprite: 'mote', rate: fx.p.steamMotes * fx.intensity, life: [0.62, 1.0],
      from: { shape: 'line', from: [-cupSpanWorld * 0.48, baseCupY + 0.30], to: [cupSpanWorld * 0.48, baseCupY + 0.30] },
      dir: UP, spread: 0.65, speed: [0.22, 0.52],
      gravity: calm ? -0.45 : -0.95, drag: 1.2,
      size: moteSize, sizeOver: moteSizeOver, alphaOver: pix ? undefined : fade(0.12, 0.35),
      wobble: calm ? undefined : { amp: 0.10, freq: 1.5 },
      color: ['core', 'primary', 'accent'], glow: soft ? 0.85 : 0.15, close: shrinkParticle,
    });
  }

  fx.light({
    name: 'clayCups', at: OPEN, pos: [0, baseCupY], color: 'primary',
    intensity: (u) => 0.6 + (calm ? 0.05 : 0.16) * stepPhase(u),
    radius: trayW * 1.8 + 1.0,
    close: { alpha: keys([0, 1], [0.78, 0]) },
  });

  // ---- 5. Closing set-down flour puff (when: 'stop'): finishes cleanly well before RELEASE.
  if (fx.p.dustRate > 0) {
    const dustScale = (soft ? 0.21 : 0.13) / Math.sqrt(fx.look.chunk);
    fx.sprites({
      name: 'flourDust', when: 'stop', sprite: 'puff', count: Math.max(3, Math.round(fx.p.dustRate * 0.45 * k)),
      emit: 0.08, life: [0.18, 0.30],
      from: { shape: 'box', w: ringHalfW * 1.35, h: 0.12, at: [0, baseRingY - 0.10] },
      dir: DOWN, spread: 1.9, speed: [0.35, 0.85], gravity: calm ? 0.5 : 1.05, drag: 1.5,
      size: [dustScale * 0.72, dustScale * 1.18], sizeOver: keys([0, 1], [0.65, 0.8], [1, 0]),
      rot: [0, TAU], alpha: flat ? 0.58 : 0.52, alphaOver: pix ? undefined : fade(0.08, 0.25),
      color: ['accent', 'primary'], glow: soft ? 0.16 : 0.04, each: (p) => flourPale(p, lightBg),
    });
  }

  // Subtle grounded feel on lift and set-down (the core removes shake/zoom in reduced motion).
  fx.feel({ at: 0.06, shake: 0.05, zoom: 0.012 });
  fx.feel({ when: 'stop', at: 0.12, shake: 0.06, zoom: -0.01 });

  fx.sound('whoosh', { volume: 0.35, pitch: 0.95 });
  fx.sound('whoosh', { when: 'stop', volume: 0.32, pitch: 0.78 });
  fx.sound('hit', { when: 'stop', at: 0.16, volume: 0.22, pitch: 0.72 });
}

export default defineEffect({
  id: 'ambient.peddler-tray-balance-sway',
  title: 'Peddler Tray Balance Sway',
  category: 'ambient',
  kind: 'jolt',
  objects: ['kerchiefRing', 'trayPlatter', 'clayCups'],
  source: 'peddler-tray-balance-sway/kerchief-ring-under-clay-cups',
  use: 'A folded cloth kerchief ring rests on a seller’s head beneath a level wooden tray of clay cups, absorbing rhythmic walking steps while pale flour dust settles around the hairline. Place above a character’s head and stop when set down.',
  find: {
    en: ['peddler tray', 'kerchief ring', 'clay cups', 'head balance', 'flour dust', 'street vendor', 'tray sway', 'cloth cushion', 'market seller'],
    zh: ['头顶托盘', '头巾垫圈', '陶杯托盘', '小贩摇晃', '面粉尘', '平衡头垫'],
  },
  events: ['ambient.dust', 'ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [0, 0.05],
  // At trayWidth 2.45 (quad 2.69), ringThickness 1.65 and steamMotes rising above cups, furthest points stay within 3.2 units.
  extentMax: 3.3,
  elemental: true,
  params: {
    ringThickness: { default: 1.0, min: 0.55, max: 1.65, about: 'Thickness and plushness of the folded kerchief cloth ring under the tray.' },
    bounceDamping: { default: 0.72, min: 0.15, max: 0.95, about: 'How much step bounce the cloth ring absorbs: 0.95 holds the clay cups nearly still while the cloth squashes.' },
    trayWidth: { default: 1.75, min: 1.15, max: 2.45, about: 'Half-width of the level wooden peddler tray in units.' },
    cupCount: { default: 5, min: 3, max: 7, about: 'Number of upright hand-thrown clay cups standing along the tray; rounded to a whole number.' },
    stepRate: { default: 2, min: 1, max: 4, about: 'Walking footfall steps per 2 s cycle; rounded to a whole number so the loop stays seamless.' },
    swayAngle: { default: 0.075, min: 0.01, max: 0.22, about: 'Gentle side-to-side walking sway amplitude before kerchief damping, in radians.' },
    dustRate: { default: 10, min: 0, max: 22, about: 'Pale flour dust puffs settling around the hairline per second; 0 for none.' },
    steamMotes: { default: 8, min: 0, max: 18, about: 'Warm morning-lane motes lifting gently above the clay cups per second; 0 for none.' },
  },
  variants: {
    marketMorning: {
      about: 'Warm terracotta cups over a dark walnut tray and bright saffron kerchief ring in dusty morning lane light.',
      colors: ['#d97442', '#523426', '#f5c242'],
      params: { cupCount: 5, ringThickness: 1.15, dustRate: 14, steamMotes: 12 },
    },
    briskWalk: {
      about: 'A hurried stride at four steps per cycle with lively tray bobbing and thicker flour dust around the cloth.',
      params: { stepRate: 4, bounceDamping: 0.25, swayAngle: 0.13, dustRate: 18 },
    },
    porcelainTea: {
      about: 'Seven delicate cobalt-and-ivory tea cups gliding stone-still over a plush crimson silk head ring.',
      colors: ['#6bbcff', '#283c63', '#ff5978'],
      params: { cupCount: 7, trayWidth: 2.2, bounceDamping: 0.92, ringThickness: 1.45, dustRate: 4 },
    },
    bakerTray: {
      about: 'A compact three-cup tray carrying a heavy settling cloud of pale baker flour dust around a thick linen ring.',
      colors: ['#e0a45c', '#5e493a', '#f2e4c9'],
      params: { cupCount: 3, trayWidth: 1.25, ringThickness: 1.5, dustRate: 22, steamMotes: 0 },
    },
    stillRest: {
      about: 'A calm paused vendor holding the tray steady with minimal sway and no rising lane motes.',
      params: { stepRate: 1, bounceDamping: 0.9, swayAngle: 0.01, steamMotes: 0 },
      volume: 0.55,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
