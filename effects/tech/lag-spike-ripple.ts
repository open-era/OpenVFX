import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';
import { hallwayShearWall, hallwayShearWarp, lagShearBands } from '../../shapes/tech-lag-spike-ripple.ts';

type Param =
  | 'shearAmount'
  | 'settleFrames'
  | 'wobblePeriod'
  | 'wallSize'
  | 'bandCount'
  | 'echoReach'
  | 'rippleWaves'
  | 'shardRate';

const OPEN = 0.20;

// Stepped hallway wall silhouette (crown cornice, recessed plaster body, floor baseboard plinth) normalized to wallSize.
const WALL_OUTLINE: [number, number][] = [
  [-0.8, -0.565],
  [0.8, -0.565],
  [0.8, -0.424],
  [0.77, -0.424],
  [0.77, 0.431],
  [0.8, 0.431],
  [0.8, 0.557],
  [-0.8, 0.557],
  [-0.8, 0.431],
  [-0.77, 0.431],
  [-0.77, -0.424],
  [-0.8, -0.424],
];

/**
 * Jitter shear on a hallway wall: horizontal slices of a framed plaster wall slide sideways whenever a burst of
 * late data arrives, jutting echo bars and horizontal signal ripples across the frame before easing straight over
 * discrete stepped frames. `calm` reduces shake, removes the scene warp, and eases the sideways jolt.
 */
