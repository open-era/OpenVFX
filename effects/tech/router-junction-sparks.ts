import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  cabinetBack,
  cabinetBody,
  crossbarCabinet,
  crossbarClackRings,
  crossbarRouteTrace,
  leverGeometry,
} from '../../shapes/tech-router-junction-sparks.ts';

type Params =
  | 'flipDelay'
  | 'barWeight'
  | 'clickVolume'
  | 'barCount'
  | 'cabinetWidth'
  | 'sparkCount'
  | 'sparkReach'
  | 'shiverAmp';

const UP = Math.PI / 2;
const DUR = 1.6;
const FIRST_FLIP = 0.13;
const SNAP_DUR = 0.11;
const CAB_RX = 0.86;
const CAB_RY = 0.48;
/** Local z (toward the viewer) of the drawn faceplate, route trace and clack rings on the solid cabinet. */
const CARD_Z = -0.054;
const ROUTE_Z = -0.047;
const RING_Z = 0.045;
/** Depth (toward the viewer) where junction sparks and glints leave the contact pin. */
const SPARK_Z = 0.085;

/** In-plane swing of lever i: down (pi) when idle, up (0) when latched, with weight-driven overshoot. */
function leverAngle(u: number, i: number, delay: number, weight: number, calmMode: boolean): number {
  const t = u * DUR;
  const local = Math.min(1, Math.max(0, (t - (FIRST_FLIP + i * delay)) / Math.max(SNAP_DUR, 0.02)));
  const inv = 1 - local;
  const prog = 1 - inv * inv * inv;
  let bounce = 0;
  if (!calmMode) {
    const dt = t - (FIRST_FLIP + i * delay + SNAP_DUR * 0.78);
    if (dt >= 0 && dt <= 0.26) bounce = Math.sin(dt * 42) * Math.exp(-dt * 18) * 0.11 * weight;
  }
  return Math.PI * (1 - prog) - bounce;
}

/** Smooth entrance & solid exit envelope for the switching cabinet (0 by u = 0.90 so zero pop/ghost before DUR). */
function cabinetScale(quad: number, flat: boolean): (u: number) => number {
  return (u) => {
    if (u < 0.08) return quad * (0.28 + 0.72 * ease.outBack(u / 0.08));
    if (u <= 0.68) return quad;
    const x = Math.min(1, (u - 0.68) / 0.22);
    const s = 1 - ease.inOut(x);
    return flat && s < 0.14 ? 0 : quad * Math.max(0, s);
  };
}

/** Mechanical shiver offset of the cabinet frame in world units at each crossbar snap. */
function frameShiver(
  count: number,
  delay: number,
  amp: number,
  calmMode: boolean,
): (u: number) => readonly [number, number] {
  if (calmMode || amp <= 0) return () => [0, 0];
  return (u) => {
    const t = u * DUR;
    let dx = 0;
    let dy = 0;
    for (let i = 0; i < count; i += 1) {
      const dt = t - (FIRST_FLIP + i * delay + SNAP_DUR * 0.72);
      if (dt > 0 && dt < 0.16) {
        const env = Math.exp(-dt * 22);
        dy += Math.sin(dt * 70) * env * 0.04 * amp;
        dx += Math.cos(dt * 55 + i) * env * 0.02 * amp;
      }
    }
    return [dx, dy];
  };
}

