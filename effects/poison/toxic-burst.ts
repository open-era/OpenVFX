import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { toxicHaze, toxicSplash } from '../../shapes/toxic-burst.ts';

type Params = 'radius' | 'droplets' | 'throw' | 'gas' | 'haze' | 'bubbles' | 'motes' | 'splash';

const UP = Math.PI / 2;
const DUR = 2.0;
const ROOM = 1.25;

/** Both normal and reduced-motion versions share one builder so they cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.radius;
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();
  // Keep puffs proportional on chunky flat themes so they roll cleanly with the ground haze.
  const P = Math.sqrt(R / 1.35) / Math.sqrt(fx.look.chunk);

  const dropCount = fx.p.droplets;
  const throwK = fx.p.throw * (R / 1.35);
  const gasCount = fx.p.gas;
  const hazeAmt = fx.p.haze;
  const bubbleCount = fx.p.bubbles;
  const moteCount = fx.p.motes;
  const splashScale = fx.p.splash;

  // ---- 1. Low rolling gas ring & lingering floor haze (0.03 s .. 1.92 s, hanging until ~2 s).
  const hazeQuad = R * 1.56 * ROOM;
  fx.shape(toxicHaze, {
    name: 'gas',
    space: 'ground',
    at: 0.03,
    dur: 1.88,
    pos: [0, -0.08],
    size: hazeQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: flat ? 0 : 0.48,
    p: {
      // Rolls rapidly outward into a broad low ring of gas, thinning into a wide hanging haze.
      ring: ramp(0.22 / ROOM, 0.72 / ROOM, ease.outCubic),
      band: keys([0, 0.14 / ROOM], [0.16, 0.25 / ROOM], [0.55, 0.2 / ROOM], [1, 0.12 / ROOM]),
      // Stays ring-shaped as it rolls outward so it reads as an expanding ring of gas, not a solid puddle.
      fill: keys([0, 0.35], [0.16, 0.08], [0.55, 0.14], [1, 0.18]),
      puff: 0.34 * Math.min(1.25, 0.75 + 0.35 * hazeAmt),
      // Flat themes break the rolling ring into dispersing outer cel/pixel cloud pockets that shrink cleanly to 0.
      erode: flat
        ? keys([0, 0.04], [0.1, -0.02 * hazeAmt], [0.3, 0.06 / Math.sqrt(hazeAmt)], [0.68, 0.18 / Math.sqrt(hazeAmt)], [0.95, 0.44], [1, 0.54])
        : 0,
      cover: flat
        ? keys([0, 1], [0.94, 1], [0.98, 0])
        : keys([0, 0], [0.08, Math.min(0.95, 0.72 * hazeAmt)], [0.28, Math.min(0.85, 0.48 * hazeAmt)], [0.7, Math.min(0.55, 0.28 * hazeAmt)], [1, 0]),
      phase,
      solid: flat ? 1 : 0,
    },
  });

  // Soft ground vapour glow behind the rolling gas ring on glowing themes.
  if (soft) {
    fx.shape(glow, {
      name: 'gas',
      space: 'ground',
      at: 0.02,
      dur: 1.48,
      pos: [0, -0.08],
      size: ramp(R * 0.78, R * 1.62, ease.outCubic),
      color: 'secondary',
      color2: 'primary',
      glow: 0.55,
      alpha: keys([0, 0], [0.08, Math.min(0.68, 0.44 * hazeAmt)], [0.45, Math.min(0.4, 0.24 * hazeAmt)], [1, 0]),
      p: { power: 1.7 },
    });
  }

  // Rolling ring of billowing gas puffs that expand outward low in 3D and disperse into fading wisps.
  fx.sprites({
    name: 'gas',
    sprite: 'puff',
    at: 0.02,
    count: Math.round(gasCount * (0.65 + 0.35 * hazeAmt)) * n,
    emit: calm ? 0.16 : 0.08,
    life: [0.72, 1.66],
    from: { shape: 'ring', r: 0.36 * R, at: [0, -0.06] },
    depthOffset: (p) => Math.sin(p.r[3] * TAU) * R * (0.4 + 1.1 * p.u),
    speed: calm ? [1.0 * R, 2.0 * R] : [2.0 * R, 4.0 * R],
    gravity: -0.35,
    drag: 2.5,
    size: [0.25 * P * Math.sqrt(hazeAmt), 0.44 * P * Math.sqrt(hazeAmt)],
    sizeOver: flat
      ? keys([0, 0.5], [0.16, 1.05], [0.65, 0.75], [1, 0])
      : keys([0, 0.42], [0.22, 1.18], [0.78, 1.32], [1, 0.85]),
    alphaOver: flat ? undefined : keys([0, 0], [0.09, Math.min(0.88, 0.66 * hazeAmt)], [0.45, Math.min(0.52, 0.34 * hazeAmt)], [1, 0]),
    rot: [0, TAU],
    spin: calm ? 0 : [-1.0, 1.0],
    wobble: calm ? undefined : { amp: 0.11, freq: 1.15 },
    color: ['primary', 'secondary', 'secondary'],
    glow: flat ? 0 : 0.36,
  });

  // ---- 2. Wet rupture pop at the start (0.00 s .. 0.32 s): organic splash crown + low wet burst ring (no fire).
  const popDur = calm ? 0.4 : 0.3;
  fx.shape(toxicSplash, {
    name: 'pop',
    dur: popDur,
    size: R * 1.2 * splashScale,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: flat ? 0 : 0.75,
    alpha: flat ? 1 : fall(0.55, ease.out),
    p: {
      outer: ramp(0.38, 0.84, ease.outCubic),
      inner: keys([0, 0], [0.18, 0.1], [0.56, 0.52], [0.92, 0.86], [1, 0.9]),
      lobes: 7,
      phase,
      solid: flat ? 1 : 0,
    },
  });

  if (flat) {
    fx.shape(solidRing, {
      name: 'pop',
      space: 'ground',
      at: 0.01,
      dur: 0.22,
      pos: [0, -0.06],
      size: R * 1.42 * splashScale * ROOM,
      color: 'primary',
      color2: 'core',
      glow: 0,
      p: { radius: ramp(0.2 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.14, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'pop',
      space: 'ground',
      at: 0.01,
      dur: 0.26,
      pos: [0, -0.06],
      size: R * 1.42 * splashScale * ROOM,
      color: 'primary',
      color2: 'core',
      glow: 0.78,
      alpha: fall(0.16, ease.outCubic),
      p: { radius: ramp(0.2 / ROOM, 0.88 / ROOM, ease.outCubic), width: ramp(0.13 / ROOM, 0.022 / ROOM) },
    });
  }

  // ---- 3. Wet droplets and toxic splatter flung boldly outward in every direction, arcing under real gravity.
  if (dropCount > 0) {
    fx.sprites({
      name: 'droplets',
      sprite: 'drop',
      at: 0.01,
      count: dropCount * n,
      emit: calm ? 0.07 : 0.025,
      life: [0.28, 0.5],
      from: { shape: 'ring', r: 0.3 * R },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * (0.35 * R + 1.6 * throwK * p.u),
      speed: calm ? [2.2 * throwK, 4.0 * throwK] : [5.0 * throwK, 8.6 * throwK],
      gravity: calm ? 4.5 : 8.8,
      drag: 2.8,
      size: [0.1, 0.185],
      aspect: [1.5, 2.3],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.8], [0.16, 1], [0.76, 0.82], [1, 0]) : keys([0, 0.65], [0.14, 1], [0.78, 0.7], [1, 0.1]),
      alphaOver: pix ? undefined : fall(0.52),
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.88,
    });

    // Bright contrasting splatter beads flung outward with the wet rupture (themed 'shard' for custom picture support).
    fx.sprites({
      name: 'droplets',
      sprite: 'shard',
      at: 0.02,
      count: Math.max(4, Math.round(dropCount * 0.48)) * n,
      emit: calm ? 0.08 : 0.03,
      life: [0.25, 0.46],
      from: { shape: 'ring', r: 0.32 * R },
      depthOffset: (p) => Math.sin(p.r[3] * TAU) * (0.35 * R + 1.45 * throwK * p.u),
      speed: calm ? [1.8 * throwK, 3.4 * throwK] : [4.2 * throwK, 7.4 * throwK],
      gravity: calm ? 4.2 : 8.0,
      drag: 3.0,
      size: [0.072, 0.125],
      aspect: [1.2, 1.8],
      rot: [0, TAU],
      spin: calm ? 0 : [-8, 8],
      sizeOver: pix ? keys([0, 0.8], [0.18, 1], [0.78, 0.78], [1, 0]) : fall(0.45),
      alphaOver: pix ? undefined : fall(0.5),
      color: ['accent', 'secondary'],
      glow: flat ? 0 : 0.88,
    });
  }

  // ---- 4. Readable toxic bubbles rising and popping inside the hanging haze.
  if (bubbleCount > 0) {
    fx.sprites({
      name: 'bubbles',
      sprite: 'ring',
      at: 0.12,
      count: bubbleCount * n,
      emit: 0.92,
      life: [0.42, 0.82],
      from: { shape: 'disc', r: 1.05 * R, at: [0, -0.06] },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.9 * R,
      dir: UP,
      spread: 0.42,
      speed: calm ? [0.22, 0.5] : [0.34, 0.82],
      gravity: -1.0,
      drag: 0.85,
      size: [0.1, 0.19],
      // Bubbles swell up, float gently, then bulge right before popping cleanly to 0.
      sizeOver: keys([0, 0.3], [0.18, 0.95], [0.84, 1.12], [0.94, 1.26], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.1),
      wobble: calm ? undefined : { amp: 0.1, freq: 2.2 },
      color: ['accent', 'accent', 'primary'],
      glow: flat ? 0 : 0.92,
    });
  }

  // ---- 5. Drifting spores and noxious motes hanging in the fading haze until ~1.9 s.
  if (moteCount > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      at: 0.08,
      count: moteCount * n,
      emit: 0.82,
      life: [0.55, 0.96],
      from: { shape: 'disc', r: 1.15 * R, at: [0, 0.04] },
      depthOffset: (p) => (p.r[3] - 0.5) * 2.0 * R,
      dir: UP,
      spread: 1.5,
      speed: calm ? [0.18, 0.55] : [0.28, 0.92],
      gravity: -0.48,
      drag: 1.15,
      size: [0.068, 0.118],
      sizeOver: flat
        ? keys([0, 0.5], [0.18, 1], [0.76, 0.85], [1, 0])
        : keys([0, 0.35], [0.18, 1], [0.75, 0.82], [1, 0.2]),
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      wobble: calm ? undefined : { amp: 0.15, freq: 1.4 },
      color: ['accent', 'accent', 'primary'],
      glow: flat ? 0 : 0.95,
    });
  }

  // ---- 6. Toxic pop light settling into a dim lingering haze glow.
  fx.light({
    name: 'light',
    dur: 1.65,
    color: 'primary',
    intensity: calm
      ? keys([0, 0], [0.1, 1.05], [0.45, 0.45], [1, 0])
      : keys([0, 1.75 * k], [0.12, 1.05 * k], [0.42, 0.48 * k], [1, 0]),
    radius: 3.4 * R,
  });

  // ---- 7. Wet pop sound, escaping gas hiss, subtle bubbling fizz, and crisp pop jolt.
  fx.sound('pop', { volume: 0.95, pitch: 0.72 });
  fx.sound('whoosh', { at: 0.03, volume: 0.68, pitch: 0.65 });
  fx.sound('sparkle', { at: 0.35, volume: 0.34, pitch: 0.62 });
  if (!calm) {
    fx.feel({ shake: 0.16, hitstop: 24, zoom: 0.024 });
  }
}

export default defineEffect({
  id: 'poison.toxic-burst',
  title: 'Toxic burst',
  category: 'poison',
  kind: 'vapour',
  objects: [],
  use: 'A gas bomb, alchemy potion, rotten creature or spore sac bursts: a wet pop flings droplets outward and rolls a low ring of toxic gas into a fading haze with drifting bubbles and motes.',
  find: {
    en: ['toxic burst', 'poison burst', 'alchemy potion splash', 'potion splash explosion', 'gas bomb', 'spore sac', 'acid pop', 'venom splash', 'toxic gas', 'noxious cloud'],
    zh: ['毒爆', '毒气弹', '孢子爆裂', '酸液飞溅', '毒雾爆发', '剧毒破裂'],
  },
  events: ['explode.small'],
  timing: 'once',
  duration: DUR,
  extent: 3.4,
  center: [0, 0.05],
  extentMax: 7.0,
  elemental: true,
  params: {
    radius: {
      default: 1.35,
      min: 0.7,
      max: 2.4,
      about: 'Radius of the bursting gas ring and lingering floor haze in units.',
    },
    droplets: {
      default: 28,
      min: 0,
      max: 64,
      about: 'Wet droplets and splatter flung outward in every direction on burst; 0 for none.',
    },
    throw: {
      default: 1.0,
      min: 0.45,
      max: 1.65,
      about: 'How fast and far the flung wet droplets arc outward from the rupture.',
    },
    gas: {
      default: 20,
      min: 4,
      max: 42,
      about: 'Number of billowing gas puffs rolling outward along the ground.',
    },
    haze: {
      default: 1.0,
      min: 0.3,
      max: 1.6,
      about: 'Density and fullness of the low rolling gas ring and lingering ground haze.',
    },
    bubbles: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Small bubbles rising and popping inside the hanging toxic haze; 0 for none.',
    },
    motes: {
      default: 22,
      min: 0,
      max: 48,
      about: 'Drifting spores and noxious motes hanging in the gas cloud; 0 for none.',
    },
    splash: {
      default: 1.0,
      min: 0.45,
      max: 1.75,
      about: 'Size of the wet rupturing splash crown at the start of the burst.',
    },
  },
  variants: {
    acid: {
      about: 'A caustic lime-acid splash: vivid neon green with fast flung droplets and dense fizzing bubbles.',
      colors: ['#9dff2a', '#2c8a14', '#ecff7a'],
      params: { droplets: 52, throw: 1.45, bubbles: 32, splash: 1.4 },
      pitch: 1.15,
    },
    spore: {
      about: 'A fungal spore sac pop: violet-magenta mist packed with drifting spores and no wet droplets.',
      colors: ['#c44dff', '#59168c', '#ffe266'],
      params: { droplets: 0, gas: 30, haze: 1.35, bubbles: 8, motes: 46 },
      parts: { droplets: { off: true } },
      speed: 0.85,
      pitch: 0.9,
    },
    blight: {
      about: 'A wide necrotic miasma: oversized olive-purple gas cloud rolling far across the ground with heavy haze.',
      colors: ['#88b824', '#4d227a', '#d8f564'],
      params: { radius: 2.1, gas: 36, haze: 1.5, droplets: 20, bubbles: 24 },
      shake: 1.4,
      pitch: 0.75,
    },
    slimePop: {
      about: 'A compact wet slime splat: fast teal-green rupture flinging big droplets with little lingering haze.',
      colors: ['#26e8a8', '#0c7066', '#c8ff6b'],
      params: { radius: 0.85, droplets: 48, throw: 1.2, splash: 1.55, gas: 8, haze: 0.45, motes: 6 },
      speed: 1.25,
      pitch: 1.2,
    },
    potion: {
      about: 'An alchemy potion splash explosion: bright emerald-turquoise vial shatter flinging droplets wide into a bubbling sparkling mist.',
      colors: ['#26ffb8', '#0a8a78', '#f5ff7a'],
      params: { radius: 1.25, droplets: 46, throw: 1.32, splash: 1.45, gas: 16, haze: 0.85, bubbles: 30, motes: 32 },
      speed: 1.15,
      pitch: 1.25,
    },
    miasma: {
      about: 'A quiet creeping gas leak: slow pale-jade vapour with drifting motes and no wet pop crown or droplets.',
      colors: ['#5ce6a0', '#1c5e54', '#b8ffd6'],
      opacity: 0.88,
      params: { droplets: 0, gas: 28, haze: 1.4, bubbles: 22, motes: 36 },
      parts: { pop: { off: true }, droplets: { off: true } },
      speed: 0.8,
      volume: 0.6,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
