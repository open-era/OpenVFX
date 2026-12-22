import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { pitchBloomPetalRing, pitchBloomSepals, pitchBloomStamen } from '../../shapes/nature-pitch-bloom-petals.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'stepCount' | 'openSpeed' | 'sepalTilt' | 'bloomRadius' | 'petalCount' | 'stamenGlow' | 'dewDrops' | 'pollen';

const DUR = 1.55;
const UP = Math.PI / 2;

/**
 * Musical staircase ease: climbs from 0 to 1 in `steps` crisp detents, snapping to each note's angle
 * and holding briefly before the next higher tone lifts the ring further.
 */
function stairEase(u: number, steps: number): number {
  const x = clamp01(u) * steps;
  const i = Math.min(steps - 1, Math.floor(x));
  const f = x - i;
  // Quick crisp lift during the first 58% of each beat, then a poised musical hold for the remaining 42%.
  const lift = ease.outBack(clamp01(f / 0.58));
  return clamp01((i + lift) / steps);
}

/** Shared exit envelope so every petal ring and sepal folds cleanly shut well before DUR. */
function bloomClose(u: number, flat: boolean): number {
  if (u <= 0.7) return 1;
  const s = 1 - ease.in(clamp01((u - 0.7) / 0.19));
  if (flat && s < 0.3) return 0;
  return Math.max(0, s);
}

