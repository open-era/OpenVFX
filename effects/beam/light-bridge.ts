import { defineEffect, ease, fade, keys, lerp, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { bridgePulse, lightBridgeSpan, linkedFigure } from '../../shapes/beam-light-bridge.ts';

type Params =
  | 'span'
  | 'arch'
  | 'bridgeWidth'
  | 'ribs'
  | 'pulses'
  | 'figureScale'
  | 'railSpread'
  | 'motes';

// Two seconds: 30 drawings at 15 fps (toon) and 24 at 12 fps (pixel), so stepped themes loop with zero stutter.
const PERIOD = 2;
// Opening duration: figures ignite and the bright light bridge shoots across from left figure to right figure.
const OPEN = 0.34;
// Release duration after stop(): bridge narrows shut, anchor rings contract, figures fade out cleanly.
const RELEASE = 0.52;
// Extra quad padding around rings so soft halos never clip against quad edges.
const RING_ROOM = 1.35;

const CLOSE_SOFT = keys([0, 1], [0.14, 1.06], [0.70, 0]);
const CLOSE_ALPHA_SOFT = keys([0, 1], [0.20, 0.94], [0.68, 0]);
const CLOSE_FLAT = keys([0, 1], [0.12, 1.03], [0.42, 0.60], [0.49, 0]);
const CLOSE_PARTICLES = keys([0, 1], [0.34, 0]);

/** Point along the arched bridge centreline at s in 0..1. */
function bridgePoint(s: number, halfSpan: number, bridgeY: number, arch: number): Vec2 {
  const x = lerp(-halfSpan, halfSpan, s);
  const y = bridgeY + arch * Math.sin(Math.PI * s);
  return [x, y];
}

/** Tangent angle along the arched bridge at s in 0..1. */
function bridgeAngle(s: number, halfSpan: number, arch: number): number {
  const dx = 2 * halfSpan;
  const dy = arch * Math.PI * Math.cos(Math.PI * s);
  return Math.atan2(dy, dx);
}

/** Shared builder for full and reduced-motion versions (`calm` stills pulse travel and removes camera feel). */
function make(fx: Fx<Params>, calm: boolean): void {
  const span = fx.p.span;
  const arch = fx.p.arch;
  const bridgeWidth = fx.p.bridgeWidth;
  const ribs = Math.round(fx.p.ribs);
  const pulseCount = Math.max(1, Math.min(4, Math.round(fx.p.pulses)));
  const figScale = fx.p.figureScale;
  const railSpread = fx.p.railSpread;
  const moteRate = fx.p.motes;

  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const coreOf = (part: string): Role => (own(part) ? 'primary' : 'core');

  const halfSpan = span * 0.5;
  // Figures stand prominently at the left and right ends; the light bridge anchors at their outstretched hands.
  const figY = -0.14;
  const figHalfW = figScale * 0.64;
  const figHalfH = figScale * 0.92;
  // Hand tip sits at q.x = 0.44 * figHalfH inward from figure centre, q.y = 0.16 * figHalfH above figY.
  const anchorX = Math.max(0.45, halfSpan - figHalfH * 0.40);
  const anchorY = figY + figHalfH * 0.16;
  const bridgeLen = anchorX * 2;

  // Per-play phase seed so different seeds shimmer from different starts while keeping exact PERIOD loops.
  const seedPhase = fx.rand.next();
  const flowCycles = calm ? 0 : 2;

  const closeFlatAlpha = (e: number): number => (e < 0.49 ? 1 : 0);
  const closeBand = flat
    ? { size: CLOSE_FLAT, alpha: closeFlatAlpha }
    : { size: CLOSE_SOFT, alpha: CLOSE_ALPHA_SOFT };
  const closeShape = flat
    ? { size: CLOSE_FLAT, alpha: closeFlatAlpha }
    : { size: CLOSE_SOFT, alpha: CLOSE_ALPHA_SOFT };

  // ---- 0. Subtle grounded pedestal rings beneath each figure's feet (part: 'anchors') — drawn behind figures.
  const anchorR = (0.16 + 0.18 * bridgeWidth) * (0.85 + 0.20 * figScale);
  const anchorQuad = anchorR * RING_ROOM;
  const ringRad = 1 / RING_ROOM;
  const ringW = Math.min(0.30, (flat ? 0.16 * chunk : 0.13) / RING_ROOM);
  const anchorC0: Role = own('anchors') ? 'primary' : 'accent';
  const anchorC1: Role = own('anchors') ? 'secondary' : coreOf('anchors');
  const groundY = figY - figHalfH * 0.84;

  for (let side = -1; side <= 1; side += 2) {
    const phaseShift = side < 0 ? 0 : 0.5;
    fx.shape(ring, {
      name: 'anchors', space: 'ground', at: OPEN * 0.12, pos: [side * halfSpan, groundY],
      size: [anchorQuad * 0.86, anchorQuad * 0.44],
      color: own('anchors') ? 'secondary' : 'primary', color2: anchorC0, glow: flat ? 0.08 : 0.72,
      p: {
        radius: (u) => ringRad * (0.90 + (calm ? 0.02 : 0.06) * Math.cos((u * 2 + phaseShift) * TAU)),
        width: ringW * 0.82,
        bloom: soft ? 0.8 : 0,
      },
      close: closeShape,
    });
  }

  // ---- 1. Framing arched light rails (part: 'rails') — drawn behind the main bridge deck for crisp depth.
  // Twin glowing balustrade curves above and below the bridge arch, painted strongly in accent & secondary.
  const railW = Math.max(0.055, bridgeWidth * (pix ? 0.24 : flat ? 0.21 : 0.19));
  const railTaper = (s: number): number => 0.38 + 0.62 * Math.sin(Math.PI * s) ** 0.55;
  const railColors: readonly Role[] = own('rails')
    ? ['primary', 'secondary', 'primary']
    : ['secondary', 'accent', 'accent', 'secondary'];

  for (let side = -1; side <= 1; side += 2) {
    const railPath = (uScale: number, uShift: number) => (s: number, u: number): Vec2 => {
      const env = Math.sin(Math.PI * s);
      const uCycle = u * uScale + uShift;
      const sway = calm ? 0 : 0.03 * env * Math.sin((s * 2 - uCycle * 2 + seedPhase) * TAU);
      const x = lerp(-anchorX, anchorX, s);
      const y = anchorY + arch * env + side * railSpread * (0.28 + 0.72 * env) + sway;
      return [x, y];
    };

    fx.ribbon({
      name: 'rails', loop: false, at: 0.04, dur: OPEN - 0.04,
      path: railPath((OPEN - 0.04) / PERIOD, -(OPEN - 0.04) / PERIOD),
      head: ramp(0.04, 1, ease.outCubic), tail: 0,
      width: railW, taper: railTaper,
      color: railColors, alpha: soft ? 0.86 : 0.98, glow: soft ? 0.85 : 0.1, segments: 24,
    });
    fx.ribbon({
      name: 'rails', at: OPEN,
      path: railPath(1, 0),
      width: (u) => railW * (1 + (calm ? 0.04 : 0.14) * pulse(2)(u)),
      taper: railTaper,
      color: railColors, alpha: soft ? 0.86 : 0.98, glow: soft ? 0.85 : 0.1, segments: 24,
      close: closeBand,
    });
  }

  // ---- 2. Main arched bright light bridge with glowing cross-ribs (part: 'bridge')
  const bridgePadX = Math.max(0.32, bridgeWidth * 0.85);
  const bridgeHalfW = bridgeLen * 0.5 + bridgePadX;
  const bridgeHalfH = Math.max(0.55, arch * 0.65 + bridgeWidth * 1.15 + 0.34);
  // Shift quad center slightly up so arch sits comfortably inside the quad without clipping top or bottom.
  const quadCenterY = anchorY + arch * 0.45;
  const effBridgeW = bridgeWidth * (pix ? 1.12 : flat ? 1.04 : 1);
  const bridgeC0: Role = 'primary';
  const bridgeC1: Role = 'secondary';
  const bridgeC2: Role = coreOf('bridge');

  // Soft wide luminous glow under the bridge on soft themes only.
  if (soft) {
    fx.shape(glow, {
      name: 'bridge', at: OPEN * 0.25, pos: [0, anchorY + arch * 0.62],
      size: [bridgeLen * 0.58, Math.max(0.45, bridgeWidth * 1.55 + arch * 0.35)],
      color: 'primary', color2: coreOf('bridge'), glow: 1,
      alpha: (u) => (0.24 + 0.08 * pulse(2)(u)) * (calm ? 0.8 : 1),
      p: { power: 1.8 },
      close: { alpha: CLOSE_ALPHA_SOFT },
    });
  }

  // Opening bridge span: shoots brightly from the left figure across the gap to lock onto the right figure.
  const bridgeOpenDur = OPEN - 0.04;
  const bridgeOpenRatio = bridgeOpenDur / PERIOD;
  fx.shape(lightBridgeSpan, {
    name: 'bridge', loop: false, at: 0.04, dur: bridgeOpenDur,
    pos: [0, quadCenterY], size: [bridgeHalfW, bridgeHalfH],
    color: bridgeC0, color2: bridgeC1, color3: bridgeC2, glow: soft ? 0.92 : 0.12,
    p: {
      len: bridgeLen,
      width: effBridgeW,
      arch,
      ribs,
      flow: flowCycles * bridgeOpenRatio,
      phase: seedPhase - flowCycles * bridgeOpenRatio,
      reach: ramp(0.04, 1, ease.outCubic),
      bloom: soft ? 1 : 0,
    },
  });

  // Standing sustained bridge span: shimmers continuously with periodic cross-ribs and smooth close on stop().
  fx.shape(lightBridgeSpan, {
    name: 'bridge', at: OPEN,
    pos: [0, quadCenterY], size: [bridgeHalfW, bridgeHalfH],
    color: bridgeC0, color2: bridgeC1, color3: bridgeC2, glow: soft ? 0.92 : 0.12,
    p: {
      len: bridgeLen,
      width: (u) => effBridgeW * (0.96 + (calm ? 0.03 : 0.08) * pulse(2)(u)),
      arch,
      ribs,
      flow: flowCycles,
      phase: seedPhase,
      reach: 1,
      bloom: soft ? 1 : 0,
    },
    close: flat
      ? {
          size: keys([0, 1], [0.49, 1], [0.50, 0]),
          alpha: closeFlatAlpha,
          p: {
            width: CLOSE_FLAT,
            bloom: 0,
          },
        }
      : {
          size: keys([0, 1], [0.72, 1], [0.73, 0]),
          alpha: CLOSE_ALPHA_SOFT,
          p: {
            width: CLOSE_SOFT,
            bloom: CLOSE_ALPHA_SOFT,
          },
        },
  });

  // ---- 3. Linked standing figures at both ends (part: 'figures' — declared in objects[])
  // Switchable via objects: false when a game provides its own characters.
  const figC0: Role = own('figures') ? 'primary' : 'secondary';
  const figC1: Role = own('figures') ? 'secondary' : 'primary';
  const figC2: Role = own('figures') ? 'primary' : 'accent';

  for (let side = -1; side <= 1; side += 2) {
    const fxPos: Vec2 = [side * halfSpan, figY];
    const facing = -side; // Left figure (-1) faces right (+1); right figure (+1) faces left (-1).
    const startDelay = 0;
    const openLen = OPEN;

    // Opening arrival of each figure
    fx.shape(linkedFigure, {
      name: 'figures', loop: false, at: startDelay, dur: openLen,
      pos: fxPos,
      size: [(u) => figHalfW * (0.55 + 0.45 * ease.outBack(u)), (u) => figHalfH * (0.55 + 0.45 * ease.outBack(u))],
      color: figC0, color2: figC1, color3: figC2, glow: soft ? 0.55 : 0,
      p: {
        facing,
        glowAmt: 0.95,
        pulse: ramp(0.2, 1, ease.outCubic),
        bloom: soft ? 0.88 : 0,
      },
    });

    // Standing figure silhouette linked to the bridge
    fx.shape(linkedFigure, {
      name: 'figures', at: OPEN,
      pos: fxPos, size: [figHalfW, figHalfH],
      color: figC0, color2: figC1, color3: figC2, glow: soft ? 0.55 : 0,
      p: {
        facing,
        glowAmt: 1,
        pulse: (u) => (calm ? 0.55 : 0.45 + 0.55 * pulse(2)(u)),
        bloom: soft ? 0.88 : 0,
      },
      close: closeShape,
    });
  }

  // ---- 4. Radiant anchor halos where the bridge locks into each figure's outstretched hand (part: 'anchors')
  for (let side = -1; side <= 1; side += 2) {
    const pos: Vec2 = [side * anchorX, anchorY];
    const openAt = side < 0 ? 0.02 : OPEN * 0.58;
    const openDur = Math.max(0.08, OPEN - openAt);
    const phaseShift = side < 0 ? 0 : 0.5;

    // Socket ring right at the hand-bridge link
    fx.shape(ring, {
      name: 'anchors', loop: false, at: openAt, dur: openDur, pos,
      size: (u) => anchorQuad * (0.28 + 0.72 * ease.outBack(u)),
      color: anchorC0, color2: anchorC1, glow: flat ? 0.1 : 0.95,
      p: { radius: ringRad, width: ringW * 1.15, bloom: soft ? 0.95 : 0 },
    });
    fx.shape(ring, {
      name: 'anchors', at: OPEN, pos, size: anchorQuad,
      color: anchorC0, color2: anchorC1, glow: flat ? 0.1 : 0.95,
      p: {
        radius: (u) => ringRad * (0.92 + (calm ? 0.03 : 0.08) * Math.sin((u * 2 + phaseShift) * TAU)),
        width: (u) => ringW * (0.94 + (calm ? 0.05 : 0.18) * (0.5 + 0.5 * Math.sin((u * 2 + phaseShift) * TAU))),
        bloom: soft ? 0.95 : 0,
      },
      close: closeShape,
    });
  }

  // ---- 5. Travelling bright light pulses gliding across the bridge (part: 'pulses')
  // Uses fx.shape riding exact bridge arch coordinates so pulses stay locked to the bridge even under wind/lift.
  const pulseBaseR = Math.max(0.22, bridgeWidth * 0.78) * (pix ? 1.2 : 1);
  const pulseC0: Role = own('pulses') ? 'primary' : 'accent';
  const pulseC1: Role = own('pulses') ? 'secondary' : 'primary';
  const pulseC2: Role = coreOf('pulses');

  for (let i = 0; i < pulseCount; i += 1) {
    const dir = i % 2 === 0 ? 1 : -1;
    const offset = (i / pulseCount + seedPhase * 0.37) % 1;
    const posAt = (u: number): Vec2 => {
      const frac = calm ? (offset * 0.72 + 0.14) : (u + offset) % 1;
      const s = dir > 0 ? frac : 1 - frac;
      return bridgePoint(s, anchorX, anchorY, arch);
    };
    const rotAt = (u: number): number => {
      const frac = calm ? (offset * 0.72 + 0.14) : (u + offset) % 1;
      const s = dir > 0 ? frac : 1 - frac;
      return bridgeAngle(s, anchorX, arch);
    };
    const sizeAt = (u: number): number => {
      if (calm) return pulseBaseR * (0.86 + 0.14 * pulse(2)(u));
      const frac = (u + offset) % 1;
      // Grow cleanly out of the start anchor and shrink cleanly into the opposite anchor.
      const env = Math.sin(Math.PI * frac) ** 0.45;
      return flat && env < 0.28 ? 0 : pulseBaseR * (0.42 + 0.78 * env);
    };

    fx.shape(bridgePulse, {
      name: 'pulses', at: OPEN,
      pos: posAt, rot: rotAt, size: sizeAt,
      color: pulseC0, color2: pulseC1, color3: pulseC2,
      glow: soft ? 0.95 : 0.12,
      p: { rx: 0.56, ry: 0.34, bloom: soft ? 0.95 : 0 },
      close: closeShape,
    });
  }

  // ---- 6. Buoyant light motes rising from the bridge & opening lock-in sparkle burst (part: 'motes')
  // Real negative gravity so game gravity: 0 and wind/lift options naturally affect rising light motes.
  const moteColors: readonly Role[] = own('motes')
    ? ['primary', 'secondary']
    : ['accent', 'primary', 'secondary'];

  // Opening sparkle burst when the bridge locks onto the far figure.
  fx.sprites({
    name: 'motes', loop: false, at: OPEN * 0.72, sprite: 'flare',
    count: Math.round(Math.max(4, moteRate * 0.45) * n), emit: 0.08,
    life: [0.35, 0.55],
    from: { shape: 'ring', r: anchorR * 0.55, at: [anchorX, anchorY] },
    speed: [0.5, 1.4], drag: 2.2, gravity: -1.4,
    size: [0.065, 0.11], sizeOver: keys([0, 0.3], [0.2, 1], [1, 0]),
    alphaOver: fade(0.08, 0.35), color: moteColors, glow: 0.95,
  });

  // Sustained buoyant motes drifting upward from along the arched bridge (life <= 1.0 divides PERIOD = 2 cleanly).
  fx.sprites({
    name: 'motes', at: OPEN * 0.5, sprite: 'mote',
    rate: moteRate * (calm ? 0.55 : 1) * n,
    life: [0.5, 1.0],
    from: { shape: 'line', from: [-anchorX * 0.9, anchorY + arch * 0.45], to: [anchorX * 0.9, anchorY + arch * 0.45] },
    dir: Math.PI * 0.5, spread: 1.5,
    speed: [0.12, 0.38], drag: 0.8, gravity: -1.65,
    size: [0.06, 0.115], sizeOver: keys([0, 0.25], [0.22, 1], [0.75, 0.85], [1, 0]),
    alphaOver: fade(0.12, 0.32),
    wobble: calm ? undefined : { amp: 0.08, freq: 2.5 },
    color: moteColors, glow: 0.9,
    close: { size: CLOSE_PARTICLES },
  });

  // ---- Lights, camera feel and sounds
  fx.light({
    name: 'bridge', at: OPEN * 0.2, pos: [0, anchorY + arch * 0.7],
    radius: bridgeLen * 0.95, intensity: (u) => (0.65 + 0.18 * pulse(2)(u)) * k,
    color: 'primary', close: { alpha: CLOSE_ALPHA_SOFT },
  });
  fx.light({
    name: 'anchors', at: 0, pos: [-anchorX, anchorY],
    radius: anchorR * 2.6, intensity: 0.5 * k, color: 'accent', close: { alpha: CLOSE_ALPHA_SOFT },
  });
  fx.light({
    name: 'anchors', at: OPEN * 0.55, pos: [anchorX, anchorY],
    radius: anchorR * 2.6, intensity: 0.55 * k, color: 'accent', close: { alpha: CLOSE_ALPHA_SOFT },
  });

  if (!calm) {
    fx.feel({ at: OPEN * 0.72, shake: 0.08 * k, zoom: 0.015 });
  }

  fx.sound('rise', { at: 0, volume: 0.5, pitch: 1.08 });
  fx.sound('sparkle', { at: OPEN * 0.74, volume: 0.58, pitch: 1.15 });
  fx.sound('portal', { at: OPEN, loop: true, volume: 0.26, pitch: 1.25 });
  fx.sound('whoosh', { when: 'stop', volume: 0.42, pitch: 0.88 });
}

export default defineEffect({
  id: 'beam.light-bridge',
  title: 'Light Bridge',
  category: 'beam',
  use: 'A bright arched bridge of light linking two standing figures across a gap, for spirit bonds, ally tethers, or summoned walkways.',
  find: {
    en: [
      'bright light bridge linking figures',
      'light bridge',
      'luminous bridge',
      'bridge linking figures',
      'hard light bridge',
      'spirit link bridge',
      'glowing walkway',
      'figure tether beam',
    ],
    zh: [
      '光桥',
      '连接人物的光桥',
      '明亮光桥',
      '双人光束连接',
      '灵魂光桥',
      '能量桥梁',
    ],
  },
  events: ['teleport.gate', 'portal.open'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 1.9,
  extentMax: 2.7,
  elemental: true,
  kind: 'pathpulse',
  objects: ['figures'],
  params: {
    span: { default: 2.4, min: 1.7, max: 3.1, about: 'Horizontal distance between the two linked figures, in units.' },
    arch: { default: 0.46, min: 0.14, max: 0.82, about: 'Upward arch height of the bright light bridge at its centre.' },
    bridgeWidth: { default: 0.36, min: 0.22, max: 0.56, about: 'Thickness of the luminous bridge deck and ribs.' },
    ribs: { default: 9, min: 5, max: 15, about: 'Number of glowing cross-ribs stepping along the light bridge.' },
    pulses: { default: 3, min: 1, max: 4, about: 'Count of bright diamond light pulses gliding across the bridge.' },
    figureScale: { default: 0.72, min: 0.48, max: 0.96, about: 'Size scale of the two linked standing figures.' },
    railSpread: { default: 0.24, min: 0.12, max: 0.40, about: 'Vertical spread of the twin glowing rails framing the bridge.' },
    motes: { default: 14, min: 6, max: 26, about: 'Rate of buoyant light motes rising from the bridge.' },
  },
  variants: {
    celestial: {
      about: 'A high golden sanctuary arch with dense shimmering ribs and brisk travelling pulses.',
      colors: ['#ffe88a', '#f28b30', '#7ceeff'],
      glow: 1.15,
      params: { arch: 0.74, ribs: 13, pulses: 4, railSpread: 0.32 },
    },
    astral: {
      about: 'A low electric cyan-violet energy span with wide framing rails and heavy rising motes.',
      colors: ['#4de8ff', '#6a4dff', '#ff5ce1'],
      params: { arch: 0.18, railSpread: 0.36, motes: 22, ribs: 6 },
    },
    ember: {
      about: 'A compact fiery bond with a thick deck, bold figures and no outer rails.',
      colors: ['#ff7a29', '#cc2424', '#ffe45e'],
      params: { span: 1.9, bridgeWidth: 0.52, figureScale: 0.88 },
      parts: { rails: { off: true } },
    },
    sanctum: {
      about: 'A serene emerald bare light bridge without the figures, ready to link a game’s own characters.',
      colors: ['#6effc0', '#1e8c82', '#fff099'],
      speed: 0.7,
      params: { bridgeWidth: 0.44, pulses: 2, arch: 0.56 },
      parts: { figures: { off: true } },
    },
    verdant: {
      about: 'A tall vivid-green arch pulsing with brisk light pulses and no figures, for a physical bridge made of green light.',
      colors: ['#22dd55', '#0e9c44', '#d8ff9e'],
      speed: 1.2,
      params: { arch: 0.78, ribs: 12, pulses: 4, bridgeWidth: 0.42, motes: 18 },
      parts: { figures: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
