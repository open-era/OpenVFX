import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  dawnSunShafts,
  intakeProcessorStacks,
  saltPlainBase,
  towerDawnShadows,
} from '../../shapes/ambient-atmosphere-processor-stacks.ts';

type Params =
  | 'shadowLength'
  | 'towerCount'
  | 'dawnWarmth'
  | 'towerHeight'
  | 'plainWidth'
  | 'sunAngle'
  | 'plumeRate'
  | 'dustRate';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Two seconds: 30 exact frames at 15 fps (toon) and 24 exact frames at 12 fps (pixel), so sustained loops never stutter.
const PERIOD = 2;
const OPEN = 0.35;
const RELEASE = 0.65;
const ATTACK = 0.18;

const PLAIN_RX = 0.88;
const PLAIN_RY = 0.33;
const PLAIN_Y_OFF = -0.38;

/** Solid closing shrink over the release, cutting cleanly to 0 before the release ends. */
function closeStacks(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.12 ? 1 + 0.02 * ease.out(e / 0.12) : 1.02 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.72)));
    return flat && s < 0.15 ? 0 : Math.max(0, s);
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calmMode: boolean): void {
  const plainR = fx.p.plainWidth;
  const quad = plainR / PLAIN_RX;
  const towerH = Math.min(0.84, fx.p.towerHeight / quad);
  const count = Math.round(fx.p.towerCount);
  const span = count <= 1 ? 0 : Math.min(0.56, 0.18 + 0.1 * (count - 1));
  const warmth = fx.p.dawnWarmth;
  const sunDir = fx.p.sunAngle;
  const shadowLen = fx.p.shadowLength;
  const phase = fx.rand.next();
  const n = fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const shut = closeStacks(flat);
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  const cycles = calmMode ? 0 : 1;

  // World-space anchor matching the quad centre (slightly lifted so tall stacks & plumes stay framed cleanly).
  const quadPos: readonly [number, number] = [0, 0.3];
  const crownBaseY = quadPos[1] + (PLAIN_Y_OFF + PLAIN_RY * 0.24 + towerH * 0.88) * quad;
  const footBaseY = quadPos[1] + (PLAIN_Y_OFF + PLAIN_RY * 0.22) * quad;
  const rowWidth = Math.max(0.35, span * 2 * quad);
  const driftDir = sunDir >= 0 ? 0.28 : -0.28;

  // ---- 1. Opening phase (0 .. OPEN): dawn sky wakes, salt plain settles, towers rise and shadows unfurl.
  const introScale = (u: number): number => quad * (0.28 + 0.72 * ease.outCubic(u));
  const introAlpha = flat ? 1 : fade(0.15, 0);

  fx.shape(dawnSunShafts, {
    name: 'dawnLight',
    loop: false,
    dur: OPEN,
    pos: quadPos,
    size: introScale,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.65,
    alpha: introAlpha,
    p: {
      rx: PLAIN_RX,
      ry: PLAIN_RY,
      yOff: PLAIN_Y_OFF,
      warmth,
      sunDir,
      cycles: 0,
      rise: (u) => 0.25 + 0.75 * ease.outCubic(u),
      phase,
    },
  });

  fx.shape(saltPlainBase, {
    name: 'saltPlain',
    loop: false,
    dur: OPEN,
    pos: quadPos,
    size: introScale,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.14,
    alpha: introAlpha,
    p: { rx: PLAIN_RX, ry: PLAIN_RY, yOff: PLAIN_Y_OFF, warmth, sunDir, cycles: 0, phase },
  });

  fx.shape(towerDawnShadows, {
    name: 'shadows',
    loop: false,
    dur: OPEN,
    pos: quadPos,
    size: introScale,
    color: 'secondary',
    color2: 'accent',
    glow: 0,
    alpha: introAlpha,
    p: {
      rx: PLAIN_RX,
      ry: PLAIN_RY,
      yOff: PLAIN_Y_OFF,
      count,
      span,
      shadowLen,
      sunDir,
      towerH,
      cycles: 0,
      unfurl: (u) => 0.15 + 0.85 * ease.outCubic(u),
      phase,
    },
  });

  fx.shape(intakeProcessorStacks, {
    name: 'towers',
    loop: false,
    dur: OPEN,
    pos: quadPos,
    size: introScale,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.18,
    alpha: introAlpha,
    p: {
      ry: PLAIN_RY,
      yOff: PLAIN_Y_OFF,
      count,
      span,
      towerH,
      warmth,
      sunDir,
      cycles: 0,
      rise: (u) => 0.25 + 0.75 * ease.outCubic(u),
      phase,
    },
  });

  // ---- 2. Sustained dawn loop (at: OPEN): dawn sun climbs behind the towers while shadows shorten & slide inward.
  fx.shape(dawnSunShafts, {
    name: 'dawnLight',
    at: OPEN,
    pos: quadPos,
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.65,
    p: { rx: PLAIN_RX, ry: PLAIN_RY, yOff: PLAIN_Y_OFF, warmth, sunDir, cycles, rise: 1, phase },
    close: { size: shut },
  });

  fx.shape(saltPlainBase, {
    name: 'saltPlain',
    at: OPEN,
    pos: quadPos,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.14,
    p: { rx: PLAIN_RX, ry: PLAIN_RY, yOff: PLAIN_Y_OFF, warmth, sunDir, cycles, phase },
    close: { size: shut },
  });

  fx.shape(towerDawnShadows, {
    name: 'shadows',
    at: OPEN,
    pos: quadPos,
    size: quad,
    color: 'secondary',
    color2: 'accent',
    glow: 0,
    p: {
      rx: PLAIN_RX,
      ry: PLAIN_RY,
      yOff: PLAIN_Y_OFF,
      count,
      span,
      shadowLen,
      sunDir,
      towerH,
      cycles,
      unfurl: 1,
      phase,
    },
    close: { size: shut },
  });

  fx.shape(intakeProcessorStacks, {
    name: 'towers',
    at: OPEN,
    pos: quadPos,
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.18,
    p: {
      ry: PLAIN_RY,
      yOff: PLAIN_Y_OFF,
      count,
      span,
      towerH,
      warmth,
      sunDir,
      cycles,
      rise: 1,
      phase,
    },
    close: { size: shut },
  });

  // ---- 3. Pale vapour plumes rising buoyantly from the intake stack crowns (real negative gravity).
  // Longest life (1.0 s) divides the 2 s period cleanly so the sustained loop repeats seamlessly.
  const plumeRate = fx.p.plumeRate * n;
  if (plumeRate > 0) {
    fx.sprites({
      name: 'plumes',
      at: OPEN * 0.75,
      sprite: 'puff',
      rate: plumeRate,
      life: [0.65, 1.0],
      from: { shape: 'box', w: rowWidth * 0.92, h: 0.14, at: [0, crownBaseY] },
      dir: UP + driftDir,
      spread: 0.32,
      speed: calmMode ? [0.16, 0.3] : [0.28, 0.56],
      gravity: calmMode ? -0.35 : -0.7,
      drag: 0.65,
      wobble: calmMode ? undefined : { amp: 0.07, freq: 1.4 },
      size: [0.13, 0.22],
      sizeOver: pix
        ? keys([0, 0.45], [0.2, 1], [0.75, 0.9], [1, 0])
        : keys([0, 0.4], [0.25, 1], [0.8, 1.15], [1, 0.2]),
      alpha: flat ? 1 : 0.85,
      alphaOver: pix ? undefined : fade(0.14, 0.38),
      color: ['core', 'primary', 'accent'],
      glow: 0.5,
      close: shrinkOut,
    });
  }

  // ---- 4. Sunlit salt-flat & intake-grate dust drifting downward (real positive gravity + floor bounce).
  const dustRate = fx.p.dustRate * n;
  if (dustRate > 0) {
    fx.sprites({
      name: 'dust',
      at: OPEN * 0.8,
      sprite: 'mote',
      rate: dustRate,
      life: [0.6, 1.0],
      from: {
        shape: 'box',
        w: Math.max(1.2, plainR * 1.3),
        h: Math.max(0.5, fx.p.towerHeight * 0.65),
        at: [0, footBaseY + fx.p.towerHeight * 0.45],
      },
      dir: DOWN + driftDir * 0.8,
      spread: 0.65,
      speed: calmMode ? [0.12, 0.25] : [0.22, 0.48],
      gravity: calmMode ? 0.38 : 0.82,
      drag: 0.8,
      size: [0.055, 0.095],
      sizeOver: pix
        ? keys([0, 0.35], [0.18, 1], [0.75, 0.8], [1, 0])
        : keys([0, 0.3], [0.18, 1], [0.8, 0.82], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.14, 0.32),
      color: ['core', 'accent', 'primary'],
      glow: 0.78,
      close: shrinkOut,
    });
  }

  // ---- 5. Ending exhale when stopped: a short final crown vapour release that finishes well before RELEASE.
  if (plumeRate > 0) {
    fx.sprites({
      name: 'plumes',
      when: 'stop',
      sprite: 'puff',
      count: Math.max(4, Math.round(plumeRate * 0.45)),
      emit: 0.12,
      life: [0.22, 0.32],
      from: { shape: 'box', w: rowWidth * 0.85, h: 0.14, at: [0, crownBaseY] },
      dir: UP + driftDir,
      spread: 0.55,
      speed: [0.55, 1.0],
      gravity: -0.6,
      drag: 1.4,
      size: [0.11, 0.18],
      sizeOver: keys([0, 0.6], [0.2, 1], [0.75, 0.8], [1, 0]),
      alpha: flat ? 1 : 0.78,
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: ['core', 'accent'],
      glow: 0.5,
    });
  }

  // ---- 6. Warm dawn horizon light breathing with the climbing sun.
  fx.light({
    name: 'light',
    pos: [sunDir >= 0 ? -plainR * 0.35 : plainR * 0.35, crownBaseY * 0.6],
    color: 'accent',
    intensity: (u) => (calmMode ? 0.75 : 0.62 + 0.34 * (0.5 - 0.5 * Math.cos(u * TAU))) * (0.55 + 0.65 * warmth),
    radius: plainR * 2.6,
    close: { alpha: keys([0, 1], [0.82, 0]) },
  });

  // ---- Sounds: intake startup breath, deep steady processor hum loop, and coast-down sweep on stop.
  fx.sound('whoosh', { at: 0, pitch: 0.65, volume: 0.34 });
  fx.sound('portal', { loop: true, pitch: 0.62, volume: 0.24 });
  fx.sound('sweep', { when: 'stop', pitch: 0.7, volume: 0.36 });
}

