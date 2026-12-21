import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { stringBlur, stringCrest } from '../../shapes/signature-string-blur-clears.ts';

type Params = 'length' | 'blur' | 'clearTime' | 'thickness' | 'shed' | 'throw' | 'crest' | 'softness';

// The string's pins sit at uv.y = +-SPAN inside the string quad, leaving a margin for the soft halo.
const SPAN = 0.92;
const DURATION = 1.5;
const LAYER_DUR = 1.44;
const T_START = 0.1;
const T_CLOSE = 1.14;
const BURSTS = 7;

/**
 * Shared builder for the normal and calm plays. A taut vertical string trembles as a broad standing-wave blur; a
 * clearing front sweeps from the top pin down to the bottom pin, collapsing the blur into a crisp bright line, while
 * fine motes shake loose from each section as it settles and a glint rides the front.
 */
function buildString(fx: Fx<Params>, calm: boolean): void {
  const { length, blur, clearTime, thickness, shed, throw: throwSpeed, crest, softness } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const halfL = length * 0.5 * k;
  const halfH = halfL / SPAN;
  const blurW = blur * k;
  const thickW = thickness * k;
  const halfW = blurW * 1.6 + thickW * 2.5 + 0.04 * k;
  const pinR = Math.max(0.06 * k, thickW * 2.4 + 0.03 * k);
  const tEnd = T_START + clearTime;
  const closeDur = LAYER_DUR - T_CLOSE;

  const revealAt = (t: number): number => {
    if (t < 0.1) return ease.outCubic(clamp01(t / 0.1));
    if (t > T_CLOSE) return 1 - ease.inOut(clamp01((t - T_CLOSE) / closeDur));
    return 1;
  };
  // uv.y of the clearing front: above it the string is still, below it the blur still vibrates.
  const frontAt = (t: number): number => {
    if (t <= T_START) return SPAN + 2 * softness;
    if (t >= tEnd) return -SPAN - 2 * softness;
    const f = (t - T_START) / clearTime;
    const g = f * f * (3 - 2 * f);
    return SPAN - 2 * SPAN * g;
  };
  // Inverse of the smoothstep front curve: the fraction of clearTime when the front reaches the target height.
  const frontInverse = (target: number): number => {
    let lo = 0;
    let hi = 1;
    for (let step = 0; step < 28; step += 1) {
      const mid = (lo + hi) * 0.5;
      if (mid * mid * (3 - 2 * mid) < target) lo = mid;
      else hi = mid;
    }
    return (lo + hi) * 0.5;
  };

  // 1. The upright string: a broad vibration blur that clears from the top pin downward into a crisp bright line.
  fx.shape(stringBlur, {
    name: 'string',
    at: 0,
    dur: LAYER_DUR,
    pos: [0, 0],
    size: [halfW, halfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    p: {
      span: SPAN,
      blurX: blurW / halfW,
      thickX: thickW / halfW,
      front: (u) => frontAt(u * LAYER_DUR),
      soft: softness,
      reveal: (u) => revealAt(u * LAYER_DUR),
    },
  });

  // 2. A bright horizontal glint rides the clearing front down, matching the local width of the fading blur.
  const crestAt = Math.max(0.02, T_START - 0.04);
  const crestDur = clearTime + 0.18;
  const crestR = crest * k;
  fx.shape(stringCrest, {
    name: 'crest',
    at: crestAt,
    dur: crestDur,
    pos: (u): Vec2 => {
      const t = crestAt + u * crestDur;
      const y = (frontAt(t) * halfL) / SPAN;
      return [0, Math.max(-halfL, Math.min(halfL, y))];
    },
    size: crestR,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.85,
    p: {
      halfW: (u) => {
        const t = crestAt + u * crestDur;
        const along = Math.max(-1, Math.min(1, frontAt(t) / SPAN));
        const envF = Math.sqrt(Math.max(0, 1 - along * along));
        const lensWorld = blurW * envF * 1.35 + thickW * 2 + 0.03 * k;
        return Math.min(0.9, Math.max(0.02, lensWorld / Math.max(crestR, 1e-4)));
      },
      thick: 0.22,
      reveal: (u) => {
        const t = crestAt + u * crestDur;
        const inn = ease.outCubic(clamp01((t - crestAt) / 0.08));
        const out = 1 - ease.inOut(clamp01((t - (crestAt + crestDur - 0.12)) / 0.12));
        return inn * out;
      },
    },
  });

  // 3. Fine motes shake loose from each section of the string as the front passes it, spraying out in 3D around the
  //    cord (flight.from3d gives them depth and an out-of-plane tilt in a floor-view three.js scene).
  const total = Math.round(shed * fx.intensity);
  const weights: number[] = [];
  let sumW = 0;
  for (let i = 0; i < BURSTS; i += 1) {
    const along = 1 - 2 * ((i + 0.5) / BURSTS);
    const wgt = 0.35 + Math.sqrt(Math.max(0, 1 - along * along));
    weights.push(wgt);
    sumW += wgt;
  }
  const sp = throwSpeed * (calm ? 0.65 : 1);
  const flat = fx.look.solid > 0;
  for (let i = 0; i < BURSTS; i += 1) {
    const fpos = (i + 0.5) / BURSTS;
    const along = 1 - 2 * fpos;
    const yI = halfL * along;
    const envI = Math.sqrt(Math.max(0, 1 - along * along));
    const ampI = blurW * envI;
    const tI = T_START + clearTime * frontInverse(fpos);
    const cI = Math.max(2, Math.round(((total * (weights[i] ?? 1)) / sumW) * (flat ? 0.75 : 1)));
    fx.sprites({
      name: 'shed',
      at: tI,
      dur: 0.52,
      sprite: 'mote',
      count: cI,
      emit: 0.12,
      from: { shape: 'box', at: [0, yI], w: ampI * 1.5 + 0.06 * k, h: 0.12 * k },
      life: [0.26, 0.36],
      speed: [0.55 * sp, 1.5 * sp],
      drag: 1.6,
      gravity: 1.5,
      size: [0.055 * k, 0.1 * k],
      sizeOver: fall(0.6),
      alphaOver: fade(0.14, 0.3),
      color: ['core', 'accent', 'primary'],
      glow: 0.85,
      flight: {
        from3d: { shape: 'sphere', at: [0, yI, 0], r: Math.max(0.03 * k, ampI * 0.28) },
        tilt: 0.34,
        dragZ: 1.9,
        flowZ: 0.12,
      },
    });
  }

  // 4. Two small end pins hold the string.
  for (const sign of [1, -1] as const) {
    fx.shape(disc, {
      name: 'anchors',
      at: 0,
      dur: LAYER_DUR,
      pos: [0, sign * halfL],
      size: (u) => pinR * revealAt(u * LAYER_DUR),
      color: 'primary',
      color2: 'core',
      color3: 'secondary',
      glow: 0.45,
      p: { radius: 0.62, hole: -0.1, bloom: 0.3 },
    });
  }

  fx.sound('chime', { volume: 0.28, pitch: 1 });
  fx.sound('sparkle', { at: tEnd, volume: 0.16, pitch: 1.35 });
}

export default defineEffect({
  id: 'signature.string-blur-clears',
  title: 'String blur clears downward',
  category: 'signature',
  use: 'Place on a taut vertical string, thread or wire when its vibration settles from the top anchor down to the bottom.',
  find: {
    en: ['string blur clears downward', 'vibrating string settles top to bottom', 'vertical string blur clears down', 'thread vibration calms'],
    zh: ['弦影自上而下消散', '竖弦振颤向下平息', '琴弦模糊向下消退', '弦线抖动自上而下静止'],
  },
  events: ['ui.ready'],
  timing: 'once',
  duration: DURATION,
  extent: 1.64,
  extentMax: 2.25,
  kind: 'cord',
  objects: [],
  params: {
    length: { default: 2.6, min: 1.8, max: 3.4, about: 'Length of the taut string between its two pins.' },
    blur: { default: 0.34, min: 0.14, max: 0.58, about: 'Half-width of the vibration blur at the middle of the string.' },
    clearTime: { default: 0.72, min: 0.45, max: 0.95, about: 'Seconds the blur takes to clear from the top pin down to the bottom.' },
    thickness: { default: 0.028, min: 0.014, max: 0.05, about: 'Half-thickness of the crisp string line.' },
    shed: { default: 66, min: 28, max: 140, about: 'Motes shaken loose from the string as the blur clears.' },
    throw: { default: 0.8, min: 0.35, max: 1.4, about: 'Speed the loose motes fly away from the string.' },
    crest: { default: 0.3, min: 0.16, max: 0.48, about: 'Half-size of the glint that rides the clearing front.' },
    softness: { default: 0.11, min: 0.04, max: 0.26, about: 'How softly the cleared string blends into the blurred section.' },
  },
  variants: {
    wide: {
      about: 'A broad, heavy blur snaps downward into a thick bright string.',
      params: { blur: 0.56, thickness: 0.048, crest: 0.42, clearTime: 0.62 },
    },
    quick: {
      about: 'A fast snap clears the whole string with a flurry of scattering motes.',
      params: { clearTime: 0.45, shed: 136, throw: 1.38, crest: 0.44, blur: 0.38 },
    },
    hush: {
      about: 'A slim dark-blue thread settles slowly with only a few drifting motes.',
      colors: ['#bfeaff', '#3c5c9e', '#7fd4ff', '#f4fdff'],
      params: { blur: 0.18, thickness: 0.018, shed: 28, throw: 0.4, crest: 0.17, clearTime: 0.94 },
    },
    amber: {
      about: 'A warm gold thread sheds bright embers as its vibration clears downward.',
      colors: ['#ffcf5a', '#b3541e', '#ffe9a8', '#fff6da'],
      params: { blur: 0.42, thickness: 0.034, throw: 1.15, crest: 0.36, shed: 104 },
    },
  },
  build(fx) {
    buildString(fx, false);
  },
  reduced(fx) {
    buildString(fx, true);
  },
});
