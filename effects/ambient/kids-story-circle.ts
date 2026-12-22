import { clamp01, defineEffect, ease, fade, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  storyCircleChild,
  storyCircleFlame,
  storyCirclePool,
  storyCircleTeller,
} from '../../shapes/kids-story-circle.ts';

type Params =
  | 'kids'
  | 'seatRadius'
  | 'dash'
  | 'stature'
  | 'lampGlow'
  | 'lanternSize'
  | 'storySway'
  | 'gesture'
  | 'motes'
  | 'sparks';

/** Whole effect length in seconds. */
const DUR = 5.6;
/** Angular half-spread of the seated children around the front of the storyteller, radians. */
const ARC = 1.68;
/** The ground line inside the upright figure shapes, in uv units. */
const FOOT = 0.86;
/** Horizontal position of the brass lantern beside the storyteller. */
const LAMP_X = 0.62;
/** Story-beat centres and half-widths in seconds: the teller sweeps an arm and the children lean in. */
const BEAT_1 = 2.85;
const BEAT_2 = 3.72;
/** Seconds between the first and the last child starting to run. */
const STAGGER = 0.52;

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** Snap near-zero scales to exactly zero so nothing lingers as a dot on the first or last frame. */
const cutK = (k: number): number => (k < 0.06 ? 0 : k);

/** Smooth raised-cosine bump: 1 at c, 0 outside [c - w, c + w]. */
function swell(t: number, c: number, w: number): number {
  const d = (t - c) / w;
  if (d <= -1 || d >= 1) return 0;
  return 0.5 + 0.5 * Math.cos(Math.PI * d);
}

/** Story-beat 0..1: two telling swells during the seated part of the tale. */
function beatAt(t: number): number {
  return clamp01(swell(t, BEAT_1, 0.80) + 0.68 * swell(t, BEAT_2, 0.48));
}

/** Envelope that grows in over `grow` seconds and closes over `close` seconds, finishing just before the end. */
function endK(t: number, grow: number, close: number): number {
  return ease.smooth(clamp01(t / grow)) * (1 - ease.smooth(clamp01((t - (DUR - 0.06 - close)) / close)));
}

interface Pose {
  x: number;
  y: number;
  z: number;
  sit: number;
  stride: number;
  lean: number;
  clap: number;
  sway: number;
  sizeK: number;
}

