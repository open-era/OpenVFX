import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { clampJaws, pivotBead } from '../../shapes/tech-clamp-meter-jaws-close.ts';

type Params = 'jawSize' | 'swingSpeed' | 'hingeGlow' | 'jawGap' | 'jawThickness' | 'fluxArcs' | 'sparks' | 'fieldMotes';

const DURATION = 1.05;
const ROOM = 1.22;
const UP = Math.PI / 2;

/** Overall pop-in / clean shrink-out envelope (0.15 -> 1 -> 0 by u = 0.94 so flat themes end with zero ghost). */
function clampEnvelope(u: number, calm: boolean): number {
  if (u < 0.1) {
    const t = u / 0.1;
    return 0.2 + 0.8 * (calm ? ease.outCubic(t) : ease.outBack(t));
  }
  if (u < 0.74) return 1;
  if (u < 0.94) {
    return 1 - ease.in(clamp01((u - 0.74) / 0.2));
  }
  return 0;
}

/** Both full and reduced-motion versions share one builder; `calm` removes click rebound and camera shake while keeping the mechanical close crisp. */
function make(fx: Fx<Params>, calm: boolean): void {
  const S = fx.p.jawSize;
  const speed = fx.p.swingSpeed;
  const glowAmt = fx.p.hingeGlow;
  const gap = fx.p.jawGap;
  const thick = fx.p.jawThickness;
  const fluxScale = fx.p.fluxArcs;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = soft && fx.look.backdrop === 'light' ? 1 : 0;

  // Timing of the jaw snap: opens to a wide V by u = 0.14, then accelerates shut by snapU (0.28..0.58).
  const openU = 0.14;
  const snapU = Math.min(0.58, Math.max(0.28, openU + 0.28 / speed));
  const snapT = snapU * DURATION;
  const maxAngle = 0.22 + 0.28 * gap;

  const jawAngle = (u: number): number => {
    if (u < openU) {
      return maxAngle * (0.25 + 0.75 * ease.outCubic(u / openU));
    }
    if (u < snapU) {
      const t = (u - openU) / Math.max(0.01, snapU - openU);
      return maxAngle * (1 - ease.inCubic(t));
    }
    // Brief tactile latch micro-rebound right after snapping shut.
    if (!calm && u < snapU + 0.05) {
      const t = (u - snapU) / 0.05;
      return 0.03 * Math.sin(t * Math.PI);
    }
    return 0;
  };

  // Mating-seam flare flashes crisply when the two jaws lock together, then clears cleanly so no tiny cross lingers.
  const seamFlash = (u: number): number => {
    const endU = Math.min(0.82, snapU + 0.22);
    if (u < snapU - 0.02 || u > endU) return 0;
    if (u < snapU + 0.05) {
      return ease.outCubic(clamp01((u - (snapU - 0.02)) / 0.07)) * (0.9 + 0.45 * glowAmt);
    }
    const t = (u - (snapU + 0.05)) / Math.max(0.01, endU - (snapU + 0.05));
    return (0.9 + 0.45 * glowAmt) * (1 - ease.out(clamp01(t)));
  };

  // Quad half-size of the clamp assembly.
  const quad = S * 1.12;
  const wireCenter: Vec2 = [0, 0.14 * quad];
  const seamPos: Vec2 = [0, 0.64 * quad];
  const pivotPos: Vec2 = [0, -0.44 * quad];

  // ---- 1. Hinged Clamp-Meter Jaws (open to V, swing shut around wire, hold locked, retract cleanly)
  fx.shape(clampJaws, {
    name: 'jaws',
    size: quad,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.52 : 0.12,
    alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0.4], [0.05, 1], [0.88, 1], [0.95, 0]),
    p: {
      angle: jawAngle,
      thick,
      scale: (u) => clampEnvelope(u, calm),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  // ---- 2. Warm Pivot-Pin Light Bead & Top Mating-Seam Lock Flare + Light
  fx.shape(pivotBead, {
    name: 'pivotBead',
    size: quad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.95 : 0.22,
    alpha: flat ? (u) => (u < 0.94 ? 1 : 0) : keys([0, 0.3], [0.06, 1], [0.88, 1], [0.95, 0]),
    p: {
      pinGlow: (u) => glowAmt * (0.65 + 0.55 * ease.out(clamp01(u / Math.max(0.1, snapU)))),
      beadAngle: (u) => phase * TAU + (calm ? 0.8 : 2.2) * TAU * ease.inOut(clamp01(u / 0.85)),
      seamFlash,
      scale: (u) => clampEnvelope(u, calm),
      solid: flat ? 1 : 0,
      onLight,
    },
  });

  fx.light({
    name: 'pivotBead',
    pos: wireCenter,
    color: 'accent',
    intensity: (u) => (0.35 + 0.5 * glowAmt) * (u >= snapU ? keys([0, 1.3], [0.4, 0.8], [1, 0])(clamp01((u - snapU) / (0.94 - snapU))) : 0.55),
    radius: S * 3.0,
  });

  // ---- 3. Sweeping Magnetic Flux Arcs curving inside the closed jaw aperture around the invisible wire
  const arcStart = snapT * 0.62;
  const arcDur = Math.max(0.28, DURATION * 0.9 - arcStart);
  const arcWidth = (0.075 + 0.055 * fluxScale) * (flat ? 1.2 : 1) * (S / 1.35);
  const arcR = 0.28 * quad * (0.85 + 0.14 * fluxScale);
  const arcSpecs = [
    { side: 1, rMul: 1.0, phaseOff: 0, color: ['core', 'accent', 'primary'] as const },
    { side: -1, rMul: 0.78, phaseOff: Math.PI, color: ['secondary', 'accent', 'core'] as const },
  ];

  for (const arc of arcSpecs) {
    fx.ribbon({
      name: 'fluxArcs',
      at: arcStart,
      dur: arcDur,
      path: (s, u) => {
        const spin = (calm ? 0.2 : 1.1) * arc.side * u * Math.PI + arc.phaseOff + phase * TAU;
        const a = spin + (s - 0.5) * Math.PI * (0.95 + 0.35 * fluxScale);
        const rad = arcR * arc.rMul * (0.85 + 0.15 * Math.sin(u * Math.PI));
        return [wireCenter[0] + Math.cos(a) * rad, wireCenter[1] + Math.sin(a) * rad * 1.12];
      },
      head: ramp(0.1, 1, ease.outCubic),
      tail: keys([0, 0], [0.68, 0], [0.96, 1]),
      width: (u) => {
        if (u > 0.96) return 0;
        const env = u < 0.2 ? ease.out(u / 0.2) : u > 0.72 ? 1 - ease.in((u - 0.72) / 0.24) : 1;
        return arcWidth * env;
      },
      taper: (s) => 0.15 + 0.85 * Math.sin(s * Math.PI),
      color: arc.color,
      alpha: flat ? (u) => (u < 0.96 ? 1 : 0) : keys([0, 0.3], [0.15, 0.95], [0.82, 0.9], [0.96, 0]),
      glow: soft ? 0.95 : 0.22,
      segments: 24,
    });
  }

  // ---- 4. Electromagnetic Lock-Up Flux Ring snapping outward the exact instant the jaws meet
  const ringSize = S * 1.18 * (flat ? 1 : ROOM);
  const ringScale = flat ? 1 : 1 / ROOM;
  const ringDur = Math.min(0.36, DURATION * 0.94 - snapT);
  if (flat) {
    fx.shape(solidRing, {
      name: 'fluxRing',
      at: snapT,
      dur: ringDur,
      pos: wireCenter,
      size: ringSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: { radius: ramp(0.22, 0.92, ease.outCubic), width: ramp(0.095 * chunk, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'fluxRing',
      at: snapT,
      dur: ringDur,
      pos: wireCenter,
      size: ringSize,
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.92,
      alpha: fall(0.22, ease.out),
      p: {
        radius: ramp(0.22 * ringScale, 0.92 * ringScale, ease.outCubic),
        width: ramp(0.13 * ringScale, 0.025 * ringScale, ease.out),
      },
    });
  }

  // ---- 5. Metallic Contact Sparks snapping off the top mating seam & lower pivot pin on lock-up
  const sparkMaxLife = Math.max(0.2, Math.min(0.3, DURATION * 0.88 - snapT - 0.04));
  if (fx.p.sparks > 0) {
    const sparkCount = fx.p.sparks * k;
    const sparkSizeOver = pix ? keys([0, 0.4], [0.18, 1], [0.75, 0.8], [1, 0]) : fall(0.35);
    const sparkAlphaOver = pix ? undefined : fade(0.04, 0.4);
    fx.sprites({
      name: 'sparks',
      at: snapT,
      sprite: 'spark',
      count: sparkCount * 0.65,
      emit: 0.04,
      life: [sparkMaxLife * 0.55, sparkMaxLife],
      from: { shape: 'line', from: [seamPos[0] - 0.06, seamPos[1]], to: [seamPos[0] + 0.06, seamPos[1]] },
      dir: UP,
      spread: 2.2,
      speed: [1.8 * S, 3.6 * S],
      gravity: 6.2 * S,
      drag: 3.8,
      size: [0.05 * S, 0.08 * S],
      aspect: [2.2, 3.6],
      rot: 'velocity',
      sizeOver: sparkSizeOver,
      alphaOver: sparkAlphaOver,
      color: ['core', 'accent', 'primary'],
      glow: soft ? 1 : 0.22,
    });
    fx.sprites({
      name: 'sparks',
      at: snapT,
      sprite: 'flare',
      count: sparkCount * 0.35,
      emit: 0.05,
      life: [sparkMaxLife * 0.5, sparkMaxLife * 0.9],
      from: { shape: 'ring', r: 0.12 * quad, at: pivotPos },
      speed: [0.8 * S, 1.8 * S],
      gravity: 4.0 * S,
      drag: 4.0,
      size: [0.085 * S, 0.14 * S],
      sizeOver: pix ? keys([0, 0.35], [0.22, 1], [0.75, 0.8], [1, 0]) : bump(0.3),
      alphaOver: sparkAlphaOver,
      spin: calm ? 0 : [-3, 3],
      color: ['accent', 'core', 'secondary'],
      glow: soft ? 1 : 0.22,
    });
  }

  // ---- 6. Buoyant Magnetic Dust Motes lifting gently off the locked ferrite jaws
  const moteStart = snapT * 0.85;
  const moteAvail = Math.max(0.24, DURATION * 0.94 - moteStart);
  if (fx.p.fieldMotes > 0) {
    const moteCount = fx.p.fieldMotes * k;
    const moteEmit = Math.min(0.14, moteAvail * 0.32);
    const moteLife = Math.max(0.16, moteAvail - moteEmit);
    const moteSizeOver = pix ? keys([0, 0.35], [0.22, 1], [0.74, 0.8], [1, 0]) : bump(0.35);
    const moteAlphaOver = pix ? undefined : fade(0.12, 0.42);
    fx.sprites({
      name: 'motes',
      at: moteStart,
      sprite: 'mote',
      count: moteCount * 0.65,
      emit: moteEmit,
      life: [moteLife * 0.6, moteLife],
      from: { shape: 'ring', r: 0.46 * quad, at: wireCenter },
      dir: UP,
      spread: 0.9,
      speed: [0.2 * S, 0.55 * S],
      gravity: -1.25 * S,
      drag: 2.0,
      size: [0.055 * S, 0.095 * S],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      wobble: calm ? { amp: 0.015, freq: 0.6 } : { amp: 0.07, freq: 1.2 },
      color: ['core', 'secondary', 'accent'],
      glow: soft ? 0.88 : 0.18,
    });
    fx.sprites({
      name: 'motes',
      at: moteStart + 0.02,
      sprite: 'flare',
      count: moteCount * 0.35,
      emit: moteEmit,
      life: [moteLife * 0.55, moteLife * 0.9],
      from: { shape: 'ring', r: 0.42 * quad, at: wireCenter },
      dir: UP,
      spread: 1.1,
      speed: [0.22 * S, 0.52 * S],
      gravity: -1.05 * S,
      drag: 2.2,
      size: [0.065 * S, 0.11 * S],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      spin: calm ? 0 : [-2.2, 2.2],
      color: ['accent', 'secondary'],
      glow: soft ? 0.9 : 0.2,
    });
  }

  // ---- Audio and crisp mechanical feel synced to the jaw click
  fx.sound('whoosh', { at: 0.08, volume: 0.35, pitch: 1.25 });
  fx.sound('hit', { at: snapT, volume: 0.65, pitch: 1.35 });
  fx.sound('zap', { at: snapT + 0.02, volume: 0.42, pitch: 1.18 });
  if (!calm) {
    fx.feel({ at: snapT, shake: 0.075, zoom: 0.018 });
  }
}

export default defineEffect({
  id: 'tech.clamp-meter-jaws-close',
  title: 'Clamp Meter Jaws Close',
  category: 'tech',
  kind: 'jolt',
  objects: ['jaws'],
  use: 'Two hinged clamp-meter jaws open into a wide V and snap shut around a wire while a warm light bead runs along the pivot pin and magnetic flux arcs lock inside.',
  find: {
    en: ['clamp meter', 'jaws close', 'hinged clamp', 'ammeter', 'electric clamp', 'wire sensor', 'ferrite clamp', 'magnetic lock'],
    zh: ['钳形表', '卡钳闭合', '电流钳', '磁环锁定', '机械夹具'],
  },
  events: ['ui.confirm', 'hit.blocked'],
  timing: 'once',
  duration: DURATION,
  extent: 2.0,
  center: [0, 0.15],
  extentMax: 3.1,
  elemental: true,
  source: 'clamp-meter-jaws-close/clamp-jaw-hinge-swing',
  params: {
    jawSize: { default: 1.35, min: 0.8, max: 1.95, about: 'Overall scale of the hinged clamp-meter jaws and aperture in units.' },
    swingSpeed: { default: 1, min: 0.55, max: 1.8, about: 'How briskly the open clamp jaws snap shut around the wire.' },
    hingeGlow: { default: 1, min: 0.3, max: 2, about: 'Size and radiance of the warm light bead running along the pivot pin and mating seam.' },
    jawGap: { default: 1, min: 0.35, max: 1.7, about: 'How wide the hinged clamp jaws open into a V before swinging shut.' },
    jawThickness: { default: 1, min: 0.6, max: 1.6, about: 'Thickness of the curved insulated clamp arms and inner ferrite core.' },
    fluxArcs: { default: 1, min: 0.25, max: 2, about: 'Width and sweep of the glowing magnetic field arcs gathering inside the jaws.' },
    sparks: { default: 14, min: 0, max: 32, about: 'Contact sparks snapping off the mating seam and pivot pin as the jaws lock; 0 for none.' },
    fieldMotes: { default: 10, min: 0, max: 26, about: 'Buoyant magnetic dust motes lifting off the closed ferrite core; 0 for none.' },
  },
  variants: {
    highVoltage: {
      about: 'A fierce cyan-gold live-wire clamp: wide V-opening, brisk snap, thick glowing flux arcs and dense sparks.',
      colors: ['#2ee8ff', '#1b4f9c', '#ffe44d'],
      speed: 1.2,
      shake: 1.6,
      params: { jawGap: 1.5, swingSpeed: 1.5, fluxArcs: 1.8, sparks: 28, hingeGlow: 1.6 },
    },
    benchYellow: {
      about: 'A classic workshop multimeter clamp: bold amber-orange insulated jaws with steady swing and warm pivot glow.',
      colors: ['#ffaa1d', '#9e4b0c', '#5ce6ff'],
      params: { jawThickness: 1.35, swingSpeed: 0.85, hingeGlow: 1.3, sparks: 10 },
    },
    overload: {
      about: 'A crimson warning clamp lock-up: heavy oversized jaws snapping shut slowly with intense seam flare and no motes.',
      colors: ['#ff3d57', '#6b1028', '#ffcf40'],
      pitch: 0.82,
      params: { jawSize: 1.7, jawThickness: 1.45, swingSpeed: 0.7, hingeGlow: 1.8, fieldMotes: 0 },
      parts: { motes: { off: true }, fluxRing: { hue: 25 } },
    },
    microProbe: {
      about: 'A compact emerald precision clamp: narrow jaw gap, fast crisp click, minimal sparks and no outer flux ring.',
      colors: ['#34e89e', '#0f5c4a', '#b8ff6b'],
      volume: 0.65,
      params: { jawSize: 0.9, jawGap: 0.5, swingSpeed: 1.6, sparks: 6, fluxArcs: 0.65 },
      parts: { fluxRing: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