/** Both normal and reduced-motion versions share one builder so every part and parameter stays aligned. */
function make(fx: Fx<Param>, calm: boolean): void {
  const steps = Math.round(fx.p.stepCount);
  const openSpd = fx.p.openSpeed;
  const tilt = fx.p.sepalTilt;
  const R = fx.p.bloomRadius;
  const petals = Math.round(fx.p.petalCount);
  const sGlow = fx.p.stamenGlow;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Opening span shrinks when openSpeed is high so fast notes unfurl the bloom briskly.
  const openSpan = Math.max(0.28, Math.min(0.62, 0.48 / Math.sqrt(openSpd)));
  const stepGap = openSpan / steps;
  const halfSector = Math.PI / petals;
  const baseSpin = calm ? 0 : 0.18;

  const dewPaint = fx.look.backdrop === 'light' ? 'accent' : (['core', 'accent', 'accent'] as const);
  const pollenPaint = fx.look.backdrop === 'light' ? 'primary' : (['core', 'primary', 'primary'] as const);
  const exitAlpha = (u: number): number => {
    if (flat) return 1;
    if (u < 0.06) return 0.55 + 0.45 * ease.out(u / 0.06);
    if (u <= 0.7) return 1;
    return 1 - ease.in(clamp01((u - 0.7) / 0.19));
  };

  // ---- Expanding harmonic note rings pulsing outward on each ascending pitch step (`stepCount` rings).
  const ringMaxR = R * 1.48;
  for (let i = 0; i < steps; i += 1) {
    const at = 0.05 + i * stepGap * DUR;
    const dur = Math.min(0.58, DUR - at - 0.1);
    const reach = ringMaxR * (0.76 + 0.24 * ((i + 1) / steps));
    const col = i % 2 === 0 ? 'accent' : 'primary';
    if (flat) {
      fx.shape(solidRing, {
        name: 'noteRings', space: 'ground', at, dur, size: reach,
        color: col, color2: 'primary', glow: 0,
        p: {
          radius: ramp(0.28, 0.94, ease.outCubic),
          width: (u) => {
            const w = 0.09 * chunk * (1 - u);
            return w < 0.032 * chunk ? 0 : w;
          },
        },
      });
    } else {
      fx.shape(ring, {
        name: 'noteRings', space: 'ground', at, dur, size: reach * 1.18,
        color: col, color2: 'core', glow: 0.74,
        alpha: keys([0, 0], [0.14, 0.88], [0.58, 0.52], [0.92, 0]),
        p: {
          radius: ramp(0.26 / 1.18, 0.92 / 1.18, ease.outCubic),
          width: ramp(0.095 / 1.18, 0.026 / 1.18, ease.out),
        },
      });
    }
    // Ascending chime tone matching each stepped ring.
    fx.sound('sparkle', {
      at,
      volume: 0.26 + 0.05 * i,
      pitch: 0.88 + i * 0.16,
    });
  }

  // ---- Outer calyx sepals lifting away from the stem on the first low tone and holding at `sepalTilt`.
  const sepalQuad = R * (1.06 + 0.24 * tilt);
  const sepalDur = Math.max(0.14, stepGap * 1.15);
  fx.shape(pitchBloomSepals, {
    name: 'sepals', space: 'ground', dur: DUR,
    size: (u) => {
      const grow = 0.44 + 0.56 * ease.outBack(clamp01(u / sepalDur));
      return sepalQuad * grow * bloomClose(u, flat);
    },
    color: 'secondary', color2: 'primary', color3: 'accent', glow: soft ? 0.14 : 0.02,
    alpha: exitAlpha,
    p: {
      petals,
      open: (u) => {
        const lift = ease.outBack(clamp01(u / sepalDur));
        return (0.28 + 0.72 * lift) * (0.58 + 0.42 * tilt);
      },
      spin: (u) => -baseSpin * (1 - clamp01(u / openSpan)),
    },
  });

  // ---- Outer cupped petal ring unfolding in crisp musical steps as the tone climbs.
  const outerQuad = R * 1.1;
  const outerStart = stepGap * 0.42;
  fx.shape(pitchBloomPetalRing, {
    name: 'outerPetals', space: 'ground', dur: DUR,
    size: (u) => {
      const prog = stairEase(clamp01((u - outerStart) / Math.max(0.12, openSpan - outerStart * 0.3)), steps);
      const grow = 0.36 + 0.64 * prog;
      return outerQuad * grow * bloomClose(u, flat);
    },
    color: 'primary', color2: 'secondary', color3: 'core', glow: soft ? 0.18 : 0.03,
    alpha: exitAlpha,
    p: {
      petals,
      open: (u) => 0.22 + 0.84 * stairEase(clamp01((u - outerStart) / Math.max(0.12, openSpan)), steps),
      spin: (u) => halfSector + baseSpin * 0.8 * (1 - clamp01(u / openSpan)),
      cup: 1.04,
    },
  });

  // ---- Inner note-colour petal crown opening on higher steps, offset half a petal from the outer ring.
  const innerQuad = R * 0.76;
  const innerStart = stepGap * 0.92;
  fx.shape(pitchBloomPetalRing, {
    name: 'innerPetals', space: 'ground', dur: DUR,
    size: (u) => {
      const prog = stairEase(clamp01((u - innerStart) / Math.max(0.12, openSpan * 0.85)), Math.max(2, steps - 1));
      const grow = 0.26 + 0.74 * prog;
      return innerQuad * grow * bloomClose(u, flat);
    },
    color: 'accent', color2: 'core', color3: 'secondary', glow: soft ? 0.26 : 0.04,
    alpha: (u) => {
      if (flat) return 1;
      if (u < innerStart * 0.6) return 0.35;
      return exitAlpha(u);
    },
    p: {
      petals,
      open: (u) => 0.2 + 0.85 * stairEase(clamp01((u - innerStart) / Math.max(0.12, openSpan * 0.9)), Math.max(2, steps - 1)),
      spin: (u) => -baseSpin * 1.2 * (1 - clamp01(u / openSpan)),
      cup: 0.92,
    },
  });

  // ---- Glowing central stamen crown and anther beads answering the peak chord.
  const stamenQuad = R * (0.44 + 0.1 * Math.min(sGlow, 2));
  fx.shape(pitchBloomStamen, {
    name: 'stamen', space: 'ground', dur: DUR,
    size: (u) => {
      const rise = 0.35 + 0.65 * ease.outBack(clamp01((u - stepGap * 0.6) / Math.max(0.14, openSpan * 0.85)));
      return stamenQuad * rise * bloomClose(u, flat);
    },
    color: 'core', color2: 'primary', color3: 'accent', glow: soft ? 0.56 : 0.06,
    alpha: exitAlpha,
    p: {
      petals,
      glowAmt: (u) => sGlow * (0.65 + 0.35 * bump(0.5)(clamp01(u / 0.82))),
      spin: (u) => halfSector * 0.5 + (calm ? 0 : u * 0.45),
    },
  });

  // ---- Chime dew droplets shaken loose off the lifting sepal & petal tips under real positive gravity.
  if (fx.p.dewDrops > 0) {
    fx.sprites({
      name: 'dew', at: 0.09, sprite: 'drop', count: fx.p.dewDrops * n, emit: Math.min(0.62, openSpan * DUR),
      life: [0.34, 0.56], from: { shape: 'ring', r: R * (0.58 + 0.12 * tilt) },
      dir: UP, spread: 2.35, speed: [1.15 * Math.sqrt(R), 2.3 * Math.sqrt(R)], gravity: 6.2, drag: 1.4,
      size: [0.055, 0.095], aspect: pix ? [1, 1.3] : [1.3, 1.9], rot: pix ? 0 : 'velocity',
      sizeOver: pix ? keys([0, 0.6], [0.22, 1], [0.76, 0.78], [1, 0]) : fall(0.45),
      alphaOver: pix ? undefined : fade(0.08, 0.44),
      color: dewPaint, glow: 0.88,
    });
  }

  // ---- Luminous pollen motes drifting gently upward from the glowing anthers under buoyant negative gravity.
  if (fx.p.pollen > 0) {
    fx.sprites({
      name: 'pollen', at: Math.max(0.14, stepGap * DUR * 0.8), sprite: 'mote', count: fx.p.pollen * n,
      emit: Math.min(0.55, openSpan * DUR * 0.9),
      life: [0.42, 0.68], from: { shape: 'disc', r: R * 0.36 },
      dir: UP, spread: 1.35, speed: [0.45 * Math.sqrt(R), 1.05 * Math.sqrt(R)], gravity: -1.25, drag: 1.2,
      size: [0.05, 0.092],
      sizeOver: pix ? keys([0, 0.5], [0.24, 1], [0.76, 0.8], [1, 0]) : bump(0.32),
      alphaOver: pix ? undefined : fade(0.12, 0.42),
      wobble: calm ? undefined : { amp: 0.1, freq: 2.2 },
      color: pollenPaint, glow: 0.96,
    });
  }

  // ---- Warm harmonic light blooming with each note step and fading cleanly before DUR.
  fx.light({
    name: 'light', dur: DUR, pos: [0, 0.12], color: 'primary',
    radius: 2.4 * R + 0.8,
    intensity: (u) => {
      const climb = stairEase(clamp01(u / Math.max(0.2, openSpan)), steps);
      const out = u > 0.74 ? 1 - ease.in(clamp01((u - 0.74) / 0.21)) : 1;
      return (0.28 + 0.78 * climb) * clamp01(0.55 + 0.35 * sGlow) * out;
    },
  });

  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.018, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'nature.pitch-bloom-petals',
  title: 'Pitch Bloom Petals',
  category: 'nature',
  objects: ['sepals', 'outerPetals', 'innerPetals', 'stamen'],
  use: 'A musical blossom unfolds one stepped ring at a time as a tone climbs: calyx sepals lift from the stem, outer and inner petals step open with pitch rings, dew beads fall and glowing anthers release pollen.',
  find: {
    en: ['pitch bloom', 'flower bloom', 'opening petals', 'sepal lift', 'musical flower', 'lotus bloom', 'dew chime', 'stamen glow', 'botanical magic'],
    zh: ['音阶花开', '花瓣绽放', '萼片抬起', '音乐之花', '花蕊微光', '露珠铃音'],
  },
  events: ['spawn', 'ui.ready'],
  timing: 'once',
  duration: DUR,
  extent: 2.05,
  center: [0, 0.08],
  // At bloomRadius 1.75, sepalTilt 1.75 and stepCount 5, note rings, sepals and dew arcs fit comfortably within 3.65 units.
  extentMax: 3.65,
  elemental: true,
  source: 'pitch-bloom-petals/pitch-bloom-first-sepal-lift',
  params: {
    stepCount: { default: 3, min: 2, max: 5, about: 'Number of ascending note steps and harmonic rings as the bloom unfolds; rounded to a whole number.' },
    openSpeed: { default: 1, min: 0.55, max: 1.85, about: 'Tempo at which the sepals lift and each petal ring steps open to its note angle.' },
    sepalTilt: { default: 1, min: 0.45, max: 1.75, about: 'How wide the outer base sepals lift and flare away from the stem as the low tone sounds.' },
    bloomRadius: { default: 1.15, min: 0.65, max: 1.75, about: 'Overall radius of the fully opened pitch bloom head in units.' },
    petalCount: { default: 6, min: 5, max: 9, about: 'Number of sepals and petals arranged radially in each unfolding ring; rounded to a whole number.' },
    stamenGlow: { default: 1, min: 0.35, max: 2, about: 'Brightness and size of the glowing anther crown and light core at the heart of the bloom.' },
    dewDrops: { default: 14, min: 0, max: 32, about: 'Chime dew droplets shaken loose from the lifting sepals and petal tips; 0 for none.' },
    pollen: { default: 16, min: 0, max: 36, about: 'Luminous pollen motes rising softly from the glowing anthers as the chord peaks; 0 for none.' },
  },
  variants: {
    emeraldCalyx: {
      about: 'A spring meadow pitch bloom: lush jade-emerald sepals lifting wide around ivory-gold outer petals and sky-blue inner petals.',
      colors: ['#ffe875', '#2a8f58', '#6be0ff'],
      params: { sepalTilt: 1.45, petalCount: 6, dewDrops: 22, pollen: 20 },
    },
    lotusArpeggio: {
      about: 'A grand five-note lotus arpeggio: wide nine-petal magenta-and-violet blossom climbing five crisp harmonic steps.',
      colors: ['#ff6bc8', '#5c2485', '#7ef7ff'], speed: 0.85,
      params: { stepCount: 5, petalCount: 9, bloomRadius: 1.6, stamenGlow: 1.65 },
    },
    dawnTrumpet: {
      about: 'A brisk sunlit trumpet chime: rapid sunrise-amber bloom with five bold petals, warm coral calyx and bright golden pollen.',
      colors: ['#ffb84d', '#b83c28', '#fff08a'], speed: 1.35,
      params: { openSpeed: 1.7, petalCount: 5, stepCount: 2, dewDrops: 0, pollen: 32 },
    },
    moonBell: {
      about: 'A hushed midnight frost-lily: slow cool indigo-and-silver blossom holding a narrow cupped calyx with falling silver dew and no pollen.',
      colors: ['#a8d8ff', '#2c3d82', '#e0f6ff'], speed: 0.8,
      params: { sepalTilt: 0.55, openSpeed: 0.65, stepCount: 4, dewDrops: 26, pollen: 0 },
    },
    ivyChime: {
      about: 'A creeping ivy-green vine bloom that unfurls a fresh spread of leaf-like petals and one golden chime step at a time, slow enough to see every chime open another ring.',
      colors: ['#7ed957', '#1c5230', '#ffd84d'], speed: 0.72,
      params: { stepCount: 5, openSpeed: 0.6, sepalTilt: 1.75, petalCount: 8, bloomRadius: 1.4, stamenGlow: 1.45, dewDrops: 18, pollen: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
