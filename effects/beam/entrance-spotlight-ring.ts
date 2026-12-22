import { bump, clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  arenaCurtainSeam,
  arenaRingApron,
  floorSpotPool,
  followspotBeam,
} from '../../shapes/beam-entrance-spotlight-ring.ts';

type Params =
  | 'poolRadius'
  | 'edgeSoftness'
  | 'followLag'
  | 'curtainGap'
  | 'slideReach'
  | 'beamWidth'
  | 'stageScale'
  | 'dustCount';

function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.stageScale;
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const poolR = fx.p.poolRadius;
  const edgeSoft = fx.p.edgeSoftness;
  const followLag = fx.p.followLag;
  const curtainGap = fx.p.curtainGap;
  const slideReach = fx.p.slideReach;
  const beamWidth = fx.p.beamWidth;
  const big = S;

  const durMain = 1.78;

  // Stage anchors: arena entrance curtain grounded back-left, combat-sport ring apron corner foreground-right.
  const curtX = -0.92 * S * k;
  const curtSize = 0.78 * S * k;
  const curtY = 0.74 * curtSize;
  const curtZ = -0.52 * S * k;

  const apronX = 0.94 * S * k;
  const apronSize = 0.86 * S * k;
  const apronY = 0.66 * apronSize;
  const apronZ = 0.24 * S * k;

  // Floor spotlight starts at the curtain threshold (away > 0, -z) and slides forward to the ring apron (away < 0, +z).
  const startX = -0.78 * S * k;
  const startAway = 0.38 * S * k;
  const endX = startX + slideReach * 0.88 * k;
  const endAway = -0.14 * S * k;

  // Curtain cracks open rapidly over u = 0..0.28, holds open while the pool advances, then closes cleanly.
  const openAt = (u: number): number => keys([0, 0.05], [0.24, 1], [0.76, 1], [0.92, 0.05])(u);

  // Fighter walkout progression 0..1 with subtle 3-step stride cadence unless reduced motion is active.
  const slideAt = (u: number): number => {
    const raw = clamp01((u - 0.12) / 0.62);
    const base = ease.inOut(raw);
    if (calm) return base;
    const stepCadence = 0.03 * Math.sin(raw * TAU * 2.5) * Math.sin(raw * Math.PI);
    return clamp01(base + stepCadence);
  };

  // Overhead followspot beam lags smoothly behind the advancing floor pool according to followLag.
  const beamSlideAt = (u: number): number => {
    const delayU = followLag * 0.24;
    return slideAt(Math.max(0, u - delayU));
  };

  const poolPos = (u: number): [number, number, number] => {
    const t = slideAt(u);
    return [startX + (endX - startX) * t, startAway + (endAway - startAway) * t, 0.02];
  };

  // Apron illuminates as the spotlight pool nears the ring edge.
  const apronLitAt = (u: number): number => ease.out(clamp01((slideAt(u) - 0.45) / 0.55));
  // Subtle stride pulse on the pool centre.
  const stridePulseAt = (u: number): number => (calm ? 0.35 : 0.5 + 0.5 * Math.sin(clamp01(u / 0.78) * TAU * 3));

  const flatEnv = (u: number): number => keys([0, 0.14], [0.1, 1], [0.8, 1], [0.92, 0])(u);
  const softEnv = (u: number): number =>
    0.92 + 0.08 * ease.outCubic(clamp01(u / 0.14)) - 0.05 * ease.in(clamp01((u - 0.82) / 0.18));

  // 1. Arena entrance curtain parting back-left to reveal a vertical seam of bright light.
  fx.shape(arenaCurtainSeam, {
    name: 'curtainSeam',
    dur: durMain,
    facing: 'upright',
    pos: [curtX, curtY, curtZ],
    size: flat ? (u) => curtSize * flatEnv(u) : (u) => curtSize * softEnv(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.91, 1], [0.93, 0])
      : keys([0, 0], [0.09, 1], [0.78, 1], [0.94, 0]),
    glow: flat ? 0.15 : 0.42,
    p: {
      open: openAt,
      solid: flat ? 1 : 0,
      chunk,
      gapScale: curtainGap,
    },
  });

  // 2. Combat-sport ring apron corner with padded corner post and three taut perspective ropes on the right.
  fx.shape(arenaRingApron, {
    name: 'ringApron',
    dur: durMain,
    facing: 'upright',
    pos: [apronX, apronY, apronZ],
    size: flat ? (u) => apronSize * flatEnv(u) : (u) => apronSize * softEnv(u),
    color: 'secondary',
    color2: 'accent',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.91, 1], [0.93, 0])
      : keys([0, 0], [0.09, 1], [0.78, 1], [0.94, 0]),
    glow: flat ? 0.15 : 0.38,
    p: {
      lit: apronLitAt,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // 3. Round floor spotlight pool opening at the curtain seam, sliding forward, and softening on the ring apron.
  const poolQuad = poolR * 1.24 * k;
  fx.shape(floorSpotPool, {
    name: 'spotPool',
    at: 0.06,
    dur: 1.66,
    space: 'ground',
    pos: poolPos,
    size: flat
      ? [
          (u) => poolQuad * keys([0, 0.15], [0.16, 1], [0.78, 1], [0.91, 0])(u),
          (u) => poolQuad * 1.45 * keys([0, 0.15], [0.16, 1], [0.78, 1], [0.91, 0])(u),
        ]
      : [
          (u) => poolQuad * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.24))),
          (u) => poolQuad * 1.45 * (0.35 + 0.65 * ease.outCubic(clamp01(u / 0.24))),
        ],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.9, 1], [0.92, 0])
      : keys([0, 0], [0.12, 0.94], [0.76, 0.9], [0.94, 0]),
    glow: flat ? 0.22 : 0.88,
    p: {
      radius: (u) => 0.56 + 0.18 * ease.out(clamp01(u / 0.35)),
      // Starts crisp-edged at the curtain gap, softens smoothly as the pool reaches the ring apron.
      softness: (u) => 0.16 + 0.56 * edgeSoft * slideAt(u),
      pulse: stridePulseAt,
      solid: flat ? 1 : 0,
      chunk,
    },
  });

  // 4. Sleek walkout light-sweep ribbons tracing the pool's forward slide from curtain gap to ring apron.
  const trailBaseW = (flat ? 0.11 : 0.09) * Math.sqrt(big) * (0.72 + 0.28 * poolR) * k;
  for (let i = 0; i < 2; i += 1) {
    const laneYOff = (i === 0 ? 0.12 : -0.14) * poolR * 0.45 * k;
    fx.ribbon({
      name: 'walkoutTrail',
      space: 'ground',
      at: 0.12 + i * 0.08,
      dur: 1.44,
      segments: 18,
      path: (s, u) => {
        const arc = Math.sin(s * Math.PI) * (i === 0 ? 0.07 : -0.06) * S * k;
        const x = startX + (endX - startX) * s;
        const away = startAway + (endAway - startAway) * s + laneYOff + arc + (calm ? 0 : Math.sin(u * TAU + s * 3) * 0.015 * S);
        return [x, away, 0.045];
      },
      head: (u) => ease.outCubic(clamp01(u / 0.66)),
      tail: (u) => ease.in(clamp01((u - 0.34) / 0.6)),
      width: (u) => trailBaseW * keys([0, 0], [0.18, 1], [0.74, 0.75], [0.92, 0])(u),
      taper: (s) => Math.sin(s * Math.PI) ** 0.65,
      color: i === 0 ? ['accent', 'primary', 'core'] : ['primary', 'accent', 'core'],
      alpha: flat ? 1 : keys([0, 0], [0.16, 0.85], [0.76, 0.72], [0.93, 0]),
      glow: flat ? 0.22 : 0.86,
    });
  }

  // 5. Overhead followspot shaft pivoting from the rafters with followLag to track the floor pool (+ host light).
  const beamHalfW = 1.72 * S * k;
  const beamHalfH = 1.08 * S * k;
  const beamCenterY = 0.84 * S * k;
  fx.shape(followspotBeam, {
    name: 'spotBeam',
    at: 0.05,
    dur: 1.66,
    facing: 'upright',
    pos: (u) => {
      const t = beamSlideAt(u);
      return [0, beamCenterY, -(startAway + (endAway - startAway) * t)];
    },
    size: flat
      ? [(u) => beamHalfW * flatEnv(u), (u) => beamHalfH * flatEnv(u)]
      : [beamHalfW, beamHalfH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: flat
      ? keys([0, 1], [0.9, 1], [0.92, 0])
      : keys([0, 0], [0.14, 0.84], [0.74, 0.82], [0.94, 0]),
    glow: flat ? 0.2 : 0.86,
    p: {
      aimX: (u) => {
        const t = beamSlideAt(u);
        const worldX = startX + (endX - startX) * t;
        return worldX / Math.max(beamHalfW, 0.1);
      },
      aimY: -beamCenterY / Math.max(beamHalfH, 0.1),
      width: beamWidth * (0.75 + 0.25 * poolR),
      soft: (u) => 0.35 + 0.65 * edgeSoft * beamSlideAt(u),
      solid: flat ? 1 : 0,
      shimmer: calm ? 0 : (u) => u * TAU * 0.9,
    },
  });
  fx.light({
    name: 'spotBeam',
    at: 0.05,
    dur: 1.66,
    pos: [0.5 * (startX + endX), 0.15 * S * k],
    color: 'primary',
    intensity: (u) => (0.55 + 0.85 * beamWidth) * keys([0, 0], [0.16, 1], [0.74, 0.92], [0.95, 0])(u),
    radius: 2.4 * S * (0.7 + 0.3 * beamWidth),
  });

  // 6. Arena chalk dust dancing in the spotlight shaft (buoyant rise) & apron arrival glitter (real falling gravity).
  if (fx.p.dustCount >= 1) {
    const count = fx.p.dustCount * fx.intensity;
    fx.sprites({
      name: 'beamDust',
      at: 0.12,
      emit: 0.74,
      sprite: 'mote',
      count: count * 0.55,
      life: [0.3, 0.54],
      from: { shape: 'line', from: [startX, 0.35 * S * k], to: [endX, 0.92 * S * k] },
      dir: Math.PI * 0.5,
      spread: 0.9,
      speed: [0.16 * big, 0.45 * big],
      gravity: -1.45,
      drag: 1.6,
      wobble: calm ? undefined : { amp: 0.1 * big, freq: 3.6 },
      size: [0.06 * big * (0.75 + 0.25 * beamWidth), 0.115 * big * (0.75 + 0.25 * beamWidth)],
      sizeOver: bump(0.36),
      alphaOver: flat ? undefined : bump(0.35),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.3 : 0.92,
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.85 * S * k - 0.12 * S * k,
    });
    // Fine arena glitter & chalk sparks stirred up as the spotlight reaches the ring apron (real downward gravity!).
    fx.sprites({
      name: 'beamDust',
      at: 0.48,
      emit: 0.46,
      sprite: 'spark',
      count: count * 0.45,
      life: [0.22, 0.44],
      from: { shape: 'line', from: [endX - 0.35 * S * k, 0.28 * S * k], to: [endX + 0.35 * S * k, 0.42 * S * k] },
      dir: Math.PI * 0.5,
      spread: 1.4,
      speed: [0.65 * big, 1.55 * big],
      gravity: 4.5,
      drag: 2.2,
      size: [0.055 * big, 0.095 * big],
      aspect: pixel ? [1.2, 1.7] : [1.8, 3.0],
      sizeOver: fall(0.3),
      alphaOver: flat ? undefined : fall(0.42),
      color: ['accent', 'core', 'primary'],
      glow: flat ? 0.35 : 0.95,
      depthOffset: (pt) => (pt.r[3] - 0.5) * 0.72 * S * k + 0.14 * S * k,
    });
  }

  // Dramatic arena curtain whoosh, spotlight sweep & apron bell sparkle + subtle entrance feel.
  fx.sound('whoosh', { at: 0.05, pitch: 0.78, volume: 0.48 });
  fx.sound('sweep', { at: 0.34, pitch: 0.92, volume: 0.44 });
  fx.sound('sparkle', { at: 0.92, pitch: 1.15, volume: 0.4 });
  if (!calm) {
    fx.feel({ at: 0.08, shake: 0.035, zoom: 0.015 });
    fx.feel({ at: 0.88, shake: 0.025, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'beam.entrance-spotlight-ring',
  title: 'Entrance Spotlight Ring',
  category: 'beam',
  use: 'A bright seam of light opens in an arena curtain, spreads into a round floor spotlight pool and slides forward with a pivoting followspot until its edge softens on the ring apron.',
  find: {
    en: [
      'entrance spotlight ring',
      'walkout spotlight',
      'arena curtain light',
      'followspot pool',
      'ring apron entrance',
      'stage spotlight',
      'curtain gap beam',
    ],
    zh: ['入场聚光灯', '拳台入场光', '幕布光缝', '追光光池', '擂台聚光', '舞台光束'],
  },
  events: ['spawn', 'level.start'],
  timing: 'once',
  duration: 1.9,
  extent: 2.35,
  // At max stageScale (1.38), poolRadius (1.45), slideReach (2.05) and beamWidth (1.75), stage, pool & dust stay inside 3.4 units.
  extentMax: 3.4,
  elemental: true,
  source: 'entrance-spotlight-ring/curtain-gap-spotlight-pool',
  params: {
    poolRadius: {
      default: 0.95,
      min: 0.55,
      max: 1.45,
      about: 'Radius of the round floor spotlight pool in units.',
    },
    edgeSoftness: {
      default: 1,
      min: 0.2,
      max: 2,
      about: 'How much the floor spotlight pool edge softens and feathers as it reaches the ring apron.',
    },
    followLag: {
      default: 0.45,
      min: 0,
      max: 1,
      about: 'How far the overhead followspot beam lags behind the advancing floor spotlight pool.',
    },
    curtainGap: {
      default: 1,
      min: 0.4,
      max: 1.85,
      about: 'How wide the arena entrance curtain parts to spill the opening seam of light.',
    },
    slideReach: {
      default: 1.45,
      min: 0.85,
      max: 2.05,
      about: 'Forward distance the spotlight pool slides along the walkout toward the ring apron.',
    },
    beamWidth: {
      default: 1,
      min: 0.5,
      max: 1.75,
      about: 'Breadth and luminous presence of the overhead followspot shaft.',
    },
    stageScale: {
      default: 1,
      min: 0.72,
      max: 1.38,
      about: 'Overall scale of the arena curtain, walkout runway and ring apron corner.',
    },
    dustCount: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Chalk dust motes drifting in the beam and apron glitter flakes; 0 for none.',
    },
  },
  variants: {
    championshipGold: {
      about: 'Warm championship gold spotlight parting deep crimson curtains onto a gleaming ring apron.',
      colors: ['#ffd15c', '#6e1d2b', '#ff7b3b', '#fffbe6'],
      params: { poolRadius: 1.25, beamWidth: 1.45, curtainGap: 1.45, dustCount: 24 },
    },
    hardFocus: {
      about: 'Razor-sharp icy-white followspot tracking tightly with almost no lag and a crisp pool rim.',
      colors: ['#7ce8ff', '#1e355e', '#b58cff', '#ffffff'],
      params: { edgeSoftness: 0.25, followLag: 0.05, beamWidth: 0.75, poolRadius: 0.78 },
      speed: 1.15,
    },
    smokyTunnel: {
      about: 'Hazy violet-amber arena entrance with a wide lagging beam, feathered pool and thick chalk dust.',
      colors: ['#b585ff', '#3a225c', '#ff9e5e', '#fff2ff'],
      params: {
        edgeSoftness: 1.9,
        followLag: 0.95,
        beamWidth: 1.6,
        dustCount: 30,
        slideReach: 1.75,
      },
      speed: 0.85,
    },
    quietWalkout: {
      about: 'Intimate compact spotlight slipping out of a narrow curtain gap with no loose arena dust.',
      colors: ['#63ffc8', '#1c4a47', '#7aa8ff', '#f0fff9'],
      params: { stageScale: 0.85, curtainGap: 0.55, poolRadius: 0.7, dustCount: 0 },
      parts: { beamDust: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
