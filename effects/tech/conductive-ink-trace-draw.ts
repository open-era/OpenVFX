import { bump, clamp01, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { conductiveTrace, inkNozzle, inkPad } from '../../shapes/tech-conductive-ink-trace-draw.ts';

type Params =
  | 'traceLength'
  | 'lineWidth'
  | 'beadSize'
  | 'feedRate'
  | 'beads'
  | 'bend'
  | 'flecks'
  | 'lampGlow';

// Total duration in seconds: nozzle dispenses bead line, lifts off, current pulses down trace and lights the far lamp.
const DURATION = 1.48;
// Margin on soft ring quads so lamp pulse halo never clips into square borders.
const ROOM = 1.25;

// Turned 3D circuit hardware solids: a low-profile start contact post and a flanged terminal LED lamp dome.
const START_PAD_LATHE = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0.64, 0],
    [0.64, 0.1],
    [0.52, 0.17],
    [0.36, 0.2],
    [0.24, 0.36],
    [0, 0.42],
  ] as const,
};
const LAMP_LED_LATHE = {
  kind: 'lathe' as const,
  segments: 14,
  profile: [
    [0.64, 0],
    [0.64, 0.12],
    [0.5, 0.16],
    [0.46, 0.44],
    [0.41, 0.62],
    [0.28, 0.78],
    [0.12, 0.87],
    [0, 0.9],
  ] as const,
};

/** Non-uniform feed progress: slows gently at start, mid-jog and terminal dwell, matching the thicker ink beads. */
function feedCurve(t: number): number {
  const c = clamp01(t);
  return clamp01(c - 0.055 * Math.sin(c * Math.PI * 4));
}

