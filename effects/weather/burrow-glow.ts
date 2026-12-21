import { clamp01, defineEffect, fade, keys, pulse, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burrowGlow, burrowMouths, snowRidge } from '../../shapes/snow-burrow-glow.ts';

type Params =
  | 'entrances'
  | 'ridgeSpan'
  | 'burrowSize'
  | 'rim'
  | 'glowReach'
  | 'breathRate'
  | 'breathDepth'
  | 'snowPulse'
  | 'pulsePasses'
  | 'flakes'
  | 'sparkle';

const PERIOD = 3;
const RELEASE = 0.6;
const ATTACK = 0.25;
const BURROW_Y = -0.16;
const SPAN_FRAC = 0.72;
const RIDGE_BASE = -0.5;

const smooth01 = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The ridge crest's height at world x, matching the snowRidge shape's profile. */
function crestY(x: number, span: number, phase: number): number {
  const xn = Math.max(-1.3, Math.min(1.3, x / Math.max(span, 0.05)));
  const t = Math.max(1 - xn * xn, 0);
  let heap = 0.42 + 0.5 * t;
  heap += 0.055 * (Math.sin(x * 3.4 + phase) + 0.55 * Math.sin(x * 6.1 - phase * 1.7));
  heap *= 1 - smooth01(0.8, 1.0, Math.abs(xn));
  return RIDGE_BASE + Math.max(heap, 0);
}

