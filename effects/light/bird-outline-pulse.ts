import { bump, clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  birdOutline,
  birdPulseCore,
  birdPulseWave,
  birdSilhouette,
} from '../../shapes/light-bird-outline-pulse.ts';

type Params =
  | 'thickness'
  | 'wingSpan'
  | 'wingArch'
  | 'pulseCount'
  | 'pulseReach'
  | 'glow'
  | 'moteCount'
  | 'sparkCount';

const DUR = 1.8;
const UP = Math.PI / 2;
const HALF_H = 0.88;
const HALF_W = 1.15;
const PULSE_QUAD_SCALE = 1.62;

/** Smooth envelope for visibility: snappy arrival, clear hold, clean taper well before end. */
function bodyVis(u: number, flat: boolean): number {
  let s: number;
  if (u < 0.09) {
    s = 0.24 + 0.76 * ease.outCubic(u / 0.09);
  } else if (u < 0.72) {
    s = 1;
  } else if (u < 0.88) {
    s = 1 - ease.inCubic((u - 0.72) / 0.16);
  } else {
    s = 0;
  }
  const cut = flat ? 0.24 : 0.04;
  return s < cut ? 0 : s;
}

/** Smooth closing size multiplier so flat themes shrink smoothly shut instead of popping off at full size. */
function bodyScale(u: number, flat: boolean): number {
  if (u < 0.09) {
    return 0.55 + 0.45 * ease.outCubic(u / 0.09);
  }
  if (u < 0.72) {
    return 1;
  }
  if (u < 0.88) {
    const t = (u - 0.72) / 0.16;
    const s = 1 - ease.inCubic(t);
    return s < (flat ? 0.16 : 0.04) ? 0 : s;
  }
  return 0;
}

