import { clamp01, defineEffect, ease, fade, fall, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/types.ts';
import { burst, disc, glow as glowShape, ring } from '../../shapes/basic.ts';
import { tonearm, vinylDisc } from '../../shapes/needle-skip.ts';

type Knob =
  | 'discRadius'
  | 'grooveCount'
  | 'maxRadius'
  | 'ringCount'
  | 'ringSpeed'
  | 'ringWidth'
  | 'sparks'
  | 'sparkSpeed'
  | 'skipDistance'
  | 'dust'
  | 'chips';

/** Loop period in seconds; the record turns one full revolution per period. */
const PERIOD = 2;
/** Seconds after the start of a period when the stylus leaves the groove. */
const SKIP = 0.07;
/** Contact point on the record, as an angle and a fraction of the disc radius. */
const CONTACT_ANGLE = 0.62;
const CONTACT_FRAC = 0.55;
/** Tonearm pivot, just outside the record's rim. */
const PIVOT: readonly [number, number] = [1.86, 1.56];

/** Ring colours in draw order: c0 is the bright edge, c1 the cool side of the band. */
const RING_COLORS: readonly [Role, Role][] = [
  ['core', 'primary'],
  ['accent', 'primary'],
  ['primary', 'secondary'],
  ['secondary', 'core'],
];

/**
 * Shared builder for the normal and reduced-motion versions. The calm version keeps the spinning record, the
 * stylus bounce, one soft ring and the sound, with slower, gentler sparks and fewer particles.
 */
function make(calm: boolean) {
  return function build(fx: Fx<Knob>): void {
    const discRadius = fx.p.discRadius;
    const grooveCount = Math.round(fx.p.grooveCount);
    const maxRadius = calm ? fx.p.maxRadius * 0.85 : fx.p.maxRadius;
    const ringCount = Math.max(1, Math.round(calm ? Math.min(fx.p.ringCount, 1) : fx.p.ringCount));
    const ringSpeed = calm ? fx.p.ringSpeed * 0.85 : fx.p.ringSpeed;
    const ringWidth = fx.p.ringWidth;
    const sparkCount = Math.max(1, Math.round((calm ? fx.p.sparks * 0.55 : fx.p.sparks) * fx.intensity));
    const sparkSpeed = calm ? fx.p.sparkSpeed * 0.65 : fx.p.sparkSpeed;
    const skipDistance = calm ? fx.p.skipDistance * 0.5 : fx.p.skipDistance;
    const dustCount = Math.round((calm ? Math.min(fx.p.dust, 3) : fx.p.dust) * fx.intensity);
    const chipCount = Math.round((calm ? Math.min(fx.p.chips, 3) : fx.p.chips) * fx.intensity);
    const k = Math.sqrt(fx.intensity);

    // Contact point where the skip starts, and the rigid tonearm that reaches it.
    const rC = CONTACT_FRAC * discRadius;
    const c0: [number, number] = [Math.cos(CONTACT_ANGLE) * rC, Math.sin(CONTACT_ANGLE) * rC];
    const armDX = c0[0] - PIVOT[0];
    const armDY = c0[1] - PIVOT[1];
    const armLen = Math.hypot(armDX, armDY);
    const phi0 = Math.atan2(armDY, armDX);
    // The arm shape's quad aspect is fixed; its quad centre sits so the pivot cap and the stylus tip both keep
    // a margin inside the quad (clear of the ink outline and the quad-clip check).
    const aspect = 5;
    const px = -0.94 * aspect + 0.42;
    const x1 = 0.94 * aspect;
    const hh = armLen / (x1 - px);
    const hw = aspect * hh;

    // The stylus bounce: a sharp hop off the groove at SKIP, a damped wobble, then rest until the seam.
    const bumpAt = (u: number): number => {
      const t = u * PERIOD;
      if (t < SKIP) return 0;
      const dt = t - SKIP;
      const rise = 0.09;
      if (dt < rise) return ease.outCubic(dt / rise);
      if (dt > 0.95) return 0;
      const x = dt - rise;
      const env = Math.exp(-4.6 * x) * Math.cos(11.5 * x);
      const cut = clamp01((0.95 - dt) / 0.22);
      return env * cut * cut * (3 - 2 * cut);
    };
    const contact = (u: number): [number, number] => {
      const ang = phi0 + (skipDistance / armLen) * bumpAt(u);
      return [PIVOT[0] + armLen * Math.cos(ang), PIVOT[1] + armLen * Math.sin(ang)];
    };

    // ---- The object: a spinning vinyl record, one revolution per loop, laid flat on the ground ----
    fx.shape(vinylDisc, {
      name: 'record', space: 'ground', size: discRadius * 1.085, rot: (u) => TAU * u,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.08,
      p: { grooves: grooveCount, label: 0.33, scratch: 0.65, sheen: 1 },
      close: { size: (c) => 1 - c },
    });

    // ---- The object: tonearm, its pivot base and the stylus that bounces across the grooves ----
    fx.shape(disc, {
      name: 'tonearm', space: 'ground', pos: [PIVOT[0], PIVOT[1]], size: 0.24,
      color: 'accent', color2: 'secondary', glow: 0.05,
      p: { radius: 0.78, hole: -0.1, bloom: 0.4 },
      close: { size: (c) => 1 - c },
    });
    fx.shape(tonearm, {
      name: 'tonearm', space: 'ground',
      pos: (u): [number, number] => {
        const c = contact(u);
        const rot = Math.atan2(c[1] - PIVOT[1], c[0] - PIVOT[0]);
        return [PIVOT[0] - hh * px * Math.cos(rot), PIVOT[1] - hh * px * Math.sin(rot)];
      },
      rot: (u): number => {
        const c = contact(u);
        return Math.atan2(c[1] - PIVOT[1], c[0] - PIVOT[0]);
      },
      size: [hw, hh], color: 'accent', color2: 'secondary', color3: 'core', glow: 0.06,
      p: { aspect, head: 0.62, tip: 0.1 },
      close: { size: (c) => 1 - c },
    });

    // ---- The pulse: shock rings spreading out across the record from the contact point ----
    const ringQuad = maxRadius * 1.09 * k;
    const ringPhase = (u: number, i: number): number => {
      const sp = ringSpeed;
      const startU = (i * 0.06) / PERIOD;
      const durU = (0.85 + 0.1 * i) / sp / PERIOD;
      const p = (u - startU) / durU;
      return p >= 0 && p <= 1 ? p : -1;
    };
    for (let i = 0; i < ringCount; i++) {
      const pair = RING_COLORS[i % RING_COLORS.length] as [Role, Role];
      fx.shape(ring, {
        name: 'pulse', space: 'ground', at: SKIP, pos: [c0[0], c0[1]], size: ringQuad,
        color: pair[0], color2: pair[1], glow: 0.85,
        alpha: (u) => {
          const p = ringPhase(u, i);
          return p < 0 ? 0 : Math.min(1, p / 0.1) * (1 - p) ** 1.2;
        },
        p: {
          radius: (u) => {
            const p = ringPhase(u, i);
            return p < 0 ? 0.14 : 0.14 + 0.78 * ease.outCubic(p);
          },
          width: (u) => {
            const p = ringPhase(u, i);
            if (p < 0) return 0;
            const w0 = ringWidth / maxRadius;
            return w0 * (2.0 - 1.5 * ease.outCubic(p));
          },
          bloom: 0.9,
        },
        close: { size: (c) => 1 - c, alpha: (c) => 1 - c },
      });
    }

    // ---- The sharp pulse at the contact point: starburst, soft glow and a short light ----
    const flashEnd = 0.2;
    const flashP = (u: number): number => (u * PERIOD) / flashEnd;
    fx.shape(burst, {
      name: 'flash', space: 'ground', at: SKIP, pos: [c0[0], c0[1]],
      size: (u) => {
        const p = flashP(u);
        return p > 1 ? 0 : 0.78 * k * (0.35 + 0.75 * ease.outExpo(Math.min(1, p / 0.45)));
      },
      rot: (u) => u * 1.4,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.95,
      alpha: (u) => {
        const p = flashP(u);
        return p < 0 || p > 1 ? 0 : Math.min(1, p / 0.1) * (1 - p);
      },
      p: { spikes: calm ? 5 : 8, sharp: 2.3, inner: 0.2, jitter: 0.45, radius: 0.9 },
      close: { size: (c) => 1 - c, alpha: (c) => 1 - c },
    });
    const glowEnd = 0.34;
    const glowP = (u: number): number => (u * PERIOD) / glowEnd;
    fx.shape(glowShape, {
      name: 'flash', space: 'ground', at: SKIP, pos: [c0[0], c0[1]],
      size: (u) => {
        const p = glowP(u);
        return p > 1 ? 0 : 1.15 * k * (0.4 + 0.6 * ease.outCubic(Math.min(1, p * 2)));
      },
      color: 'core', color2: 'primary', glow: 1,
      alpha: (u) => {
        const p = glowP(u);
        return p < 0 || p > 1 ? 0 : Math.min(1, p / 0.12) * (1 - p) ** 1.5;
      },
      p: { radius: 0.95, power: 2.1 },
      close: { size: (c) => 1 - c, alpha: (c) => 1 - c },
    });
    const lightEnd = 0.3;
    fx.light({
      name: 'flash', space: 'ground', at: SKIP, pos: [c0[0], c0[1]], color: 'core',
      radius: 2.4 * k * (discRadius / 1.65),
      intensity: (u) => {
        const p = (u * PERIOD) / lightEnd;
        return p < 0 || p > 1 ? 0 : (1 - p) ** 2;
      },
      close: { alpha: (c) => 1 - c },
    });

    // ---- Groove sparks: a 3D fountain from the needle contact, with a planar fallback for 2D views ----
    fx.sprites({
      name: 'sparks', sprite: 'spark', count: sparkCount, at: SKIP, emit: 0.05,
      life: [0.24, 0.5], from: { shape: 'disc', r: 0.06, at: [c0[0], c0[1]] },
      flight: { from3d: { shape: 'sphere', at: [c0[0], 0.05, -c0[1]], r: 0.05 }, tilt: 0.95, dragZ: 2.2 },
      dir: Math.PI / 2, spread: 2.5, speed: [0.42 * sparkSpeed, sparkSpeed],
      drag: 3.5, gravity: 8,
      size: [0.06, 0.11], aspect: [2.2, 4.5], sizeOver: fall(0.3),
      color: ['core', 'accent', 'primary'], glow: 0.95, velocityStretch: { amount: 0.42, max: 3.2 },
      close: { size: (c) => 1 - c },
    });

    // ---- Vinyl flecks kicked out of the groove as ground mesh shards ----
    if (chipCount > 0) {
      const span = 0.28;
      fx.mesh({
        name: 'chips', geometry: 'shards', count: chipCount, at: SKIP, dur: PERIOD,
        pos: [c0[0], c0[1], 0.04],
        size: (u) => (u < span ? 0.075 * (1 - 0.78 * (u / span)) : 0),
        alpha: (u) => (u < span ? 1 - (u / span) ** 2 : 0),
        speed: 2.4, lift: 3.2, gravity: 9, drag: 0.8, spin: 8, variation: 0.55,
        color: 'accent', color2: 'primary', color3: 'core', rim: 0.6, emissive: 0.45,
        fallback: {
          shape: burst,
          spec: {
            size: (u) => (u < span ? 0.13 * (1 - u / span) : 0),
            color: 'accent', color2: 'core', glow: 0.7,
            alpha: (u) => (u < span ? 1 - u / span : 0),
            p: { spikes: 5, sharp: 2, inner: 0.2, jitter: 0.5, radius: 0.9 },
          },
        },
        close: { size: (c) => 1 - c },
      });
    }

    // ---- A few dust puffs curling up off the vinyl ----
    if (dustCount > 0) {
      fx.sprites({
        name: 'dust', sprite: 'puff', count: dustCount, at: SKIP + 0.02, emit: 0.08,
        life: [0.35, 0.58], from: { shape: 'disc', r: 0.08, at: [c0[0], c0[1]] },
        flight: { from3d: { shape: 'sphere', at: [c0[0], 0.06, -c0[1]], r: 0.07 }, tilt: 0.7, dragZ: 1.4 },
        dir: Math.PI / 2, spread: 1.8, speed: [0.45, 1.5],
        drag: 2.2, gravity: -0.25,
        size: [0.09, 0.15], sizeOver: (u) => 0.55 + 1.35 * u,
        alphaOver: fade(0.1, 0.42), alpha: 0.8,
        color: ['accent', 'secondary', 'primary'], glow: 0.12,
        close: { size: (c) => 1 - c },
      });
    }

    // ---- Sound and feel ----
    fx.sound('click', { at: SKIP, pitch: 1.12, volume: 0.8 });
    fx.sound('whoosh', { at: SKIP + 0.02, pitch: calm ? 0.9 : 1.15, volume: calm ? 0.25 : 0.4 });
    if (!calm) fx.feel({ at: SKIP, shake: 0.16, zoom: 0.015 });
  };
}

export default defineEffect({
  id: 'impact.needle-skip-shockwave',
  title: 'Needle skip shockwave',
  category: 'impact',
  use: 'Play on a spinning vinyl record when the stylus skips a groove: a sharp shockwave pulse bursts from the needle contact while the record keeps turning.',
  find: {
    en: ['record needle skip shockwave', 'vinyl record skip', 'stylus jump pulse', 'turntable skip shockwave', 'needle scratch pulse'],
    zh: ['唱片跳针冲击波', '黑胶跳针脉冲', '唱针跳过凹槽', '唱片机冲击波'],
  },
  events: ['hit.light', 'ui.select'],
  timing: 'loop',
  duration: PERIOD,
  release: 0.5,
  extent: 2.6,
  extentMax: 3.0,
  kind: 'rings',
  objects: ['record', 'tonearm'],
  elemental: true,
  params: {
    discRadius: { default: 1.65, min: 1.25, max: 1.95, about: 'Radius of the vinyl record in units.' },
    grooveCount: { default: 26, min: 10, max: 42, about: 'Number of concentric grooves cut into the record.' },
    maxRadius: { default: 1.35, min: 0.7, max: 1.85, about: 'How far the shock rings spread from the needle contact point.' },
    ringCount: { default: 2, min: 1, max: 4, about: 'Number of shock rings pulsing out of the contact point.' },
    ringSpeed: { default: 1, min: 0.7, max: 1.5, about: 'How fast the shock rings spread; higher is quicker and tighter.' },
    ringWidth: { default: 0.11, min: 0.05, max: 0.18, about: 'Thickness of the leading shock ring in units.' },
    sparks: { default: 18, min: 6, max: 36, about: 'How many groove sparks fly off the stylus.' },
    sparkSpeed: { default: 5.8, min: 2.6, max: 8.2, about: 'Top speed of the sparks in units per second; faster sparks fly further.' },
    skipDistance: { default: 0.18, min: 0.06, max: 0.32, about: 'How far the stylus jumps across the grooves in units.' },
    dust: { default: 6, min: 0, max: 14, about: 'Number of dust puffs kicked up by the skip; 0 for none.' },
    chips: { default: 7, min: 0, max: 16, about: 'Number of vinyl flecks thrown from the groove; 0 for none.' },
  },
  variants: {
    heavySkip: {
      about: 'A deep scratch: wide thick rings, a bigger stylus jump and a dense shower of sparks and flecks.',
      colors: ['#ff7a3c', '#7a1f12', '#ffe08a'],
      params: { maxRadius: 1.85, ringCount: 4, ringWidth: 0.18, ringSpeed: 0.85, sparks: 32, sparkSpeed: 7.8, skipDistance: 0.3, dust: 12, chips: 14 },
      shake: 1.4,
    },
    softTick: {
      about: 'A quiet skip for a soft cue: one slender ring, a small stylus nudge and only a few sparks on a smaller record.',
      colors: ['#7fd4ff', '#1d4f8a', '#e8fbff'],
      scale: 0.86,
      params: { maxRadius: 0.95, ringCount: 1, ringWidth: 0.06, sparks: 7, sparkSpeed: 3.4, skipDistance: 0.07, dust: 2, chips: 0 },
    },
    grooveStorm: {
      about: 'A frantic skip: fast layered rings, fine dense grooves and a wide spray of sparks with no dust.',
      colors: ['#c8ff4a', '#145c2c', '#fff7b0'],
      params: { grooveCount: 42, ringCount: 3, ringSpeed: 1.5, sparkSpeed: 8.2, sparks: 28, skipDistance: 0.26 },
      parts: { dust: { off: true } },
    },
  },
  build: make(false),
  reduced: make(true),
});
