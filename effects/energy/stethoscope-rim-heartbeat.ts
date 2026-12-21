import { defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { chestpiece, pulseRing, rimChase } from '../../shapes/stethoscope-rim-heartbeat.ts';

const DURATION = 2;
const RELEASE = 0.5;
const BEAT_LUB = 0.12;
const BEAT_DUB = 0.36;

type Params =
  | 'bellRadius'
  | 'circles'
  | 'trailSpan'
  | 'rimThickness'
  | 'beatPulse'
  | 'rippleReach'
  | 'tubeReach'
  | 'motes'
  | 'moteDrift';

const wrap01 = (x: number): number => x - Math.floor(x);

/** A gaussian bump on a circle of period 1, so curves built from it close cleanly across a loop boundary. */
const waveAt = (u: number, c: number, w: number): number => {
  const d = u - c - Math.round(u - c);
  return Math.exp(-(d * d) / (w * w));
};

/** One second holds a lub-dub pair; a two second loop holds two heartbeats. */
const beatAt = (p: number): number => 0.95 * waveAt(p, 0.12, 0.06) + 0.62 * waveAt(p, 0.36, 0.05);
const beatU = (u: number): number => beatAt(wrap01(u * 2));

function buildHeart(fx: Fx<Params>, calm: boolean): void {
  const { bellRadius, circles, trailSpan, rimThickness, beatPulse, rippleReach, tubeReach, motes, moteDrift } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const startAngle = fx.rand.angle();
  const glintShift = fx.rand.next() * TAU;
  const turns = Math.max(1, Math.round(circles));
  const spin = calm ? 0 : TAU * turns;
  const pulse = (u: number): number => Math.min(1.6, beatPulse * beatU(u));

  // The stethoscope chestpiece faces the viewer; its light circles the outer rim. Everything else is anchored to it.
  const bellQuad = bellRadius * 1.14;
  // The rim light uses a slightly wider quad so its soft halo and head flare never touch the quad edge.
  const rimQuad = bellRadius * 1.6;
  const rimUvRadius = 0.895 / 1.6;
  const rimUvWidth = 1.14 / 1.6;
  const rimRadius = bellRadius * 0.895;
  const closeShape = { size: (u: number) => Math.max(0, 1 - u * 1.18) ** 2 };
  const closeSoft = { size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2 };
  const closeTube = {
    alpha: (u: number) => Math.max(0, 1 - u * 1.15),
    size: (u: number) => Math.max(0, 1 - u * 1.25) ** 2,
  };

  // 1. Heartbeat pulse waves spreading across the floor around the stethoscope (3D ground plane).
  const rippleSize = bellRadius * rippleReach;
  const rippleStart = (bellRadius * 0.86) / Math.max(0.01, rippleSize);
  const addFloorRipple = (at: number, amp: number, c0: Role, c1: Role): void => {
    fx.shape(pulseRing, {
      name: 'floorRings',
      space: 'ground',
      at,
      dur: 1,
      close: closeSoft,
      size: rippleSize,
      color: c0,
      color2: c1,
      glow: 0.6,
      p: {
        radius: ramp(rippleStart, 0.94, ease.outCubic),
        width: keys([0, 0], [0.07, 0.085 * amp], [0.55, 0.035 * amp], [0.86, 0], [1, 0]),
        glow: 1,
      },
    });
  };
  addFloorRipple(BEAT_LUB, 1, 'accent', 'primary');
  addFloorRipple(BEAT_DUB, 0.7, 'primary', 'accent');

  // 2. Flexible stethoscope tubing swooping off the stem lug of the chestpiece, drawn behind the bell.
  const p0x = 0.76 * bellRadius;
  const p0y = 0.74 * bellRadius;
  const tubePoint = (s: number, u: number): Vec2 => {
    const inv = 1 - s;
    const b0 = inv * inv * inv;
    const b1 = 3 * inv * inv * s;
    const b2 = 3 * inv * s * s;
    const b3 = s * s * s;
    const sway = Math.sin(TAU * u + s * 2.4) * 0.02 * bellRadius * s;
    const x = p0x + bellRadius * tubeReach * (b1 * 0.42 + b2 * 0.78 + b3 * 0.5) + sway;
    const y = p0y + bellRadius * tubeReach * (b1 * 0.28 - b2 * 0.12 - b3 * 1.16) + sway * 0.35;
    return [x, y];
  };
  fx.ribbon({
    name: 'tube',
    at: 0,
    dur: DURATION,
    close: closeTube,
    head: 1,
    tail: 0,
    width: 0.2 * bellRadius,
    taper: (s) => lerp(1, 0.82, s),
    path: tubePoint,
    color: ['secondary', 'secondary', 'primary'],
    alpha: 1,
    glow: 0.3,
    segments: 24,
  });

  // 3. The brushed-metal stethoscope chestpiece: the object the heartbeat light circles around.
  fx.shape(chestpiece, {
    name: 'bell',
    at: 0,
    dur: DURATION,
    close: closeShape,
    size: bellQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: 0.35,
    p: {
      pulse,
      glow: 1,
      seedShift: glintShift,
    },
  });

  // 4. Heartbeat pulse rings and a warm centre bloom travelling across the diaphragm face on every beat.
  const addFaceRing = (at: number, amp: number, c0: Role, c1: Role): void => {
    fx.shape(pulseRing, {
      name: 'facePulse',
      at,
      dur: 1,
      close: closeSoft,
      size: bellRadius * 0.78,
      color: c0,
      color2: c1,
      glow: 0.8,
      p: {
        radius: ramp(0.16, 0.92, ease.outCubic),
        width: keys([0, 0], [0.05, 0.18 * amp], [0.34, 0.055 * amp], [0.52, 0], [1, 0]),
        glow: 1,
      },
    });
  };
  addFaceRing(BEAT_LUB, 1, 'accent', 'core');
  addFaceRing(BEAT_DUB, 0.68, 'accent', 'core');

  const addHeartCore = (at: number, amp: number, c0: Role, c1: Role): void => {
    fx.shape(disc, {
      name: 'facePulse',
      at,
      dur: 1,
      close: closeSoft,
      size: (u) => bellRadius * (0.09 + 0.18 * amp * waveAt(u, 0.13, 0.11)),
      color: c0,
      color2: c1,
      glow: 0.9,
      p: { radius: 0.72, hole: -0.1, bloom: 1 },
    });
  };
  addHeartCore(BEAT_LUB, 1, 'accent', 'core');
  addHeartCore(BEAT_DUB, 0.62, 'accent', 'core');

  // 5. The heartbeat light circling the stethoscope rim: pulsing rim band, comet trail and hot moving head.
  fx.shape(rimChase, {
    name: 'rimLight',
    at: 0,
    dur: DURATION,
    close: closeShape,
    size: rimQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: 1,
    glow: 0.95,
    p: {
      radius: rimUvRadius,
      width: rimThickness * rimUvWidth,
      head: (u) => startAngle + spin * u,
      span: trailSpan,
      pulse,
      glow: 1,
    },
  });

  // 6. Small heartbeat motes lifting off the rim on each beat (3D emission around the rim, buoyant rise).
  const baseMotes = Math.max(1, Math.round(motes * fx.intensity * (calm ? 0.55 : 1)));
  const addMotes = (at: number, ratio: number): void => {
    const n = Math.max(1, Math.round(baseMotes * ratio));
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at,
      dur: 1,
      count: n,
      emit: 0.08,
      life: [0.32, 0.5],
      from: { shape: 'ring', r: rimRadius },
      speed: [0.34 * moteDrift, 1.05 * moteDrift],
      drag: 2.4,
      gravity: -0.85,
      size: [0.065 * k, 0.12 * k],
      sizeOver: (u) => Math.sin(Math.min(1, u * 3.4) * Math.PI * 0.5) * (1 - u * u * 0.6),
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      alphaOver: fade(0.08, 0.34),
      glow: 0.95,
      flight: {
        from3d: { shape: 'sphere', at: [0, 0, 0], r: rimRadius },
        tilt: 0.55,
        dragZ: 1.6,
        flowZ: 0.06,
      },
      close: closeSoft,
    });
  };
  addMotes(BEAT_LUB, 1);
  addMotes(BEAT_DUB, 0.62);

  // 7. Heartbeat thumps and a low steady monitor hum.
  fx.sound('hum', { loop: true, volume: 0.12, pitch: 0.9 });
  for (const cycle of [0, 1]) {
    fx.sound('tick', { at: BEAT_LUB + cycle, pitch: 0.62, volume: 0.24 });
    fx.sound('tick', { at: BEAT_DUB + cycle, pitch: 0.74, volume: 0.15 });
  }
}

