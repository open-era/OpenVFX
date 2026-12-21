import { clamp01, defineEffect, ease, fall, ramp, type Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { hammerCast, hammerIron } from '../../shapes/hammer-stretch.ts';

type Control = 'reach' | 'swing' | 'lift' | 'thick' | 'head' | 'softness' | 'bits' | 'spread' | 'dust';

// Play layout in seconds: two heavy blows, with the cast shadow stretching across the floor between them.
const DUR = 1.9;
const STRIKE_A = 0.2;
const STRIKE_B = 1.25;
const SPOT_A = -0.98;
const SPOT_B = 0.98;
// Hammer geometry (world units), shared with shapes/hammer-stretch.ts.
const HAMMER_HW = 0.62;
const HAMMER_HH = 1.28;
const FOOT_LOCAL = 0.88; // quad centre to the foot of the handle
const SHAFT = 1.44; // foot of the handle to the centre of the head
const SLAM = 1.42; // swing angle (radians) at which the head meets the floor
const APPROACH = 0.62; // tilt at the first frame

function build(fx: Fx<Control>) {
  const { reach, swing, lift, thick, head, softness, bits, spread, dust } = fx.p as Record<Control, number>;
  const calm = fx.reduced === true;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.range(0, 1);
  const crackAngles = [fx.rand.angle(), fx.rand.angle()];
  const uA = STRIKE_A / DUR;
  const uB = STRIKE_B / DUR;
  const topTilt = Math.max(0.12, SLAM - swing);
  const baseA = SPOT_A + SHAFT * Math.sin(SLAM);
  const baseB = SPOT_B + SHAFT * Math.sin(SLAM);
  const hopScale = lift * (calm ? 0.35 : 1);

  // Hammer swing: down at the first blow, lifted across to the second mark, down at the second blow, then away.
  const rotAt = (u: number): number => {
    if (u <= uA) return APPROACH + (SLAM - APPROACH) * ease.in(u / uA);
    if (u <= 0.25) return SLAM + (topTilt - SLAM) * ease.outCubic((u - uA) / (0.25 - uA));
    if (u <= 0.57) return topTilt;
    if (u <= uB) return topTilt + (SLAM - topTilt) * ease.in((u - 0.57) / (uB - 0.57));
    if (u <= 0.8) {
      const t = (u - uB) / (0.8 - uB);
      return SLAM - 0.16 * Math.sin(Math.PI * t) * (1 - 0.35 * t) * (calm ? 0.4 : 1);
    }
    return SLAM + (0.18 - SLAM) * ease.inOut(clamp01((u - 0.8) / 0.15));
  };
  const baseXAt = (u: number): number => baseA + (baseB - baseA) * ease.inOut(clamp01((u - 0.24) / (0.57 - 0.24)));
  const baseYAt = (u: number): number => {
    let y = 0;
    if (u > 0.24 && u < 0.57) y += hopScale * Math.sin(Math.PI * ((u - 0.24) / (0.57 - 0.24)));
    y += 0.42 * ease.in(clamp01((u - 0.8) / 0.17));
    return y;
  };
  const hammerPos = (u: number): [number, number] => {
    const r = rotAt(u);
    return [baseXAt(u) - FOOT_LOCAL * Math.sin(r), baseYAt(u) + FOOT_LOCAL * Math.cos(r)];
  };
  const hammerAlpha = (u: number): number => clamp01(u / 0.03) * (1 - ease.in(clamp01((u - 0.84) / 0.13)));

  // Cast shadow: compact at the first blow, stretching across the floor toward the second mark,
  // whipped back under the hammer as the second blow lands, then shrinking away.
  const baseLen = 0.3;
  const growStart = uA + 0.035;
  const growEnd = uB - 0.14;
  const snapEnd = uB + 0.08;
  const compact = 0.3 + head * 0.85;
  const lenAt = (u: number): number => {
    if (u <= growStart) return baseLen;
    if (u <= uB) return baseLen + (reach - baseLen) * ease.inOut(clamp01((u - growStart) / (growEnd - growStart)));
    const t = ease.outCubic(clamp01((u - uB) / (snapEnd - uB)));
    return reach * (1 - t) + compact * t;
  };
  const originAt = (u: number): number => {
    const glide = uB - 0.035;
    return SPOT_A + (SPOT_B - SPOT_A) * ease.outCubic(clamp01((u - glide) / (snapEnd - glide)));
  };
  const shadowAlpha = (u: number): number => clamp01(u / 0.05) * (1 - ease.in(clamp01((u - 0.86) / 0.12)));
  const tone = fx.recoloured('shadow') ? 0.6 : 0.34;

  // 1. The cast shadow on the floor, lying flat in 3D and squashed into a low band in 2D,
  //    plus a small contact patch under the foot of the handle that follows the hammer across.
  fx.shape(hammerCast, {
    name: 'shadow', space: 'ground', dur: DUR, pos: [0, 0], size: [2.0, 1.05],
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: shadowAlpha, glow: 0,
    p: { side: 2.0, depth: 1.05, origin: originAt, len: lenAt, thick, head, softness, tone, phase },
  });
  fx.shape(hammerCast, {
    name: 'shadow', space: 'ground', dur: DUR, pos: (u: number): [number, number] => [baseXAt(u) + 0.06, 0], size: [0.66, 0.7],
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: (u: number) => hammerAlpha(u) * 0.9, glow: 0,
    p: {
      side: 0.66, depth: 0.7, origin: -0.26, len: 0.3,
      thick: thick * 1.2, head: 0.12, softness: softness * 0.8, tone, phase: phase + 0.37,
    },
  });

  // 2. The hammer itself, standing on the floor and pivoting on the foot of its handle.
  fx.shape(hammerIron, {
    name: 'hammer', dur: DUR, pos: hammerPos, size: [HAMMER_HW, HAMMER_HH],
    rot: rotAt, color: 'secondary', color2: 'primary', color3: 'accent', alpha: hammerAlpha, glow: 0.05,
    p: { hw: HAMMER_HW, hh: HAMMER_HH, head, thick: thick * 0.94 },
  });

  const marks: readonly { t: number; x: number; crack: number }[] = [
    { t: STRIKE_A, x: SPOT_A, crack: crackAngles[0] ?? 0 },
    { t: STRIKE_B, x: SPOT_B, crack: crackAngles[1] ?? 0 },
  ];
  for (const mark of marks) {
    const heavy = mark.t === STRIKE_B;
    // 3. A low shock ring rolling out over the floor in 3D (a plain flat ring shapes the fallback).
    fx.mesh({
      name: 'shock', at: mark.t, dur: 0.52, geometry: 'ring3', count: 1, pos: [mark.x, 0, 0.02],
      size: (u: number) => (0.22 + 0.66 * ease.outCubic(u)) * k,
      erode: (u: number) => ease.in(clamp01((u - 0.25) / 0.75)),
      color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.32,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground', dur: 0.52, size: (u: number) => (0.24 + 0.7 * ease.outCubic(u)) * k,
          color: 'primary', color2: 'accent', color3: 'secondary', alpha: (u: number) => 1 - u * u,
          p: { radius: 0.72, width: (u: number) => 0.13 * (1 - u) + 0.028, bloom: 0.85 },
        },
      },
    });
    // 4. Cracks splitting the floor from each blow and fading before the next.
    fx.mesh({
      name: 'scar', at: mark.t + 0.015, dur: heavy ? 0.78 : 0.9, geometry: 'cracks', count: 1,
      pos: [mark.x, 0, 0.014], rot: mark.crack,
      size: (u: number) => (0.6 + 0.18 * head / 0.4) * ease.outCubic(clamp01(u / 0.2)),
      erode: (u: number) => ease.in(clamp01((u - 0.4) / 0.6)),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0.12,
      fallback: {
        shape: ring,
        spec: {
          space: 'ground', dur: heavy ? 0.78 : 0.9,
          size: (u: number) => (0.58 + 0.16 * head / 0.4) * ease.outCubic(clamp01(u / 0.2)),
          color: 'secondary', color2: 'accent', color3: 'primary',
          alpha: (u: number) => 1 - ease.in(clamp01((u - 0.4) / 0.6)),
          p: { radius: 0.68, width: (u: number) => 0.16 * (1 - 0.5 * u) + 0.025 },
        },
      },
    });
    // 5. Dust puffs kicked up and out from the blow, in three dimensions.
    fx.sprites({
      name: 'dust', sprite: 'puff', at: mark.t, dur: 0.74, emit: 0.11,
      count: Math.max(1, Math.round(dust * fx.intensity)), life: [0.34, 0.64],
      from: { shape: 'disc', at: [mark.x, 0.1], r: 0.17 },
      flight: { from3d: { shape: 'sphere', at: [mark.x, 0.13, 0], r: 0.16 }, dragZ: 2.6 },
      dir: Math.PI / 2, spread: Math.min(2.4, spread + 0.5), speed: [0.7, 2.1], gravity: 1.15, drag: 2.2,
      size: [0.16, 0.3], sizeOver: ramp(0.62, 1.85, ease.out), alphaOver: fall(0.25, ease.out),
      color: ['accent', 'primary', 'secondary'], glow: 0.16,
    });
    // 6. Hot sparks thrown up and out from each blow, stretched along their flight.
    fx.sprites({
      name: 'sparks', sprite: 'spark', at: mark.t, dur: 0.55, emit: 0.07,
      count: Math.max(1, Math.round(bits * fx.intensity)), life: [0.2, 0.46],
      from: { shape: 'disc', at: [mark.x, 0.14], r: 0.13 },
      flight: { from3d: { shape: 'sphere', at: [mark.x, 0.16, 0], r: 0.12 }, tilt: 0.55, dragZ: 2.4 },
      dir: Math.PI / 2, spread, speed: [2.0, 4.6], gravity: 8.2, drag: 1.7,
      size: [0.042, 0.07], aspect: [1, 1.4], rot: 'velocity', velocityStretch: { amount: 0.38, max: 3 },
      sizeOver: fall(0.35, ease.out), color: ['core', 'accent', 'primary'], glow: 1,
    });
  }

  fx.sound('whoosh', { at: 0.27, pitch: 0.62, volume: 0.26 });
  fx.sound('heavy', { at: STRIKE_A, pitch: 0.8, volume: 0.5 });
  fx.sound('heavy', { at: STRIKE_B, pitch: 0.68, volume: 0.62 });
  fx.feel({ at: STRIKE_A, shake: 0.32, hitstop: 60 });
  fx.feel({ at: STRIKE_B, shake: 0.5, hitstop: 95 });
}