/** Instantaneous shiver envelope (0..1) driving visual vibration ticks on the cabinet flanks. */
function shiverActivity(count: number, delay: number, calmMode: boolean): (u: number) => number {
  if (calmMode) return () => 0;
  return (u) => {
    const t = u * DUR;
    let peak = 0;
    for (let i = 0; i < count; i += 1) {
      const dt = t - (FIRST_FLIP + i * delay + SNAP_DUR * 0.72);
      if (dt > 0 && dt < 0.16) peak = Math.max(peak, 1 - dt / 0.16);
    }
    return peak;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calmMode: boolean): void {
  const count = Math.round(fx.p.barCount);
  const delay = fx.p.flipDelay;
  const weight = fx.p.barWeight;
  const clickVol = fx.p.clickVolume;
  const cabW = fx.p.cabinetWidth;
  const quad = cabW / CAB_RX;
  const n = fx.intensity;
  const phase = fx.rand.next();

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  const scale = cabinetScale(quad, flat);
  const shiverPos = frameShiver(count, delay, fx.p.shiverAmp * (0.55 + 0.45 * weight), calmMode);
  const vib = shiverActivity(count, delay, calmMode);
  const tNow = (u: number): number => u * DUR;
  const leverSolid = leverGeometry(weight, count);
  /** Place a card on the cabinet face, riding the cabinet's entrance/exit scale and frame shiver. */
  const facePos = (zLocal: number) => (u: number): [number, number, number] => {
    const sp = shiverPos(u);
    return [sp[0], sp[1], zLocal * scale(u)];
  };

  // ---- 0. Solid cabinet chassis and stepped rear service box standing in space behind the drawn faceplate.
  fx.mesh({
    name: 'cabinet',
    geometry: cabinetBody,
    dur: DUR,
    size: scale,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.1,
    emissive: 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'cabinet',
    geometry: cabinetBack,
    dur: DUR,
    size: scale,
    color: 'secondary',
    color2: 'core',
    color3: 'core',
    rim: 0.08,
    emissive: 0,
    fallback: 'none',
  });

  // ---- 1. Switching cabinet frame with recessed lever slots, bus rails, corner rivets & shiver ticks.
  fx.shape(crossbarCabinet, {
    name: 'cabinet',
    dur: DUR,
    pos: facePos(CARD_Z),
    facing: 'upright',
    size: scale,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.14,
    p: { rx: CAB_RX, ry: CAB_RY, count, shiver: calmMode ? 0 : fx.p.shiverAmp, vib, phase },
  });

  // ---- 2. Energized upper route trace, moving directional chevrons & per-slot tally lamps (`accent` hero colour!).
  fx.shape(crossbarRouteTrace, {
    name: 'routeTrace',
    dur: DUR,
    pos: facePos(ROUTE_Z),
    facing: 'upright',
    size: scale,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.76,
    p: {
      rx: CAB_RX,
      ry: CAB_RY,
      count,
      tNow,
      t0: FIRST_FLIP,
      delay,
      snapDur: SNAP_DUR,
      weight,
      surge: calmMode ? 0 : 1,
    },
  });

  // ---- 3. Row of solid pinned brass crossbar levers hinged in their slots, snapping left-to-right from down to up.
  for (let i = 0; i < count; i += 1) {
    const frac = count <= 1 ? 0 : (i / (count - 1)) * 2 - 1;
    fx.mesh({
      name: 'levers',
      geometry: leverSolid,
      dur: DUR,
      size: scale,
      rot: frac < 0 ? Math.PI : 0,
      radius: (u: number) => Math.abs(frac) * CAB_RX * 0.74 * scale(u),
      tilt: (u: number) => leverAngle(u, i, delay, weight, calmMode),
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      rim: 0.3,
      emissive: 0.07,
      fallback: 'none',
    });
  }

  // ---- 4. Crisp acoustic/electrical clack shock-rings expanding from each contact pin (scaled by `clickVolume`).
  fx.shape(crossbarClackRings, {
    name: 'clackRings',
    dur: DUR,
    pos: facePos(RING_Z),
    facing: 'upright',
    size: scale,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.8,
    p: {
      rx: CAB_RX,
      ry: CAB_RY,
      count,
      tNow,
      t0: FIRST_FLIP,
      delay,
      snapDur: SNAP_DUR,
      clickVol,
    },
  });

  // ---- 5. Per-lever kinetic junction spark fans, star glints & metallic clack sounds!
  const span = CAB_RX * 0.74 * quad;
  const contactY = CAB_RY * 0.42 * quad;
  const perBarSparks = fx.p.sparkCount * n;
  const reach = fx.p.sparkReach;
  const sparkGrav = 6.5 * (0.75 + 0.25 * weight);

  for (let i = 0; i < count; i += 1) {
    const frac = count <= 1 ? 0 : (i / (count - 1)) * 2 - 1;
    const sx = frac * span;
    const hitAt = FIRST_FLIP + i * delay + SNAP_DUR * 0.72;

    // Hot junction contact sparks leaping upward & outward past the cabinet bezel and arcing down under real gravity.
    if (perBarSparks > 0) {
      fx.sprites({
        name: 'sparks',
        at: hitAt,
        sprite: 'spark',
        count: Math.max(1, Math.round(perBarSparks)),
        emit: 0.025,
        life: [0.22, 0.36],
        from: { shape: 'point', at: [sx, contactY] },
        dir: UP + frac * 0.28,
        spread: 1.55,
        speed: [2.1 * reach, 4.1 * reach],
        gravity: sparkGrav,
        drag: 1.6,
        rot: 'velocity',
        size: [0.055, 0.088],
        aspect: [2.4, 4.0],
        sizeOver: keys([0, 0.85], [0.15, 1], [0.76, 0.72], [1, 0]),
        alphaOver: pix ? undefined : fade(0.05, 0.36),
        depthOffset: (p) => SPARK_Z + (0.15 + 0.7 * p.r[3]) * 0.42 * p.u,
        color: ['core', 'accent', 'primary'],
        glow: 1,
      });
    }

    // Crisp contact star-flares popping at the latched pin.
    fx.sprites({
      name: 'glints',
      at: hitAt,
      sprite: 'flare',
      count: Math.max(2, Math.round(2.5 * n)),
      emit: 0.03,
      life: [0.18, 0.3],
      from: { shape: 'disc', r: 0.09 * quad, at: [sx, contactY] },
      dir: UP,
      spread: 1.8,
      speed: [0.25, 0.65],
      gravity: -0.5,
      drag: 2.0,
      rot: [-0.4, 0.4],
      size: [0.085, 0.14],
      sizeOver: keys([0, 0.25], [0.22, 1], [0.7, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      depthOffset: (p) => SPARK_Z + (p.r[3] - 0.5) * 0.1,
      color: ['core', 'accent'],
      glow: 0.9,
    });

    // Metallic switch clack sound per crossbar snap.
    fx.sound('hit', {
      at: hitAt,
      pitch: (1.35 + i * 0.07) / (0.78 + 0.22 * weight),
      volume: Math.min(1, 0.32 * clickVol),
    });
    if (i === count - 1) {
      fx.sound('zap', {
        at: hitAt + 0.02,
        pitch: 1.15,
        volume: Math.min(1, 0.36 * clickVol),
      });
    }
  }

  // Subtle frame shiver trauma on the first and final crossbar latches (automatically cleared in reduced motion).
  const finalAt = FIRST_FLIP + (count - 1) * delay + SNAP_DUR * 0.72;
  if (fx.p.shiverAmp > 0) {
    fx.feel({ at: FIRST_FLIP + SNAP_DUR * 0.72, shake: Math.min(0.22, 0.055 * weight * fx.p.shiverAmp) });
    fx.feel({ at: finalAt, shake: Math.min(0.28, 0.085 * weight * fx.p.shiverAmp), zoom: 0.015 });
  }

  // Pulsed junction light illuminating the cabinet during the cascade, fading cleanly to zero before DUR.
  fx.light({
    name: 'light',
    dur: DUR,
    pos: [0, contactY],
    color: 'accent',
    intensity: keys([0, 0], [0.1, 0.7], [0.55, 1.15], [0.72, 0.72], [0.87, 0], [1, 0]),
    radius: cabW * 2.5,
  });
}

export default defineEffect({
  id: 'tech.router-junction-sparks',
  title: 'Router Junction Sparks',
  category: 'tech',
  kind: 'wave',
  use: 'A row of pinned brass crossbar levers in a switching cabinet snaps over left to right with metallic clacks, frame shiver, route traces and contact sparks; play when a circuit, relay or route locks in.',
  find: {
    en: [
      'router junction',
      'crossbar switch',
      'brass levers',
      'switch cabinet',
      'relay snap',
      'junction sparks',
      'circuit route',
      'mechanical clack',
      'switchboard',
    ],
    zh: ['路由接线火花', '纵横开关', '黄铜拨杆', '配电柜', '继电器吸合', '电路接通'],
  },
  events: ['ui.confirm', 'ui.ready', 'ui.select'],
  timing: 'once',
  duration: DUR,
  extent: 2.3,
  extentMax: 3.7,
  elemental: true,
  source: 'router-junction-sparks/brass-crossbar-snap-row',
  params: {
    flipDelay: {
      default: 0.1,
      min: 0.04,
      max: 0.145,
      about: 'Seconds between consecutive brass crossbar levers snapping over from left to right.',
    },
    barWeight: {
      default: 1.0,
      min: 0.55,
      max: 1.65,
      about: 'Heft and paddle thickness of each brass crossbar lever, plus its snap overshoot and frame shiver.',
    },
    clickVolume: {
      default: 1.0,
      min: 0.25,
      max: 2.0,
      about: 'Loudness of each metallic switch clack and size of the crisp acoustic snap rings pulsing from each contact pin.',
    },
    barCount: {
      default: 5,
      min: 3,
      max: 7,
      about: 'Number of pinned crossbar levers across the switching cabinet; rounded to a whole number.',
    },
    cabinetWidth: {
      default: 1.75,
      min: 1.05,
      max: 2.55,
      about: 'Half-width of the switching cabinet housing in units.',
    },
    sparkCount: {
      default: 7,
      min: 0,
      max: 16,
      about: 'Hot metallic sparks thrown from each crossbar contact as it snaps shut; 0 for none.',
    },
    sparkReach: {
      default: 1.0,
      min: 0.5,
      max: 1.6,
      about: 'Launch speed and reach of the junction sparks spraying from each contact terminal.',
    },
    shiverAmp: {
      default: 1.0,
      min: 0,
      max: 2.2,
      about: 'Strength of the mechanical frame shiver and side vibration ticks on each crossbar clack; 0 holds the frame still.',
    },
  },
  variants: {
    brassRelay: {
      about: 'A vintage burnished brass telegraph rack: warm gold levers, deep bronze cabinet, hefty paddles and crisp heavy clacks.',
      colors: ['#f5b83d', '#4a3520', '#ff6e3a'],
      params: { barWeight: 1.45, clickVolume: 1.45, sparkCount: 10 },
    },
    neonTrunk: {
      about: 'A high-speed seven-switch fiber trunk: rapid-fire cyan-violet cascade with lime-yellow route trace and brisk sparks.',
      colors: ['#38e8ff', '#3a228a', '#d8ff4a'],
      params: { barCount: 7, flipDelay: 0.045, barWeight: 0.72, sparkCount: 12, sparkReach: 1.35 },
    },
    faultTrip: {
      about: 'An urgent overload breaker cascade: crimson-amber switchgear throwing huge clack rings, heavy frame shudder and wide sparks.',
      colors: ['#ff453a', '#4d1424', '#ffd60a'],
      params: { barWeight: 1.55, clickVolume: 1.85, shiverAmp: 2.0, sparkCount: 14, sparkReach: 1.45 },
    },
    quietPatch: {
      about: 'A compact hushed three-switch sub-panel in cool steel-blue with slender toggles, soft pings and no sparks.',
      colors: ['#7eb8ff', '#283655', '#a8f0d8'],
      params: { barCount: 3, cabinetWidth: 1.2, barWeight: 0.65, clickVolume: 0.4, sparkCount: 0 },
    },
    heavyMatrix: {
      about: 'An oversized wide industrial busbar bank snapping slowly and deliberately with deep metallic pitch.',
      speed: 0.8,
      pitch: 0.72,
      params: { cabinetWidth: 2.35, barCount: 6, flipDelay: 0.13, barWeight: 1.5 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
