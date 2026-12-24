import { defineEffect, ease, fade, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { breakpointPin, scriptLines, stepChevron } from '../../shapes/ui-breakpoint-halo.ts';

type Params =
  | 'haloRadius'
  | 'pulsePeriod'
  | 'amberWarmth'
  | 'pinSize'
  | 'lineLength'
  | 'lineCount'
  | 'ringWidth'
  | 'motes';

// Two seconds: a whole number of drawings at both 15 fps (toon, 30 frames) and 12 fps (pixel, 24 frames), so the loop never stutters.
const PERIOD = 2;
const OPEN = 0.25;
const RELEASE = 0.55;
const DOWN = -Math.PI / 2;
const RING_ROOM = 1.16;

/** Smooth close curve over the release: shrinks cleanly to 0 before the release ends, leaving zero ghosts in flat themes. */
function closeOut(e: number): number {
  if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
  const t = Math.min(1, (e - 0.14) / 0.68);
  return 1.08 * (1 - ease.in(t));
}

/** Shared builder for normal and reduced-motion (`calm`) modes so the two never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const haloR = fx.p.haloRadius * k;
  const pinR = fx.p.pinSize * (0.85 + 0.15 * k);
  const lineL = fx.p.lineLength * (0.88 + 0.12 * k);
  const lineCount = Math.round(fx.p.lineCount);
  const warmth = fx.p.amberWarmth;
  const ringW = fx.p.ringWidth;
  // Quantize pulsePeriod to exact integer cycles per 2 s period so the breathing halo loops seamlessly.
  const pulses = Math.max(1, Math.min(4, Math.round(PERIOD / fx.p.pulsePeriod)));
  const moteRate = fx.p.motes * fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Clean horizontal composition centered around (0, 0): pin in left gutter, crisp gap for chevron, gutter rule & glowing script lines.
  const halfPaneW = lineL * 0.54;
  const gutterGap = pinR + 0.34;
  const totalSpan = gutterGap + 1.72 * halfPaneW;
  const pinX = -totalSpan * 0.42;
  const pinPos: readonly [number, number] = [pinX, 0];
  const ruleX = pinX + gutterGap;
  const paneX = ruleX + 0.88 * halfPaneW;
  const paneH = Math.max(0.6, lineCount * 0.28 + 0.24);
  const chevronX = pinX + pinR + 0.16;
  const chevronSize = Math.max(0.16, Math.min(0.24, pinR * 0.52)) * Math.sqrt(chunk);

  // Periodic breathing curve (0 at u=0 and u=1, peaking `pulses` times per loop).
  const breathe = pulse(pulses);
  const flatClose = { size: (e: number) => (closeOut(e) < 0.22 ? 0 : closeOut(e)) };
  const shapeClose = flat ? flatClose : { size: closeOut };
  const shrinkParticles = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Opening (`loop: false`): pin snaps onto the gutter, lock-on ring catches it, script pane opens seamlessly to OPEN.
  const openScale = (u: number): number => 0.42 + 0.58 * (calm ? ease.out(u) : ease.outBack(u));
  const openAlpha = flat ? 1 : keys([0, 0.55], [0.22, 1]);
  fx.shape(scriptLines, {
    name: 'lines',
    loop: false,
    dur: OPEN,
    pos: [paneX, 0],
    size: [(u) => halfPaneW * openScale(u), (u) => paneH * openScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: openAlpha,
    glow: 0.72 * warmth,
    p: { lines: lineCount, activeGlow: 0.65, scan: 0, warmth, bloom: 0.9 },
  });
  fx.shape(breakpointPin, {
    name: 'pin',
    loop: false,
    dur: OPEN,
    pos: pinPos,
    size: (u) => (pinR / 0.68) * openScale(u),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    alpha: openAlpha,
    glow: 0.88 * (0.65 + 0.35 * warmth),
    p: { radius: 0.68, coreFrac: warmth, rim: 0.13 * Math.sqrt(chunk), warmth, bloom: 1 },
  });
  fx.shape(stepChevron, {
    name: 'chevron',
    loop: false,
    dur: OPEN,
    pos: [chevronX, 0],
    size: (u) => chevronSize * openScale(u),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: openAlpha,
    glow: 0.85,
    p: { scale: 0.76, thick: 0.26, bloom: 0.9 },
  });
  if (flat) {
    fx.shape(solidRing, {
      name: 'halo',
      loop: false,
      dur: OPEN,
      pos: pinPos,
      size: haloR,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: calm ? ramp(0.42, 0.56, ease.out) : ramp(0.24, 0.76, ease.outCubic),
        width: ramp(0.11 * ringW * Math.sqrt(chunk), 0),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'halo',
      loop: false,
      dur: OPEN,
      pos: pinPos,
      size: haloR * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: keys([0, 0.45], [0.2, 0.85], [1, 0]),
      glow: 0.9,
      p: {
        radius: (u) => (calm ? 0.42 + 0.14 * ease.out(u) : 0.24 + 0.52 * ease.outCubic(u)) / RING_ROOM,
        width: ramp((0.1 * ringW) / RING_ROOM, (0.025 * ringW) / RING_ROOM, ease.out),
        bloom: 0.9,
      },
    });
  }

  // ---- 2. Standing Loop (`at: OPEN`): glowing script lines, amber gutter pin, widening breathing halo, step chevron, paused motes.

  // Soft-theme breathing corona behind the gutter pin.
  if (soft) {
    fx.shape(glow, {
      name: 'halo',
      at: OPEN,
      pos: pinPos,
      size: (u) => haloR * (0.68 + (calm ? 0.08 : 0.28) * breathe(u)),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: (u) => (0.18 + 0.34 * warmth) * (0.65 + 0.35 * breathe(u)),
      p: { radius: 1, power: 2.15 - 0.45 * warmth },
      close: { size: closeOut, alpha: keys([0, 1], [0.78, 0]) },
    });
  }

  // Glowing segmented script lines pane beside the gutter, active centre row pulsing in harmony with the halo.
  fx.shape(scriptLines, {
    name: 'lines',
    at: OPEN,
    pos: [paneX, 0],
    size: [halfPaneW, paneH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.72 * warmth,
    p: {
      lines: lineCount,
      activeGlow: (u) => 0.45 + 0.55 * breathe(u),
      scan: calm ? 0.35 : (u) => (u * pulses) % 1,
      warmth,
      bloom: 0.9,
    },
    close: shapeClose,
  });

  // Breathing widening-and-fading thin halo ring around the pin (`pulses` complete waves per 2 s period).
  const cyclePhase = (u: number): number => {
    const raw = (u * pulses) % 1;
    return raw < 0 ? raw + 1 : raw;
  };
  const haloBaseW = 0.082 * ringW;

  if (flat) {
    fx.shape(solidRing, {
      name: 'halo',
      at: OPEN,
      pos: pinPos,
      size: haloR,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: (u) => {
          const t = cyclePhase(u);
          return calm ? 0.48 + 0.14 * Math.sin(t * Math.PI) : 0.3 + 0.64 * ease.outCubic(t);
        },
        width: (u) => {
          const t = cyclePhase(u);
          const env = calm ? 0.68 + 0.32 * Math.sin(t * Math.PI) : (t < 0.08 ? t / 0.08 : Math.max(0, 1 - (t - 0.08) / 0.84));
          return haloBaseW * Math.sqrt(chunk) * env;
        },
      },
      close: flatClose,
    });
  } else {
    fx.shape(ring, {
      name: 'halo',
      at: OPEN,
      pos: pinPos,
      size: haloR * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: (u) => {
        const t = cyclePhase(u);
        if (calm) return 0.48 + 0.38 * Math.sin(t * Math.PI);
        const rise = t < 0.12 ? ease.out(t / 0.12) : 1;
        const drop = t > 0.12 ? 1 - ease.out((t - 0.12) / 0.88) : 1;
        return rise * drop * 0.96;
      },
      glow: 0.95,
      p: {
        radius: (u) => {
          const t = cyclePhase(u);
          const r = calm ? 0.48 + 0.14 * Math.sin(t * Math.PI) : 0.28 + 0.66 * ease.outCubic(t);
          return r / RING_ROOM;
        },
        width: (u) => {
          const t = cyclePhase(u);
          const w = calm ? haloBaseW * (0.85 + 0.22 * Math.sin(t * Math.PI)) : haloBaseW * (1.12 - 0.78 * ease.out(t));
          return Math.max(0.02, w) / RING_ROOM;
        },
        bloom: 0.9 * warmth,
      },
      close: { size: closeOut, alpha: keys([0, 1], [0.75, 0]) },
    });
  }

  // The gutter breakpoint pin itself, gently pulsing in warmth on each beat.
  fx.shape(breakpointPin, {
    name: 'pin',
    at: OPEN,
    pos: pinPos,
    size: (u) => (pinR / 0.68) * (1 + (calm ? 0.02 : 0.07) * breathe(u)),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.88 * (0.65 + 0.35 * warmth),
    p: {
      radius: 0.68,
      coreFrac: (u) => Math.min(1, warmth * (0.8 + 0.26 * breathe(u))),
      rim: 0.13 * Math.sqrt(chunk),
      warmth,
      bloom: 1,
    },
    close: shapeClose,
  });

  // Step-execution chevron seated cleanly between the pin and gutter divider, nudging rightward on each breath.
  // Hands off immediately on stop() to the sliding resume chevron below so two chevrons never draw together.
  fx.shape(stepChevron, {
    name: 'chevron',
    at: OPEN,
    pos: (u) => [chevronX + (calm ? 0 : 0.06 * breathe(u)), 0],
    size: chevronSize,
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    glow: 0.85,
    p: { scale: 0.76, thick: 0.26, bloom: 0.9 },
    close: { size: keys([0, 1], [0.06, 0]) },
  });

  // Suspended paused-time motes drifting slowly downward from the highlighted row under real gravity (longest life 1 s divides 2 s period).
  if (moteRate > 0) {
    const moteSize = pix ? keys([0, 0.5], [0.15, 1], [0.75, 0.85], [1, 0]) : keys([0, 0.35], [0.18, 1], [0.78, 0.82], [1, 0.15]);
    fx.sprites({
      name: 'motes',
      at: OPEN,
      sprite: 'mote',
      rate: moteRate,
      life: [0.65, 1.0],
      from: { shape: 'box', w: lineL * 0.9 + pinR, h: paneH * 1.15, at: [(pinX + paneX) * 0.5, 0.06] },
      dir: DOWN,
      spread: 1.8,
      speed: calm ? [0.12, 0.28] : [0.25, 0.58],
      gravity: 2.1,
      drag: 1.7,
      size: [0.055, 0.095],
      sizeOver: moteSize,
      alphaOver: pix ? undefined : fade(0.16, 0.34),
      wobble: calm ? undefined : { amp: 0.05, freq: 1.2 },
      color: ['core', 'accent', 'secondary'],
      glow: 0.85 * warmth,
      close: shrinkParticles,
    });
  }

  // Soft lights anchored at the pin and the highlighted script row.
  fx.light({
    name: 'pin',
    at: OPEN,
    pos: pinPos,
    color: 'primary',
    intensity: (u) => (0.65 + 0.55 * warmth) * (0.75 + 0.25 * Math.cos(u * pulses * TAU)),
    radius: haloR * 3.2,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });
  fx.light({
    name: 'lines',
    at: OPEN,
    pos: [paneX, 0],
    color: 'secondary',
    intensity: (u) => (0.4 + 0.3 * warmth) * (0.8 + 0.2 * breathe(u)),
    radius: lineL * 1.8,
    close: { alpha: keys([0, 1], [0.8, 0]) },
  });

  // ---- 3. Closing (`when: 'stop'`): execution resumes — chevron glides forward along the line and a crisp unpause spark flicks off.
  fx.shape(stepChevron, {
    name: 'chevron',
    when: 'stop',
    dur: RELEASE * 0.72,
    pos: (u) => [chevronX + (calm ? 0.25 : 0.78) * ease.outCubic(u), 0],
    size: (u) => chevronSize * (flat ? keys([0, 1], [0.7, 0.85], [1, 0])(u) : keys([0, 1], [0.8, 0.75], [1, 0.2])(u)),
    color: 'accent',
    color2: 'secondary',
    color3: 'core',
    alpha: flat ? 1 : keys([0, 1], [0.6, 0.8], [1, 0]),
    glow: 0.9,
    p: { scale: 0.76, thick: 0.26, bloom: 0.9 },
  });
  if (moteRate > 0) {
    fx.sprites({
      name: 'motes',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.motes * 0.45 * fx.intensity)),
      emit: 0.08,
      life: [0.18, 0.3],
      from: { shape: 'ring', r: pinR * 0.7, at: pinPos },
      dir: 0,
      spread: 1.1,
      speed: calm ? [0.8, 1.4] : [1.8, 3.2],
      gravity: 1.8,
      drag: 3.2,
      size: [0.055, 0.085],
      aspect: [1.8, 3.0],
      sizeOver: keys([0, 1], [0.72, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: ['core', 'primary', 'accent'],
      glow: 0.9,
    });
  }

  fx.sound('pop', { pitch: 0.92, volume: 0.55 });
  fx.sound('sparkle', { when: 'stop', pitch: 1.18, volume: 0.45 });
}

export default defineEffect({
  id: 'ui.breakpoint-halo',
  title: 'Breakpoint Halo and Paused Time',
  category: 'ui',
  kind: 'hud',
  objects: [],
  use: 'A debugger or tactical pause halts execution on a line: a glowing pin sits in the left gutter with a breathing halo ring beside highlighted script lines until the game stops it.',
  source: 'breakpoint-halo/gutter-halo-amber-pin',
  find: {
    en: ['breakpoint', 'paused time', 'gutter pin', 'halo ring', 'debugger', 'script line', 'pause marker', 'step arrow', 'code highlight'],
    zh: ['断点光环', '暂停时间', '调试断点', '行首标记', '代码高亮', '呼吸光环'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.15,
  // At max haloRadius=1.55, pinSize=0.62, lineLength=2.9: pin sits at x=-1.53 and halo reaches -3.33; lines reach +2.38.
  extentMax: 3.45,
  elemental: true,
  params: {
    haloRadius: { default: 0.95, min: 0.5, max: 1.55, about: 'Outer reach of the breathing halo ring around the gutter pin, in units.' },
    pulsePeriod: { default: 2.0, min: 0.5, max: 2.0, about: 'Seconds per halo breath cycle; snapped to exact divisors of the 2 s loop (0.5, 0.67, 1 or 2 s).' },
    amberWarmth: { default: 0.72, min: 0.25, max: 1.0, about: 'Warm inner glow, core brilliance and active-row radiance of the breakpoint pin and highlight.' },
    pinSize: { default: 0.38, min: 0.22, max: 0.62, about: 'Radius of the gutter breakpoint pin medallion in units.' },
    lineLength: { default: 1.95, min: 1.1, max: 2.9, about: 'Horizontal length of the glowing script lines to the right of the gutter, in units.' },
    lineCount: { default: 3, min: 1, max: 5, about: 'Number of script lines drawn beside the gutter pin; rounded to a whole number.' },
    ringWidth: { default: 1.0, min: 0.45, max: 1.85, about: 'Thickness of the breathing halo ring, as a share of the usual width.' },
    motes: { default: 14, min: 0, max: 34, about: 'Paused dust motes drifting gently around the pin and lines per second; 0 for none.' },
  },
  variants: {
    amberPause: {
      about: 'A warm amber breakpoint in dark code: rich golden pin, slow deep halo breath and luminous gold script lines.',
      colors: ['#ffb703', '#8f4700', '#ffe8a3'],
      params: { amberWarmth: 1.0, haloRadius: 1.15, pulsePeriod: 2.0, ringWidth: 1.25 },
    },
    tracepoint: {
      about: 'A fast cyan tracepoint: rapid halo pulses, crisp slender ring and five compact code lines.',
      colors: ['#22d3ee', '#155e75', '#a5f3fc'],
      params: { pulsePeriod: 0.5, haloRadius: 1.05, ringWidth: 0.65, lineCount: 5, motes: 22 },
    },
    errorHalt: {
      about: 'An exception halt breakpoint: vivid crimson pin with a wide bold halo, heavy glow and steady pulse.',
      colors: ['#ff3b5c', '#7f1d3a', '#ffd166'],
      params: { pinSize: 0.54, haloRadius: 1.4, ringWidth: 1.65, pulsePeriod: 1.0, amberWarmth: 0.95 },
    },
    minimalPin: {
      about: 'A clean gutter pin and breathing halo alone without script lines or motes, for overlaying on real editor text.',
      params: { pinSize: 0.44, haloRadius: 0.88, ringWidth: 0.9, motes: 0 },
      parts: { lines: { off: true } },
    },
    frozenTime: {
      about: 'A slow-motion frozen-frame indicator: violet-ice palette, wide drifting field of paused motes and gentle breath.',
      colors: ['#8b5cf6', '#312e81', '#67e8f9'],
      speed: 0.7,
      params: { haloRadius: 1.25, pulsePeriod: 2.0, lineCount: 4, motes: 30, amberWarmth: 0.55 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