export default defineEffect({
  id: 'shadow.hammer-stretch',
  title: 'Hammer shadow stretching between strikes',
  category: 'shadow',
  use: 'Place on a stone floor where a heavy hammer strikes twice, casting a shadow that stretches across the floor between the two blows.',
  find: {
    en: ['hammer shadow stretching between strikes', 'hammer cast shadow across the floor between hits', 'shadow lengthening between two hammer blows', 'heavy hammer shadow on the ground', 'smith hammer shadow whipping across stone'],
    zh: ['锤子两次挥击间拉长的影子', '锤影在挥击之间延伸', '重锤落地拉长的投影', '锤子敲击地面的长影', '锻造锤影'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: DUR,
  extent: 2.55,
  extentMax: 2.82,
  center: [0.42, 0.95],
  kind: 'shadow',
  objects: ['hammer'],
  params: {
    reach: { default: 1.96, min: 1.0, max: 2.5, about: 'Length the cast shadow stretches to between the two blows, in units.' },
    swing: { default: 1.0, min: 0.5, max: 1.25, about: 'How far the hammer rises toward upright between the blows, in radians.' },
    lift: { default: 0.35, min: 0.1, max: 0.7, about: 'Height the hammer hops while crossing to the second strike, in units.' },
    thick: { default: 0.16, min: 0.09, max: 0.26, about: 'Half-width of the hammer shaft and its shadow, in units.' },
    head: { default: 0.4, min: 0.26, max: 0.54, about: 'Half-width of the hammer head and its shadow across the shaft, in units.' },
    softness: { default: 0.15, min: 0.04, max: 0.3, about: 'Width of the soft ragged penumbra along the shadow.' },
    bits: { default: 26, min: 8, max: 48, about: 'Sparks thrown off by each blow.' },
    spread: { default: 1.35, min: 0.55, max: 2.0, about: 'Fan width of the sparks in radians.' },
    dust: { default: 20, min: 6, max: 32, about: 'Dust puffs kicked up from each strike spot.' },
  },
  variants: {
    sledge: { about: 'A massive iron hammer throws dense sparks and drags a broad, soft shadow across the floor.',
      colors: ['#9fb4d8', '#2f3b57', '#ffe3ae'], speed: 0.88,
      params: { head: 0.52, thick: 0.23, softness: 0.24, reach: 2.2, bits: 36, swing: 0.72, lift: 0.5, dust: 24 } },
    dusk: { about: 'A low amber sun stretches a long, soft shadow slowly across the stone between strikes.',
      colors: ['#f39a52', '#6a3a63', '#ffd98a'], speed: 0.92,
      params: { reach: 2.42, softness: 0.27, swing: 1.16, bits: 12, dust: 10 } },
    flurry: { about: 'A light practice hammer snaps out a short, crisp shadow in a quick double strike.',
      speed: 1.32, params: { reach: 1.45, head: 0.29, thick: 0.11, softness: 0.07, bits: 30, spread: 1.8, swing: 1.2, lift: 0.22, dust: 12 } },
  },
  build,
});
