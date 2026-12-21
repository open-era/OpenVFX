import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glowCore, huskPod, huskRays } from '../../shapes/peeling-husk-core.ts';

type Params = 'podWidth' | 'openAngle' | 'peelTime' | 'coreSize' | 'rays' | 'rayReach' | 'chips' | 'motes';

const DURATION = 2;
/** Seconds of shudder before the husk cracks and starts to peel. */
const PEEL_START = 0.18;
/** Height of the drawn core above the husk's centre. */
const CORE_Y = 0.04;
/** Seconds at which the husk and core begin to shrink away. */
const HOLD_END = DURATION - 0.54;
/** Seconds the whole reveal takes to close to nothing at the end. */
const CLEAR = 0.48;

/** Shared builder for full motion and reduced motion (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const { podWidth, openAngle, peelTime, coreSize, rays, rayReach, chips, motes } = fx.p;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const peelEnd = PEEL_START + peelTime;
  const openCurve = (u: number) => ease.outCubic(clamp01((u * DURATION - PEEL_START) / Math.max(0.2, peelTime)));
  const vanish = (u: number) => ease.inCubic(clamp01((u * DURATION - HOLD_END) / CLEAR));
  const shrink = (u: number) => 1 - vanish(u);

  // ---- 1. Flare of light rays around the core, behind the core and the husk halves.
  const rayGrow = (u: number) => {
    const t = u * DURATION;
    const g = ease.outCubic(clamp01((t - 0.3) / Math.max(0.18, peelTime * 0.8)));
    return g * (1 + 0.07 * Math.sin((t - 0.4) * 9.0) * openCurve(u));
  };
  fx.shape(huskRays, {
    name: 'rays',
    pos: [0, CORE_Y],
    size: (u) => rayReach * shrink(u),
    color: 'core',
    color2: 'accent',
    glow: 0.6,
    p: {
      rays: Math.round(rays),
      inner: (coreSize * 0.72) / rayReach,
      length: (u) => 0.95 * rayGrow(u),
      twist: (u) => (calm ? 0.015 : 0.055) * u * DURATION,
      sharp: 2.1,
      bloom: 0.75,
    },
  });

  // ---- 2. Glowing core, hidden behind the closed husk until its halves peel apart.
  const coreScale = (u: number) => {
    const t = u * DURATION;
    const o = openCurve(u);
    const beat = 1 + (calm ? 0.035 : 0.08) * Math.sin((t - 0.32) * 11.5) * o;
    const swell = 0.58 + 0.42 * o + 0.1 * Math.sin(Math.PI * o);
    return (coreSize / 0.62) * swell * beat * shrink(u);
  };
  fx.shape(glowCore, {
    name: 'core',
    pos: [0, CORE_Y],
    size: coreScale,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.8,
    p: {
      radius: 0.62,
      pulse: (u) => openCurve(u) * (0.55 + 0.45 * Math.sin((u * DURATION - 0.3) * 8.5)),
      twist: (u) => (calm ? 0.02 : 0.2) * u * DURATION,
      bloom: 0.95,
    },
  });
  fx.light({
    name: 'core',
    pos: [0, CORE_Y],
    color: 'accent',
    intensity: (u) => (0.15 + 1.25 * openCurve(u)) * shrink(u) * (calm ? 0.8 : 1),
    radius: 2.4 * coreSize + 0.8,
  });

  // ---- 3. Husk shell: shudders while closed, then splits and peels outward.
  const shiver = (u: number) => {
    const t = u * DURATION;
    return t < PEEL_START ? (1 - t / PEEL_START) * 0.02 * Math.sin(t * 68) * (calm ? 0.35 : 1) : 0;
  };
  const podSize = (u: number) => podWidth * shrink(u);
  fx.shape(huskPod, {
    name: 'husk',
    pos: (u) => [shiver(u), 0],
    size: [podSize, podSize],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.5,
    p: {
      width: 0.33,
      height: 0.5,
      open: (u) => openAngle * openCurve(u),
      crack: (u) => clamp01(0.22 + 0.5 * clamp01((u * DURATION) / PEEL_START) + 0.5 * openCurve(u)),
      ribs: 5,
      spread: 0.08,
      bloom: (u) => 0.8 + 0.2 * openCurve(u),
    },
  });

  // ---- 4. Shell chips peeling off the split husk and tumbling down, then a last crumble.
  const chipCount = Math.round(chips * k);
  if (chipCount > 0) {
    fx.sprites({
      name: 'shards',
      sprite: 'shard',
      count: Math.round(chipCount * 0.7),
      at: PEEL_START + 0.1,
      emit: Math.min(peelTime * 0.7, 0.6),
      life: [0.5, 0.78],
      from: { shape: 'ring', r: podWidth * 0.4, at: [0, 0.06] },
      speed: [0.8, 1.65],
      gravity: 2.8,
      drag: 1.5,
      size: [0.095, 0.17],
      aspect: [1.35, 2.1],
      rot: [0, TAU],
      spin: calm ? 0 : [-6.5, 6.5],
      sizeOver: keys([0, 1], [0.14, 1], [1, 0]),
      alphaOver: fade(0.02, 0.45),
      color: ['primary', 'secondary'],
      glow: 0.5,
    });
    fx.sprites({
      name: 'shards',
      sprite: 'shard',
      count: Math.max(1, Math.round(chipCount * 0.45)),
      at: 1.42,
      emit: 0.14,
      life: [0.2, 0.34],
      from: { shape: 'ring', r: podWidth * 0.46, at: [0, 0.06] },
      speed: [1.2, 2.2],
      gravity: 4.0,
      drag: 1.6,
      size: [0.08, 0.14],
      aspect: [1.3, 2.0],
      rot: [0, TAU],
      spin: calm ? 0 : [-8, 8],
      sizeOver: keys([0, 1], [0.2, 1], [1, 0]),
      alphaOver: fade(0.04, 0.3),
      color: ['primary', 'secondary'],
      glow: 0.55,
    });
  }

  // ---- 5. Glowing motes lifting off the revealed core.
  const moteCount = Math.round(motes * k);
  if (moteCount > 0) {
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      count: moteCount,
      at: 0.34,
      emit: Math.min(0.48, Math.max(0.24, peelTime * 0.58)),
      life: [0.45, 0.8],
      from: { shape: 'disc', r: coreSize * 0.55, at: [0, CORE_Y] },
      speed: [0.4, 1.2],
      gravity: -1.8,
      drag: 0.8,
      size: [0.09, 0.155],
      sizeOver: keys([0, 0.25], [0.15, 1], [0.75, 0.9], [1, 0]),
      alphaOver: fade(0.06, 0.35),
      color: ['accent', 'core', 'primary'],
      glow: 1,
      wobble: calm ? undefined : { amp: 0.09, freq: 1.4 },
    });
  }

  // ---- Audio and camera feel.
  fx.sound('charge', { at: 0.02, volume: 0.45 });
  fx.sound('pop', { at: PEEL_START + 0.05, volume: 0.7 });
  fx.sound('sparkle', { at: Math.min(1.3, peelEnd - 0.08), volume: 0.55 });
  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.04 });
    fx.feel({ at: PEEL_START + 0.08, shake: 0.16, zoom: 0.02 });
    fx.feel({ at: Math.min(1.3, peelEnd - 0.04), shake: 0.06, zoom: 0.012 });
  }
}

export default defineEffect({
  id: 'nature.peeling-husk-core',
  title: 'Peeling husk glowing core',
  category: 'nature',
  use: 'Play when a seed pod or cocoon husk splits and peels back to reveal the glowing core inside it.',
  find: {
    en: [
      'peeling husk glowing core',
      'husk splits revealing glowing core',
      'seed pod cracks open glowing core',
      'pod peel open bright light',
      'cocoon husk opens core glow',
      'glowing nut shell peeling',
    ],
    zh: ['外壳剥离露出发光核心', '种子壳剥开', '果壳裂开发光', '剥壳光核'],
  },
  events: ['charge.release', 'pickup.item'],
  timing: 'once',
  duration: DURATION,
  extent: 2.05,
  center: [0, 0.15],
  extentMax: 2.5,
  kind: 'peel',
  objects: ['husk'],
  elemental: true,
  params: {
    podWidth: { default: 1.7, min: 1.1, max: 2.1, about: 'Size of the husk pod, scaling its width and height.' },
    openAngle: { default: 0.78, min: 0.4, max: 1.25, about: 'How far each husk half peels open, in radians.' },
    peelTime: { default: 0.85, min: 0.5, max: 1.15, about: 'Seconds the husk takes to split and peel open.' },
    coreSize: { default: 0.52, min: 0.24, max: 0.68, about: 'Radius of the glowing core revealed inside the husk.' },
    rays: { default: 10, min: 4, max: 18, about: 'Number of light rays flaring around the core.' },
    rayReach: { default: 1.05, min: 0.8, max: 2.15, about: 'How far the core light rays reach from the centre, in units.' },
    chips: { default: 14, min: 0, max: 30, about: 'Shell chips peeling off and tumbling from the husk; 0 for none.' },
    motes: { default: 24, min: 0, max: 40, about: 'Glowing motes rising from the core; 0 for none.' },
  },
  variants: {
    emberBloom: {
      about: 'A hot orange ember pod flares open fast with long rays and dense rising sparks.',
      colors: ['#ff7a1f', '#7a1e12', '#ffc24a', '#fff3c4'],
      params: { coreSize: 0.64, rayReach: 1.9, rays: 15, motes: 34, chips: 22, peelTime: 0.6, openAngle: 1.05 },
    },
    frostHusk: {
      about: 'A pale frost-rimed husk peels slowly and sheds many cold shell chips around a small icy core.',
      colors: ['#a9d8f5', '#38557a', '#e6fbff', '#ffffff'],
      params: { coreSize: 0.3, rayReach: 1.0, rays: 6, motes: 8, chips: 30, peelTime: 1.12, openAngle: 0.62 },
      speed: 0.9,
    },
    briskSeed: {
      about: 'A quick, small green seed shell cracks and curls open at once with a few short rays.',
      colors: ['#8fe05a', '#2f6b39', '#e2ff7a', '#f8ffe0'],
      scale: 0.72,
      params: { podWidth: 1.2, openAngle: 1.15, peelTime: 0.5, coreSize: 0.34, rays: 5, rayReach: 0.9, motes: 10, chips: 10 },
      speed: 1.12,
    },
    wideBloom: {
      about: 'A broad violet pod swings wide open slowly, long rays fanning around a large bright core.',
      colors: ['#c9a2ff', '#4a2d8f', '#ffe0ff', '#ffffff'],
      params: { podWidth: 1.95, openAngle: 1.25, peelTime: 1.05, coreSize: 0.64, rays: 18, rayReach: 1.9, chips: 16, motes: 28 },
      speed: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