/** Point along the arched leading edge of the left (side = -1) or right (side = +1) wing in world units. */
function wingArcPoint(s: number, side: number, ws: number, wa: number): Vec2 {
  const t = clamp01(s);
  const omt = 1 - t;
  const x0 = 0.05 * side;
  const y0 = 0.12;
  const x1 = 0.42 * ws * side;
  const y1 = 0.28 + 0.18 * wa;
  const x2 = 0.92 * ws * side;
  const y2 = 0.26 + 0.34 * wa;
  const px = omt * omt * x0 + 2 * omt * t * x1 + t * t * x2;
  const py = omt * omt * y0 + 2 * omt * t * y1 + t * t * y2;
  return [px * HALF_H, py * HALF_H];
}

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const thickness = fx.p.thickness;
  const ws = fx.p.wingSpan;
  const wa = fx.p.wingArch;
  const pulses = calm ? 1 : Math.max(1, Math.min(3, Math.round(fx.p.pulseCount)));
  const reach = fx.p.pulseReach;
  const glowLvl = fx.p.glow;
  const moteN = Math.round(fx.p.moteCount);
  const sparkN = Math.round(fx.p.sparkCount);
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Subtle per-seed variation in pulse phase offset & gentle tilt so seeds visibly differ.
  const seedTilt = calm ? 0 : fx.rand.range(-0.07, 0.07);
  const seedShift = fx.rand.range(-0.015, 0.015);

  // Rhythm of light pulses across the hold window [0.05, 0.72] of DUR.
  const pulseStartU = 0.05 + Math.max(0, seedShift);
  const pulseSpanU = 0.67;
  const pulsePeriodU = pulseSpanU / pulses;

  // Radial wave distance (0 at bird heart -> 1.18 past wingtips) cycling once per pulse.
  const wavePos = (u: number): number => {
    const rel = clamp01((u - pulseStartU) / pulseSpanU);
    const local = (rel * pulses) % 1;
    return ease.outCubic(local) * (0.98 + 0.22 * ws);
  };

  // Pulse crest energy (peaks brightly near each pulse launch, stays calm in reduced motion).
  const waveBoost = (u: number): number => {
    if (u < pulseStartU || u > 0.84) return 0.18;
    const rel = clamp01((u - pulseStartU) / pulseSpanU);
    const local = (rel * pulses) % 1;
    const swell = Math.sin(clamp01(local) * Math.PI);
    return calm ? 0.32 + 0.28 * swell : 0.24 + 1.05 * swell;
  };

  // ---- 1. Optional bird silhouette interior (object layer; switches off cleanly with objects: false).
  fx.shape(birdSilhouette, {
    name: 'birdSilhouette',
    dur: DUR,
    rot: seedTilt,
    size: [
      (u) => HALF_W * bodyScale(u, flat),
      (u) => HALF_H * bodyScale(u, flat),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.16 * Math.min(1.4, glowLvl) : 0,
    p: {
      wingSpan: ws,
      wingArch: wa,
      pulseWave: wavePos,
      vis: (u) => bodyVis(u, flat),
      glow: glowLvl,
    },
  });

  // ---- 2. Hero luminous bird outline with rhythmic light pulse surging from chest to wingtips.
  const strokeUv = 0.048 * thickness;
  fx.shape(birdOutline, {
    name: 'birdOutline',
    dur: DUR,
    rot: seedTilt,
    size: [
      (u) => HALF_W * bodyScale(u, flat),
      (u) => HALF_H * bodyScale(u, flat),
    ],
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.74 * Math.min(1.4, glowLvl) : 0.12,
    p: {
      wingSpan: ws,
      wingArch: wa,
      stroke: strokeUv,
      pulseWave: wavePos,
      pulseBoost: waveBoost,
      vis: (u) => bodyVis(u, flat),
      glow: glowLvl,
    },
  });

  // ---- 3. Expanding bird-shaped light pulse echoes radiating outward on each beat.
  const pulseW = HALF_W * PULSE_QUAD_SCALE;
  const pulseH = HALF_H * PULSE_QUAD_SCALE;
  for (let i = 0; i < pulses; i++) {
    const startAt = (pulseStartU + i * pulsePeriodU) * DUR;
    const waveDur = Math.min(DUR - startAt - 0.14, Math.max(0.56, pulsePeriodU * DUR * 1.18));
    if (waveDur >= 0.22) {
      fx.shape(birdPulseWave, {
        name: 'pulseWave',
        at: startAt,
        dur: waveDur,
        rot: seedTilt,
        size: [
          (u) => (u < 0.88 ? pulseW : 0),
          (u) => (u < 0.88 ? pulseH : 0),
        ],
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        glow: soft ? 0.62 * Math.min(1.4, glowLvl) : 0.08,
        p: {
          wingSpan: ws,
          wingArch: wa,
          expand: (u) => 0.03 + Math.min(0.52, 0.34 * reach) * ease.outCubic(clamp01(u / 0.84)),
          width: (u) => {
            const w = 0.056 * thickness * (1 - ease.inCubic(clamp01((u - 0.40) / 0.46)));
            return w < (flat ? 0.022 : 0.008) ? 0 : w;
          },
          fade: (u) => {
            const up = ease.out(clamp01(u / 0.12));
            const dn = 1 - ease.in(clamp01((u - 0.36) / 0.48));
            return up * dn;
          },
          glow: glowLvl,
        },
      });
    }
  }

  // ---- 4. Twin luminous light ribbons sweeping outward along both arched wing leading edges.
  const cosT = Math.cos(seedTilt);
  const sinT = Math.sin(seedTilt);
  const rotPt = ([x, y]: Vec2): Vec2 => [x * cosT - y * sinT, x * sinT + y * cosT];
  const sweepW = 0.072 * thickness * (0.82 + 0.18 * glowLvl);
  for (let i = 0; i < pulses; i++) {
    const startAt = (pulseStartU + i * pulsePeriodU) * DUR;
    const sweepDur = Math.min(DUR - startAt - 0.18, Math.max(0.40, pulsePeriodU * DUR * 0.90));
    if (sweepDur >= 0.20) {
      for (const side of [-1, 1] as const) {
        fx.ribbon({
          name: 'wingSweeps',
          at: startAt,
          dur: sweepDur,
          segments: 18,
          path: (s) => rotPt(wingArcPoint(s, side, ws, wa)),
          head: (u) => ease.outCubic(clamp01(u / 0.72)),
          tail: (u) => ease.inCubic(clamp01((u - 0.24) / 0.64)),
          width: (u) => {
            const env = Math.sin(clamp01(u / 0.88) * Math.PI);
            const w = sweepW * (calm ? 0.72 : 1.0) * env;
            return w < (flat ? 0.026 : 0.008) ? 0 : w;
          },
          taper: (s) => 0.45 + 0.55 * Math.sin(clamp01(s) * Math.PI),
          color: ['core', 'primary', 'secondary'],
          alpha: flat ? 0.96 : 0.92,
          glow: soft ? 0.88 * Math.min(1.4, glowLvl) : 0.14,
        });
      }
    }
  }

  // ---- 5. Luminous four-ray pulse core at the bird's heart where each wave launches.
  const coreRecoloured = fx.recoloured('pulseCore', true);
  const coreBase = (0.19 + 0.06 * thickness) * (0.78 + 0.22 * glowLvl);
  const heartPos = rotPt([0, 0.08 * HALF_H]);
  fx.shape(birdPulseCore, {
    name: 'pulseCore',
    at: 0.04,
    dur: DUR - 0.22,
    pos: heartPos,
    rot: seedTilt,
    size: (u) => {
      const env = bodyScale(u, flat);
      if (env <= 0) return 0;
      const beat = waveBoost(u);
      const s = coreBase * (0.58 + 0.50 * beat) * env;
      return s < (flat ? 0.055 : 0.018) ? 0 : s;
    },
    color: coreRecoloured ? 'primary' : 'core',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.90 * Math.min(1.4, glowLvl) : 0.16,
    p: {
      flare: (u) => clamp01((waveBoost(u) - 0.2) / 0.9),
      glow: glowLvl,
    },
  });

  // ---- 6. Buoyant light motes lifting softly upward off the pulsing bird outline (negative gravity).
  if (moteN > 0) {
    const moteSize: readonly [number, number] = soft ? [0.066, 0.110] : [0.058, 0.092];
    const moteSizeOver = pix
      ? keys([0, 0.35], [0.22, 1], [0.72, 0.70], [1, 0])
      : bump(0.32);
    fx.sprites({
      name: 'lightMotes',
      at: 0.08,
      sprite: 'mote',
      count: Math.max(2, Math.round(moteN * k)),
      emit: 0.88,
      life: [0.46, 0.74],
      from: { shape: 'box', w: 1.50 * ws * HALF_H, h: 0.68 * HALF_H, at: [0, 0.14 * HALF_H] },
      dir: UP,
      spread: 1.15,
      speed: [0.16, 0.42],
      gravity: calm ? -0.35 : -0.82,
      drag: 1.35,
      size: moteSize,
      sizeOver: moteSizeOver,
      alpha: Math.min(1, 0.70 + 0.24 * glowLvl * 0.6),
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      wobble: calm ? undefined : { amp: 0.08, freq: 1.6 },
      color: ['accent', 'primary', 'core'],
      glow: soft ? 0.88 : 0.16,
    });
  }

  // ---- 7. Fine light sparks settling gently downward off the wingtips (real downward gravity).
  if (sparkN > 0) {
    const sparkSize: readonly [number, number] = soft ? [0.058, 0.096] : [0.054, 0.084];
    const sparkSizeOver = pix
      ? keys([0, 0.4], [0.20, 1], [0.70, 0.65], [1, 0])
      : keys([0, 0.45], [0.20, 1], [0.72, 0.64], [1, 0]);
    fx.sprites({
      name: 'wingSparks',
      at: 0.14,
      sprite: 'spark',
      count: Math.max(2, Math.round(sparkN * k)),
      emit: 0.80,
      life: [0.40, 0.70],
      from: {
        shape: 'line',
        from: rotPt([-0.82 * ws * HALF_H, (0.24 + 0.26 * wa) * HALF_H]),
        to: rotPt([0.82 * ws * HALF_H, (0.24 + 0.26 * wa) * HALF_H]),
      },
      spread: 1.5,
      speed: [0.14, 0.38],
      gravity: calm ? 0.55 : 1.30,
      drag: 1.3,
      size: sparkSize,
      sizeOver: sparkSizeOver,
      aspect: [1.2, 1.7],
      alphaOver: pix ? undefined : fade(0.12, 0.38),
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.76 : 0.12,
    });
  }

  // ---- 8. Pulsing light for lit hosts, subtle tactile beat, and clean harmonic audio cues.
  fx.light({
    name: 'birdOutline',
    at: 0.04,
    dur: DUR - 0.16,
    pos: heartPos,
    color: 'primary',
    intensity: (u) => (0.42 + 0.54 * Math.min(1.5, glowLvl) * waveBoost(u)) * bodyScale(u, false),
    radius: (1.5 + 0.5 * ws) * HALF_H + 0.6,
  });

  fx.feel({ at: pulseStartU * DUR + 0.06, shake: 0.025, zoom: 0.020 });
  fx.sound('sparkle', { at: 0.06, volume: 0.34, pitch: 1.16 });
  for (let i = 0; i < pulses; i++) {
    fx.sound('sweep', { at: (pulseStartU + i * pulsePeriodU + 0.08) * DUR, volume: 0.24, pitch: 1.04 + i * 0.08 });
  }
  fx.sound('whoosh', { at: DUR - 0.44, volume: 0.18, pitch: 0.88 });
}