function build(fx: Fx<Params>, calm: boolean): void {
  const { kids, seatRadius, dash, stature, lampGlow, lanternSize, storySway, gesture, motes, sparks } = fx.p;
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;
  const count = clamp(Math.round(kids), 4, 9);
  const seatR = seatRadius;
  const poolQ = seatR + 0.14;
  const ringFrac = seatR / poolQ;
  const clapScale = clamp01(storySway * 0.9);

  // 1. Stitched ground mat and warm pool of lamplight around the teller.
  fx.shape(storyCirclePool, {
    name: 'storyPool',
    space: 'ground',
    dur: DUR,
    size: poolQ,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.15,
    alpha: u => {
      const t = u * DUR;
      const a = ease.smooth(clamp01(t / 0.25)) * (1 - ease.smooth(clamp01((t - 5.02) / 0.34)));
      return a < 0.08 ? 0 : a;
    },
    p: {
      warm: u => lerp(0.55, lampGlow, ease.smooth(clamp01((u * DUR) / 0.5))),
      ring: ringFrac,
      pulse: u => beatAt(u * DUR),
      line: chunk,
    },
  });

  // 2. Seated storyteller in a wide hat, sweeping a hand with the tale.
  const T_H = 0.78;
  const T_W = 0.56;
  const tellerK = (t: number): number => cutK(endK(t, 0.07, 0.32));
  fx.shape(storyCircleTeller, {
    name: 'storyteller',
    dur: DUR,
    facing: 'upright',
    pos: u => {
      const k = tellerK(u * DUR);
      return [0, FOOT * T_H * k, 0];
    },
    size: [u => T_W * tellerK(u * DUR), u => T_H * tellerK(u * DUR)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.08,
    p: {
      gesture: u => {
        const t = u * DUR;
        return clamp01(
          gesture * (0.16 + 0.26 * swell(t, 1.15, 0.55) + 0.86 * swell(t, BEAT_1, 0.80) + 0.62 * swell(t, BEAT_2, 0.48)),
        );
      },
      lean: u => {
        const t = u * DUR;
        return clamp((0.22 * Math.sin(t * 1.9 + 0.4)) * (0.5 + 0.5 * gesture), -1, 1);
      },
      nod: u => {
        const t = u * DUR;
        const raw = 0.30 * Math.sin(t * 2.4 + 0.6) + 0.52 * swell(t, BEAT_1, 0.45) - 0.34 * swell(t, BEAT_2, 0.35);
        return clamp(raw * (0.6 + 0.4 * gesture), -1, 1);
      },
      breath: u => Math.sin(u * DUR * 2.2 + 0.3) * 0.8,
    },
  });

  // 3. Brass oil lantern on the ground beside the teller, its flame and its warm light.
  const lampK = (t: number): number => cutK(endK(t, 0.07, 0.32));
  const lampSc = (t: number): number => 1.15 * lanternSize * lampK(t);
  const flickAt = (t: number): number => 0.5 + 0.5 * Math.sin(t * 9.0 + 0.7);

  fx.mesh({
    name: 'lantern',
    geometry: {
      kind: 'lathe',
      segments: 12,
      profile: [
        [0.143, 0.000],
        [0.189, 0.026],
        [0.182, 0.081],
        [0.224, 0.146],
        [0.242, 0.218],
        [0.195, 0.294],
        [0.125, 0.346],
        [0.091, 0.387],
        [0.135, 0.413],
        [0.114, 0.458],
        [0.081, 0.491],
        [0.073, 0.520],
      ],
    },
    pos: [LAMP_X, 0, 0],
    size: u => lampSc(u * DUR),
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    emissive: 0.35,
    rim: 0.6,
    variation: 0,
    fallback: 'none',
  });

  const flameH = 0.155;
  const flameW = 0.100;
  fx.shape(storyCircleFlame, {
    name: 'lantern',
    dur: DUR,
    facing: 'upright',
    pos: u => {
      const t = u * DUR;
      const sc = lampSc(t);
      const sz = flameH * sc * (1 + 0.14 * flickAt(t));
      return [LAMP_X, 0.515 * sc + FOOT * sz, 0];
    },
    size: [
      u => {
        const t = u * DUR;
        return flameW * lampSc(t) * (1 + 0.10 * flickAt(t));
      },
      u => {
        const t = u * DUR;
        return flameH * lampSc(t) * (1 + 0.14 * flickAt(t));
      },
    ],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0.25 : 0.8,
    p: {
      flick: u => flickAt(u * DUR),
      lean: u => 0.35 * Math.sin(u * DUR * 5.3) + 0.18 * Math.sin(u * DUR * 11.1 + 0.5),
    },
  });

  fx.light({
    name: 'lantern',
    dur: DUR,
    pos: [LAMP_X, 0.44 * lanternSize, 0],
    color: 'primary',
    radius: 2.0 + 0.45 * lampGlow,
    intensity: u => {
      const t = u * DUR;
      const k = endK(t, 0.08, 0.38);
      return lampGlow * (1.15 + 0.28 * flickAt(t) + 0.35 * beatAt(t)) * k;
    },
  });

  // 4. Children hurry in from all around, settle in a ring to listen, then scamper off.
  const H0 = 0.54 * stature;
  const runDur = 1.0 * dash;
  const leaveDur = 0.92 * dash;
  let firstLeave = DUR;
  for (let i = 0; i < count; i += 1) {
    const sizeJit = fx.rand.range(0.93, 1.07);
    const phiJit = fx.rand.range(-0.05, 0.05);
    const startPhiJit = fx.rand.range(-0.55, 0.55);
    const startDistJit = fx.rand.range(0.88, 1.10);
    const swayPhase = fx.rand.angle();
    const stridePhase = fx.rand.range(0, Math.PI * 2);
    const clapDelay = fx.rand.range(0.0, 0.08);
    const leaveJit = fx.rand.range(-0.03, 0.03);
    const outPhiJit = fx.rand.range(-0.32, 0.32);
    const outDistJit = fx.rand.range(0.90, 1.10);

    const phi = -ARC + ((i + 0.5) * 2 * ARC) / count + phiJit;
    const seatX = seatR * Math.sin(phi);
    const seatZ = seatR * Math.cos(phi);
    const side = seatX >= 0 ? 1 : -1;
    const startPhi = phi + startPhiJit;
    const startR = seatR * 2.05 * startDistJit;
    const startX = startR * Math.sin(startPhi);
    const startZ = startR * Math.cos(startPhi);
    const outPhi = phi + outPhiJit;
    const outR = seatR * 1.75 * outDistJit + 0.18;
    const outX = outR * Math.sin(outPhi);
    const outZ = outR * Math.cos(outPhi);
    const H = H0 * sizeJit;
    const W = H * 0.72;
    const frac = count > 1 ? i / (count - 1) : 0.5;
    const startT = 0.10 + STAGGER * frac + fx.rand.range(-0.03, 0.03);
    const arriveT = startT + runDur;
    const leaveAt = DUR - leaveDur - 0.08 - 0.16 * frac + leaveJit;
    firstLeave = Math.min(firstLeave, leaveAt);

    const state = (t: number): Pose => {
      const spawn = 1;
      if (t < arriveT) {
        if (t <= startT) {
          const idle = calm ? 0 : Math.sin(t * 2.2 + swayPhase) * 0.5;
          return {
            x: startX, y: 0, z: startZ, sit: 0, stride: 0,
            lean: -side * 0.12, clap: 0, sway: idle * 0.35, sizeK: spawn,
          };
        }
        const v = clamp01((t - startT) / runDur);
        const inward = ease.outCubic(v);
        const r = lerp(startR, seatR, inward);
        const ph = lerp(startPhi, phi, ease.smooth(v));
        const cyc = v * Math.PI * 6.0 + stridePhase;
        const amp = calm ? 0.42 : 1.0;
        const env = Math.sin(Math.PI * clamp01(v / 0.96));
        const stride = Math.sin(cyc) * amp * env;
        const hop = calm ? 0 : Math.abs(Math.sin(cyc)) * 0.035;
        const settle = ease.smooth(clamp01((v - 0.84) / 0.16));
        return {
          x: r * Math.sin(ph), y: hop, z: r * Math.cos(ph),
          sit: settle, stride, lean: -side * (0.16 + 0.42 * (1 - v)), clap: 0, sway: 0, sizeK: spawn,
        };
      }
      if (t < leaveAt) {
        const dt = t - arriveT;
        const land = calm ? 0 : Math.exp(-dt * 7.0) * Math.sin(dt * 15.0);
        const beatL = clamp01(
          swell(t - clapDelay, BEAT_1, 0.72) + 0.65 * swell(t - clapDelay, BEAT_2, 0.46),
        );
        const beatK = calm ? 0 : beatL * clapScale;
        const clap = clamp01(beatK * (0.60 + 0.40 * Math.sin(t * 19.0 + swayPhase * 0.6)));
        const swayAmp = (calm ? 0.35 : 0.85) * storySway;
        const sway = Math.sin(t * 2.6 + swayPhase) * swayAmp * (1 - 0.6 * beatK);
        const lean = -side * clamp(
          0.16 + (calm ? 0.14 : 0.30) * storySway * beatL + 0.10 * storySway * Math.sin(t * 1.7 + swayPhase),
          0, 1,
        );
        return { x: seatX, y: land * 0.018, z: seatZ, sit: 1, stride: 0, lean, clap, sway, sizeK: 1 };
      }
      const w = clamp01((t - leaveAt) / leaveDur);
      const outE = ease.smooth(w);
      const r = lerp(seatR, outR, outE);
      const ph = lerp(phi, outPhi, outE);
      const cyc = w * Math.PI * 6.0 + stridePhase + 1.2;
      const amp = calm ? 0.42 : 1.0;
      const env = ease.smooth(clamp01(w / 0.85)) * (1 - ease.smooth(clamp01((w - 0.86) / 0.14)));
      const stride = Math.sin(cyc) * amp * env;
      const hop = calm ? 0 : Math.abs(Math.sin(cyc)) * 0.03 * env;
      const stand = 1 - ease.smooth(clamp01(w / 0.18));
      const sizeK = cutK(1 - ease.smooth(clamp01((w - 0.86) / 0.14)));
      return {
        x: r * Math.sin(ph), y: hop, z: r * Math.cos(ph),
        sit: stand, stride, lean: -side * 0.26 * (1 - w), clap: 0, sway: 0, sizeK,
      };
    };

    fx.shape(storyCircleChild, {
      name: 'children',
      dur: DUR,
      facing: 'upright',
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: flat ? 0 : 0.05,
      pos: u => {
        const s = state(u * DUR);
        return [s.x, FOOT * H * s.sizeK + s.y, s.z];
      },
      size: [u => W * state(u * DUR).sizeK, u => H * state(u * DUR).sizeK],
      p: {
        sit: u => state(u * DUR).sit,
        stride: u => state(u * DUR).stride,
        lean: u => state(u * DUR).lean,
        clap: u => state(u * DUR).clap,
        sway: u => state(u * DUR).sway,
      },
    });
    fx.sound('step', { at: arriveT, volume: 0.075, pitch: 1.35 - 0.04 * i });
  }

  // 5. Warm dust motes drifting up from the flame in space, with real depth around the lantern.
  const emitDur = DUR - 1.34;
  fx.sprites({
    name: 'lampMotes',
    sprite: 'mote',
    rate: motes * n,
    dur: emitDur,
    life: [0.65, 1.25],
    from: { shape: 'disc', r: 0.13, at: [LAMP_X, 0.50] },
    flight: { from3d: { shape: 'sphere', at: [LAMP_X, 0.50, 0], r: 0.13 }, tilt: 0.45, dragZ: 1.3, flowZ: 0.07 },
    dir: Math.PI / 2,
    spread: 1.15,
    speed: [0.16, 0.50],
    drag: 1.4,
    gravity: -0.32,
    wobble: { amp: 0.07, freq: 2.3 },
    size: [0.05, 0.09],
    sizeOver: keys([0, 0.2], [0.18, 1], [0.74, 0.78], [1, 0]),
    color: ['core', 'accent', 'primary'],
    alphaOver: fade(0.14, 0.48),
    glow: flat ? 0.2 : 0.8,
  });

  // 6. Small sparks flicking off the wick and falling back with real gravity.
  fx.sprites({
    name: 'lampSparks',
    sprite: 'spark',
    rate: sparks * n,
    dur: emitDur,
    life: [0.45, 0.95],
    from: { shape: 'disc', r: 0.10, at: [LAMP_X, 0.52] },
    flight: { from3d: { shape: 'sphere', at: [LAMP_X, 0.52, 0], r: 0.10 }, tilt: 0.5, dragZ: 0.9, flowZ: 0.10 },
    dir: Math.PI / 2,
    spread: 1.45,
    speed: [0.42, 1.15],
    drag: 0.9,
    gravity: 1.9,
    size: [0.038, 0.07],
    aspect: [1.3, 2.1],
    rot: 'velocity',
    sizeOver: keys([0, 0.45], [0.12, 1], [0.74, 0.7], [1, 0]),
    color: ['accent', 'primary', 'secondary'],
    alphaOver: fade(0.10, 0.42),
    glow: flat ? 0.18 : 0.75,
  });

  // Sounds: the wick catches, the children rush in and sit, the tale swells twice, then they scurry off.
  fx.sound('fire', { at: 0.02, volume: 0.32, pitch: 0.95 });
  fx.sound('whoosh', { at: 0.10, volume: 0.16, pitch: 1.2 });
  fx.sound('shimmer', { at: BEAT_1, volume: 0.2, pitch: 1.12 });
  fx.sound('sparkle', { at: BEAT_2, volume: 0.16, pitch: 1.22 });
  fx.sound('whoosh', { at: Math.max(0, firstLeave), volume: 0.15, pitch: 1.05 });
}

export default defineEffect({
  id: 'ambient.kids-story-circle',
  title: 'Kids crowd around storyteller',
  category: 'ambient',
  kind: 'flock',
  objects: ['storyteller', 'lantern'],
  use: 'Play beside a seated storyteller and a lantern as children hurry in from all around, settle in a ring to listen, and scamper off at the end of the tale.',
  find: {
    en: [
      'kids crowd around storyteller',
      'children gather to hear a story',
      'story circle gather',
      'kids run to storyteller',
      'children sit around a lantern',
      'storytelling crowd',
    ],
    zh: ['小孩围坐听故事', '孩子们围住说书人', '儿童围拢听故事', '故事圈', '围着灯笼听故事'],
  },
  events: ['spawn', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 2.75,
  extentMax: 3.6,
  params: {
    kids: { default: 6, min: 4, max: 9, about: 'Number of children who hurry in and sit around the storyteller.' },
    seatRadius: { default: 1.02, min: 0.74, max: 1.34, about: 'Radius of the ring of seated children around the storyteller, in units.' },
    dash: { default: 1, min: 0.68, max: 1.45, about: 'Seconds each child spends running in to their seat and back out again.' },
    stature: { default: 1, min: 0.82, max: 1.26, about: 'Height of each child figure.' },
    lampGlow: { default: 1, min: 0.4, max: 1.8, about: 'Warmth and reach of the lantern flame, light pool and ground glow.' },
    lanternSize: { default: 1, min: 0.66, max: 1.5, about: 'Size of the brass lantern and its flame beside the storyteller.' },
    storySway: { default: 1, min: 0.25, max: 1.8, about: 'How much the seated children sway, lean in and clap with the story.' },
    gesture: { default: 1, min: 0.3, max: 1.8, about: 'How widely the storyteller sweeps a hand and nods while telling.' },
    motes: { default: 12, min: 0, max: 30, about: 'Warm dust motes rising from the lantern per second; 0 for none.' },
    sparks: { default: 8, min: 0, max: 22, about: 'Sparks flicking off the lantern wick per second; 0 for none.' },
  },
  variants: {
    bigCrowd: {
      about: 'Nine children crowd in close around the storyteller in a wider ring.',
      params: { kids: 9, seatRadius: 1.28, stature: 0.92, dash: 1.2 },
    },
    quickGather: {
      about: 'Four children dash in at once and plop down close for a short, lively tale.',
      params: { kids: 4, seatRadius: 0.8, dash: 0.7, storySway: 1.5 },
      speed: 1.1,
    },
    moonlitTale: {
      about: 'A cool moonlit telling under a bigger blue lantern with many drifting motes.',
      colors: ['#8fd2ff', '#22335f', '#ffe6a8', '#f8fdff'],
      params: { lampGlow: 1.35, lanternSize: 1.2, motes: 22, sparks: 12 },
      speed: 0.95,
    },
    hushedTelling: {
      about: 'A hushed telling with no drifting motes or sparks, the crowd leaning in softly.',
      params: { motes: 0, sparks: 0, storySway: 0.6, gesture: 1.4 },
    },
  },
  build: fx => build(fx, false),
  reduced: fx => build(fx, true),
});
