import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { antennaTipFuzz, rabbitEarRods, tvSetGhostScreen } from '../../shapes/tech-ghosting-double-image-signal.ts';

type Params =
  | 'fuzzDensity'
  | 'rodLength'
  | 'rodSpread'
  | 'nudgeAmount'
  | 'ghostOffset'
  | 'scanRate'
  | 'snowRate'
  | 'setScale';

const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.55;
const DOWN = -Math.PI / 2;

/** Compute the exact left or right antenna rod tip position in effect units anchored at [0, topOfSetY]. */
function rodTipPos(
  side: -1 | 1,
  topOfSetY: number,
  rodQuad: number,
  rodLenUv: number,
  spread: number,
  nudgeRad: number,
  u: number,
): Vec2 {
  const tilt = nudgeRad * (0.5 - 0.5 * Math.cos(u * TAU));
  const ang = Math.PI / 2 - side * spread - tilt;
  const dist = rodLenUv * rodQuad;
  return [Math.cos(ang) * dist, topOfSetY + Math.sin(ang) * dist];
}

/** Smooth closing scale for the cabinet: holds steady until rods retract, then shrinks cleanly to 0. */
function closeCabinet(e: number): number {
  if (e < 0.44) return 1;
  return 1 - ease.in(Math.min(1, (e - 0.44) / 0.34));
}

