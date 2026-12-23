import { clamp01, defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { barleyFlare, rocWingShadow } from '../../shapes/shadow-roc-wing-shadow-sweep.ts';

type Params =
  | 'shadeDepth'
  | 'sweepSpeed'
  | 'edgeSoftness'
  | 'wingSpan'
  | 'sweepDistance'
  | 'flareWidth'
  | 'feathers'
  | 'dust';

const DURATION = 1.28;
const START = 0.02;

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const depth = fx.p.shadeDepth;
  const softEdge = fx.p.edgeSoftness;
  const span = fx.p.wingSpan;
  const travel = fx.p.sweepDistance;
  const flareW = fx.p.flareWidth;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Sweep window fits cleanly inside DURATION even at minimum sweepSpeed (0.55 -> 1.10 s).
  const sweepDur = Math.min(1.1, 0.88 / fx.p.sweepSpeed);
  const halfTravel = travel * 1.12;
  const jitterAngle = (fx.rand.next() - 0.5) * 0.14;
  const shimmerSeed = fx.rand.next();

  /** X coordinate of the sweeping roc shadow across the field at normalised sweep time u (0..1). */
  const sweepX = (u: number): number => {
    const glide = 0.72 * u + 0.28 * ease.inOut(u);
    return lerp(-halfTravel, halfTravel, glide);
  };
  /** Smooth entry and exit envelope so the wing glides boldly across and leaves zero end ghosting. */
  const wingEnv = (u: number): number => {
    if (u < 0.14) return ease.outCubic(u / 0.14);
    if (u < 0.84) return 1;
    return Math.max(0, 1 - ease.in((u - 0.84) / 0.14));
  };
  /** Gentle lateral soaring curve. */
  const swayY = (u: number): number => (calm ? 0 : Math.sin(u * Math.PI) * Math.sin(jitterAngle) * travel * 0.26);

  // ---- 1. Giant sweeping roc wing shadow on the ground plane.
  const wingBeat = (u: number): number => (calm ? 0 : Math.sin(u * TAU) * Math.sin(u * Math.PI));
  fx.shape(rocWingShadow, {
    name: 'wingShadow', at: START, dur: sweepDur, space: 'ground',
    pos: (u) => [sweepX(u), swayY(u)],
    size: (u) => span * k * (0.42 + 0.58 * wingEnv(u)),
    rot: jitterAngle,
    color: 'secondary', color2: 'accent', color3: 'primary',
    glow: soft ? 0.72 : 0,
    p: { open: wingEnv, beat: wingBeat, depth, soft: softEdge },
  });

  // ---- 2. Trailing sunlit barley recovery flare line hugging the shadow's back edge.
  const flareAt = START + 0.02;
  const flareDur = Math.min(1.12, sweepDur * 1.02);
  const flareEnv = (u: number): number => {
    if (u < 0.14) return ease.outCubic(u / 0.14);
    if (u < 0.8) return 1;
    return Math.max(0, 1 - ease.in((u - 0.8) / 0.18));
  };
  fx.shape(barleyFlare, {
    name: 'sunFlare', at: flareAt, dur: flareDur, space: 'ground',
    pos: (u) => [sweepX(u) - 0.42 * span * k * (0.42 + 0.58 * wingEnv(u)), swayY(u)],
    size: [
      (u) => span * 0.72 * k * (0.45 + 0.55 * flareEnv(u)),
      (u) => span * 1.12 * k * (0.45 + 0.55 * flareEnv(u)),
    ],
    rot: jitterAngle,
    color: 'primary', color2: own('sunFlare') ? 'primary' : 'core', color3: 'accent',
    glow: soft ? 0.88 : 0,
    p: {
      open: flareEnv,
      width: (u) => 0.19 * flareW * flareEnv(u),
      shimmer: (u) => shimmerSeed + (calm ? 0 : u * 2.5),
    },
  });

  // ---- 3. Twin wingtip downdraft gust arcs flattening the field behind the passing pinions.
  for (const side of [-1, 1] as const) {
    const gustDur = Math.min(1.12, sweepDur * 1.02);
    const gustPath = (s: number, u: number): [number, number] => {
      const tipX = sweepX(clamp01(u));
      const env = wingEnv(clamp01(u));
      const wakeLen = span * (0.68 + 0.28 * env);
      const x = tipX - 0.08 * span - (1 - s) * wakeLen;
      const yBase = side * span * (0.58 + 0.14 * env);
      const curl = side * Math.sin((1 - s) * Math.PI) * span * 0.16 * (calm ? 0.35 : 1);
      return [x, swayY(clamp01(u)) + yBase + curl];
    };
    const gustW = (u: number): number => {
      if (u < 0.1) return 0;
      if (u < 0.24) return 0.18 * k * ease.outCubic((u - 0.1) / 0.14);
      if (u < 0.74) return 0.18 * k;
      return Math.max(0, 0.18 * k * (1 - ease.in((u - 0.74) / 0.22)));
    };
    fx.ribbon({
      name: 'gustWave', at: START + 0.02, dur: gustDur, space: 'ground',
      path: gustPath,
      head: keys([0, 0], [0.18, 1], [1, 1]),
      tail: keys([0, 0], [0.34, 0], [0.95, 1]),
      width: gustW,
      taper: (s) => Math.sin(s * Math.PI) ** 0.7,
      color: soft ? ['accent', 'primary', own('gustWave') ? 'primary' : 'core'] : 'accent',
      alpha: 1, glow: soft ? 0.65 : 0, segments: 18,
    });
  }

  // ---- 4. Shed roc flight feathers tumbling and drifting down in the wing wake under real gravity.
  const featherTotal = fx.p.feathers * fx.intensity;
  if (fx.p.feathers >= 0.5) {
    const featherColor: Role[] = own('feathers')
      ? ['primary', 'accent', 'secondary']
      : soft ? ['core', 'primary', 'secondary'] : ['primary', 'secondary'];
    const featherSizeOver = flat
      ? keys([0, 0.5], [0.16, 1], [0.76, 0.65], [0.8, 0])
      : keys([0, 0.5], [0.16, 1], [0.75, 0.82], [1, 0]);
    const featherAlpha = flat ? fade(0, 0) : fade(0.08, 0.3);

    const beats = [0.16, 0.4, 0.62];
    for (let i = 0; i < beats.length; i += 1) {
      const bf = beats[i]!;
      const at = START + bf * sweepDur;
      const room = Math.max(0.16, DURATION - 0.14 - at);
      const maxLife = Math.min(0.46, room);
      const x = sweepX(bf);
      const n = Math.max(1, Math.round(featherTotal / beats.length));
      fx.sprites({
        name: 'feathers', sprite: 'shard', at, emit: Math.min(0.06, sweepDur * 0.1), count: n,
        life: [maxLife * 0.6, maxLife],
        from: { shape: 'line', from: [x - 0.1 * span, -0.78 * span], to: [x - 0.1 * span, 0.78 * span] },
        dir: 0.2, spread: 1.5, speed: calm ? [0.7, 1.4] : [1.3, 2.5],
        gravity: 3.2, drag: 1.7, wobble: { amp: calm ? 0.08 : 0.28, freq: 2.2 },
        size: pixel ? [0.09, 0.15] : [0.09, 0.15],
        aspect: pixel ? 1 : [2.2, 3.6],
        rot: pixel ? 0 : [0, TAU], spin: calm || pixel ? 0 : [-3.5, 3.5],
        sizeOver: featherSizeOver, alphaOver: featherAlpha,
        color: featherColor, glow: soft ? 0.8 : 0,
      });
    }
  }

  // ---- 5. Lifted barley chaff & ground dust puffs kicked up along the passing wingbeat.
  const dustTotal = fx.p.dust * fx.intensity;
  if (fx.p.dust >= 0.5) {
    const dustColor: Role[] = own('dust') ? ['primary', 'accent'] : ['secondary', 'accent'];
    const dustSizeOver = flat
      ? keys([0, 0.45], [0.22, 1], [0.72, 0.62], [0.76, 0])
      : keys([0, 0.4], [0.24, 1], [0.75, 0.85], [1, 0]);
    const dustAlpha = flat ? fade(0, 0) : fade(0.1, 0.35);

    const bands = [0.2, 0.44, 0.66];
    for (let i = 0; i < bands.length; i += 1) {
      const bf = bands[i]!;
      const at = START + bf * sweepDur;
      const room = Math.max(0.15, DURATION - 0.14 - at);
      const maxLife = Math.min(0.44, room);
      const x = sweepX(bf) - 0.22 * span;
      const n = Math.max(1, Math.round(dustTotal / bands.length));
      fx.sprites({
        name: 'dust', sprite: 'puff', at, emit: Math.min(0.06, sweepDur * 0.1), count: n,
        space: 'ground', life: [maxLife * 0.6, maxLife],
        from: { shape: 'line', from: [x, -0.74 * span], to: [x, 0.74 * span] },
        dir: 0.15, spread: 1.9, speed: calm ? [0.7, 1.4] : [1.3, 2.5],
        gravity: 2.3, drag: 2.3,
        size: pixel ? [0.1, 0.16] : [0.12, 0.21],
        sizeOver: dustSizeOver, alphaOver: dustAlpha,
        color: dustColor, glow: soft ? 0.72 : 0,
      });
    }
  }

  // ---- 6. Sun-recovery light pulse, subtle downdraft camera feel and layered wingbeat audio.
  fx.light({
    name: 'light', at: START + sweepDur * 0.12, dur: sweepDur * 0.85, pos: [0, 0], color: 'primary',
    intensity: keys([0, 0], [0.42, 1.35], [1, 0]), radius: span * 2.6 * k,
  });

  fx.feel({ at: START + sweepDur * 0.38, shake: 0.11, zoom: -0.025 });

  fx.sound('whoosh', { at: START, pitch: 0.64, volume: 0.85 });
  fx.sound('sweep', { at: START + sweepDur * 0.28, pitch: 0.78, volume: 0.65 });
  fx.sound('sparkle', { at: START + sweepDur * 0.52, pitch: 0.88, volume: 0.4 });
}

