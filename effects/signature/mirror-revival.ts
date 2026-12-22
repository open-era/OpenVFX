import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { mirrorFigure, mirrorPool, mirrorRipple, mirrorSeam } from '../../shapes/mirror-revival.ts';

type Params = 'radius' | 'riseTime' | 'figureSize' | 'sheenWidth' | 'shimmer' | 'ringReach' | 'ripples' | 'motes';

const DUR = 1.20;
const UP = Math.PI / 2;

/** Both normal and reduced-motion versions share one builder so they stay in sync. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const riseT = fx.p.riseTime;
  const figH = fx.p.figureSize;
  const reach = fx.p.ringReach;
  const rippleCount = Math.round(fx.p.ripples);
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Subtle per-seed sheen angle variation so repeated revivals feel alive rather than identical.
  const mirrorRot = fx.rand.range(-0.35, 0.35);

  // ---- 1. Floor mirror pool (ground space): opens swiftly, glides a specular sheen, ripples shut after contact.
  const mirrorDur = Math.min(DUR - 0.06, riseT + 0.44);
  const closeAt = riseT / mirrorDur;
  const openAt = Math.min(0.20 / mirrorDur, closeAt * 0.46);
  const mirrorQuad = R * 1.24 * k;
  const poolScale = (u: number): number => {
    if (u < openAt) return 0.14 + 0.86 * ease.outCubic(u / Math.max(openAt, 0.01));
    if (u < closeAt + 0.10) return 1;
    const c = (u - (closeAt + 0.10)) / Math.max(0.01, 0.94 - (closeAt + 0.10));
    if (c >= 1) return 0;
    return 1 - ease.in(c);
  };
  const sheenGlide = (u: number): number => {
    if (calm) return 0.08;
    // Glides across the glass as the reflection rises, then flashes back through the centre on contact.
    if (u < closeAt) return -1.1 + 2.2 * ease.inOut(u / Math.max(closeAt, 0.01));
    const c = Math.min(1, (u - closeAt) / Math.max(0.01, 1 - closeAt));
    return 1.1 - 2.2 * ease.outCubic(c);
  };
  const closeRipple = (u: number): number => {
    if (calm || u < closeAt) return 0;
    return (u - closeAt) / Math.max(0.01, 1 - closeAt);
  };
  fx.shape(mirrorPool, {
    name: 'mirror', space: 'ground', at: 0, dur: mirrorDur, rot: mirrorRot,
    size: (u) => mirrorQuad * poolScale(u),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: flat ? 0 : 0.42,
    p: {
      radius: 0.82, rim: flat ? 0.115 : 0.09, sheenPos: sheenGlide, sheenWidth: fx.p.sheenWidth,
      ripple: closeRipple, bloom: flat ? 0 : 0.62,
    },
  });

  // ---- 2. Pale upside-down reflection standing up inside the mirror and rising to touch the real character's feet.
  // The quad sits below y = 0 with its clip line (uv.y = 0.72) aligned right on the mirror surface at y = 0.
  const figStart = 0.05;
  const figMerge = 0.20;
  const figDur = riseT - figStart + figMerge;
  const touchU = (riseT - figStart) / Math.max(figDur, 0.05);
  const figQuadW = 1.02 * figH * k;
  const figQuadH = 1.06 * figH * k;
  const figCenterY = -0.72 * figQuadH;
  const unfoldCurve = (u: number): number => {
    const t = Math.min(1, u / Math.max(touchU * 0.46, 0.05));
    return ease.outCubic(t);
  };
  const riseCurve = (u: number): number => {
    if (u < touchU * 0.24) return 0;
    if (u < touchU) {
      const t = (u - touchU * 0.24) / Math.max(touchU * 0.76, 0.05);
      return ease.inOut(t);
    }
    // After touching the real character's feet, glide upward through the mirror plane to vanish seamlessly.
    const t = (u - touchU) / Math.max(1 - touchU, 0.05);
    return 1 + 1.15 * ease.in(t);
  };
  const figScale = (u: number): number => {
    if (u < 0.07) return 0.32 + 0.68 * ease.out(u / 0.07);
    if (u < 0.90) return 1;
    return Math.max(0, 1 - (u - 0.90) / 0.10);
  };
  fx.shape(mirrorFigure, {
    name: 'reflection', at: figStart, dur: figDur, pos: [0, figCenterY],
    size: [(u) => figQuadW * figScale(u), (u) => figQuadH * figScale(u)],
    color: 'primary', color2: 'core', color3: 'accent', glow: flat ? 0 : 0.60,
    p: { rise: riseCurve, unfold: unfoldCurve, shimmer: calm ? 0 : fx.p.shimmer, bloom: flat ? 0 : 0.70 },
  });

  // ---- 3. Horizontal surface-contact flash right when the reflection touches the feet.
  const seamQuad = R * 1.28 * k;
  const seamCurve = keys([0, 0.14], [0.16, 1], [0.34, 0.94], [0.90, 0], [1, 0]);
  fx.shape(mirrorSeam, {
    name: 'seam', at: Math.max(0, riseT - 0.02), dur: 0.26, pos: [0, 0.02],
    size: (u) => seamQuad * Math.sqrt(seamCurve(u)),
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0 : 0.76,
    p: {
      reach: (u) => 0.86 * Math.sqrt(seamCurve(u)), thickness: (u) => (flat ? 0.11 : 0.095) * (0.35 + 0.65 * seamCurve(u)),
      bloom: flat ? 0 : 0.82,
    },
  });

  // ---- 4. Bright ring of light flashing outward past the mirror along the floor on contact.
  const ringQuad = R * 1.70 * reach * k;
  const ringDur = 0.34;
  const ringPeakW = pix ? 0.14 : flat ? 0.115 : 0.092;
  const ringW = flat
    ? keys([0, ringPeakW], [0.35, ringPeakW * 0.85], [0.76, 0], [1, 0])
    : ramp(ringPeakW, 0.015, ease.out);
  const ringShrink = keys([0, 1], [0.84, 1], [0.95, 0], [1, 0]);
  fx.shape(mirrorRipple, {
    name: 'ring', space: 'ground', at: riseT, dur: ringDur,
    size: (u) => ringQuad * ringShrink(u),
    color: 'accent', color2: 'core', color3: 'primary', glow: flat ? 0 : 0.80,
    alpha: flat ? 1 : keys([0, 0.95], [0.35, 0.85], [1, 0]),
    p: { radius: ramp(0.15, 0.88, ease.outCubic), width: ringW, bloom: flat ? 0 : 0.82 },
  });

  // ---- 5. Closing floor ripples as the mirror turns back into plain floor.
  for (let i = 0; i < rippleCount; i += 1) {
    const start = riseT + 0.06 + i * 0.065;
    const dur = Math.min(0.28, Math.max(0.15, DUR - 0.07 - start));
    const rQuad = R * (1.42 - i * 0.15) * reach * k;
    const wPeak = (pix ? 0.13 : flat ? 0.098 : 0.070) * (1 - i * 0.12);
    const rW = flat
      ? keys([0, wPeak], [0.35, wPeak * 0.82], [0.72, 0], [1, 0])
      : ramp(wPeak, 0.012, ease.out);
    fx.shape(mirrorRipple, {
      name: 'ripple', space: 'ground', at: start, dur,
      size: (u) => rQuad * ringShrink(u),
      color: i === 0 ? 'primary' : 'accent', color2: 'core', color3: 'secondary', glow: flat ? 0 : 0.60,
      alpha: flat ? 1 : keys([0, 0.78], [0.4, 0.62], [1, 0]),
      p: { radius: ramp(0.22, 0.85, ease.outCubic), width: rW, bloom: flat ? 0 : 0.65 },
    });
  }

  // ---- 6. Rising mirror-glint droplets lifting from the rim and popping off the surface on contact.
  const totalMotes = Math.round(fx.p.motes * (calm ? 0.5 : 1) * fx.intensity);
  const earlyMotes = Math.round(totalMotes * 0.35);
  const burstMotes = totalMotes - earlyMotes;
  const moteSizeOver = pix ? keys([0, 0.75], [0.22, 1], [0.74, 0.85], [0.90, 0], [1, 0]) : bump(0.28);
  if (earlyMotes > 0) {
    fx.sprites({
      name: 'motes', at: 0.07, sprite: 'flare', count: earlyMotes, emit: Math.max(0.1, riseT - 0.20),
      life: [0.28, 0.40], from: { shape: 'ring', r: R * 0.82 }, dir: UP, spread: 0.45,
      speed: calm ? [0.28, 0.6] : [0.5, 1.15], gravity: -1.1, drag: 1.5,
      size: [0.08, 0.125], rot: [0, 1.5], spin: calm ? 0 : [-2, 2],
      sizeOver: moteSizeOver, alphaOver: flat ? undefined : fade(0.12, 0.42),
      color: ['core', 'primary', 'secondary'], glow: flat ? 0 : 0.8,
    });
  }
  if (burstMotes > 0) {
    const burstLifeMax = Math.min(0.38, Math.max(0.22, DUR - 0.10 - riseT));
    fx.sprites({
      name: 'motes', at: riseT, sprite: 'flare', count: burstMotes, emit: 0.04,
      life: [burstLifeMax * 0.62, burstLifeMax], from: { shape: 'ring', r: R * 0.55 }, dir: UP, spread: 1.35,
      speed: calm ? [0.45, 0.95] : [1.05, 2.2], gravity: -1.35, drag: 2.2,
      size: [0.09, 0.145], rot: [0, 1.5], spin: calm ? 0 : [-3, 3],
      sizeOver: moteSizeOver, alphaOver: flat ? undefined : fade(0.08, 0.42),
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.86,
    });
  }

  // ---- 7. Light, signal, feel and sound.
  fx.light({ name: 'light', at: 0, dur: riseT, color: 'primary', intensity: ramp(0.25, 0.85, ease.out), radius: R * 2.4 });
  fx.light({ name: 'light', at: riseT, dur: 0.38, color: 'accent', intensity: keys([0, 1.6], [0.22, 1.1], [1, 0]), radius: R * 3.4 });
  fx.signal('revived', riseT);
  fx.feel({ at: riseT, zoom: 0.04, shake: 0.08 });
  fx.sound('rise', { at: 0.04, volume: 0.55, pitch: 1.12 });
  fx.sound('sparkle', { at: riseT, volume: 0.85, pitch: 1.05 });
}

export default defineEffect({
  id: 'signature.mirror-revival',
  title: 'Mirror revival',
  category: 'signature',
  kind: 'reflect',
  objects: ['mirror', 'reflection'],
  use: 'A fallen character returns through a mirror in the floor: their upside-down reflection stands up, rises to meet their feet and flashes them back to life. Play at the character\'s feet.',
  find: {
    en: ['mirror revival', 'revive', 'respawn', 'mirror floor', 'reflection', 'resurrect', 'second wind', 'come back'],
    zh: ['镜面复活', '复活', '重生', '倒影复活', '镜像', '返生'],
  },
  events: ['respawn'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  center: [0, -0.25],
  // At radius 1.8 and ringReach 1.35, the flash ring quad reaches 1.8 * 1.70 * 1.35 = 4.13 units.
  extentMax: 4.3,
  elemental: true,
  source: 'spawn-and-death/mirror-floor-revival',
  params: {
    radius: { default: 1.25, min: 0.7, max: 1.8, about: 'Radius of the floor mirror ellipse in units; 1.25 frames a character comfortably.' },
    riseTime: { default: 0.60, min: 0.36, max: 0.76, about: 'Seconds until the upside-down reflection rises to meet the feet and trigger the revival flash.' },
    figureSize: { default: 1, min: 0.65, max: 1.35, about: 'Height of the upside-down reflection standing inside the mirror, relative to normal size.' },
    sheenWidth: { default: 0.24, min: 0.08, max: 0.5, about: 'Width of the bright specular sheen band gliding across the mirror floor.' },
    shimmer: { default: 1, min: 0, max: 2.2, about: 'Strength of the liquid mirror shimmer rippling across the reflection; 0 is still glass.' },
    ringReach: { default: 1, min: 0.65, max: 1.35, about: 'How far the contact flash ring expands across the floor relative to the mirror radius.' },
    ripples: { default: 2, min: 0, max: 3, about: 'Number of closing floor ripples as the mirror returns to plain floor; 0 for none.' },
    motes: { default: 12, min: 0, max: 28, about: 'Mirror-light sparkles lifting off the floor during the revival; 0 for none.' },
  },
  variants: {
    celestial: {
      about: 'A radiant golden-ivory revival: wide mirror, tall luminous reflection, broad sheen and rich rising sparkles.',
      colors: ['#ffe08a', '#c97b1c', '#fff6d6'],
      params: { radius: 1.5, figureSize: 1.25, sheenWidth: 0.36, motes: 22 },
    },
    phantom: {
      about: 'A spectral violet-cyan mirror return: eerie shimmering reflection rising slowly through a deep indigo pool.',
      colors: ['#8a6bff', '#261459', '#6ef5ff'], speed: 0.78,
      params: { riseTime: 0.74, shimmer: 2, ripples: 3, motes: 16 },
    },
    crimson: {
      about: 'A dramatic blood-glass revival: fast crimson contact flash, wide shock ring and sharp sheen.',
      colors: ['#ff4560', '#7a0d24', '#ffb8c4'], shake: 1.8,
      params: { riseTime: 0.40, ringReach: 1.3, sheenWidth: 0.14, motes: 18 },
    },
    quick: {
      about: 'A brisk, compact floor-mirror respawn for fast action: smaller mirror, rapid rise and fewer sparkles.',
      speed: 1.25,
      params: { radius: 0.85, riseTime: 0.38, figureSize: 0.8, ripples: 1, motes: 6 },
    },
    still: {
      about: 'A quiet, crystal-still mirror revival with calm glass and no floating sparkles or extra closing ripples.',
      volume: 0.6,
      params: { shimmer: 0, ripples: 0, motes: 0, sheenWidth: 0.32 },
      parts: { motes: { off: true }, ripple: { off: true } },
    },
    rotifer: {
      about: 'A luminous aqua-green microbe revival: a compact shimmering mirror whirls round with a bright quick flash and dense drifting cilia sparkles.',
      colors: ['#58ffd6', '#0b4f63', '#f6ffc8'],
      speed: 1.12, spin: 4.6, glow: 1.5, light: 1.3, intensity: 1.2, scale: 0.9, particleSize: 1.3,
      params: { radius: 0.95, riseTime: 0.46, figureSize: 0.9, sheenWidth: 0.3, shimmer: 2, ringReach: 1.2, ripples: 3, motes: 28 },
      parts: { motes: { size: 1.4 } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