/** Both normal and reduced-motion versions share one builder; `calm` holds rod nudges and scan bands steady. */
function make(fx: Fx<Params>, calm: boolean): void {
  const fuzz = fx.p.fuzzDensity;
  const rodLenParam = fx.p.rodLength;
  const spread = fx.p.rodSpread;
  const nudge = calm ? 0 : fx.p.nudgeAmount;
  const ghost = fx.p.ghostOffset;
  const scanCycles = calm ? 0 : Math.round(fx.p.scanRate);
  const snowRate = fx.p.snowRate;
  const setS = fx.p.setScale;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Layout geometry: generous wooden CRT TV sits in the lower half; V-rods anchor directly at its top edge.
  const setY = -0.46 * setS;
  const setW = 1.38 * setS;
  const setH = 1.12 * setS;
  const topOfSetY = setY + 0.54 * setS;

  // The whole TV stands in space on separate depth planes: the cabinet face looks straight out from the
  // origin, the rabbit ears and their hanging fuzz sit a little in front, the signal arcs bow out between
  // them and the static snow fans through depth. Flat hosts ignore z, so the 2D picture is unchanged.
  const zFace = 0;
  const zRod = 0.1;
  const zTip = (side: -1 | 1): number => 0.125 + (side > 0 ? 0.045 : 0);

  const rodQuad = (1.12 + 0.62 * rodLenParam) * (0.74 + 0.26 * setS);
  const rodLenUv = Math.min(0.76, 0.36 + 0.26 * rodLenParam);
  const nudgeRad = nudge * 0.12;
  const rodGhostUv = Math.min(0.14, 0.025 + 0.048 * ghost);
  const rodW = Math.min(0.042, 0.02 * (flat ? Math.min(1.4, chunk) : 1));

  const setParams = { ghost, scan: scanCycles, fuzz, phase };
  const rodParams = { len: rodLenUv, spread, nudge: nudgeRad, ghost: rodGhostUv, width: rodW };

  // ---- Opening: TV set pops in while rabbit-ear rods ride its exact top edge and telescope into a V.
  const openStep = (u: number): number => (u < 1 ? 1 : 0);
  const openPop = (u: number): number => 0.36 + 0.64 * ease.outBack(u);
  const openTopY = (u: number): number => setY + 0.54 * setS * openPop(u);

  fx.shape(tvSetGhostScreen, {
    name: 'setCabinet',
    loop: false,
    dur: OPEN,
    pos: [0, setY, zFace],
    facing: 'upright',
    size: [(u) => setW * openPop(u), (u) => setH * openPop(u)],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    alpha: openStep,
    glow: 0.12,
    p: setParams,
  });

  fx.shape(rabbitEarRods, {
    name: 'rabbitEars',
    loop: false,
    dur: OPEN,
    pos: (u): Vec3 => [0, openTopY(u), zRod],
    facing: 'upright',
    size: (u) => rodQuad * (0.6 + 0.4 * ease.outCubic(u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: openStep,
    glow: 0.42,
    p: { ...rodParams, len: (u) => rodLenUv * (0.12 + 0.88 * ease.outCubic(u)), nudge: 0 },
  });

  // ---- Standing loop: wooden TV set, nudging rabbit-ear V-rods anchored to the cabinet top, hanging tip fuzz,
  // reception signal arcs between tips, and drifting static snow specks.
  fx.shape(tvSetGhostScreen, {
    name: 'setCabinet',
    at: OPEN,
    pos: [0, setY, zFace],
    facing: 'upright',
    size: [setW, setH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: 0.12,
    p: setParams,
    close: { size: closeCabinet },
  });

  // Sequenced close: fuzz clears first (0..0.18), then rods telescope into the cabinet top (0.15..0.44),
  // dome disappears right as cabinet starts shrinking (0.44..0.78): zero floating V or hovering dome!
  fx.shape(rabbitEarRods, {
    name: 'rabbitEars',
    at: OPEN,
    pos: [0, topOfSetY, zRod],
    facing: 'upright',
    size: rodQuad,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.42,
    p: rodParams,
    close: {
      size: keys([0, 1], [0.36, 1], [0.46, 0]),
      p: { len: keys([0, 1], [0.15, 1], [0.42, 0]) },
    },
  });

  // Fine hanging static fuzz draping beneath the left and right telescoping antenna tips.
  const fuzzQuad = (0.34 + 0.19 * fuzz) * (0.78 + 0.22 * setS);
  const fuzzRadUv = Math.min(0.52, 0.30 + 0.10 * fuzz);
  const fuzzClose = { size: keys([0, 1], [0.18, 0]) };
  for (const side of [-1, 1] as const) {
    fx.shape(antennaTipFuzz, {
      name: 'tipFuzz',
      loop: false,
      dur: OPEN,
      pos: (u): Vec3 => {
        const rq = rodQuad * (0.6 + 0.4 * ease.outCubic(u));
        const tip = rodTipPos(side, openTopY(u), rq, rodLenUv * (0.12 + 0.88 * ease.outCubic(u)), spread, 0, 0);
        return [tip[0], tip[1], zTip(side)];
      },
      size: (u) => fuzzQuad * ease.outCubic(Math.max(0, (u - 0.15) / 0.85)),
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      alpha: openStep,
      glow: 0.5,
      p: { radius: fuzzRadUv, fuzz, pulse: 0, phase: phase + (side > 0 ? 0.37 : 0) },
    });
    fx.shape(antennaTipFuzz, {
      name: 'tipFuzz',
      at: OPEN,
      pos: (u): Vec3 => {
        const tip = rodTipPos(side, topOfSetY, rodQuad, rodLenUv, spread, nudgeRad, u);
        return [tip[0], tip[1], zTip(side)];
      },
      size: fuzzQuad,
      color: 'accent',
      color2: 'core',
      color3: 'secondary',
      glow: 0.5,
      p: { radius: fuzzRadUv, fuzz, pulse: Math.min(1.5, 0.45 + 0.55 * nudge), phase: phase + (side > 0 ? 0.37 : 0) },
      close: fuzzClose,
    });
  }

  // Two staggered broadcast signal wave ribbons arcing between the left and right rabbit-ear tips.
  const ribW = (0.048 + 0.022 * fuzz) * (flat ? Math.min(1.35, chunk) : 1);
  const ribClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 1], [0.38, 0]) };
  for (let i = 0; i < 2; i += 1) {
    const delay = OPEN + i * (PERIOD * 0.5);
    const arcSign = i === 0 ? 1 : -1;
    fx.ribbon({
      name: 'signalArcs',
      at: delay,
      dur: PERIOD,
      path: (s: number, u: number): Vec3 => {
        const pL = rodTipPos(-1, topOfSetY, rodQuad, rodLenUv, spread, nudgeRad, u);
        const pR = rodTipPos(1, topOfSetY, rodQuad, rodLenUv, spread, nudgeRad, u);
        const x = pL[0] + (pR[0] - pL[0]) * s;
        const baseY = pL[1] + (pR[1] - pL[1]) * s;
        const arch = Math.sin(s * Math.PI) * (0.22 + 0.14 * arcSign * Math.sin(u * TAU + i));
        const jitter = calm ? 0 : Math.sin(s * 14.0 - u * TAU * 2) * 0.042 * ghost;
        // The broadcast arc bows forward in depth between the two rod tips.
        const bow = Math.sin(s * Math.PI) * (0.16 + 0.06 * arcSign * Math.sin(u * TAU + i));
        return [x, baseY + arch + jitter, zRod + 0.01 + bow];
      },
      head: (u) => ease.outCubic(Math.min(1, u * 1.4)),
      tail: (u) => ease.in(Math.max(0, (u - 0.18) / 0.82)),
      width: (u) => ribW * keys([0, 0], [0.16, 1], [0.76, 0.88], [1, 0])(u),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['core', 'primary', 'accent'],
      alpha: flat ? 1 : 0.72,
      glow: 0.78,
      segments: 20,
      close: ribClose,
    });
  }

  // Fine static snow specks shedding off the hanging antenna tip fuzz and settling downward under real gravity.
  const midL = rodTipPos(-1, topOfSetY, rodQuad, rodLenUv, spread, nudgeRad, 0.25);
  const midR = rodTipPos(1, topOfSetY, rodQuad, rodLenUv, spread, nudgeRad, 0.25);
  const tipSpanW = Math.max(0.4, Math.abs(midR[0] - midL[0]) + 0.24);
  const tipAvgY = (midL[1] + midR[1]) * 0.5;
  const shrinkOut = { size: keys([0, 1], [0.3, 0]) };
  if (snowRate > 0) {
    fx.sprites({
      name: 'staticSnow',
      sprite: 'mote',
      rate: snowRate * fx.intensity,
      life: [0.55, 1],
      from: { shape: 'line', from: [-tipSpanW * 0.5, tipAvgY], to: [tipSpanW * 0.5, tipAvgY] },
      dir: DOWN,
      spread: 1.35,
      speed: [calm ? 0.2 : 0.4, calm ? 0.45 : 0.9],
      gravity: 1.75,
      drag: 1.1,
      size: [0.055, 0.1],
      sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.75, 0.75], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      wobble: calm ? undefined : { amp: 0.12, freq: 2.2 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.75,
      depthOffset: (p) => 0.12 + ((p.r[3] ?? 0.5) - 0.5) * 0.5 * p.u,
      close: shrinkOut,
    });
  }

  // CRT broadcast glow pulsing softly with each rod nudge.
  const breathe = pulse(1);
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0, setY + 0.15],
    color: 'primary',
    intensity: (u) => 0.75 + 0.3 * fuzz * breathe(u),
    radius: 2.4 * setS + 1.1,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    pos: [0, setY + 0.15],
    color: 'primary',
    intensity: ramp(0.15, 0.75, ease.out),
    radius: 2.2 * setS + 1.0,
  });

  // Ending: brief static snap from the cabinet top as the set powers off.
  if (snowRate > 0) {
    fx.sprites({
      name: 'staticSnow',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, snowRate * 0.38 * k),
      emit: 0.08,
      life: [0.16, 0.26],
      from: { shape: 'line', from: [-tipSpanW * 0.42, tipAvgY], to: [tipSpanW * 0.42, tipAvgY] },
      dir: DOWN,
      spread: 2.1,
      speed: [0.6, 1.35],
      gravity: 2.4,
      drag: 1.5,
      size: [0.05, 0.09],
      sizeOver: keys([0, 0.7], [0.25, 1], [0.72, 0.75], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.35) }),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
      depthOffset: (p) => 0.12 + ((p.r[3] ?? 0.5) - 0.5) * 0.45,
    });
  }

  // Retro broadcast hiss loop, switch-on zap, and tube click-off pop.
  fx.sound('zap', { volume: 0.42, pitch: 0.85 });
  fx.sound('rain', { loop: true, volume: 0.34, pitch: 1.65 });
  fx.sound('pop', { when: 'stop', volume: 0.48, pitch: 0.8 });
  if (!calm) {
    fx.feel({ shake: 0.03, zoom: 0.008 });
    fx.feel({ when: 'stop', shake: 0.025 });
  }
}