/** Builds the normal and reduced-motion (`calm`) plays from the same layers. */
function buildBurrow(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const count = Math.max(1, Math.round(p.entrances));
  const span = p.ridgeSpan;
  const size = p.burrowSize;
  const rim = p.rim;
  const glowReach = p.glowReach;
  const depth = clamp01(p.breathDepth * (calm ? 0.6 : 1));
  const rate = Math.max(1, Math.round(p.breathRate));
  const passes = calm ? 1 : Math.max(1, Math.round(p.pulsePasses));
  const pulseW = p.snowPulse * (calm ? 1.16 : 1);
  const phase = fx.rand.range(0, TAU);
  const spanX = SPAN_FRAC * span;

  const wave = pulse(rate);
  const breath = (u: number): number => 1 - depth * (1 - wave(u));

  // 1. The snowy ridge itself; sinks into the ground when the play ends.
  fx.shape(snowRidge, {
    name: 'ridge',
    space: 'ground',
    size: [span, 1],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.12 : 0,
    p: { span, phase, height: 1, lump: 1 },
    close: {
      size: keys([0, 1], [0.4, 1], [0.98, 0]),
      alpha: keys([0, 1], [0.4, 1], [0.94, 0]),
      p: { height: keys([0, 1], [0.4, 1], [0.94, 0]) },
    },
  });

  // Flat themes paint solid shapes, so the spilled pool is kept tighter there: a bright puddle ring around the rim.
  const reach = flat ? glowReach * 0.54 : glowReach;
  const glowHalfW = spanX + reach + 0.14;
  const glowHalfH = Math.abs(BURROW_Y) + reach + 0.16;
  // burrowGlow works in units of its quad's half-height, so its inputs are divided by it.
  const h0 = glowHalfH;

  // 2. Cool light spilling out onto the snow around each entrance, drawn under the snow rims.
  fx.shape(burrowGlow, {
    name: 'breath',
    space: 'ground',
    size: [glowHalfW, glowHalfH],
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: soft ? 0.6 : 0,
    p: {
      count,
      spanX: spanX / h0,
      phase,
      cy: BURROW_Y / h0,
      radius: (u) => (reach * (0.58 + 0.42 * breath(u))) / h0,
      core: (u) => 0.22 + 0.12 * breath(u),
      power: 2.1,
      strength: (u) => 0.28 + 0.56 * breath(u),
    },
    close: {
      size: keys([0, 1], [0.5, 1], [0.98, 0]),
      alpha: keys([0, 1], [0.5, 1], [0.94, 0]),
      p: { radius: keys([0, 1], [0.4, 1], [0.9, 0.001]) },
    },
  });

  // 3. The snow-rimmed burrow entrances themselves.
  fx.shape(burrowMouths, {
    name: 'burrows',
    space: 'ground',
    size: [spanX + size + 0.14, 1],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0,
    p: { count, spanX, size, rim, open: 1, sparkle: p.sparkle, phase, cy: BURROW_Y, shrink: 1 },
    close: {
      size: keys([0, 1], [0.5, 1], [0.98, 0]),
      alpha: keys([0, 1], [0.5, 1], [0.94, 0]),
      p: {
        open: keys([0, 1], [0.35, 1], [0.92, 0.2]),
        shrink: keys([0, 1], [0.35, 1], [0.94, 0]),
      },
    },
  });

  // 4. The hot inner core of light inside each opening, breathing in and out.
  fx.shape(burrowGlow, {
    name: 'breath',
    space: 'ground',
    size: [glowHalfW, glowHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: soft ? 0.75 : 0,
    p: {
      count,
      spanX: spanX / h0,
      phase,
      cy: (BURROW_Y - 0.02 * size) / h0,
      radius: (u) => (size * 0.3 * (0.35 + 0.65 * breath(u))) / h0,
      core: (u) => 0.24 + 0.12 * breath(u),
      power: 1.6,
      strength: (u) => 0.5 + 0.5 * breath(u),
    },
    close: {
      size: keys([0, 1], [0.5, 1], [0.98, 0]),
      alpha: keys([0, 1], [0.5, 1], [0.94, 0]),
      p: { radius: keys([0, 1], [0.35, 1], [0.9, 0.001]) },
    },
  });

  // 5. The snow pulse sweeping across the ridge crest: a bright band that runs left to right each pass.
  const bandW = 0.42;
  const L = 0.86 * span;
  const pulsePath = (s: number, _u: number): Vec2 => {
    const x = -L + 2 * L * s;
    return [x, crestY(x, span, phase) - 0.03];
  };
  const bandHead = (off: number) => (u: number): number => {
    const v = u + off - Math.floor(u + off);
    return clamp01(v * (1 + bandW));
  };
  const bandTail = (off: number) => (u: number): number => {
    const v = u + off - Math.floor(u + off);
    return clamp01(v * (1 + bandW) - bandW);
  };
  const closeRibbon = {
    size: keys([0, 1], [0.35, 1], [0.92, 0]),
    alpha: keys([0, 1], [0.45, 1], [0.9, 0]),
  };
  for (let j = 0; j < passes; j += 1) {
    const off = j / passes;
    // A wide cool halo band with a hot pale core stripe riding inside it.
    fx.ribbon({
      name: 'snowPulse',
      space: 'ground',
      segments: 22,
      path: pulsePath,
      head: bandHead(off),
      tail: bandTail(off),
      width: pulseW * 1.45,
      taper: (q) => Math.sin(Math.PI * q) ** 0.6,
      color: 'accent',
      alpha: 1,
      glow: soft ? 0.55 : 0,
      close: closeRibbon,
    });
    fx.ribbon({
      name: 'snowPulse',
      space: 'ground',
      segments: 18,
      path: pulsePath,
      head: bandHead(off),
      tail: bandTail(off),
      width: pulseW * 0.58,
      taper: (q) => Math.sin(Math.PI * q) ** 0.8,
      color: 'core',
      alpha: 1,
      glow: soft ? 0.85 : 0,
      close: closeRibbon,
    });
  }

  // 6. Loose snow motes lifting off the crest, drifting with the game's wind and falling back under gravity.
  const flatK = flat ? 1 / Math.sqrt(fx.look.chunk) : 1;
  const calmK = calm ? 0.55 : 1;
  const spin = calm ? 0.45 : 1;
  const crestMid = Math.max(-0.05, crestY(0, span, phase) - 0.16);
  fx.sprites({
    name: 'snowMotes',
    space: 'ground',
    sprite: 'mote',
    rate: p.flakes * 1.3 * n * (calm ? 0.6 : 1),
    life: [0.5, 1],
    from: { shape: 'box', w: spanX * 2, h: 0.32, at: [0, crestMid + 0.1] },
    dir: Math.PI / 2,
    spread: 0.95,
    speed: [0.28 * k * calmK, 1.05 * k * calmK],
    gravity: 1.7,
    drag: 1.45,
    size: [0.05 * k * flatK, 0.095 * k * flatK],
    aspect: [1, 1.4],
    rot: [0, TAU],
    spin: [-0.9 * spin, 0.9 * spin],
    sizeOver: keys([0, 0.15], [0.4, 1], [0.65, 0.9], [1, 0]),
    alpha: flat ? 1 : 0.92,
    alphaOver: fade(0.14, 0.45),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.82 : 0,
    close: {
      size: keys([0, 1], [0.35, 1], [0.85, 0]),
      alpha: keys([0, 1], [0.45, 1], [0.85, 0]),
    },
  });

  // 7. A real point light for hosts that light the scene, breathing with the burrows.
  fx.light({
    name: 'breath',
    color: 'primary',
    radius: glowReach * 2.2,
    intensity: (u) => 0.35 + 0.65 * breath(u),
    pos: [0, BURROW_Y + 0.08],
    close: { alpha: keys([0, 1], [0.35, 1], [0.95, 0]) },
  });

  fx.sound('hum', { loop: true, volume: 0.32, pitch: 0.8 });
  fx.sound('hiss', { when: 'stop', volume: 0.22, pitch: 0.7 });
}

export default defineEffect({
  id: 'weather.burrow-glow',
  title: 'Snow burrow glow',
  category: 'weather',
  use: 'Place on a snowy bank or ridge where burrow entrances breathe cool blue light from inside while a snow pulse runs along the crest.',
  find: {
    en: [
      'snowy burrow entrances pulse blue',
      'blue light breathing from a snow-rimmed hole',
      'snow burrow entrance glow',
      'snow pulse travelling along a ridge',
      'glowing burrow holes in snow',
    ],
    zh: ['雪地洞穴入口蓝光', '雪洞呼吸蓝光', '雪脊上的雪脉冲', '雪窝发光脉冲'],
  },
  events: ['weather.snow'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  extent: 2.65,
  extentMax: 3.5,
  kind: 'glow',
  objects: ['ridge', 'burrows'],
  params: {
    entrances: { default: 3, min: 1, max: 4, about: 'Burrow entrances along the ridge; rounded to a whole number.' },
    ridgeSpan: { default: 2.15, min: 1.75, max: 2.7, about: 'Half-length of the snowy ridge from its centre.' },
    burrowSize: { default: 0.36, min: 0.24, max: 0.44, about: 'Half-width of each burrow opening and its snow rim.' },
    rim: { default: 1, min: 0.55, max: 1.35, about: 'Thickness of the piled snow rim around each burrow.' },
    glowReach: { default: 0.95, min: 0.5, max: 1.35, about: 'Reach of the cool light spilling onto the snow around each burrow.' },
    breathRate: { default: 2, min: 1, max: 4, about: 'Breaths of light in one cycle; rounded to a whole number.' },
    breathDepth: { default: 0.8, min: 0.25, max: 0.95, about: 'How far the light dims between breaths; near 1 leaves only a small ember at the lowest ebb.' },
    snowPulse: { default: 0.34, min: 0.14, max: 0.56, about: 'Width of the snow pulse travelling along the ridge crest.' },
    pulsePasses: { default: 1, min: 1, max: 3, about: 'Snow pulses that sweep along the ridge in one cycle; rounded to a whole number.' },
    flakes: { default: 30, min: 0, max: 60, about: 'Snow motes lifted off the crest each second; 0 for none.' },
    sparkle: { default: 0.75, min: 0, max: 1, about: 'Twinkle of the tiny snow glints on the burrow rims; 0 for plain snow.' },
  },
  variants: {
    moonlit: {
      about: 'Cold blue moonlight wakes the burrows, with a pale ridge and a bright icy crest pulse.',
      colors: ['#7fd4ff', '#2748b8', '#b48cff', '#f4fbff'],
      params: { glowReach: 1.08, snowPulse: 0.4, breathDepth: 0.75, flakes: 36 },
    },
    shallow: {
      about: 'Four small burrows breathe quickly along a long low ridge with two busy snow pulses.',
      params: { entrances: 4, burrowSize: 0.26, rim: 0.85, ridgeSpan: 2.5, glowReach: 0.7, breathRate: 4, breathDepth: 0.7, snowPulse: 0.22, pulsePasses: 2, flakes: 46 },
    },
    deep: {
      about: 'Two large burrows breathe slow, deep light under a thick, heavy snow pulse.',
      speed: 0.7,
      params: { entrances: 2, burrowSize: 0.42, rim: 1.3, glowReach: 1.22, breathRate: 1, breathDepth: 0.95, snowPulse: 0.5, pulsePasses: 1, flakes: 40, sparkle: 0.55 },
    },
    hush: {
      about: 'Only the burrows breathe light and settle the snow, with no pulse running along the ridge.',
      parts: { snowPulse: { off: true }, snowMotes: { off: true } },
      params: { breathDepth: 0.9, glowReach: 1.05, entrances: 3, sparkle: 1 },
    },
    sweep: {
      about: 'Three wide snow pulses chase each other along the ridge, lifting a thick flurry of snow.',
      speed: 1.2,
      params: { pulsePasses: 3, snowPulse: 0.48, flakes: 58, breathRate: 3, glowReach: 0.82 },
    },
  },
  build(fx) {
    buildBurrow(fx, false);
  },
  reduced(fx) {
    buildBurrow(fx, true);
  },
});