export default defineEffect({
  id: 'shadow.roc-wing-shadow-sweep',
  title: 'Roc Wing Shadow Sweep',
  category: 'shadow',
  kind: 'shadow',
  objects: [],
  source: 'roc-wing-shadow-sweep/roc-pinion-barley-shade',
  use: 'A giant bird or aerial threat sweeps overhead, casting a wide feathered wing shadow and a trailing sunlit recovery flare across the ground.',
  find: {
    en: [
      'roc wing shadow', 'bird shadow', 'wing sweep', 'flying boss telegraph', 'giant shadow',
      'eagle shadow', 'barley shade', 'pinion shadow', 'overhead swoop', 'downdraft',
    ],
    zh: ['大鹏翼影', '巨鸟阴影', '掠影', '翼影扫过', '俯冲预警', '羽毛风压'],
  },
  events: ['attack.warning', 'spawn.enemy'],
  timing: 'once',
  duration: DURATION,
  extent: 3.3,
  // At max wingSpan (2.5), sweepDistance (2.6), flareWidth (2.0), feathers (28), dust (32).
  extentMax: 5.5,
  elemental: true,
  params: {
    shadeDepth: {
      default: 1, min: 0.35, max: 1.8,
      about: 'Depth and contrast of the sweeping wing shadow umbra and feathered vane bands.',
    },
    sweepSpeed: {
      default: 1, min: 0.55, max: 1.8,
      about: 'How fast the wing shadow sweeps across the field; higher crosses earlier and sharper.',
    },
    edgeSoftness: {
      default: 0.5, min: 0.1, max: 1.0,
      about: 'Width and softness of the shadow penumbra rim around the wings and primary pinions.',
    },
    wingSpan: {
      default: 1.65, min: 0.9, max: 2.5,
      about: 'Half-size of the giant sweeping roc wing shadow in units.',
    },
    sweepDistance: {
      default: 1.7, min: 0.8, max: 2.6,
      about: 'Distance the wing shadow glides across the ground from entry to exit, in units.',
    },
    flareWidth: {
      default: 1, min: 0.35, max: 2.0,
      about: 'Width and brilliance of the sunlit grain-recovery flare trailing behind the shadow.',
    },
    feathers: {
      default: 10, min: 0, max: 28,
      about: 'How many shed flight feathers tumble down through the wing wake; 0 for none.',
    },
    dust: {
      default: 14, min: 0, max: 32,
      about: 'How many chaff and dust puffs lift off the ground beneath the wingbeat; 0 for none.',
    },
  },
  variants: {
    harvestNoon: {
      about: 'High-noon golden harvest: a sharp-edged bronze shadow chased by a blazing amber grain flare and swirling chaff.',
      colors: ['#ffd040', '#6b3e1b', '#ff8c2e'],
      params: { edgeSoftness: 0.15, shadeDepth: 1.55, flareWidth: 1.65, dust: 26 },
    },
    duskGlide: {
      about: 'A slow, haunting twilight pass: wide soft-edged violet shadow, subtle trailing flare and drifting feathers.',
      colors: ['#9b8aff', '#30206b', '#d6b8ff'],
      speed: 0.72,
      params: { sweepSpeed: 0.65, edgeSoftness: 0.95, wingSpan: 2.2, flareWidth: 0.55, feathers: 18, dust: 6 },
    },
    stormSwoop: {
      about: 'A fierce storm-front dive: rapid sweeping wingbeat in electric cyan and slate with heavy dust and shed feathers.',
      colors: ['#52e3ff', '#2c4470', '#b8f4ff'],
      speed: 1.3,
      params: { sweepSpeed: 1.65, sweepDistance: 2.4, shadeDepth: 1.4, feathers: 24, dust: 28 },
      shake: 1.6,
    },
    omenOnly: {
      about: 'A clean ominous boss telegraph with no feathers or dust: just the sweeping roc wing shadow and trailing flare.',
      params: { shadeDepth: 1.55, edgeSoftness: 0.3, wingSpan: 2.0 },
      parts: { feathers: { off: true }, dust: { off: true } },
    },
    highAltitude: {
      about: 'A distant high-soaring pass: soft diffuse penumbra, compact reach and drifting plumes without ground gust arcs.',
      scale: 0.85,
      params: { edgeSoftness: 0.9, shadeDepth: 0.65, wingSpan: 1.25, feathers: 14, dust: 0 },
      parts: { gustWave: { off: true } },
    },
    seagullGlide: {
      about: 'A clean single seagull shadow gliding briskly across sunlit roof tiles: cool blue-grey wings with no flare, gust, dust or feathers.',
      colors: ['#f5b47c', '#3a5474', '#a7c9e0'],
      speed: 1.05,
      params: { wingSpan: 1.45, sweepDistance: 2.1, sweepSpeed: 1.1, edgeSoftness: 0.15, shadeDepth: 1.2 },
      parts: { sunFlare: { off: true }, gustWave: { off: true }, feathers: { off: true }, dust: { off: true } },
    },
    owlSkim: {
      about: 'A barn owl shadow skimming low across the field rows: a moonlit grey-blue wing with soft dusky edges, silent air, no sunlit flare and only a few drifting feathers.',
      colors: ['#e6f0ff', '#4b5b78', '#9fb9dd'],
      speed: 0.85,
      params: { wingSpan: 1.4, sweepDistance: 2.4, sweepSpeed: 0.9, edgeSoftness: 0.75, shadeDepth: 1.45, feathers: 6, dust: 5 },
      parts: { sunFlare: { off: true }, gustWave: { off: true } },
    },
    owlLanding: {
      about: 'A landing owl at dusk: a slow, low tawny wing shadow drifts over a compact patch of ground with soft dusk edges, a gentle downdraft and only a few drifting feathers.',
      colors: ['#f2d3a0', '#35271e', '#b07a48'],
      speed: 0.78,
      params: { wingSpan: 1.5, sweepDistance: 0.8, sweepSpeed: 0.55, edgeSoftness: 0.8, shadeDepth: 1.7, flareWidth: 0.5, feathers: 5, dust: 4 },
      parts: { sunFlare: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