export default defineEffect({
  id: 'energy.stethoscope-rim-heartbeat',
  title: 'Stethoscope rim heartbeat',
  category: 'energy',
  use: 'Place on a stethoscope chestpiece or a medical monitor spot for a steady heartbeat of light chasing around its rim, with pulsing ripples and lifting sparks.',
  find: {
    en: [
      'heartbeat light circling stethoscope rim', 'heartbeat rim light', 'circling pulse on stethoscope rim',
      'stethoscope heartbeat pulse', 'pulsing light around a chestpiece rim', 'heart monitor rim glow',
    ],
    zh: ['听诊器边缘环绕心跳光', '听诊器外圈心跳脉冲', '环绕边缘的心跳灯光', '心跳环边光', '胸件外圈脉动光'],
  },
  events: ['buff.regen', 'ui.target', 'charge.gather'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  extent: 1.7,
  // At bellRadius 1.32, rippleReach 2.15, tubeReach 1.35, rimThickness 0.18, beatPulse 1.8, motes 30, moteDrift 1.05.
  extentMax: 2.9,
  kind: 'rim',
  objects: ['bell', 'tube'],
  params: {
    bellRadius: {
      default: 1,
      min: 0.78,
      max: 1.32,
      about: 'Radius of the stethoscope chestpiece in units.',
    },
    circles: {
      default: 1,
      min: 1,
      max: 3,
      about: 'How many times per two-second loop the heartbeat light circles the rim; rounded to a whole number.',
    },
    trailSpan: {
      default: 0.4,
      min: 0.1,
      max: 0.75,
      about: 'How far behind the circling light its trailing glow stretches, as a share of the whole rim.',
    },
    rimThickness: {
      default: 0.13,
      min: 0.06,
      max: 0.2,
      about: 'Thickness of the glowing rim band around the chestpiece, as a share of the chestpiece size.',
    },
    beatPulse: {
      default: 1,
      min: 0.25,
      max: 1.8,
      about: 'How strongly each heartbeat swells the rim light, face pulse and sparks.',
    },
    rippleReach: {
      default: 1.65,
      min: 1.1,
      max: 2.15,
      about: 'How far the heartbeat ripples spread around the chestpiece, as a multiple of its radius.',
    },
    tubeReach: {
      default: 1,
      min: 0.5,
      max: 1.35,
      about: 'How far the flexible stethoscope tube arcs away from the chestpiece lug, as a share of its length.',
    },
    motes: {
      default: 16,
      min: 4,
      max: 30,
      about: 'How many heartbeat sparks lift off the rim on each beat; rounded to a whole number.',
    },
    moteDrift: {
      default: 0.65,
      min: 0.25,
      max: 1.05,
      about: 'How fast the heartbeat sparks drift outward and up from the rim, in units per second.',
    },
  },
  variants: {
    resting: {
      about: 'A calm resting heartbeat: the light drifts slowly round a wide warm rim with long ripples.',
      colors: ['#ff8a5c', '#5c2a2c', '#ffd27a', '#fff6e6'],
      speed: 0.7,
      params: { circles: 1, trailSpan: 0.52, beatPulse: 0.75, rippleReach: 1.9, motes: 8 },
    },
    racing: {
      about: 'A racing heartbeat: the rim light whips round three times a loop with bright dense sparks.',
      speed: 1.35,
      params: { circles: 3, trailSpan: 0.26, beatPulse: 1.6, motes: 26, moteDrift: 0.95 },
    },
    pocket: {
      about: 'A small pocket chestpiece with a thin quick rim light, small ripples and few sparks.',
      scale: 0.8,
      params: { bellRadius: 0.8, rimThickness: 0.06, trailSpan: 0.22, rippleReach: 1.25, motes: 6, tubeReach: 0.7 },
    },
    bareLight: {
      about: 'Only the heartbeat light and its ripples, with the stethoscope chestpiece and tube switched off.',
      colors: ['#7af5ff', '#1f4f66', '#d6fbff', '#ffffff'],
      parts: { bell: { off: true }, tube: { off: true } },
    },
    goldRim: {
      about: 'A warm golden rim light circling a brass chestpiece with generous trailing glow.',
      colors: ['#ffd36b', '#7a4a12', '#fff2c4', '#fffbe8'],
      params: { trailSpan: 0.6, beatPulse: 1.2, rimThickness: 0.14, motes: 18 },
    },
  },
  build(fx) {
    buildHeart(fx, false);
  },
  reduced(fx) {
    buildHeart(fx, true);
  },
});