function buildLagShear(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;

  const wallR = fx.p.wallSize * k;
  const wallY = 0.565 * wallR;
  const wallRecess = wallY * (2 - Math.sqrt(3));
  const wallFrontZ = 0.18 * wallR - wallRecess;
  const bandZ = (0.23 + fx.rand.range(-0.015, 0.015)) * wallR - wallRecess;
  const shear = fx.p.shearAmount * (calm ? 0.5 : 1);
  const settle = Math.round(fx.p.settleFrames);
  const bands = Math.round(fx.p.bandCount);
  // Snap wobble period cleanly to an integer number of bursts per 2 s period so the loop closes seamlessly.
  const cycles = Math.max(1, Math.round(2 / fx.p.wobblePeriod));
  const echo = fx.p.echoReach;
  const ripples = Math.round(fx.p.rippleWaves);
  const shardRate = fx.p.shardRate * (calm ? 0.45 : 1) * n;

  // Live reactive multiplier: a game can push handle.set('lag', 0..2) while playing.
  const liveShear = (): number => shear * Math.max(0.25, Math.min(2.2, fx.input('lag', 1)));

  // Shared seamless stepped-settle curve over layer time u (0..1) matching the GLSL burst envelope.
  const burstEnv = (u: number): number => {
    const ph = (u * cycles) % 1;
    const sp = Math.floor(ph * settle) / Math.max(1, settle);
    return Math.max(0, 1 - sp * 1.18) ** 1.65;
  };

  // Close curves: snap shear straight (0..0.22), collapse cleanly via p.open by e=0.52 while staying 100% solid in flat
  // themes (no ghost fade), then drop frame size & alpha to 0 once already invisible so no-pop-at-end sees 0%.
  const wallClose = {
    size: keys([0, 1], [0.52, 1], [0.66, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.34, 0.9], [0.56, 0], [1, 0]) : keys([0, 1], [0.52, 1], [0.58, 0], [1, 0]),
    p: {
      shear: keys([0, 1], [0.22, 0], [1, 0]),
      open: keys([0, 1], [0.24, 1], [0.52, 0], [1, 0]),
    },
  };

  const echoClose = {
    size: keys([0, 1], [0.46, 1], [0.60, 0], [1, 0]),
    alpha: soft ? keys([0, 1], [0.44, 0], [1, 0]) : keys([0, 1], [0.46, 1], [0.52, 0], [1, 0]),
    p: {
      shear: keys([0, 1], [0.20, 0], [1, 0]),
      open: keys([0, 1], [0.16, 0.85], [0.46, 0], [1, 0]),
    },
  };

  // 1. Optional scene-image horizontal jitter warp for hosts that pass their picture (skipped in reduced motion).
  // Shares the 'hallWall' part name so switching off hallWall disables both the drawn wall and its warp together.
  if (!calm) {
    fx.post(hallwayShearWarp, {
      name: 'hallWall',
      anchored: true,
      fallback: 'none',
      alpha: 1,
      close: { alpha: keys([0, 1], [0.45, 0], [1, 0]) },
      p: {
        width: wallR * 1.15,
        height: wallR * 0.95,
        strength: () => 0.08 * liveShear(),
        bands,
        cycles,
        settle,
      },
    });
  }

  // 2. The framed plaster hallway wall panel slicing sideways on each late-data burst and easing back straight.
  // Flat themes grow open solidly over OPEN and hand off seamlessly to the standing loop.
  const wallQuadW = wallR * 1.24;
  const wallQuadH = wallR * 1.06;
  const wallParams = {
    open: 1,
    shear: liveShear,
    bands,
    cycles,
    settle,
    pulse: (u: number) => burstEnv(u),
  };

  // Solid extruded plaster wall slab behind the shearing face (cornice, body, baseboard plinth standing on y = 0).
  fx.mesh({
    name: 'hallWall',
    at: flat ? OPEN : 0,
    pos: [0, wallRecess, wallY],
    size: wallR,
    geometry: { kind: 'extrude', outline: WALL_OUTLINE, depth: 0.34, bevel: 0.025 },
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    rim: 0.48,
    emissive: soft ? 0.26 : 0,
    alpha: flat ? 1 : 0.96,
    close: { size: wallClose.size, alpha: wallClose.alpha },
    fallback: 'none',
  });

  if (flat) {
    fx.shape(hallwayShearWall, {
      name: 'hallWall',
      loop: false,
      dur: OPEN,
      facing: 'upright',
      pos: [0, wallY, wallFrontZ],
      size: [wallQuadW, wallQuadH],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      close: wallClose,
      p: { ...wallParams, open: ramp(0.22, 1, ease.outCubic) },
    });
  }
  fx.shape(hallwayShearWall, {
    name: 'hallWall',
    at: flat ? OPEN : 0,
    facing: 'upright',
    pos: [0, wallY, wallFrontZ],
    size: [wallQuadW, wallQuadH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.52 : 0,
    close: wallClose,
    p: wallParams,
  });

  // 3. Horizontal glitch-echo bars jutting sideways past the sheared wall edges and stepping back inward.
  if (echo >= 0.05) {
    const echoW = wallR * (1.08 + 0.34 * echo);
    const echoH = wallR * 1.02;
    const echoCount = Math.max(2, Math.min(8, Math.round(bands * 0.65)));
    const echoParams = {
      open: 1,
      shear: liveShear,
      reach: echo,
      bands: echoCount,
      cycles,
      settle,
    };
    if (flat) {
      fx.shape(lagShearBands, {
        name: 'shearBands',
        loop: false,
        dur: OPEN,
        facing: 'upright',
        pos: [0, wallY, bandZ],
        size: [echoW, echoH],
        color: 'accent',
        color2: 'core',
        color3: 'primary',
        glow: 0,
        close: echoClose,
        p: { ...echoParams, open: ramp(0.25, 1, ease.outCubic) },
      });
    }
    fx.shape(lagShearBands, {
      name: 'shearBands',
      at: flat ? OPEN : 0,
      facing: 'upright',
      pos: [0, wallY, bandZ],
      size: [echoW, echoH],
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: soft ? 0.78 : 0,
      close: echoClose,
      p: echoParams,
    });
  }

  // 4. Horizontal signal-ripple ribbons sweeping across the wall, kinking sideways at each burst and vanishing as it settles.
  if (ripples >= 1) {
    const halfSpan = wallR * (0.84 + 0.14 * echo);
    const baseW = (flat ? 0.072 : 0.058) * k;
    for (let i = 0; i < ripples; i += 1) {
      const frac = ripples === 1 ? 0 : (i / (ripples - 1)) * 2 - 1;
      const yBase = wallY + frac * wallR * 0.44;
      const dirSign = i % 2 === 0 ? 1 : -1;
      const phaseShift = (i * 0.23) % 1;

      const wavePath = (s: number, u: number): Vec3 => {
        const env = burstEnv(u);
        const sAmp = liveShear();
        const x = (s * 2 - 1) * halfSpan + dirSign * env * sAmp * 0.16 * wallR;
        // Crisp stepped digital shear-jog pulse sweeping across the horizontal scanline, damping straight.
        const rawStep = Math.sin((s * 2.0 + phaseShift) * TAU);
        const steppedJog = Math.tanh(rawStep * 3.5) * env * sAmp * (calm ? 0.018 : 0.036) * wallR;
        const drift = Math.sin((u * cycles + phaseShift) * TAU) * 0.015 * wallR;
        const z = wallFrontZ + (0.09 + 0.08 * Math.sin(s * Math.PI * 2 + phaseShift * TAU) * env) * wallR;
        return [x, yBase + steppedJog + drift, z];
      };

      fx.ribbon({
        name: 'waveRipples',
        at: flat ? OPEN : 0,
        path: wavePath,
        head: 1,
        tail: 0,
        width: (u) => {
          const e = burstEnv(u);
          if (flat && e < 0.12) return 0;
          return baseW * (0.35 + 0.85 * e) * Math.min(1, e * 4);
        },
        taper: (s) => Math.sin(s * Math.PI) ** 0.45,
        color: i % 2 === 0 ? ['core', 'accent', 'primary'] : ['primary', 'accent', 'secondary'],
        alpha: flat ? 1 : 0.9,
        glow: soft ? 0.85 : 0,
        segments: 16,
        close: {
          size: keys([0, 1], [0.38, 0], [1, 0]),
          alpha: soft ? keys([0, 1], [0.38, 0], [1, 0]) : keys([0, 1], [0.38, 1], [0.44, 0], [1, 0]),
        },
      });
    }
  }

  // 5. Data-burst jitter sparks flicking sideways + gravity-falling plaster/data flecks from sheared seams.
  // Max life 0.5 s divides the 2 s period cleanly so the particle stream closes seamlessly.
  if (shardRate >= 1) {
    const flankX = wallR * 0.72;
    const flankH = wallR * 1.1;
    const dropChunk = 1 / Math.sqrt(fx.look.chunk);

    // Sideways horizontal jitter ticks flicking out from sheared edges.
    fx.sprites({
      name: 'packetSparks',
      sprite: 'spark',
      rate: shardRate * 0.58,
      life: [0.22, 0.5],
      from: { shape: 'box', w: flankX * 1.8, h: flankH, at: [0, wallY] },
      depthOffset: (p) => wallFrontZ + (p.r[3] - 0.5) * 0.75 * wallR * (0.25 + p.u),
      dir: 0,
      spread: 0.45,
      speed: [0.9 * shear, 2.2 * shear],
      drag: 4.5,
      gravity: 1.6,
      size: [0.05 * k * dropChunk, 0.085 * k * dropChunk],
      aspect: pixel ? [1.3, 1.8] : [2.0, 3.6],
      rot: 'velocity',
      sizeOver: flat ? keys([0, 0.5], [0.18, 1], [0.76, 0.5], [0.88, 0], [1, 0]) : bump(0.25),
      alphaOver: flat ? fade(0, 0) : fade(0.08, 0.45),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.9 : 0,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });

    // Plaster & stale-frame flecks dislodged downward by gravity from the vibrating wall seams.
    fx.sprites({
      name: 'packetSparks',
      sprite: 'mote',
      rate: shardRate * 0.42,
      life: [0.28, 0.5],
      from: { shape: 'box', w: flankX * 1.5, h: flankH * 0.85, at: [0, wallY] },
      depthOffset: (p) => wallFrontZ + (p.r[3] - 0.5) * 0.65 * wallR * (0.2 + p.u),
      dir: -Math.PI / 2,
      spread: 0.85,
      speed: [0.25, 0.95],
      drag: 1.2,
      gravity: 4.8,
      size: [0.055 * k * dropChunk, 0.095 * k * dropChunk],
      sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.72, 0.55], [0.85, 0], [1, 0]) : fade(0.1, 0.4),
      alphaOver: flat ? fade(0, 0) : fade(0.1, 0.4),
      color: ['primary', 'secondary', 'accent'],
      glow: soft ? 0.65 : 0,
      close: { size: keys([0, 1], [0.35, 0], [1, 0]) },
    });

    // Crisp snap-straight settle burst when the lag spike ends (finishes cleanly by 0.26 s inside 0.5 s release).
    fx.sprites({
      name: 'packetSparks',
      when: 'stop',
      at: 0.01,
      sprite: 'mote',
      count: Math.max(4, Math.round(shardRate * 0.45)),
      life: [0.12, 0.24],
      from: { shape: 'box', w: flankX * 1.6, h: flankH * 0.9, at: [0, wallY] },
      depthOffset: (p) => wallFrontZ + (p.r[3] - 0.5) * 0.7 * wallR * (0.3 + p.u),
      spread: TAU,
      speed: [0.5, 1.5],
      drag: 4.2,
      gravity: 2.2,
      size: [0.055 * k * dropChunk, 0.09 * k * dropChunk],
      sizeOver: flat ? keys([0, 0.6], [0.2, 1], [0.72, 0.5], [0.84, 0], [1, 0]) : fall(0.3),
      alphaOver: flat ? fade(0, 0) : fall(0.4),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.85 : 0,
    });
  }

  // Soft reactive light pulsing on each data-burst jolt, dimming cleanly over release.
  fx.light({
    name: 'hallWall',
    pos: [0, wallY],
    color: 'accent',
    intensity: (u) => 0.45 + 0.95 * burstEnv(u),
    radius: wallR * 2.4,
    close: { alpha: keys([0, 1], [0.5, 0], [1, 0]) },
  });

  if (!calm) {
    fx.feel({ shake: clamp01(0.08 * shear) });
  }

  fx.sound('charge', { loop: true, pitch: 0.72 + 0.14 * cycles, volume: 0.35 });
  fx.sound('zap', { at: 0.04, pitch: 0.95, volume: 0.42 });
  fx.sound('pop', { when: 'stop', at: 0.04, pitch: 1.18, volume: 0.55 });
}

