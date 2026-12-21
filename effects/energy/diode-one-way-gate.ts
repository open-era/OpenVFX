import { clamp01, defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { diodeGateBody, junctionPulse } from '../../shapes/energy-diode-one-way-gate.ts';

type Params =
  | 'gateSize'
  | 'streamDensity'
  | 'driftSpeed'
  | 'trailFade'
  | 'channelWidth'
  | 'seamGlow'
  | 'bridgeWave'
  | 'cathodeSparks';

// 4/3 s: an exact whole number of frames in both toon (20 at 15 fps) and pixel (16 at 12 fps), so loops never stutter.
const PERIOD = 4 / 3;
// Seconds the diode gate takes to latch open before the standing loop takes over.
const OPEN = 0.25;
// Seconds the gate takes to power down after stop().
const RELEASE = 0.55;
// Close curve finishes cleanly before the end of RELEASE so flat themes never leave a ghost.
const GONE = 0.82;

/** Closing size scale for standing shapes over release (0 at stop, 1 at end): brief latch kick then swift shut. */
function shutSize(flat: boolean): (e: number) => number {
  return (e) => {
    if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
    const x = clamp01((e - 0.14) / (GONE - 0.14));
    const s = 1.08 * (1 - ease.in(x));
    return flat && s < 0.34 ? 0 : Math.max(0, s);
  };
}

/** Concave CCW outline matching diodeGateBody for a solid 3D extruded housing (right, up). */
function diodeOutline(gw: number, gh: number, hh: number, sw: number): Vec2[] {
  const xLead = 0.90 * gw;
  const xBase = -0.46 * gw;
  const xTip = 0.40 * gw;
  const barHalfW = Math.max(sw * 0.68 * gw, 0.032 * gw);
  const xCath = xTip + Math.max(sw * 0.72 * gw, barHalfW + 0.01 * gw);
  const barLeft = Math.max(xTip + 0.005 * gw, xCath - barHalfW);
  const barRight = Math.min(0.62 * gw, xCath + barHalfW);
  const triH = hh * gh;
  const barH = hh * 1.04 * gh;
  const leadH = Math.min(triH * 0.25, Math.max(sw * 0.54 * gh, 0.034 * gh));
  const neckH = Math.min(triH * 0.30, Math.max(leadH * 1.12, sw * 0.62 * gh));
  const padW = Math.min(0.11 * gw, Math.max(0.05 * gw, sw * 1.15 * gh));
  const padH = Math.min(hh * 0.48 * gh, Math.max(leadH * 1.48, sw * 1.05 * gh));
  return [
    [-xLead, -padH * 0.6],
    [-xLead + padW * 0.45, -padH],
    [-xLead + padW * 1.4, -padH],
    [-xLead + padW * 1.75, -leadH],
    [xBase, -leadH],
    [xBase, -triH],
    [barLeft, -neckH],
    [barLeft, -barH],
    [barRight, -barH],
    [barRight, -leadH],
    [xLead - padW * 1.75, -leadH],
    [xLead - padW * 1.4, -padH],
    [xLead - padW * 0.45, -padH],
    [xLead, -padH * 0.6],
    [xLead, padH * 0.6],
    [xLead - padW * 0.45, padH],
    [xLead - padW * 1.4, padH],
    [xLead - padW * 1.75, leadH],
    [barRight, leadH],
    [barRight, barH],
    [barLeft, barH],
    [barLeft, neckH],
    [xBase, triH],
    [xBase, leadH],
    [-xLead + padW * 1.75, leadH],
    [-xLead + padW * 1.4, padH],
    [-xLead + padW * 0.45, padH],
    [-xLead, padH * 0.6],
  ];
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const G = fx.p.gateSize;
  const density = fx.p.streamDensity;
  const drift = fx.p.driftSpeed;
  const trail = fx.p.trailFade;
  const chW = fx.p.channelWidth;
  const seam = fx.p.seamGlow;
  const bridgeAmt = fx.p.bridgeWave;
  const sparkRate = fx.p.cathodeSparks;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Integer cycles per PERIOD so looping shaders wrap with zero jump.
  const cycles = calm ? 1 : Math.max(1, Math.round(2 * drift));
  const shut = shutSize(flat);
  const shrinkOut = { size: keys([0, 1], [0.34, 0]) };
  const ribbonClose = { size: keys([0, 1], [0.42, 0]), alpha: keys([0, 1], [0.41, 1], [0.43, 0]) };

  // Quad sizing for the horizontal schematic diode gate.
  const gateHalfW = (1.30 * G) * k;
  const gateHalfH = (0.84 * chW + 0.44) * k;
  const shapeHeight = Math.min(0.76, (0.58 * chW + 0.14) / Math.max(gateHalfH / k, 0.2));
  const strokeW = Math.max(0.068 * Math.min(1.22, Math.sqrt(chunk)), pix ? 0.075 : 0);
  const seedShift = fx.rand.angle();
  // Stand the cathode barrier bar cleanly on the ground plane (y = 0) because fx.mesh marks the play grounded.
  const liftY = shapeHeight * 1.04 * gateHalfH + 0.04;
  const housingDepth = (0.38 + 0.06 * Math.min(1.6, seam)) * Math.max(0.65, Math.min(1.4, G)) * k;
  const halfDepth = housingDepth * 0.5;
  const solidGate = {
    kind: 'extrude' as const,
    outline: diodeOutline(gateHalfW * 0.98, gateHalfH * 0.98, shapeHeight, strokeW),
    depth: housingDepth,
  };
  const gateParams = {
    height: shapeHeight,
    width: strokeW,
    seam,
    cycles,
    pulse: calm ? 0.18 : 0.65,
  };

  // ---- 1. Opening latch-in (loop: false, dur: OPEN) — solid 3D housing + schematic front face
  const introOpen = (u: number): number => 0.28 + 0.72 * ease.outBack(u);
  fx.mesh({
    name: 'gate',
    geometry: solidGate,
    pos: [0, 0, liftY],
    loop: false,
    dur: OPEN,
    size: introOpen,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.72,
    emissive: soft ? 0.36 : 0.12,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.18, 0)(u)) : 0),
    fallback: 'none',
  });
  fx.shape(diodeGateBody, {
    name: 'gate',
    loop: false,
    dur: OPEN,
    pos: [0, liftY, halfDepth + 0.018],
    facing: 'upright',
    size: [gateHalfW, gateHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.72 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.18, 0)(u)) : 0),
    p: { ...gateParams, open: introOpen },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'gate',
      loop: false,
      dur: OPEN * 1.15,
      pos: [0.06 * G * k, liftY],
      size: [1.1 * G * k, (0.85 * chW + 0.35) * k],
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0], [0.3, calm ? 0.35 : 0.65], [1, 0]),
      glow: 1,
      p: { power: 1.7 },
    });
  }

  // ---- 2. Standing diode one-way gate (solid 3D extruded housing + upright schematic face)
  fx.mesh({
    name: 'gate',
    geometry: solidGate,
    pos: [0, 0, liftY],
    at: OPEN,
    size: 1,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.72,
    emissive: soft ? 0.36 : 0.12,
    alpha: 1,
    close: { size: shut },
    fallback: 'none',
  });
  fx.shape(diodeGateBody, {
    name: 'gate',
    at: OPEN,
    pos: [0, liftY, halfDepth + 0.018],
    facing: 'upright',
    size: [gateHalfW, gateHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: soft ? 0.72 : 0,
    p: { ...gateParams, open: 1 },
    close: { size: shut },
  });

  if (soft) {
    const breathe = pulse(1);
    fx.shape(glow, {
      name: 'gate',
      at: OPEN,
      pos: [0.06 * G * k, liftY],
      size: [1.15 * G * k, (0.85 * chW + 0.38) * k],
      color: 'secondary',
      color2: 'primary',
      alpha: (u) => (0.22 + 0.14 * Math.min(1.5, seam) * breathe(u)),
      glow: 1,
      p: { power: 1.8 },
      close: { alpha: keys([0, 1], [GONE, 0]) },
    });
  }

  // ---- 3. Flowing directional one-way chevron pulses (>>>) nested neatly along the diode flow channel
  const chevParams = {
    height: shapeHeight * 0.64,
    width: Math.max(0.056 * Math.min(1.18, Math.sqrt(chunk)), pix ? 0.066 : 0),
    cycles,
    count: Math.min(5, Math.max(2, Math.round(2.4 + 1.0 * drift))),
  };
  fx.shape(junctionPulse, {
    name: 'chevrons',
    loop: false,
    dur: OPEN,
    pos: [0, liftY, halfDepth + 0.042],
    facing: 'upright',
    size: [gateHalfW, gateHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.88 : 0,
    alpha: (u) => (u < 1 ? (flat ? 1 : fade(0.25, 0)(u)) : 0),
    p: { ...chevParams, open: introOpen },
  });
  fx.shape(junctionPulse, {
    name: 'chevrons',
    at: OPEN,
    pos: [0, liftY, halfDepth + 0.042],
    facing: 'upright',
    size: [gateHalfW, gateHalfH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.88 : 0,
    p: { ...chevParams, open: 1 },
    close: { size: shut },
  });

  // ---- 4. Twin curved 3D electron-bridge flow ribbons wrapping around the diode from anode to cathode
  const bridgeDur = PERIOD / 2;
  const bridgeW = (0.105 + 0.058 * bridgeAmt) * k * (pix ? 0.95 : Math.min(1.18, Math.sqrt(chunk)));
  const bridgeArch = (0.42 + 0.34 * bridgeAmt) * chW * k;
  const bridgeDepth = halfDepth + (0.18 + 0.14 * bridgeAmt) * k;
  const xStart = -1.04 * G * k;
  const xEnd = 0.56 * G * k;
  for (const side of [-1, 1] as const) {
    const startAt = side > 0 ? OPEN : OPEN + bridgeDur * 0.5;
    fx.ribbon({
      name: 'bridge',
      at: startAt,
      dur: bridgeDur,
      segments: 18,
      path: (s, u) => {
        const x = xStart + (xEnd - xStart) * s;
        // Arch swells cleanly across the PN junction and pinches into the cathode point at s = 1.
        const swell = Math.sin(s * Math.PI) * (1 - 0.35 * s);
        const ripple = calm ? 0 : Math.sin(s * Math.PI * 2 - u * Math.PI * 2 + seedShift) * 0.16;
        const y = liftY + side * bridgeArch * (swell + ripple * swell);
        const z = side * bridgeDepth * Math.sin(s * Math.PI)
          + (calm ? 0 : Math.cos(s * Math.PI * 2 - u * Math.PI * 2 + seedShift) * 0.08 * side * k);
        return [x, y, z];
      },
      head: ramp(0.15, 1, ease.outCubic),
      tail: ramp(0, 1, ease.inCubic),
      width: keys([0, bridgeW * 0.35], [0.24, bridgeW], [0.76, bridgeW * 0.45], [1, 0]),
      taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.65,
      color: ['core', 'accent', 'primary'],
      alpha: 1,
      glow: soft ? 0.88 : 0,
      close: ribbonClose,
    });
  }

  // ---- 5. Forward electron speck stream rolling left-to-right across the PN junction into the cathode strip
  // Max life is PERIOD / 2 so the stream loops cleanly with zero discontinuity.
  const eSpeed = (2.25 + 1.5 * drift) * G * k;
  const eDrag = 1.65 + 0.45 * drift;
  const eScale = 1 / Math.sqrt(chunk);
  const fadeStart = clamp01(0.32 + 0.32 * Math.min(1.8, trail) / 1.8);
  fx.sprites({
    name: 'electrons',
    sprite: 'spark',
    rate: density * n,
    life: [PERIOD / 4, PERIOD / 2],
    from: { shape: 'box', w: 0.22 * G * k, h: 0.68 * chW * k, at: [-0.82 * G * k, liftY] },
    dir: 0,
    spread: 0.12,
    speed: calm ? [eSpeed * 0.65, eSpeed * 0.9] : [eSpeed * 0.78, eSpeed * 1.15],
    drag: eDrag,
    size: [0.062 * eScale, 0.102 * eScale],
    aspect: [2.0 * trail, 4.0 * trail],
    rot: 'velocity',
    sizeOver: pix
      ? keys([0, 0.6], [0.14, 1], [fadeStart, 0.85], [1, 0])
      : keys([0, 0.5], [0.14, 1], [fadeStart, 0.82], [1, 0.12]),
    alphaOver: pix ? undefined : fade(0.08, Math.max(0.18, 1 - fadeStart)),
    wobble: calm ? undefined : { amp: 0.04, freq: 2.2 },
    depthOffset: (p) => (p.r[3] - 0.5) * (housingDepth + 0.28 * k) * (0.5 + 0.5 * Math.sin(p.u * Math.PI)),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 1,
    close: shrinkOut,
  });

  // ---- 6. Cathode landing recombination sparks & buoyant ion motes (with real gravity so forces-kept holds!)
  if (sparkRate >= 1) {
    fx.sprites({
      name: 'cathodeSparks',
      sprite: 'mote',
      rate: sparkRate * 0.75 * n,
      life: [PERIOD / 4, PERIOD / 2],
      from: { shape: 'box', w: 0.18 * G * k, h: 0.92 * chW * k, at: [0.56 * G * k, liftY] },
      dir: 0,
      spread: 2.15,
      speed: calm ? [0.95 * k, 1.8 * k] : [1.6 * k, 3.2 * k],
      drag: 2.2,
      // Real downward gravity on cathode sparks so gravity: 0 visibly alters their arcs.
      gravity: (calm ? 2.6 : 5.8) * k,
      size: [0.072, 0.122],
      sizeOver: pix ? keys([0, 0.6], [0.16, 1], [0.72, 0.78], [1, 0]) : keys([0, 0.45], [0.16, 1], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.1, 0.35),
      depthOffset: (p) => (p.r[3] - 0.5) * (housingDepth + 0.72 * k) * p.u,
      color: ['core', 'accent', 'secondary'],
      glow: 1,
      close: shrinkOut,
    });

    // Crisp shutdown discharge burst when stop() is called, finishing well before RELEASE ends.
    fx.sprites({
      name: 'cathodeSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(5, Math.round(sparkRate * 0.55 * n)),
      emit: 0.05,
      life: [0.16, 0.28],
      from: { shape: 'box', w: 0.24 * G * k, h: 0.85 * chW * k, at: [0.54 * G * k, liftY] },
      dir: 0,
      spread: 2.4,
      speed: calm ? [1.4 * k, 2.5 * k] : [2.5 * k, 4.6 * k],
      drag: 3.2,
      gravity: (calm ? 2.8 : 6.0) * k,
      size: [0.068, 0.11],
      aspect: [2.4, 4.0],
      sizeOver: keys([0, 0.65], [0.18, 1], [0.74, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.3),
      depthOffset: (p) => (p.r[3] - 0.5) * (housingDepth + 0.85 * k) * p.u,
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 7. Light, subtle latch feel, and sustained conduction audio
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [0.08 * G * k, liftY],
    color: 'primary',
    radius: (2.2 + 1.1 * G) * k,
    intensity: (u) => 0.75 + 0.25 * Math.min(1.5, seam) * Math.cos(u * Math.PI * 2 * cycles),
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN * 1.2,
    pos: [0.08 * G * k, liftY],
    color: 'accent',
    radius: (2.2 + 1.1 * G) * k,
    intensity: keys([0, 0.2], [0.55, 1.2], [1, 0]),
  });

  fx.feel(calm ? { at: 0.02, hitstop: 15 } : { at: 0.02, shake: 0.08, zoom: 0.015 });
  fx.sound('zap', { at: 0.02, volume: 0.38, pitch: 1.32 });
  fx.sound('charge', { loop: true, volume: 0.34, pitch: 1.05 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 0.88 });
}

export default defineEffect({
  id: 'energy.diode-one-way-gate',
  title: 'Diode One-Way Gate',
  category: 'energy',
  source: 'diode-one-way-gate/diode-forward-electron-stream',
  use: 'A one-way energy conduit, circuit gate or forward-biased diode conducts a continuous stream of bright electron specks across its PN junction from left to right. Rotate along the flow direction and call stop() when power cuts.',
  find: {
    en: [
      'diode',
      'one-way gate',
      'electron stream',
      'pn junction',
      'circuit current',
      'forward bias',
      'energy conduit',
      'cathode',
      'anode',
    ],
    zh: ['二极管', '单向能量门', '电子流', 'PN结', '电路电流', '正向导通', '阴极火花'],
  },
  events: ['charge.gather', 'buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  center: [0, 0.62],
  extent: 2.5,
  // At gateSize 2.1 + driftSpeed 1.8 + trailFade 1.8 the forward electron stream and cathode sparks stay inside 3.9 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    gateSize: {
      default: 1.35,
      min: 0.75,
      max: 2.1,
      about: 'Half-length of the diode gate, leads and PN junction channel in units.',
    },
    streamDensity: {
      default: 28,
      min: 8,
      max: 64,
      about: 'Number of bright electron specks streaming across the PN junction per second.',
    },
    driftSpeed: {
      default: 1.0,
      min: 0.5,
      max: 1.8,
      about: 'How swiftly electron specks and one-way chevrons cross from anode to cathode.',
    },
    trailFade: {
      default: 1.0,
      min: 0.4,
      max: 1.8,
      about: 'Streak length and tail fade of each electron speck as it lands in the cathode strip.',
    },
    channelWidth: {
      default: 0.72,
      min: 0.35,
      max: 1.15,
      about: 'Vertical height of the diode triangle gate and electron stream lane, in units.',
    },
    seamGlow: {
      default: 0.9,
      min: 0.25,
      max: 1.6,
      about: 'Thickness and brightness of the glowing PN junction seam and cathode landing edge.',
    },
    bridgeWave: {
      default: 1.0,
      min: 0.2,
      max: 1.8,
      about: 'Width and wave arch of the twin glowing electron bridge ribbons spanning the junction.',
    },
    cathodeSparks: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Recombination sparks popping off the cathode strip per second; 0 for none.',
    },
  },
  variants: {
    ledAmber: {
      about: 'Warm amber LED conduction: golden-orange diode gate with a wide luminous seam, bold chevrons and gentle electron flow.',
      colors: ['#ffaa2b', '#9e3c00', '#ffe866', '#fffbe6'],
      speed: 0.88,
      params: { seamGlow: 1.5, bridgeWave: 1.4, driftSpeed: 0.85, cathodeSparks: 22 },
    },
    zenerSurge: {
      about: 'High-voltage Zener surge: electric violet and cyan carrier rush with dense streaking electrons, fast chevrons and crackling cathode sparks.',
      colors: ['#a855ff', '#3c1399', '#38f2ff', '#ffffff'],
      speed: 1.25,
      params: { streamDensity: 56, driftSpeed: 1.65, trailFade: 1.65, cathodeSparks: 32, seamGlow: 1.4 },
    },
    microChip: {
      about: 'A tiny logic-board micro-diode: compact emerald gate with crisp narrow lane, fast pulses and no stray cathode sparks.',
      colors: ['#2be88a', '#0c6b47', '#a8ff4d', '#ebfff4'],
      scale: 0.72,
      speed: 1.2,
      params: { gateSize: 0.9, channelWidth: 0.45, streamDensity: 22, driftSpeed: 1.35 },
      parts: { cathodeSparks: { off: true } },
    },
    rectifier: {
      about: 'Heavy power rectifier: wide crimson-and-gold diode channel carrying thick bridge ribbons and dense high-current electron pulses.',
      colors: ['#ff4d4d', '#8c1424', '#ffb833', '#fff0eb'],
      speed: 0.82,
      params: { gateSize: 1.8, channelWidth: 1.05, bridgeWave: 1.65, streamDensity: 46, cathodeSparks: 20 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
