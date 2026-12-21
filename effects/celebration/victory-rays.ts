import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { victoryRays } from '../../shapes/victory-rays.ts';

type Params = 'rays' | 'spinSpeed' | 'hold' | 'radius' | 'rayWidth' | 'starSize' | 'ringSize' | 'sparkles';

// Seconds for the rays to spin up from nothing to full size, and to fade out after holding.
const OPEN = 0.4;
const FADE = 0.52;
// Total clip duration accommodates the longest hold (0.4 + 2.4 + 0.52 = 3.32 s) with room for stepped themes.
const DURATION = 3.4;
// Padding on soft ring quads so their glow fades to zero before the quad edge.
const ROOM = 1.2;

const lum = (c: Rgb): number => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** Shared builder; `calm` is the reduced-motion version: rays open calmly without spinning and sparkles stay gentle. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const R = fx.p.radius * (1 + 0.16 * (k - 1));
  const hold = fx.p.hold;
  const totalDur = OPEN + hold + FADE;
  const rayCount = Math.round(fx.p.rays);
  const rayWidth = fx.p.rayWidth;
  const spinSpeed = calm ? 0 : fx.p.spinSpeed;
  const omega = TAU * spinSpeed;
  const phase = fx.rand.angle();

  // Soft-light themes get volumetric glows and smooth alpha fades; flat themes (toon, pixel) leave by shrinking
  // and narrowing so they never show a grey ghost or a checkerboard.
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  // Keep warm gold on the default sunburst; when recoloured (whole effect or per-part), map directly onto
  // primary, secondary, accent and core so 2-, 3- and 4-colour palettes show every colour on dark and light.
  const mainFor = (part: string): Role => (fx.recoloured(part) ? 'primary' : 'gold');
  const secFor = (part: string): Role => (fx.recoloured(part) ? 'secondary' : 'gold');
  const accFor = (part: string): Role => (fx.recoloured(part) ? 'accent' : 'gold');
  // Over a light background some un-recoloured themes turn `core` into dark ink; keep the default highlight warm gold
  // there, while letting any game recolour use `core` directly.
  const hotFor = (part: string): Role =>
    fx.recoloured(part) || lum(fx.look.rgb.core) > lum(fx.look.rgb.gold) ? 'core' : 'gold';

  // ---- 1. Turning sunburst rays behind the origin: spin up in 0.4 s, hold turning for `hold` s, then fade/retract.
  const rayQuad = R * 1.08;
  const spinDir = spinSpeed < 0 ? -1 : 1;
  const flourish = calm || Math.abs(spinSpeed) < 1e-4 ? 0 : spinDir * (0.45 + 0.65 * Math.abs(spinSpeed));
  const rayAngle = (u: number): number => {
    const t = u * totalDur;
    if (t < OPEN) {
      const rem = 1 - t / OPEN;
      return phase + omega * t - flourish * rem * rem;
    }
    return phase + omega * t;
  };
  const rayReach = (u: number): number => {
    const t = u * totalDur;
    if (t < OPEN) return 0.88 * (0.14 + 0.86 * ease.outCubic(t / OPEN));
    if (t <= OPEN + hold) return 0.88;
    const e = Math.min(1, (t - OPEN - hold) / FADE);
    if (flat) return e >= 0.72 ? 0 : 0.88 * (1 - 0.35 * ease.in(e / 0.72));
    return 0.88 * (1 - 0.12 * ease.in(e));
  };
  const rayBeam = (u: number): number => {
    const t = u * totalDur;
    if (t < OPEN) return rayWidth * (0.42 + 0.58 * ease.out(t / OPEN));
    if (t <= OPEN + hold) return rayWidth;
    const e = Math.min(1, (t - OPEN - hold) / FADE);
    if (flat) return e >= 0.72 ? 0 : rayWidth * (1 - 0.3 * ease.in(e / 0.72));
    return rayWidth * (1 - 0.15 * ease.in(e));
  };
  const raySize = (u: number): number => {
    if (!flat) return rayQuad;
    const t = u * totalDur;
    if (t <= OPEN + hold) return rayQuad;
    const e = Math.min(1, (t - OPEN - hold) / FADE);
    return e >= 0.72 ? 0 : rayQuad * (1 - ease.in(e / 0.72));
  };
  const rayAlpha = (u: number): number => {
    if (flat) return 1;
    const t = u * totalDur;
    const peak = soft ? 0.84 : 0.95;
    if (t < OPEN) return peak * (0.18 + 0.82 * ease.out(Math.min(1, (t / OPEN) * 2.0)));
    if (t <= OPEN + hold) return peak;
    const e = Math.min(1, (t - OPEN - hold) / FADE);
    return peak * (1 - ease.inOut(e));
  };
  // The ray wheel stands upright in space and surges forward in depth as it opens, then sinks back as it fades.
  const rayDepth = (u: number): number => {
    const t = u * totalDur;
    if (t < OPEN) return -0.14 + 0.24 * ease.outCubic(t / OPEN);
    if (t <= OPEN + hold) return 0.10;
    return 0.10 * (1 - ease.in(Math.min(1, (t - OPEN - hold) / FADE)));
  };
  fx.shape(victoryRays, {
    name: 'rays', dur: totalDur, size: raySize, color: mainFor('rays'), color2: secFor('rays'), glow: soft ? 0.5 : 0, alpha: rayAlpha,
    pos: (u) => [0, 0, rayDepth(u)], facing: 'upright',
    p: {
      reach: rayReach, rays: rayCount, width: rayBeam, angle: rayAngle,
      hub: 0.24, alt: 0.18, shimmer: calm ? 0 : 0.6,
    },
  });

  // ---- 2. Soft golden aura behind the centre (glowing themes only).
  if (soft) {
    fx.shape(glow, {
      name: 'glow', dur: totalDur, size: R * 0.88, color: secFor('glow'), color2: accFor('glow'), glow: 0.55,
      pos: [0, 0, -0.45], facing: 'upright',
      alpha: (u) => {
        const t = u * totalDur;
        if (t < OPEN) return 0.36 * ease.out(t / OPEN);
        if (t <= OPEN + hold) return 0.32 + 0.04 * Math.sin(((t - OPEN) / Math.max(hold, 0.1)) * TAU);
        const e = Math.min(1, (t - OPEN - hold) / FADE);
        return 0.36 * (1 - ease.inOut(e));
      },
      p: { radius: 0.94, power: 2.1 },
    });
  }

  // ---- 3. Expanding celebration ring racing out over the opening rays.
  const ringR = fx.p.ringSize * (1 + 0.14 * (k - 1));
  if (flat) {
    fx.shape(solidRing, {
      name: 'ring', at: 0.04, dur: 0.64, size: ringR, color: accFor('ring'), color2: hotFor('ring'), glow: 0,
      pos: [0, 0, 0.32], facing: 'upright',
      p: { radius: ramp(0.14, 0.9, ease.outCubic), width: ramp(0.21, 0, ease.out) },
    });
  } else {
    fx.shape(ring, {
      name: 'ring', at: 0.04, dur: calm ? 0.65 : 0.58, size: ringR * ROOM, color: accFor('ring'), color2: hotFor('ring'), glow: calm ? 0.5 : 0.8,
      pos: [0, 0, 0.32], facing: 'upright',
      alpha: keys([0, 0], [0.14, calm ? 0.55 : 0.82], [0.55, calm ? 0.4 : 0.62], [1, 0]),
      p: { radius: ramp(0.14 / ROOM, 0.86 / ROOM, ease.outCubic), width: ramp(0.14 / ROOM, 0.025 / ROOM, ease.out), bloom: 0.65 },
    });
  }

  // ---- 4. Bright star burst popping at the centre as the rays open, then gleaming through the hold.
  const starR = fx.p.starSize * (1 + 0.18 * (k - 1));
  const starAt = 0.02;
  const starDur = totalDur - starAt;
  const starRot0 = fx.rand.angle();
  const starPopEnd = 0.56;
  const starHold = flat ? 0.86 : 0.7;
  const starSize = (u: number): number => {
    const t = u * starDur;
    if (t < 0.14) return starR * (0.16 + 0.92 * ease.outCubic(t / 0.14));
    if (t < starPopEnd) return starR * (1.08 - (1.08 - starHold) * ease.inOut((t - 0.14) / (starPopEnd - 0.14)));
    if (t <= OPEN + hold - starAt) {
      const pulse = calm ? 0 : 0.04 * Math.sin(((t - starPopEnd) / Math.max(hold, 0.2)) * TAU * 1.5);
      return starR * (starHold + pulse);
    }
    const e = Math.min(1, (t - (OPEN + hold - starAt)) / FADE);
    if (flat) return e >= 0.72 ? 0 : starR * starHold * (1 - ease.in(e / 0.72));
    return starR * (starHold - 0.24 * ease.in(e));
  };
  const starAlpha = (u: number): number => {
    if (flat) return 1;
    const t = u * starDur;
    const peak = soft ? 0.9 : 0.95;
    const holdA = soft ? 0.7 : 0.84;
    if (t < 0.1) return peak * (0.25 + 0.75 * ease.out(t / 0.1));
    if (t < starPopEnd) return peak - (peak - holdA) * ease.inOut((t - 0.1) / (starPopEnd - 0.1));
    if (t <= OPEN + hold - starAt) return holdA;
    const e = Math.min(1, (t - (OPEN + hold - starAt)) / FADE);
    return holdA * (1 - ease.inOut(e));
  };
  const starInnerEnd = flat ? 0.48 : 0.42;
  const starInner = (u: number): number => {
    const t = u * starDur;
    if (t < starPopEnd) return 0.36 + (starInnerEnd - 0.36) * ease.out(t / starPopEnd);
    return starInnerEnd;
  };
  fx.shape(burst, {
    name: 'star', at: starAt, dur: starDur, size: starSize,
    pos: [0, 0, 0.42], facing: 'upright',
    rot: (u) => {
      const t = u * starDur;
      return starRot0 + (calm ? 0 : 0.45 * ease.outCubic(Math.min(1, t / 0.7)) - omega * 0.25 * t);
    },
    color: accFor('star'), color2: hotFor('star'), glow: soft ? 0.72 : 0,
    alpha: starAlpha,
    p: { radius: 0.88, spikes: 8, sharp: 2.0, inner: starInner, jitter: 0.08 },
  });

  // ---- 5. Sparkles twinkling in the rays: an opening pop plus sustained twinkles while the rays hold.
  // Flat themes enlarge small marks by `chunk`, so keep their base size proportionate to avoid blobs.
  const spScale = flat ? 0.88 : 1.0;
  const twinkle = keys([0, 0], [0.15, 1], [0.45, 0.35], [0.72, 0.95], [1, 0]);
  const sparkleCount = fx.p.sparkles * fx.intensity;
  const popSparkles = Math.round(sparkleCount * 0.32);
  const holdSparkles = Math.round(sparkleCount * 0.68);
  const emitSpan = Math.max(0.25, hold - 0.18);

  if (popSparkles >= 1) {
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: 0.05, count: popSparkles, emit: 0.24, life: [0.55, 0.92],
      from: { shape: 'ring', r: R * 0.28 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.3 } },
      speed: calm ? [0.55 * R, 1.15 * R] : [1.05 * R, 2.25 * R],
      drag: 3.0, gravity: -0.6,
      depthOffset: (p) => (p.r[1] - 0.5) * 0.7 * p.u,
      size: [0.18 * spScale, 0.32 * spScale], sizeOver: twinkle, rot: [0, 1.57], spin: calm ? 0 : [-2.0, 2.0],
      color: [hotFor('sparkles'), accFor('sparkles')], glow: 0.9, alphaOver: fade(0.08, 0.3),
    });
  }
  if (holdSparkles >= 1) {
    fx.sprites({
      name: 'sparkles', sprite: 'flare', at: 0.22, count: holdSparkles, emit: emitSpan, life: [0.55, 0.9],
      from: { shape: 'disc', r: R * 0.9 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.55 } },
      speed: [0.12, 0.4], drag: 1.8, gravity: -0.5,
      orbit: calm ? 0 : [omega * 0.35, omega * 0.7],
      depthOffset: (p) => (p.r[1] - 0.5) * 0.6 * (0.25 + 0.75 * p.u),
      size: [0.17 * spScale, 0.3 * spScale], sizeOver: twinkle, rot: [0, 1.57], spin: calm ? 0 : [-1.5, 1.5],
      color: [hotFor('sparkles'), accFor('sparkles')], glow: 0.9, alphaOver: fade(0.08, 0.3),
    });
  }

  // ---- 6. Golden motes drifting softly upward across the turning rays.
  const moteCount = Math.max(0, Math.round(fx.p.sparkles * 0.45 * fx.intensity));
  if (moteCount >= 1) {
    fx.sprites({
      name: 'motes', sprite: 'mote', at: 0.14, count: moteCount, emit: emitSpan, life: [0.55, 0.88],
      from: { shape: 'disc', r: R * 0.74 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: R * 0.5 } },
      dir: Math.PI / 2, spread: 1.4, speed: [0.35, 0.95],
      drag: 1.6, gravity: -0.85, wobble: { amp: 0.07, freq: 1.5 },
      depthOffset: (p) => (p.r[1] - 0.5) * 0.6 * (0.2 + 0.8 * p.u),
      size: [0.065 * spScale, 0.115 * spScale], sizeOver: bump(0.3),
      color: [hotFor('motes'), accFor('motes')], glow: 0.9, alphaOver: fade(0.12, 0.35),
    });
  }

  // ---- 7. Warm golden light, subtle celebratory camera feel, and victorious audio cues.
  fx.light({
    name: 'light', dur: totalDur, color: mainFor('light'), radius: R * 3.4,
    intensity: (u) => {
      const t = u * totalDur;
      if (t < OPEN) return 1.5 * ease.out(t / OPEN);
      if (t <= OPEN + hold) return 1.1;
      const e = Math.min(1, (t - OPEN - hold) / FADE);
      return 1.1 * (1 - ease.inOut(e));
    },
  });

  if (!calm) fx.feel({ zoom: 0.04, shake: 0.08 });

  fx.sound('sparkle', { at: 0, volume: 0.85, pitch: 1.05 });
  fx.sound('rise', { at: 0.04, volume: 0.65, pitch: 1.15 });
  fx.sound('coin', { at: 0.18, volume: 0.45, pitch: 1.25 });
}