/** Shared builder; `calm` is the reduced-motion version: steady feed, minimal lift motion, no camera feel. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.traceLength;
  const lineW = fx.p.lineWidth;
  const bead = fx.p.beadSize;
  const beadCount = Math.round(fx.p.beads);
  const bendY = fx.p.bend * 0.58;
  const lamp = fx.p.lampGlow;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Square quad mapping x in [0, L] cleanly to uv.x in [-0.68, +0.68] so thick beads and halos never clip.
  const traceHalf = L / 1.36;
  const traceCenter: [number, number] = [L * 0.5, 0];
  const tracePoint = (s: number): [number, number] => {
    const jog = ease.smooth(clamp01((s - 0.3) / 0.4)) - 0.5;
    return [s * L, bendY * jog];
  };
  const startPt = tracePoint(0);
  const midPt = tracePoint(0.5);
  const endPt = tracePoint(1);
  // Seeded pulse arc height and trace-space depth helper so 3D parts sit flush on the floor S-jog.
  const pulseArc = 0.16 + 0.06 * (fx.rand.next() - 0.5);
  const tracePoint3 = (s: number, z: number): [number, number, number] => {
    const pt = tracePoint(s);
    return [pt[0], pt[1], z];
  };
  const sOfX = (x: number): number => clamp01(x / Math.max(L, 0.001));

  // Draw timing governed by feedRate: slower feed spends longer laying thick beads; faster feed lights the lamp sooner.
  const drawStart = 0.05;
  const drawDur = Math.max(0.42, Math.min(0.88, 0.7 / fx.p.feedRate));
  const drawEnd = drawStart + drawDur;
  const pulseStart = drawEnd - 0.04;
  const pulseDur = Math.min(0.4, DURATION - pulseStart - 0.14);
  const lampStart = drawEnd - 0.02;
  const lampDur = Math.max(0.36, DURATION - lampStart - 0.12);

  // Global trace envelope: holds crisp while wet and conducting, then shrinks cleanly away by ~1.30 s (zero hairline ghost).
  const traceDur = DURATION - 0.08;
  const closeOut = (u: number): number => {
    if (u < 0.78) return 1;
    if (u < 0.92) return 1 - ease.in((u - 0.78) / 0.14);
    return 0;
  };
  const shapeAlpha = flat ? 1 : keys([0, 1], [0.78, 1], [0.92, 0], [1, 0]);

  // ---- Start and end circular circuit pads (`name: 'pads'`), painted prominently in accent + secondary + core.
  const padSize = Math.max(0.35, lineW * 2.1);
  const startPadRad = (u: number): number => {
    if (u < 0.08) return 0.62 * (0.25 + 0.75 * ease.outBack(u / 0.08));
    return 0.62 * closeOut(u);
  };
  fx.shape(inkPad, {
    name: 'pads',
    space: 'ground',
    at: 0,
    dur: traceDur,
    pos: [startPt[0], startPt[1], 0.012],
    size: padSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.7,
    alpha: shapeAlpha,
    p: { radius: startPadRad, lit: keys([0, 0.25], [0.12, 0.5], [0.7, 0.85], [0.92, 0]) },
  });
  fx.mesh({
    name: 'pads',
    at: 0,
    dur: traceDur,
    pos: [startPt[0], startPt[1], 0],
    geometry: START_PAD_LATHE,
    size: (u) => padSize * startPadRad(u) * 1.15,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.65,
    emissive: 0.25,
    alpha: shapeAlpha,
    fallback: 'none',
  });

  // Far terminal pad / LED lamp that ignites once the ink bead chain reaches it.
  const endPadSize = padSize * (0.98 + 0.28 * lamp);
  const endPadRad = (u: number): number => {
    const t = u * traceDur;
    const hitU = clamp01((t - lampStart) / 0.14);
    const base = 0.44 + 0.28 * ease.outBack(hitU);
    if (u < 0.08) return 0.44 * ease.out(u / 0.08);
    return base * closeOut(u);
  };
  fx.shape(inkPad, {
    name: 'pads',
    space: 'ground',
    at: 0,
    dur: traceDur,
    pos: [endPt[0], endPt[1], 0.012],
    size: endPadSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.85,
    alpha: shapeAlpha,
    p: {
      radius: endPadRad,
      lit: (u) => {
        const t = u * traceDur;
        if (t < lampStart) return 0.12;
        const lu = clamp01((t - lampStart) / Math.max(lampDur, 0.1));
        return keys([0, 0.3], [0.22, 1], [0.74, 0.95], [1, 0])(lu);
      },
    },
  });
  fx.mesh({
    name: 'lamp',
    at: 0,
    dur: traceDur,
    pos: [endPt[0], endPt[1], 0],
    geometry: LAMP_LED_LATHE,
    size: (u) => endPadSize * endPadRad(u) * (0.95 + 0.18 * lamp),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    rim: 0.85,
    emissive: 0.45,
    alpha: shapeAlpha,
    fallback: 'none',
  });

  // ---- Continuous beaded conductive ink trace laid behind the sliding syringe nozzle.
  const lineWidthUv = lineW / traceHalf;
  fx.shape(conductiveTrace, {
    name: 'trace',
    space: 'ground',
    at: 0,
    dur: traceDur,
    pos: [traceCenter[0], traceCenter[1], 0.018],
    size: traceHalf,
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.55,
    alpha: shapeAlpha,
    p: {
      progress: (u) => {
        const t = u * traceDur;
        if (t <= drawStart) return 0.015;
        const p = (t - drawStart) / drawDur;
        return p >= 1 ? 1 : 0.015 + 0.985 * (calm ? clamp01(p) : feedCurve(p));
      },
      width: (u) => lineWidthUv * closeOut(u),
      bead,
      beads: beadCount,
      bend: bendY / traceHalf,
      wet: keys([0, 1], [0.62, 0.95], [0.92, 0.35], [1, 0.2]),
      sheen: (u) => {
        const t = u * traceDur;
        if (t < pulseStart) return 0;
        return clamp01((t - pulseStart) / Math.max(pulseDur, 0.1));
      },
    },
  });

  // ---- Energized conductive current pulse ribbon sweeping cleanly along the completed bead chain.
  fx.ribbon({
    name: 'pulse',
    space: 'ground',
    at: pulseStart,
    dur: pulseDur,
    path: (s) => tracePoint3(s, 0.055 + pulseArc * Math.sin(s * Math.PI)),
    head: ramp(0, 1, ease.outCubic),
    tail: (u) => ease.in(clamp01((u - 0.2) / 0.8)),
    width: (u) => lineW * (1.55 + 0.35 * lamp) * bump(0.35)(u),
    taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: flat ? 1 : keys([0, 0.9], [0.7, 1], [1, 0]),
    glow: 0.95,
    segments: 24,
  });

  // ---- Terminal lamp ignition ring expanding cleanly around the far pad when the circuit closes.
  const lampRingQuad = (0.45 + 0.4 * lamp) * (1.1 + lineW * 1.2) * ROOM;
  const flatLampW = Math.max(0.082 * chunk, pix ? 0.1 / lampRingQuad : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'lamp',
      space: 'ground',
      at: lampStart,
      dur: Math.min(0.4, lampDur),
      pos: [endPt[0], endPt[1], 0.025],
      size: lampRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.24 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: keys([0, flatLampW], [0.25, flatLampW * 0.9], [0.68, flatLampW * 0.6], [0.76, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'lamp',
      space: 'ground',
      at: lampStart,
      dur: Math.min(0.4, lampDur),
      pos: [endPt[0], endPt[1], 0.025],
      size: lampRingQuad,
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0.9], [0.22, 1], [0.82, 0], [1, 0]),
      p: {
        radius: ramp(0.24 / ROOM, 0.92 / ROOM, ease.outCubic),
        width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out),
        bloom: 0.95,
      },
    });
  }

  // ---- Angled syringe dispensing nozzle sliding along the exact bead head, then lifting off cleanly.
  const nozzleDur = Math.min(DURATION - 0.14, drawEnd + 0.18);
  const nozzleSize = Math.max(0.88, Math.min(1.38, 0.88 + lineW * 1.45));
  fx.shape(inkNozzle, {
    name: 'nozzle',
    space: 'ground',
    facing: 'upright',
    at: 0,
    dur: nozzleDur,
    pos: (u) => {
      const t = u * nozzleDur;
      if (t <= drawStart) {
        const drop = 1 - ease.outCubic(t / drawStart);
        return [startPt[0], startPt[1] + (calm ? 0.04 : 0.12) * drop, 0.025 + (calm ? 0.08 : 0.36) * drop];
      }
      if (t <= drawEnd) {
        const p = (t - drawStart) / drawDur;
        const s = calm ? clamp01(p) : feedCurve(p);
        return tracePoint3(s, 0.025);
      }
      const lift = ease.in(clamp01((t - drawEnd) / Math.max(nozzleDur - drawEnd, 0.08)));
      return [endPt[0] + 0.15 * lift, endPt[1] + (calm ? 0.08 : 0.16) * lift, 0.025 + (calm ? 0.18 : 0.62) * lift];
    },
    size: nozzleSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.35,
    alpha: flat ? 1 : keys([0, 0.45], [0.06, 1], [0.82, 1], [1, 0]),
    p: {
      scale: (u) => {
        const t = u * nozzleDur;
        if (t < 0.05) return 0.55 + 0.45 * ease.out(t / 0.05);
        if (t <= drawEnd) return 1;
        const lu = clamp01((t - drawEnd) / Math.max(nozzleDur - drawEnd, 0.08));
        return lu < 0.85 ? 1 - ease.in(lu / 0.85) : 0;
      },
      level: (u) => {
        const t = u * nozzleDur;
        const p = clamp01((t - drawStart) / drawDur);
        return 0.92 - 0.62 * p;
      },
    },
  });

  // ---- Wet conductive ink flecks shed in two progressive halves behind the moving nozzle under real gravity.
  fx.sprites({
    name: 'flecks',
    at: drawStart + 0.08,
    sprite: 'mote',
    count: fx.p.flecks * 0.28 * k,
    emit: drawDur * 0.42,
    life: [0.24, 0.4],
    from: { shape: 'line', from: startPt, to: midPt },
    dir: Math.PI / 2,
    spread: 1.3,
    speed: [0.35, 1.0],
    gravity: 3.8,
    drag: 1.4,
    size: [0.052, 0.095],
    sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.78, 0.75], [1, 0]) : bump(0.25),
    alphaOver: pix ? undefined : fade(0.08, 0.3),
    depthOffset: (p) => -tracePoint(sOfX(p.x))[1] + (p.r[3] - 0.5) * 0.45 * p.u,
    color: ['core', 'primary', 'accent'],
    glow: 0.95,
  });
  fx.sprites({
    name: 'flecks',
    at: drawStart + drawDur * 0.5,
    sprite: 'mote',
    count: fx.p.flecks * 0.27 * k,
    emit: drawDur * 0.42,
    life: [0.24, 0.4],
    from: { shape: 'line', from: midPt, to: endPt },
    dir: Math.PI / 2,
    spread: 1.3,
    speed: [0.35, 1.0],
    gravity: 3.8,
    drag: 1.4,
    size: [0.052, 0.095],
    sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.78, 0.75], [1, 0]) : bump(0.25),
    alphaOver: pix ? undefined : fade(0.08, 0.3),
    depthOffset: (p) => -tracePoint(sOfX(p.x))[1] + (p.r[3] - 0.5) * 0.45 * p.u,
    color: ['core', 'primary', 'accent'],
    glow: 0.95,
  });
  // Terminal ignition sparks popping right around the lit lamp pad (`at: endPt`) when the circuit closes.
  fx.sprites({
    name: 'flecks',
    at: lampStart,
    sprite: 'spark',
    count: fx.p.flecks * 0.45 * k,
    emit: 0.05,
    life: [0.2, 0.34],
    from: { shape: 'ring', r: endPadSize * 0.45, at: endPt },
    speed: [1.5, 3.2],
    gravity: 2.2,
    drag: 4.5,
    rot: 'velocity',
    size: [0.05, 0.085],
    aspect: [2.3, 4.0],
    sizeOver: fall(0.32),
    alphaOver: pix ? undefined : fall(0.45),
    depthOffset: (p) => -endPt[1] + (p.r[3] - 0.5) * 0.9 * (0.25 + 0.75 * p.u),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- Dynamic light following the lamp ignition at the far terminal pad.
  fx.light({
    name: 'light',
    at: lampStart - 0.04,
    dur: Math.min(0.46, DURATION - lampStart),
    pos: endPt,
    color: 'accent',
    intensity: keys([0, 0.25], [0.22, 1.95 * (0.65 + 0.35 * lamp)], [1, 0]),
    radius: (endPadSize + 1.2) * (1.2 + 0.45 * lamp),
  });

  // ---- Audio and subtle tactile feel
  fx.sound('pop', { at: 0.04, volume: 0.48, pitch: 1.15 });
  fx.sound('whoosh', { at: drawStart + 0.04, volume: 0.42, pitch: 1.1 * Math.min(fx.p.feedRate, 1.4) });
  fx.sound('sparkle', { at: lampStart, volume: 0.68, pitch: 1.05 });
  if (!calm) {
    fx.feel({ at: lampStart, shake: 0.06, zoom: 0.02 });
  }
}

export default defineEffect({
  id: 'tech.conductive-ink-trace-draw',
  title: 'Conductive Ink Trace Draw',
  category: 'tech',
  source: 'conductive-ink-trace-draw/dispensing-nozzle-bead-chain',
  use: 'A dispensing syringe nozzle presses down and lays a continuous beaded line of conductive ink across a circuit sheet, thickening where the feed slows and lighting a terminal pad when finished.',
  find: {
    en: ['conductive ink', 'circuit trace', 'silver ink', 'syringe nozzle', 'bead chain', 'pcb trace', 'paper circuit', 'ink draw', 'circuit connect'],
    zh: ['导电墨水', '电路绘制', '银浆走线', '针筒点胶', '电路连通', '纸电路', '点胶连珠'],
  },
  events: ['ui.confirm'],
  kind: 'trace',
  timing: 'once',
  duration: DURATION,
  extent: 2.1,
  center: [1.25, 0.12],
  // At max params (traceLength 3.8, lineWidth 0.26, bend 1.0, lampGlow 2.0), the far lamp ring reaches ~4.75 from center.
  extentMax: 4.9,
  elemental: true,
  params: {
    traceLength: { default: 2.5, min: 1.4, max: 3.8, about: 'Length of the conductive ink trace drawn along +x, in units.' },
    lineWidth: { default: 0.16, min: 0.08, max: 0.26, about: 'Base half-width of the continuous conductive ink bead line, in units.' },
    beadSize: { default: 1.0, min: 0.25, max: 1.9, about: 'How strongly the ink beads bulge along the chain and thicken where the feed slows.' },
    feedRate: { default: 1.0, min: 0.55, max: 1.75, about: 'How quickly the syringe nozzle slides across the sheet before lifting off to trigger the lamp.' },
    beads: { default: 9, min: 4, max: 16, about: 'Number of joined ink drops along the bead chain; rounded to a whole number.' },
    bend: { default: 0.62, min: -1.0, max: 1.0, about: 'Sideways circuit-jog offset of the trace: 0 draws a straight line, negative bends the other way.' },
    flecks: { default: 16, min: 0, max: 36, about: 'Wet metallic droplets and terminal ignition sparks shed while drawing; 0 for none.' },
    lampGlow: { default: 1.0, min: 0.35, max: 2.0, about: 'Size and brightness of the terminal lamp pad and contact pulse when the trace completes.' },
  },
  variants: {
    silverCircuit: {
      about: 'A crisp classroom silver-ink trace lighting a bright cyan-blue terminal LED along a clean jogged path.',
      colors: ['#d6e4f0', '#5a7391', '#2ee6ff'],
      params: { lineWidth: 0.16, beadSize: 1.15, bend: 0.65, lampGlow: 1.35 },
    },
    copperTrace: {
      about: 'A heavy burnished copper circuit board line laid thick and slow, lighting an amber-gold terminal pad.',
      colors: ['#e8833a', '#7d3512', '#ffe052'],
      speed: 0.8,
      params: { lineWidth: 0.22, beadSize: 1.65, feedRate: 0.7, beads: 7, flecks: 24 },
    },
    fineNib: {
      about: 'A fast, hairline precision trace drawn straight across the sheet with delicate beads and minimal flecks.',
      colors: ['#9ef0d0', '#2b7a68', '#e8fff6'],
      speed: 1.25,
      volume: 0.7,
      params: { lineWidth: 0.09, beadSize: 0.4, feedRate: 1.6, bend: 0, beads: 14, flecks: 6 },
    },
    goldLeaf: {
      about: 'A broad, opulent liquid-gold bead chain with bright violet contact pads and rich sparking flecks.',
      colors: ['#ffc83d', '#9e6200', '#c05cff'],
      glow: 1.25,
      params: { traceLength: 3.2, lineWidth: 0.2, beadSize: 1.5, bend: -0.75, flecks: 30, lampGlow: 1.7 },
    },
    dryTest: {
      about: 'A quiet, fleck-free schematic trace with no sparks, focusing purely on the nozzle, bead line and signal pulse.',
      colors: ['#6bb5ff', '#274c8a', '#ff7ae2'],
      volume: 0.55,
      params: { flecks: 0, bend: 0.45, lampGlow: 0.9 },
      parts: { flecks: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