export default defineEffect({
  id: 'light.bird-outline-pulse',
  title: 'Bird outline light pulse',
  category: 'light',
  use: 'A luminous soaring bird outline pulses with rhythmic waves of light from its chest to its wingtips and radiates expanding bird-shaped light echoes; place on a beacon, emblem, spirit mark or ready cue.',
  find: {
    en: ['bird outline light pulse', 'bird outline', 'bird pulse', 'glowing bird silhouette', 'neon bird', 'avian light pulse', 'soaring bird glow', 'bird rim light', 'bird emblem pulse'],
    zh: ['飞鸟轮廓光脉冲', '鸟形轮廓光', '发光飞鸟', '鸟影脉冲', '飞鸟霓虹轮廓', '羽翼光波'],
  },
  events: ['ui.ready', 'spawn', 'checkpoint'],
  timing: 'once',
  duration: DUR,
  attack: 0.14,
  extent: 1.60,
  // At wingSpan 1.28, wingArch 0.95, pulseReach 1.70, thickness 1.85, outer pulse and particles stay within 2.08 units.
  extentMax: 2.15,
  kind: 'rim',
  objects: ['birdSilhouette'],
  elemental: true,
  params: {
    thickness: { default: 1.0, min: 0.45, max: 1.85, about: 'Stroke thickness of the luminous bird outline and expanding pulse echoes.' },
    wingSpan: { default: 1.0, min: 0.72, max: 1.28, about: 'Horizontal reach of the soaring bird wings.' },
    wingArch: { default: 0.35, min: -0.25, max: 0.95, about: 'Upward sweep and arch of the bird wings from a level glide to a high soar.' },
    pulseCount: { default: 2, min: 1, max: 3, about: 'Number of rhythmic light pulses that surge outward from the bird outline.' },
    pulseReach: { default: 1.0, min: 0.40, max: 1.70, about: 'How far the bird-shaped light pulse echoes expand outward from the outline.' },
    glow: { default: 1.0, min: 0.30, max: 1.80, about: 'Luminous intensity of the outline pulse crest, wing sweeps and halo.' },
    moteCount: { default: 14, min: 0, max: 30, about: 'Buoyant light motes rising off the pulsing bird outline; 0 for none.' },
    sparkCount: { default: 10, min: 0, max: 24, about: 'Fine light sparks falling gently from the wingtips; 0 for none.' },
  },
  variants: {
    dawnSwallow: {
      about: 'Warm golden-amber bird outline soaring high with three rapid pulses and abundant rising light motes.',
      colors: ['#ffcf56', '#b8501c', '#ff7b3a'],
      params: { wingArch: 0.75, pulseCount: 3, moteCount: 24, glow: 1.35 },
    },
    frostOwl: {
      about: 'Broad glacier-cyan gliding bird outline with a bold luminous rim and wide concentric pulse echo.',
      colors: ['#63e6ff', '#1e5b88', '#b8f4ff'],
      params: { wingSpan: 1.22, wingArch: 0.05, thickness: 1.45, pulseReach: 1.55 },
    },
    crimsonPhoenix: {
      about: 'Vivid ruby and solar-gold bird outline arched sharply upward with rapid pulses and falling wingtip sparks.',
      colors: ['#ff4252', '#8f162b', '#ffb830'],
      params: { wingArch: 0.88, pulseCount: 3, sparkCount: 22, glow: 1.55 },
    },
    jadeSpirit: {
      about: 'Delicate celadon-jade spectral bird outline releasing a single wide pulse echo with clean spark-free calm.',
      colors: ['#3cf0a5', '#176b52', '#88f5ff'],
      params: { thickness: 0.72, pulseCount: 1, pulseReach: 1.65, sparkCount: 0 },
    },
    inkRaven: {
      about: 'Bold indigo calligraphic bird silhouette in a tight low glide with thick outline and restrained glow.',
      colors: ['#5668c9', '#252c63', '#a694ff'],
      params: { thickness: 1.65, wingArch: -0.15, glow: 0.50, moteCount: 0 },
    },
    clapEcho: {
      about: 'A sharp central flash sends three quick pairs of blue light waves out to either side.',
      colors: ['#49dfff', '#516af5', '#bcfaff'],
      speed: 1.6,
      parts: {
        birdSilhouette: { off: true },
        birdOutline: { off: true },
        pulseWave: { off: true },
        pulseCore: { size: 0.94 },
        wingSweeps: { size: 2 },
      },
      params: { wingSpan: 1.28, wingArch: -0.25, pulseCount: 3, thickness: 1.8, glow: 1.4, moteCount: 0, sparkCount: 0 },
    },
    underwaterPulse: {
      about: 'Bioluminescent sea-teal underwater outline pulsing slowly with wide aquatic ripples and buoyant rising bubble motes.',
      colors: ['#14d8d0', '#0a4f78', '#6affef'],
      speed: 0.72,
      parts: {
        birdSilhouette: { off: true },
        lightMotes: { size: 1.28 },
      },
      params: { thickness: 0.92, wingSpan: 1.24, wingArch: -0.20, pulseCount: 3, pulseReach: 1.60, glow: 1.28, moteCount: 28, sparkCount: 0 },
    },
    silverMoonOwl: {
      about: 'Cool silver moonlight traces the broad arched wings of a gliding owl with one slow luminous wing-edge sweep and drifting silver dust.',
      colors: ['#bccbe2', '#465674', '#eef5ff'],
      speed: 0.8,
      parts: {
        birdSilhouette: { off: true },
        pulseWave: { off: true },
        pulseCore: { off: true },
        wingSweeps: { size: 1.08, glow: 0.95 },
      },
      params: { thickness: 0.88, wingSpan: 1.28, wingArch: 0.45, pulseCount: 1, pulseReach: 0.55, glow: 1.18, moteCount: 6, sparkCount: 16 },
    },
    whiteDive: {
      about: 'Pure white diving bird outline with a bright solid body, narrow swept wings and heavy streams of rising white steam motes and falling wingtip sparks.',
      colors: ['#ffffff', '#e6eff9', '#d9e9fb'],
      speed: 1.1,
      gravity: 1.2,
      stretch: [0.9, 1.1],
      parts: {
        birdSilhouette: { brightness: 1.85, glow: 0.65, size: 1.05 },
        birdOutline: { glow: 1.1 },
        pulseWave: { off: true },
        lightMotes: { size: 1.2, density: 1.1 },
        wingSparks: { size: 1.35, density: 1.1 },
      },
      params: { wingSpan: 0.8, wingArch: -0.25, thickness: 1.12, pulseCount: 2, pulseReach: 0.8, glow: 1.3, moteCount: 30, sparkCount: 24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