export default defineEffect({
  id: 'tech.ghosting-double-image-signal',
  title: 'Ghosting double image signal',
  category: 'tech',
  use: 'An analogue television signal ghosts and crackles: telescoping rabbit-ear V-rods atop a wooden CRT set nudge toward the window while static reception fuzz thickens off their tips.',
  find: {
    en: [
      'ghosting signal',
      'double image',
      'rabbit ears',
      'tv antenna',
      'static fuzz',
      'crt television',
      'analogue snow',
      'reception interference',
      'vintage tv',
    ],
    zh: ['重影信号', '兔耳天线', '电视雪花', '模拟干扰', '复古电视', '静电毛刺', '信号重影'],
  },
  events: ['debuff.confuse', 'ambient.dust'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.4,
  // At rodLength 1.55, rodSpread 1.15, fuzzDensity 2, setScale 1.35, antenna tips + hanging fuzz reach ~3.55 units.
  extentMax: 4.0,
  center: [0, 0.25],
  elemental: true,
  source: 'ghosting-double-image-signal/rabbit-ear-rod-grey-fuzz-hang',
  params: {
    fuzzDensity: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Thickness and static grain contrast of the reception fuzz hanging off the rabbit-ear tips.',
    },
    rodLength: {
      default: 1,
      min: 0.55,
      max: 1.55,
      about: 'Telescoping extension length of the two V-shaped rabbit-ear antenna rods.',
    },
    rodSpread: {
      default: 0.72,
      min: 0.32,
      max: 1.15,
      about: 'Half-angle spreading the two telescoping rods out into a V, in radians.',
    },
    nudgeAmount: {
      default: 1,
      min: 0,
      max: 2.2,
      about: 'How far the rods periodically nudge toward the window, thickening the hanging tip fuzz; 0 holds them still.',
    },
    ghostOffset: {
      default: 1,
      min: 0.25,
      max: 2.2,
      about: 'Sideways separation of the doubled ghost outline on the CRT glass and antenna rod echo.',
    },
    scanRate: {
      default: 1,
      min: 0,
      max: 3,
      about: 'Vertical-hold scan sweeps crossing the CRT glass each 2 s cycle; 0 holds steady. Rounded to a whole number.',
    },
    snowRate: {
      default: 16,
      min: 0,
      max: 36,
      about: 'Fine static snow specks shedding off the antenna tips per second; 0 for none.',
    },
    setScale: {
      default: 1,
      min: 0.65,
      max: 1.35,
      about: 'Overall size of the wooden television cabinet and its CRT glass.',
    },
  },
  variants: {
    vintageSnow: {
      about: 'Classic walnut wooden TV set with silvery-grey static fuzz hanging thickly off long rabbit-ear rods.',
      colors: ['#c8d4de', '#6e472b', '#7fb8d8'],
      params: { fuzzDensity: 1.45, rodLength: 1.25, snowRate: 24 },
    },
    stormStatic: {
      about: 'Heavy thunderstorm interference with wide double-image ghosting, brisk scan roll and dense falling static snow.',
      colors: ['#8ce6ff', '#28364d', '#d6b8ff'],
      params: { fuzzDensity: 1.9, ghostOffset: 2.0, nudgeAmount: 1.9, scanRate: 3, snowRate: 34 },
      speed: 1.3,
    },
    amberTube: {
      about: 'Late-night warm amber-phosphor CRT glow with short retracted rods, gentle nudge and soft screen fuzz.',
      colors: ['#ffb44a', '#4a2a18', '#ffe08a'],
      params: { rodLength: 0.65, rodSpread: 0.45, fuzzDensity: 0.75, nudgeAmount: 0.5 },
    },
    weakSignal: {
      about: 'Clean ghosted neon signal with wide-spread tall V-rods and no signal wave arcs or shedding snow.',
      colors: ['#63e6ff', '#2b2454', '#ff70c8'],
      params: { rodLength: 1.45, rodSpread: 1.05, ghostOffset: 1.7 },
      parts: { signalArcs: { off: true }, staticSnow: { off: true } },
      volume: 0.55,
    },
    portableSet: {
      about: 'Compact tabletop television set with short neat rabbit ears and light crisp fuzz.',
      params: { setScale: 0.7, rodLength: 0.7, fuzzDensity: 0.65, snowRate: 8 },
      volume: 0.7,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