export default defineEffect({
  id: 'celebration.victory-rays',
  title: 'Victory burst',
  category: 'celebration',
  kind: 'lightcast',
  objects: [],
  use: 'A triumphant sunburst of turning light rays behind a trophy, character or banner when the player wins or claims a big reward.',
  find: {
    en: ['victory rays', 'victory burst', 'sunburst', 'god rays', 'win screen', 'celebration', 'results screen', 'triumph', 'jackpot'],
    zh: ['胜利光芒', '胜利光束', '放射光芒', '结算特效', '庆祝', '大奖光芒'],
  },
  events: ['victory', 'reward.big'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  // At radius 4 the rays quad reaches 4.32 units; sparkles inside it stay within 4.4.
  extentMax: 4.5,
  params: {
    rays: { default: 12, min: 4, max: 20, about: 'Number of light rays round the wheel; rounded to a whole number.' },
    spinSpeed: { default: 0.12, min: -0.5, max: 0.5, about: 'Turns the rays make per second while holding; negative turns the other way, 0 holds them still.' },
    hold: { default: 2.0, min: 0.6, max: 2.4, about: 'Seconds the rays hold at full size before fading out.' },
    radius: { default: 2.4, min: 1.2, max: 4.0, about: 'Reach of the light rays in units; 2.4 frames a trophy or character nicely.' },
    rayWidth: { default: 0.56, min: 0.24, max: 0.78, about: 'Share of the circle filled by the rays: 0.24 thin beams, 0.78 broad fans.' },
    starSize: { default: 1.25, min: 0.5, max: 2.0, about: 'Size of the bright starburst that pops at the centre, in units.' },
    ringSize: { default: 1.8, min: 0.8, max: 3.2, about: 'Radius of the expanding celebration ring in units.' },
    sparkles: { default: 32, min: 0, max: 60, about: 'How many twinkling sparkles and motes appear in the rays over the celebration (0 for none).' },
  },
  variants: {
    royal: {
      about: 'A grand purple-and-gold fanfare: sixteen broad rays turning slowly, a big starburst and lush sparkles.',
      colors: ['#c76bff', '#5b2dff', '#ffe066', '#fff6ff'],
      params: { rays: 16, rayWidth: 0.62, radius: 3.0, starSize: 1.55, sparkles: 44, spinSpeed: 0.08 },
      volume: 1.2,
    },
    quick: {
      about: 'A snappy stage-clear flash: fewer rays spinning faster, a brief hold and a punchy pop.',
      speed: 1.25,
      params: { rays: 8, spinSpeed: 0.32, hold: 0.8, radius: 1.9, ringSize: 1.5, sparkles: 16 },
    },
    emerald: {
      about: 'A bright emerald-green clear for rank-up or bonus stages, with narrow beams and diamond sparkles.',
      colors: ['#3df296', '#0e8f5c', '#d4ff8a', '#f2fff6'],
      shapes: { flare: 'diamond', mote: 'diamond' },
      params: { rays: 14, rayWidth: 0.32, spinSpeed: -0.18, sparkles: 36 },
    },
    minimal: {
      about: 'Calm, clean turning rays for a busy results screen: no centre starburst, no ring and just a few soft glints.',
      params: { rays: 10, rayWidth: 0.46, spinSpeed: 0.06, sparkles: 8 },
      parts: { star: { off: true }, ring: { off: true } },
      shake: 0,
      zoom: 0,
    },
    jackpot: {
      about: 'An explosive jackpot celebration: wide golden-orange rays, a huge ring and a shower of sparkling stars.',
      colors: ['#ffae1a', '#ff521a', '#fff078', '#fffbe6'],
      params: { rays: 18, rayWidth: 0.66, radius: 3.4, ringSize: 2.8, starSize: 1.75, sparkles: 54, spinSpeed: 0.22 },
      shake: 1.5,
      zoom: 1.5,
      volume: 1.3,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