export default defineEffect({
  id: 'ambient.atmosphere-processor-stacks',
  title: 'Atmosphere Processor Stacks',
  category: 'ambient',
  kind: 'shadow',
  objects: ['towers', 'saltPlain'],
  use: 'Tall terraforming intake stacks stand over a dawn salt plain, casting long shadows that shorten as the sun climbs while pale plumes rise from their lit crowns; place on a horizon or yard and stop when leaving.',
  find: {
    en: [
      'atmosphere processor',
      'processor stacks',
      'intake towers',
      'dawn shadows',
      'terraforming towers',
      'salt plain stacks',
      'sci-fi chimneys',
      'industrial plumes',
      'corvane towers',
    ],
    zh: ['大气处理塔', '进气塔', '晨影高塔', '地球化烟囱', '盐滩阴影', '科幻排气塔'],
  },
  events: ['ambient.dust', 'weather.fog'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: ATTACK,
  center: [0, 0.35],
  extent: 2.5,
  extentMax: 3.9,
  elemental: true,
  source: 'atmosphere-processor-stacks/corvane-tower-dawn-shadow',
  params: {
    shadowLength: {
      default: 1.0,
      min: 0.35,
      max: 1.8,
      about: 'Length of the long dawn shadows stretching from the intake towers across the salt plain.',
    },
    towerCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of tall intake processor towers standing along the salt plain; rounded to a whole number.',
    },
    dawnWarmth: {
      default: 0.6,
      min: 0.05,
      max: 1,
      about: 'Warmth and glow of the rising dawn light on the tower crowns and salt plain: 0.05 is cool pre-dawn, 1 is bright sunrise.',
    },
    towerHeight: {
      default: 1.5,
      min: 0.85,
      max: 2.25,
      about: 'Height scale of the terraforming intake stacks in units.',
    },
    plainWidth: {
      default: 2.1,
      min: 1.25,
      max: 3.0,
      about: 'Half-width of the sunlit salt plain plateau beneath the stacks, in units.',
    },
    sunAngle: {
      default: 0.55,
      min: -1,
      max: 1,
      about: 'Direction the dawn sun casts shadows across the plain: positive stretches shadows right, negative stretches them left.',
    },
    plumeRate: {
      default: 14,
      min: 0,
      max: 34,
      about: 'Pale vapour plume puffs rising from the tower crowns per second; 0 for none.',
    },
    dustRate: {
      default: 12,
      min: 0,
      max: 30,
      about: 'Sunlit salt-plain dust grains drifting down past the intake grates per second; 0 for none.',
    },
  },
  variants: {
    amberDawn: {
      about: 'A warm golden Corvane sunrise: ochre-lit crowns, long rust-indigo shadows, bright sunbeams and steady pale plumes.',
      colors: ['#f5b461', '#3b3c6e', '#ff6e4a'],
      params: { dawnWarmth: 0.92, shadowLength: 1.45, plumeRate: 22 },
    },
    bluePreDawn: {
      about: 'Cold twilight before sunrise: pale steel-blue crowns, long shadows stretching left in slow motion and sparse mist.',
      colors: ['#74b9ff', '#262b5c', '#c8e7ff'],
      speed: 0.65,
      params: { dawnWarmth: 0.12, shadowLength: 1.65, sunAngle: -0.75, plumeRate: 8 },
    },
    sentinelSolo: {
      about: 'A single monumental lone intake stack rising tall over the flats with brisk plumes and sunlit salt dust.',
      colors: ['#90d8d0', '#2b4f6e', '#ffe484'],
      params: { towerCount: 1, towerHeight: 2.1, shadowLength: 0.65, plumeRate: 28, dustRate: 22 },
    },
    industrialArray: {
      about: 'A wide five-tower terraforming skyline across a broad salt plain under a warm rose-gold horizon.',
      colors: ['#ff9f7a', '#4d325e', '#ffd966'],
      params: { towerCount: 5, plainWidth: 2.85, shadowLength: 1.25, dawnWarmth: 0.8 },
    },
    stillOutpost: {
      about: 'Two compact quiet standby stacks resting over a narrow flat with no exhaust plumes or falling dust.',
      params: { towerCount: 2, towerHeight: 1.0, plainWidth: 1.45, plumeRate: 0, dustRate: 0 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
