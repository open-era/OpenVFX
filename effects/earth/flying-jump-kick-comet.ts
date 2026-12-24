import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { matCracks, tightenRing } from '../../shapes/earth-flying-jump-kick-comet.ts';

type Params =
  | 'dustCount'
  | 'gatherRadius'
  | 'groundGlow'
  | 'crackCount'
  | 'crackWidth'
  | 'gritLift'
  | 'coilTightness'
  | 'sparkCount';

const DURATION = 0.88;
const UP = Math.PI / 2;

function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.gatherRadius;
  const k = fx.intensity;
  const glowAmt = fx.p.groundGlow;
  const cracksN = Math.round(fx.p.crackCount);
  const wScale = fx.p.crackWidth;
  const lift = fx.p.gritLift;
  const tight = fx.p.coilTightness;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Ground quad sized with generous margin around the ring and cracks so no halo ever clips a quad edge.
  const groundQuad = R * 1.44;
  // Minimum radius after tightening: tighter coil pulls closer to the heels.
  const endRad = 0.74 - 0.5 * tight;

  // ---- 1. Ground glow: warm energy building beneath the mat cracks as the stance loads.
  if (glowAmt > 0.01) {
    const glowQuad = R * (0.7 + 0.24 * glowAmt);
    if (soft) {
      fx.shape(glow, {
        name: 'groundGlow',
        at: 0.06,
        dur: 0.74,
        space: 'ground',
        size: (u) => glowQuad * (0.48 + 0.52 * ease.outCubic(Math.min(1, u / 0.62))),
        color: 'secondary',
        color2: 'accent',
        glow: 0.85,
        alpha: keys([0, 0], [0.24, 0.34 * Math.min(1.25, glowAmt)], [0.64, 0.66 * Math.min(1.2, glowAmt)], [0.88, 0.14], [1, 0]),
        p: { radius: 0.86, power: 1.9 },
      });
    } else {
      // Flat themes draw a crisp hearth disc that grows and shrinks cleanly with zero faint ghosting.
      fx.shape(disc, {
        name: 'groundGlow',
        at: 0.06,
        dur: 0.72,
        space: 'ground',
        size: glowQuad * 0.54,
        color: 'secondary',
        color2: 'accent',
        glow: 0.25,
        p: {
          radius: keys([0, 0], [0.18, 0.38], [0.64, 0.72], [0.86, 0.25], [1, 0]),
          hole: keys([0, 0], [0.64, 0.1], [0.9, 0.22], [1, 0]),
          bloom: 0,
        },
      });
    }
    fx.light({
      name: 'groundGlow',
      at: 0.06,
      dur: 0.76,
      pos: [0, 0.15],
      color: 'accent',
      intensity: keys([0, 0], [0.64, 1.15 * glowAmt], [1, 0]),
      radius: R * 2.8,
    });
  }

  // ---- 2. Mat cracks: jagged fractures opening under the heels and glowing warm at peak coil.
  const crackBaseW = (flat ? 0.058 : 0.045) * wScale * Math.sqrt(chunk);
  fx.shape(matCracks, {
    name: 'cracks',
    at: 0.05,
    dur: 0.75,
    space: 'ground',
    size: groundQuad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.65,
    alpha: flat ? 1 : keys([0, 0], [0.14, 0.88], [0.66, 1], [0.88, 0.45], [1, 0]),
    p: {
      radius: keys([0, 0.26], [0.26, 0.62], [0.66, 0.74], [0.88, 0.44], [1, 0]),
      cracks: cracksN,
      width: keys([0, crackBaseW * 0.52], [0.16, crackBaseW * 0.86], [0.66, crackBaseW * 1.15], [0.86, crackBaseW * 0.48], [1, 0]),
      glow: (u) => Math.max(0.15, glowAmt) * keys([0, 0.25], [0.64, 1.2], [0.9, 0.3], [1, 0])(u),
      tighten: (u) => tight * ease.inOut(Math.min(1, u / 0.74)),
      bloom: soft ? 0.8 : 0,
    },
  });

  // ---- 3. Tightening heel ring: starts bold at gatherRadius, draws tight around the feet, then pinches shut.
  const ringBaseW = (flat ? 0.076 : 0.054) * wScale * Math.sqrt(chunk);
  fx.shape(tightenRing, {
    name: 'gatherRing',
    at: 0,
    dur: 0.74,
    space: 'ground',
    size: groundQuad,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    glow: 0.75,
    alpha: flat ? 1 : keys([0, 0.55], [0.1, 0.94], [0.68, 1], [0.9, 0.4], [1, 0]),
    p: {
      radius: (u) => {
        if (calm) return 0.68 - 0.2 * tight * ease.inOut(u);
        const p = Math.min(1, u / 0.82);
        return 0.74 - (0.74 - endRad) * ease.inOut(p);
      },
      width: keys([0, ringBaseW * 0.82], [0.12, ringBaseW * 0.95], [0.62, ringBaseW * 1.18], [0.84, ringBaseW * 0.56], [1, 0]),
      grit: calm ? 0.25 : 0.62,
      spin: calm ? 0 : ramp(0, 0.85 * tight, ease.inOut),
      bloom: soft ? 0.78 : 0,
    },
  });

  // ---- 4. Coiled stance ribbons: two symmetric ground-level arcs tightening inward toward the heels.
  const arcBaseW = 0.115 * wScale * (flat ? 1.15 : 1);
  const startAngle = fx.rand.angle();
  for (let side = 0; side < 2; side++) {
    const a0 = startAngle + side * Math.PI;
    const sweep = (calm ? 0.75 : 1.55) * (0.55 + 0.45 * tight);
    fx.ribbon({
      name: 'coilArcs',
      at: 0.07 + side * 0.03,
      dur: 0.62,
      space: 'ground',
      path: (s, u) => {
        const shrink = calm ? 1 - 0.28 * tight * u : 1 - 0.66 * tight * ease.inOut(u);
        const rad = R * (0.98 - 0.22 * s) * shrink;
        const ang = a0 + s * sweep + (calm ? 0.15 : 0.65) * u;
        return [Math.cos(ang) * rad, Math.sin(ang) * rad];
      },
      head: ramp(0.18, 1, ease.outCubic),
      tail: keys([0, 0], [0.35, 0.08], [0.78, 0.55], [1, 1]),
      width: keys([0, 0], [0.18, arcBaseW], [0.7, arcBaseW * 0.9], [1, 0]),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'accent'],
      alpha: flat ? 1 : keys([0, 0], [0.15, 0.9], [0.75, 0.85], [1, 0]),
      glow: 0.7,
      segments: 18,
    });
  }

  // ---- 5. Loose grit chips: floor-skittering grit on the ground ring + lifted chips arcing under real gravity.
  const gritTotal = Math.max(6, Math.round(fx.p.dustCount * 0.6 * k));
  const floorGrit = Math.max(3, Math.round(gritTotal * 0.42));
  const airGrit = Math.max(3, gritTotal - floorGrit);
  const gritSizeOver = pix
    ? keys([0, 0.5], [0.16, 1], [0.74, 0.75], [1, 0])
    : keys([0, 0.4], [0.16, 1], [0.76, 0.7], [1, 0.1]);
  const dustAlphaOver = pix ? undefined : fade(0.1, 0.36);

  // Skittering grit hugging the ground ring so side-view (squash 0.45) stays grounded on the mat.
  fx.sprites({
    name: 'grit',
    at: 0.02,
    emit: 0.16,
    space: 'ground',
    sprite: 'shard',
    count: floorGrit,
    life: [0.32, 0.54],
    from: { shape: 'ring', r: R * 0.96 },
    speed: [0.15, 0.55],
    drag: 2.2,
    orbit: calm ? 0 : [0.5 * tight, 1.3 * tight],
    pull: { to: [0, 0], over: (u) => (calm ? 0.32 : 0.76) * tight * ease.inCubic(u) },
    size: [0.05, 0.095],
    aspect: [1.1, 1.7],
    rot: [0, TAU],
    spin: calm ? [-1, 1] : [-5, 5],
    sizeOver: gritSizeOver,
    alphaOver: dustAlphaOver,
    color: ['accent', 'primary', 'secondary'],
    glow: 0.35,
  });

  // Lifted grit kicked up off the mat from a low heel band, arcing under real gravity and pulling inward.
  fx.sprites({
    name: 'grit',
    at: 0.02,
    emit: 0.18,
    sprite: 'shard',
    count: airGrit,
    life: [0.34, 0.56],
    from: { shape: 'box', w: R * 1.9, h: R * 0.38, at: [0, -0.04] },
    dir: UP,
    spread: calm ? 0.45 : 0.85,
    speed: calm ? [0.7 * lift, 1.25 * lift] : [1.45 * lift, 2.65 * lift],
    gravity: 6.4,
    drag: 1.7,
    pull: { to: [0, 0.04], over: (u) => (calm ? 0.32 : 0.72) * tight * ease.inCubic(u) },
    size: [0.05, 0.105],
    aspect: [1.1, 1.8],
    rot: [0, TAU],
    spin: calm ? [-1.5, 1.5] : [-6.5, 6.5],
    sizeOver: gritSizeOver,
    alphaOver: dustAlphaOver,
    color: ['accent', 'primary', 'secondary'],
    glow: 0.35,
  });

  // ---- 6. Dry training-mat dust puffs: lifting from the heel band and tightening inward toward the feet.
  const puffCount = Math.max(4, Math.round(fx.p.dustCount * 0.44 * k));
  fx.sprites({
    name: 'dust',
    at: 0.04,
    emit: 0.18,
    sprite: 'puff',
    count: puffCount,
    life: [0.32, 0.54],
    from: { shape: 'box', w: R * 1.8, h: R * 0.36, at: [0, -0.02] },
    dir: UP,
    spread: calm ? 0.55 : 1.05,
    speed: calm ? [0.45 * lift, 0.9 * lift] : [0.9 * lift, 1.75 * lift],
    gravity: 2.2,
    drag: 2.5,
    pull: { to: [0, 0.06], over: (u) => (calm ? 0.28 : 0.68) * tight * ease.in(u) },
    size: [0.095, 0.175],
    rot: [0, TAU],
    spin: calm ? [-0.6, 0.6] : [-2.2, 2.2],
    sizeOver: pix ? keys([0, 0.45], [0.22, 1], [0.74, 0.65], [1, 0]) : keys([0, 0.35], [0.24, 1], [0.78, 0.72], [1, 0.1]),
    alphaOver: pix ? undefined : fade(0.14, 0.42),
    color: ['secondary', 'primary'],
    glow: 0.2,
  });

  // ---- 7. Warm coil sparks: buoyant embers lifting out of the glowing mat cracks as weight peaks.
  if (fx.p.sparkCount >= 1) {
    fx.sprites({
      name: 'sparks',
      at: 0.2,
      emit: 0.22,
      sprite: 'spark',
      count: Math.round(fx.p.sparkCount * k),
      life: [0.2, 0.34],
      from: { shape: 'box', w: R * 0.95, h: R * 0.26, at: [0, 0.02] },
      dir: UP,
      spread: calm ? 0.32 : 0.62,
      speed: calm ? [0.8 * lift, 1.45 * lift] : [1.45 * lift, 2.75 * lift],
      gravity: -2.4,
      drag: 1.9,
      pull: { to: [0, 0.5 * lift], over: (u) => (calm ? 0.2 : 0.38) * tight * ease.in(u) },
      size: [0.05, 0.085],
      aspect: [1.8, 3.3],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.55], [1, 0]) : keys([0, 0.35], [0.18, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: ['core', 'accent', 'primary'],
      glow: 0.95,
    });
  }

  // ---- Timing, feel & sound
  fx.signal('coiled', 0.58);
  fx.feel({ at: 0.08, shake: 0.12 });
  fx.feel({ at: 0.54, shake: 0.09, zoom: 0.025 });
  fx.sound('heavy', { at: 0.04, volume: 0.45, pitch: 0.92 });
  fx.sound('charge', { at: 0.1, volume: 0.58, pitch: 0.86 });
  fx.sound('whoosh', { at: 0.52, volume: 0.52, pitch: 1.15 });
}