export default defineEffect({
  id: 'tech.lag-spike-ripple',
  title: 'Lag spike shear',
  category: 'tech',
  kind: 'deform',
  objects: ['hallWall'],
  use: 'A scene wall or hallway jitters sideways in horizontal bands when a burst of late data arrives, easing straight over several stepped frames. Drive live strength with handle.set("lag", n) and call stop() when the connection settles.',
  find: {
    en: ['lag spike', 'jitter shear', 'glitch wall', 'horizontal tear', 'network lag', 'stutter', 'packet loss', 'displacement', 'scanline shear'],
    zh: ['延迟抖动', '画面错位', '网络卡顿', '水平撕裂', '故障错切', '丢包抖动'],
  },
  events: ['debuff.confuse', 'debuff.slow', 'world.quake'],
  timing: 'reactive',
  duration: 2,
  release: 0.5,
  attack: 0.2,
  extent: 2.05,
  // At wallSize 1.9 and echoReach 1.8 the horizontal glitch echo quad reaches ~3.22 units.
  extentMax: 3.45,
  elemental: true,
  needs: ['scene-image'],
  source: 'lag-spike-ripple/jitter-shear-on-a-hallway-wall',
  params: {
    shearAmount: { default: 1.0, min: 0.35, max: 1.8, about: 'How far the hallway wall bands slide sideways on each late-data burst. Live input "lag" scales it too.' },
    settleFrames: { default: 6, min: 2, max: 14, about: 'Number of discrete stepped frames the sheared wall takes to ease back straight after each burst.' },
    wobblePeriod: { default: 1.0, min: 0.5, max: 2.0, about: 'Seconds between late-data shear bursts: 0.5 pulses four times per 2 s loop, 2.0 pulses once.' },
    wallSize: { default: 1.46, min: 0.75, max: 1.9, about: 'Half-size of the sheared hallway wall panel and displacement frame in units.' },
    bandCount: { default: 8, min: 3, max: 16, about: 'How many horizontal shear slices divide the hallway wall during each lag spike.' },
    echoReach: { default: 1.0, min: 0, max: 1.8, about: 'How far horizontal glitch echo bars jut past the sheared wall edges; 0 for none.' },
    rippleWaves: { default: 3, min: 0, max: 5, about: 'How many horizontal signal-ripple ribbons sweep across the sheared wall; 0 for none.' },
    shardRate: { default: 18, min: 0, max: 36, about: 'Jitter sparks and dislodged plaster flecks shed per second from sheared seams; 0 for none.' },
  },
  variants: {
    packetStorm: {
      about: 'A severe high-latency stutter in crimson and cyan with rapid bursts, wide echo bars and dense sparks.',
      colors: ['#ff3b6b', '#4d1b4b', '#5cf2ff', '#ffffff'],
      params: { shearAmount: 1.55, wobblePeriod: 0.5, bandCount: 14, echoReach: 1.5, shardRate: 30 },
    },
    crtDrift: {
      about: 'A warm phosphor-green monitor sway with slow wide bands, long stepped settle and dense scan ribbons.',
      colors: ['#63e6a0', '#1e5c45', '#f5e67a', '#f2fff5'],
      params: { wobblePeriod: 2.0, settleFrames: 12, bandCount: 4, rippleWaves: 5, echoReach: 0.65 },
      speed: 0.8,
    },
    microStutter: {
      about: 'A subtle crisp architectural micro-jitter with narrow slices, quick snap-back and no jitter sparks.',
      colors: ['#7aa7ff', '#283d6e', '#d6e6ff'],
      params: { shearAmount: 0.5, settleFrames: 3, bandCount: 12, echoReach: 0.45, shardRate: 0 },
      parts: { packetSparks: { off: true } },
      scale: 0.85,
    },
    frameDrop: {
      about: 'A heavy violet frame-hold shear in chunky horizontal slabs with bold echo bars and no signal ribbons.',
      colors: ['#b56bff', '#3b1d7a', '#ff9ae8', '#fff0ff'],
      params: { shearAmount: 1.4, settleFrames: 10, bandCount: 5, echoReach: 1.6, rippleWaves: 0 },
      parts: { waveRipples: { off: true } },
      speed: 0.75,
    },
    scoreSparkRipple: {
      about: 'Gold score sparks scatter across three pulsing cyan screen ripples.',
      colors: ['#ffb626', '#ff7338', '#ffe568', '#fffde0'],
      params: { shearAmount: 1.65, settleFrames: 6, wobblePeriod: 0.65, wallSize: 1.6, rippleWaves: 3, shardRate: 36 },
      parts: {
        hallWall: { off: true },
        shearBands: { off: true },
        waveRipples: { size: 1.45, colors: ['#32cbff', '#5288ef', '#6ceeff', '#cefff9'] },
        packetSparks: { size: 1.2 },
      },
      density: 1.85,
      speed: 1.15,
    },
  },
  build(fx) {
    buildLagShear(fx, false);
  },
  reduced(fx) {
    buildLagShear(fx, true);
  },
});
