import { defineEffect, ease, fade, keys, pulse, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { analyserFrame, bitLanes } from '../../shapes/tech-logic-analyser-bit-stripes.ts';

type Param =
  | 'laneCount'
  | 'scrollSpeed'
  | 'laneGap'
  | 'width'
  | 'height'
  | 'traceWeight'
  | 'edgeGlints'
  | 'dropSparks';

/** Two seconds: whole frames at 15 fps (30) and 12 fps (24), and divides cleanly by 0.5 s / 1.0 s particle lives. */
const PERIOD = 2;
/** Opening power-on snap-in duration in seconds. */
const OPEN = 0.28;
/** Closing power-down collapse duration in seconds. */
const RELEASE = 0.5;
/** Quad margin keeping geometry inside [-0.76..0.76] scaled to requested width/height. */
const QUAD = 1.24;

/** Closing size envelope over release (0..1): brief scanline pinch then collapses cleanly shut well before end. */
function closeScreen(e: number): number {
  if (e < 0.12) return 1 + 0.05 * ease.out(e / 0.12);
  return 1.05 * (1 - ease.in(Math.min(1, (e - 0.12) / 0.64)));
}

/** Build the scrolling logic analyser lanes, time cursor, edge glints and falling specks. `calm` is reduced motion. */
function buildAnalyser(fx: Fx<Param>, calm: boolean): void {
  const lanes = Math.round(fx.p.laneCount);
  const speed = Math.round(fx.p.scrollSpeed);
  const gap = fx.p.laneGap;
  const W = fx.p.width;
  const H = fx.p.height;
  const weight = fx.p.traceWeight;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;

  // Per-part recolour helper so single-part recolours clearly show the requested colour.
  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const quadW = W * QUAD * k;
  const quadH = H * QUAD * k;
  // Visible active screen spans [-0.74 * quadW, +0.74 * quadW] x [-0.70 * quadH, +0.70 * quadH].
  const activeW = quadW * 0.72;
  const activeH = quadH * 0.68;

  // Integer 8-cell scroll cycles per PERIOD so u = 0 and u = 1 match bit-for-bit.
  const scrollCycles = calm ? 0 : speed * 8;
  const introScroll = (u: number): number => scrollCycles * (u - 1) * (OPEN / PERIOD);
  const openScale = (u: number): number => 0.36 + 0.64 * ease.outCubic(u);
  const openAlpha = (u: number): number => (u < 1 ? (flat ? 1 : keys([0, 0.52], [0.28, 1], [1, 1])(u)) : 0);

  const shrinkOut = { size: keys([0, 1], [0.35, 0]) };
  const closeFlat = flat
    ? { size: (e: number) => (closeScreen(e) < 0.25 ? 0 : closeScreen(e)) }
    : { size: closeScreen };
  const partSizeOver = pix
    ? keys([0, 0.45], [0.18, 1], [0.74, 0.85], [1, 0])
    : keys([0, 0.35], [0.18, 1], [0.75, 0.82], [1, 0.15]);
  const partAlpha = pix ? undefined : fade(0.1, 0.3);

  // ---- 1. Instrument bezel, vertical time-division grid and channel ticks.
  const frameParams = {
    lanes,
    divs: 6,
    border: flat ? 0.032 : 0.026,
    bloom: soft ? 0.72 : 0,
  };
  fx.shape(analyserFrame, {
    name: 'frame',
    loop: false,
    dur: OPEN,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: own('frame') ? 'primary' : 'secondary',
    color2: hot('frame'),
    color3: own('frame') ? 'secondary' : 'accent',
    alpha: openAlpha,
    glow: 0.52,
    p: frameParams,
  });
  fx.shape(analyserFrame, {
    name: 'frame',
    at: OPEN,
    size: [quadW, quadH],
    color: own('frame') ? 'primary' : 'secondary',
    color2: hot('frame'),
    color3: own('frame') ? 'secondary' : 'accent',
    glow: 0.52,
    p: frameParams,
    close: closeFlat,
  });

  // ---- 2. Stacked scrolling square-wave bit lanes.
  const laneParams = {
    lanes,
    gap,
    thick: flat ? weight * 1.15 : weight,
    cells: 8,
    bloom: soft ? 0.88 : 0,
  };
  fx.shape(bitLanes, {
    name: 'lanes',
    loop: false,
    dur: OPEN,
    size: [(u) => quadW * openScale(u), (u) => quadH * openScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: own('lanes') ? 'primary' : 'accent',
    alpha: openAlpha,
    glow: 0.85,
    p: { ...laneParams, scroll: introScroll },
  });
  fx.shape(bitLanes, {
    name: 'lanes',
    at: OPEN,
    size: [quadW, quadH],
    color: 'primary',
    color2: 'secondary',
    color3: own('lanes') ? 'primary' : 'accent',
    glow: 0.85,
    p: { ...laneParams, scroll: (u) => u * scrollCycles },
    close: closeFlat,
  });

  // ---- 3. Sweeping vertical time-cursor marker gliding smoothly across the lane stack.
  const cursorPath = (s: number, u: number): Vec2 => {
    // Periodic back-and-forth scan over PERIOD (returns to start at u = 1 with zero jump).
    const xPos = calm ? 0 : activeW * 0.78 * Math.sin(u * Math.PI * 2);
    const yPos = (s * 2 - 1) * activeH * 0.98;
    return [xPos, yPos];
  };
  const cursorW = (flat ? 0.082 : 0.072) * k;
  fx.ribbon({
    name: 'cursor',
    at: OPEN,
    path: cursorPath,
    width: cursorW,
    taper: (s) => 0.72 + 0.28 * Math.sin(s * Math.PI),
    color: own('cursor') ? ['secondary', 'primary', 'primary'] : ['accent', hot('cursor'), 'accent'],
    alpha: flat ? 1 : 0.94,
    glow: 1,
    segments: 12,
    // Drop alpha to 0 right as width hits 0 so ribbons emit zero vertices well before release ends.
    close: {
      size: keys([0, 1], [0.42, 0]),
      alpha: flat ? (e) => (e < 0.44 ? 1 : 0) : keys([0, 1], [0.44, 0]),
    },
  });

  // ---- 4. Rising-edge corner glints flashing across the bit stack (negative buoyant gravity, max life 0.5 divides PERIOD).
  if (fx.p.edgeGlints >= 1) {
    const glintPaint: readonly Role[] = own('edgeGlints')
      ? ['primary', 'secondary']
      : [hot('edgeGlints'), 'accent', 'primary'];
    fx.sprites({
      name: 'edgeGlints',
      sprite: 'flare',
      at: OPEN * 0.5,
      rate: fx.p.edgeGlints * n,
      life: [0.3, 0.5],
      from: { shape: 'box', w: activeW * 1.75, h: activeH * 1.75 },
      dir: Math.PI,
      spread: 0.5,
      speed: calm ? [0.1, 0.3] : [0.55 * speed, 1.15 * speed],
      gravity: -0.95,
      drag: 1.6,
      size: soft ? [0.095, 0.155] : [0.075, 0.13],
      sizeOver: partSizeOver,
      alphaOver: partAlpha,
      color: glintPaint,
      glow: 0.95,
      close: shrinkOut,
    });
  }

  // ---- 5. Falling-edge ember specks dropping gently off square-wave corners (real positive gravity, max life 0.5 divides PERIOD).
  if (fx.p.dropSparks >= 1) {
    const dropPaint: readonly Role[] = own('dropSparks')
      ? ['primary', 'secondary']
      : flat
        ? ['secondary', 'secondary', 'primary']
        : ['primary', 'secondary', 'secondary'];
    fx.sprites({
      name: 'dropSparks',
      sprite: 'spark',
      at: OPEN * 0.5,
      rate: fx.p.dropSparks * n,
      life: [0.32, 0.5],
      from: { shape: 'box', w: activeW * 1.75, h: activeH * 1.65 },
      dir: Math.PI,
      spread: 0.9,
      speed: calm ? [0.15, 0.35] : [0.45 * speed, 1.0 * speed],
      gravity: 3.4,
      drag: 1.2,
      size: [0.055, 0.09],
      aspect: pix ? [1, 1.2] : [1.8, 3.0],
      sizeOver: partSizeOver,
      alphaOver: partAlpha,
      color: dropPaint,
      glow: 0.85,
      close: shrinkOut,
    });
  }

  // ---- 6. Instrument screen phosphor light and quiet rhythmic ticks.
  const tickPulse = pulse(2);
  fx.light({
    name: 'light',
    at: OPEN,
    color: 'primary',
    intensity: (u) => 0.72 + 0.28 * tickPulse(u),
    radius: (W + H) * 1.4 * k,
    close: { alpha: keys([0, 1], [0.72, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN + 0.1,
    color: 'primary',
    intensity: ramp(0.2, 0.85, ease.out),
    radius: (W + H) * 1.4 * k,
  });

  fx.sound('charge', { loop: false, volume: 0.45, pitch: 1.3 });
  fx.sound('portal', { loop: true, volume: 0.25, pitch: 1.6 });
  fx.sound('pop', { when: 'stop', volume: 0.42, pitch: 0.9 });
}

export default defineEffect({
  id: 'tech.logic-analyser-bit-stripes',
  title: 'Logic Analyser Bit Stripes',
  category: 'tech',
  kind: 'hud',
  objects: ['frame'],
  source: 'logic-analyser-bit-stripes/eight-lane-bit-stripe-scroll',
  use: 'Stacked horizontal square-wave probe lanes scroll smoothly left across an instrument readout with a sweeping time cursor and edge glints until stopped. Place on a console, monitor or HUD panel.',
  find: {
    en: ['logic analyser', 'bit stripes', 'square wave', 'oscilloscope', 'signal lanes', 'digital bus', 'waveform display', 'tech readout'],
    zh: ['逻辑分析仪', '比特条纹', '方波通道', '示波器', '数字信号', '波形屏幕', '科技监控'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.25,
  // At max params (width 2.6, height 2.2, scrollSpeed 4), display bezel quad reaches 2.6 x 1.24 = 3.22 and
  // scrolling edge glints/sparks stay inside 3.9 units.
  extentMax: 3.9,
  elemental: true,
  params: {
    laneCount: { default: 8, min: 3, max: 10, about: 'Number of stacked square-wave probe lanes; rounded to a whole number.' },
    scrollSpeed: { default: 1, min: 1, max: 4, about: 'Scroll speed in 8-bit cycles per 2 s loop; rounded to a whole number so the loop wraps cleanly.' },
    laneGap: { default: 0.22, min: 0.08, max: 0.44, about: 'Vertical gap separating neighbouring signal lanes: 0.08 packs tall waves, 0.44 leaves wide breathing room.' },
    width: { default: 1.75, min: 1.0, max: 2.6, about: 'Half-width of the logic analyser screen display in units.' },
    height: { default: 1.45, min: 0.85, max: 2.2, about: 'Half-height of the stacked lane screen in units.' },
    traceWeight: { default: 0.028, min: 0.016, max: 0.052, about: 'Stroke thickness of each square-wave lane trace: 0.016 a fine wire, 0.052 a bold bus stripe.' },
    edgeGlints: { default: 12, min: 0, max: 30, about: 'Sharp corner glints flashing along rising bit edges per second; 0 for none.' },
    dropSparks: { default: 12, min: 0, max: 30, about: 'Falling-edge ember specks dropping off square-wave corners per second; 0 for none.' },
  },
  variants: {
    phosphorGreen: {
      about: 'A classic retro green-phosphor bench CRT analyser with crisp thin lines and dense rising edge glints.',
      colors: ['#38ff7a', '#166e3c', '#b8ff4a', '#efffdf'],
      params: { laneCount: 8, traceWeight: 0.024, edgeGlints: 22 },
    },
    amberBench: {
      about: 'A vintage amber serial monitor: four bold copper-gold lanes scrolling briskly with falling ember drops.',
      colors: ['#ffb32c', '#8a3c10', '#ffe066', '#fff8db'],
      params: { laneCount: 4, scrollSpeed: 2, traceWeight: 0.044, dropSparks: 24 },
    },
    highSpeedBus: {
      about: 'A dense ten-lane cyan-and-magenta high-speed bus capture scrolling fast with tight lane spacing and no drop sparks.',
      colors: ['#33e6ff', '#2b3ca6', '#ff54c8', '#ffffff'],
      params: { laneCount: 10, scrollSpeed: 3, laneGap: 0.1, dropSparks: 0 },
    },
    minimalScope: {
      about: 'A clean borderless five-lane overlay: slow, compact waves with wide gaps and the outer bezel switched off.',
      colors: ['#6bb8ff', '#2c4c7d', '#9ef0ff', '#ffffff'],
      speed: 0.72,
      params: { laneCount: 5, laneGap: 0.38, width: 1.35, height: 1.15 },
      parts: { frame: { off: true } },
    },
  },
  build(fx) {
    buildAnalyser(fx, false);
  },
  reduced(fx) {
    buildAnalyser(fx, true);
  },
});