export default defineEffect({
  id: 'earth.flying-jump-kick-comet',
  title: 'Flying Jump Kick Comet',
  category: 'earth',
  kind: 'rings',
  objects: [],
  use: 'A fighter crouches low on a dry mat before a leap: loose grit lifts in a ring around the heels and tightens inward while a warm glow builds in the mat cracks.',
  find: {
    en: ['crouch dust', 'flying jump kick', 'coil stance', 'heel grit', 'mat cracks', 'leap charge', 'earth gather', 'martial arts crouch'],
    zh: ['蓄力起跳', '飞踢尘环', '地面裂纹', '下蹲聚势', '飞跃蓄力'],
  },
  events: ['jump', 'footstep', 'charge.release'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [0, 0.22],
  extentMax: 3.6,
  elemental: true,
  params: {
    dustCount: { default: 26, min: 8, max: 64, about: 'Total loose grit chips and dry dust puffs lifted around the heels.' },
    gatherRadius: { default: 1.25, min: 0.75, max: 2.1, about: 'Starting radius of the heel dust ring in units before it tightens inward.' },
    groundGlow: { default: 1, min: 0, max: 2, about: 'Warmth and size of the glow building in the mat cracks; 0 for none.' },
    crackCount: { default: 8, min: 4, max: 14, about: 'Number of radial pressure cracks fracturing across the training mat.' },
    crackWidth: { default: 1, min: 0.5, max: 2, about: 'Width of the mat cracks, tightening ring and coil arcs, as a share of normal width.' },
    gritLift: { default: 1, min: 0.45, max: 1.8, about: 'How high loose grit, dust puffs and sparks lift off the mat.' },
    coilTightness: { default: 0.78, min: 0.25, max: 1, about: 'How tightly the dust ring, ribbons and grit draw inward toward the feet.' },
    sparkCount: { default: 14, min: 0, max: 36, about: 'Warm sparks rising from the glowing cracks at peak coil; 0 for none.' },
  },
  variants: {
    amberForge: {
      about: 'A scorched bronze stance: molten amber cracks, intense ground glow and a dense rise of sparks.',
      colors: ['#ff8a1f', '#b83200', '#ffe066'],
      params: { groundGlow: 1.8, crackCount: 12, crackWidth: 1.5, sparkCount: 30 },
    },
    dryChalk: {
      about: 'A bare dojo crouch: wide chalky dust clouds lifting high with no glowing cracks or sparks.',
      colors: ['#d8cbb4', '#8e7d65', '#f5eedc'],
      params: { dustCount: 54, gatherRadius: 1.65, gritLift: 1.45, groundGlow: 0, sparkCount: 0 },
      parts: { cracks: { off: true } },
    },
    jadeCoil: {
      about: 'A tight crane stance in jade: a narrow, fast inward snap with crisp ribbons and compact grit.',
      colors: ['#2fe6a8', '#0e7a62', '#b8ffea'],
      speed: 1.25,
      params: { gatherRadius: 0.9, coilTightness: 1, crackCount: 6, dustCount: 16, sparkCount: 20 },
    },
    ironStomp: {
      about: 'A heavy iron-stance coil: wide thick radial fractures, slow weight gather and stronger tremor.',
      colors: ['#ff5533', '#5c2c24', '#ffb84d'],
      speed: 0.78,
      shake: 1.8,
      params: { gatherRadius: 1.85, crackCount: 14, crackWidth: 1.8, dustCount: 44, gritLift: 1.2, groundGlow: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
