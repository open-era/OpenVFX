import { bump, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { activeFrameRim, callStackBase, stackGlassPanes } from '../../shapes/tech-call-stack-tower.ts';

type Params =
  | 'frameCount'
  | 'frameOpacity'
  | 'frameSpacing'
  | 'paneWidth'
  | 'edgeHairline'
  | 'pulseSpeed'
  | 'spineGlow'
  | 'dataSparks';

/** One seamless sustained cycle: 2 s divides cleanly into toon (30) and pixel (24) frames. */
const PERIOD = 2;
/** Opening build time before the steady sustained loop hands over (past attack = 0.2 s). */
const OPEN = 0.36;
/** Unwind release time after stop(). */
const RELEASE = 0.55;

/** Shared builder for active call stack and reduced-motion (`calm`) modes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const frames = Math.round(fx.p.frameCount);
  const opacity = fx.p.frameOpacity;
  const spacing = fx.p.frameSpacing;
  const W = fx.p.paneWidth;
  const hairline = fx.p.edgeHairline;
  const pulses = Math.round(fx.p.pulseSpeed);
  const spine = fx.p.spineGlow;
  const sparks = fx.p.dataSparks;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Geometry in effect units: base pedestal rests at y = 0; panes stack upward by `spacing`.
  const halfW = W * 0.5;
  const paneHalfD = W * 0.22; // Isometric depth half-height of each glass diamond.
  const towerSpan = (frames - 1) * spacing;
  const firstPaneY = 0.20 + paneHalfD;
  const topPaneY = firstPaneY + towerSpan;

  // Map the entire stack cleanly into stackGlassPanes' uv space with generous margin (never clips quad border).
  const stackQuadX = halfW / 0.64;
  const stackContentH = towerSpan + 2 * paneHalfD + 0.36;
  const stackQuadY = Math.max(0.85, stackContentH / 1.56);
  const uvRy = Math.min(0.25, paneHalfD / stackQuadY);
  const uvSpacing = Math.min(0.32, spacing / stackQuadY);
  // Align uv.y = -0.80 + uvRy directly onto world y = firstPaneY.
  const stackCenterY = firstPaneY - (-0.80 + uvRy) * stackQuadY;

  const paneParams = {
    frames,
    opacity,
    spacing: uvSpacing,
    rx: 0.64,
    ry: uvRy,
    hairline,
    pulses,
    phase,
    calm: calm ? 1 : 0,
    solid: flat ? 1 : 0,
  };

  // Top-down unwind curves on stop(): active rim snaps off first, glass panes pop top-down into the base, then base closes.
  const closePanesProgress = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, e / 0.50));
    return v < 0.04 ? 0 : v;
  };
  const closeRimSize = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, e / 0.34));
    return flat && v < 0.22 ? 0 : Math.max(0, v);
  };
  const closeBaseSize = (e: number): number => {
    const v = 1 - ease.in(Math.min(1, Math.max(0, (e - 0.16) / 0.40)));
    return v < 0.2 ? 0 : Math.max(0, v);
  };
  const shrinkParticle = { size: keys([0, 1], [0.34, 0]) };

  // ---- 1. Isometric dark emitter base pedestal (part: 'basePedestal')
  const baseQuadX = (halfW * 1.12) / 0.64;
  const baseQuadY = (paneHalfD * 1.35) / 0.34;
  fx.shape(callStackBase, {
    name: 'basePedestal',
    space: 'ground',
    loop: false,
    dur: OPEN,
    pos: [0, 0.0],
    size: [
      (u) => baseQuadX * (0.35 + 0.65 * ease.outBack(u)),
      (u) => baseQuadY * (0.35 + 0.65 * ease.outBack(u)),
    ],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.35,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { rx: 0.64, ry: 0.34, pulses, phase, solid: flat ? 1 : 0 },
    close: { size: closeBaseSize, alpha: keys([0, 1], [0.48, 1], [0.58, 0]) },
  });
  fx.shape(callStackBase, {
    name: 'basePedestal',
    space: 'ground',
    at: OPEN,
    dur: PERIOD,
    pos: [0, 0.0],
    size: [baseQuadX, baseQuadY],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: flat ? 0 : 0.35,
    p: { rx: 0.64, ry: 0.34, pulses, phase, solid: flat ? 1 : 0 },
    close: { size: closeBaseSize, alpha: keys([0, 1], [0.48, 1], [0.58, 0]) },
  });
  // Core plinth projection light (part: 'basePedestal').
  fx.light({
    name: 'basePedestal',
    at: OPEN,
    dur: PERIOD,
    pos: [0, firstPaneY + towerSpan * 0.45],
    color: 'primary',
    intensity: (u) => (calm ? 0.35 : 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(u * pulses * TAU + phase * TAU))),
    radius: W * 1.5 + 1,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 2. Translucent stacked glass call-frame panes (part: 'glassPanes')
  // 3D-first: the drawing is a stack of horizontal glass plates, so each pane is its own plate card lying
  // flat in space at its height (facing: 'floor'), rotating with the camera while the 2D view stacks them as before.
  const bobAmpUv = calm ? 0.006 : 0.022;
  const yStartUv = -0.80 + uvRy;
  const progOpen = ramp(0.12, 1, ease.outCubic);
  const paneHeight = (i: number, u: number, prog: number): [number, number, number] => {
    const reveal = Math.min(1, Math.max(0, prog * frames - i));
    const bob = Math.sin(u * TAU + i * 0.85 + phase * TAU) * bobAmpUv;
    const slide = (1 - reveal) * 0.14;
    return [0, stackCenterY + (yStartUv + i * uvSpacing + bob + slide) * stackQuadY, 0];
  };
  const paneClose = {
    size: (e: number) => (e >= 0.52 ? 0 : 1),
    p: { progress: closePanesProgress },
  };
  // Each pane card is tight around its drawn diamond (the shape fills 0.80 across and 0.50 down) so the
  // invisible padding does not inflate the layer's bounds.
  const paneSizeX = halfW / 0.80;
  const paneSizeY = paneHalfD / 0.50;
  for (let i = 0; i < frames; i += 1) {
    fx.shape(stackGlassPanes, {
      name: 'glassPanes',
      loop: false,
      dur: OPEN,
      pos: (u) => paneHeight(i, u, progOpen(u)),
      facing: 'floor',
      size: [paneSizeX, paneSizeY],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: flat ? 0 : 0.45,
      alpha: (u) => (u < 1 ? 1 : 0),
      p: { ...paneParams, progress: progOpen, only: i },
      close: paneClose,
    });
  }
  for (let i = 0; i < frames; i += 1) {
    fx.shape(stackGlassPanes, {
      name: 'glassPanes',
      at: OPEN,
      dur: PERIOD,
      pos: (u) => paneHeight(i, u, 1),
      facing: 'floor',
      size: [paneSizeX, paneSizeY],
      color: 'primary',
      color2: 'secondary',
      color3: 'core',
      glow: flat ? 0 : 0.45,
      p: { ...paneParams, progress: 1, only: i },
      close: paneClose,
    });
  }

  // ---- 3. Active top-frame highlight rim & call-pointer brackets (part: 'activeRim')
  const topScale = 0.91;
  const rimQuadX = (halfW * topScale * 1.06) / 0.60;
  const rimQuadY = (paneHalfD * topScale * 1.06) / 0.22;
  const bobAmpWorld = (calm ? 0.006 : 0.022) * stackQuadY;
  const topPhaseOff = (frames - 1) * 0.85 + phase * TAU;

  fx.shape(activeFrameRim, {
    name: 'activeRim',
    facing: 'floor',
    loop: false,
    at: OPEN * 0.45,
    dur: OPEN * 0.55,
    pos: (u) => [0, firstPaneY + towerSpan * ease.outCubic(u), 0],
    size: [
      (u) => rimQuadX * (0.45 + 0.55 * ease.outBack(u)),
      (u) => rimQuadY * (0.45 + 0.55 * ease.outBack(u)),
    ],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.85,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: { rx: 0.60, ry: 0.22, hairline, pulses, phase, solid: flat ? 1 : 0 },
    close: { size: closeRimSize, alpha: keys([0, 1], [0.28, 1], [0.38, 0]) },
  });
  fx.shape(activeFrameRim, {
    name: 'activeRim',
    facing: 'floor',
    at: OPEN,
    dur: PERIOD,
    pos: (u) => [0, topPaneY + Math.sin(u * TAU + topPhaseOff) * bobAmpWorld, 0],
    size: [rimQuadX, rimQuadY],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0 : 0.85,
    p: { rx: 0.60, ry: 0.22, hairline, pulses, phase, solid: flat ? 1 : 0 },
    close: { size: closeRimSize, alpha: keys([0, 1], [0.28, 1], [0.38, 0]) },
  });

  // ---- 4. Vertical call-stack data-bus spine ribbons flanking the glass tower (part: 'spineBeams')
  if (spine > 0) {
    const ribW = (0.036 + 0.026 * spine) * (pix ? 1.3 : 1);
    const ribClose = { size: keys([0, 1], [0.38, 0]), alpha: keys([0, 1], [0.32, 1], [0.42, 0]) };
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'spineBeams',
        at: OPEN,
        dur: PERIOD,
        segments: 18,
        path: (s, u) => {
          const y = 0.08 + (topPaneY - 0.04) * s;
          const taperX = halfW * (1.03 - 0.09 * s);
          const swing = Math.sin(s * Math.PI * 2 - u * pulses * TAU + phase * TAU);
          const wave = calm ? 0 : swing * 0.032 * spine;
          const bowZ = calm ? 0 : Math.sin(s * Math.PI * 2 - u * pulses * TAU + phase * TAU + 1.1) * 0.16 * spine;
          return [side * (taperX + 0.16 + wave), y, side * 0.24 + bowZ];
        },
        width: ribW,
        taper: (s) => 0.18 + 0.82 * Math.sin(s * Math.PI),
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.92,
        glow: flat ? 0 : 0.78,
        close: ribClose,
      });
    }
  }

  // ---- 5. Rising call-push motes & falling return-value sparks (part: 'stackSparks')
  // Lives (0.5 s and 1 s) divide PERIOD (2 s) cleanly for exact loop closure.
  if (sparks > 0) {
    const n = fx.intensity;
    const rate = sparks * n;
    const moteSizeOver = pix ? keys([0, 0.38], [0.22, 1], [0.74, 0.7], [1, 0]) : bump(0.3);
    const moteAlphaOver = pix ? undefined : fade(0.12, 0.45);

    // Buoyant call-push motes drifting upward through the stacked panes (negative gravity).
    fx.sprites({
      name: 'stackSparks',
      at: OPEN,
      sprite: 'mote',
      rate: rate * 0.55,
      life: [0.55, 1],
      from: { shape: 'box', w: W * 0.9, h: Math.max(0.4, towerSpan * 0.65), at: [0, firstPaneY + towerSpan * 0.35] },
      dir: Math.PI / 2,
      spread: 0.35,
      speed: [0.22, 0.55],
      drag: 1.0,
      gravity: -1.35,
      size: [0.055, 0.092],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15,
      wobble: { amp: 0.06, freq: 1.2 },
      color: ['core', 'accent'],
      glow: flat ? 0 : 0.85,
      close: shrinkParticle,
    });

    // Crisp return-value sparks popping off the active top frame and falling past the tower (positive gravity).
    fx.sprites({
      name: 'stackSparks',
      at: OPEN,
      sprite: 'spark',
      rate: rate * 0.45,
      life: [0.35, 0.5],
      from: { shape: 'box', w: W * 0.85, h: 0.18, at: [0, topPaneY + 0.04] },
      dir: Math.PI / 2,
      spread: 1.4,
      speed: [0.65, 1.35],
      drag: 1.3,
      gravity: 4.8,
      size: [0.055, 0.088],
      aspect: pix ? [1, 1.4] : [1.8, 3.0],
      sizeOver: keys([0, 0.6], [0.2, 1], [0.76, 0.72], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.32),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.0,
      color: ['core', 'primary', 'secondary'],
      glow: flat ? 0 : 0.88,
      close: shrinkParticle,
    });

    // Final unwind burst of return sparks when stop() pops the call stack.
    fx.sprites({
      name: 'stackSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(3, Math.round(sparks * 0.65 * Math.sqrt(n))),
      emit: 0.06,
      life: [0.2, 0.34],
      from: { shape: 'box', w: W * 0.85, h: Math.max(0.3, towerSpan * 0.5), at: [0, firstPaneY + towerSpan * 0.55] },
      dir: Math.PI / 2,
      spread: 1.5,
      speed: [0.8, 1.7],
      drag: 1.6,
      gravity: 5.0,
      size: [0.055, 0.09],
      aspect: pix ? [1, 1.4] : [1.8, 2.8],
      sizeOver: keys([0, 0.7], [0.2, 1], [0.75, 0.6], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.4),
      depthOffset: (p) => (p.r[3] - 0.5) * 1.1,
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0 : 0.88,
    });
  }

  // ---- Audio and subtle camera feel
  fx.sound('rise', { volume: 0.48, pitch: 1.05 });
  fx.sound('charge', { loop: true, volume: 0.2, pitch: 1.1 });
  fx.sound('pop', { when: 'stop', volume: 0.45, pitch: 0.95 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.01 });
    fx.feel({ when: 'stop', shake: 0.05 });
  }
}

export default defineEffect({
  id: 'tech.call-stack-tower',
  title: 'Call Stack Tower',
  category: 'tech',
  objects: ['basePedestal', 'glassPanes'],
  source: 'call-stack-tower/call-stack-tower-glass-panes',
  use: 'A stack of active calls or nested processes is running: translucent glass panes rise from a dark base with lit top edges and unwind when stopped. Place at the emitter base.',
  find: {
    en: [
      'call stack',
      'stack tower',
      'glass panes',
      'stack frame',
      'recursion',
      'debugger',
      'hologram stack',
      'tech tower',
      'execution frames',
      'call depth',
    ],
    zh: ['调用栈', '栈塔', '玻璃层叠', '堆栈帧', '递归', '程序调用', '全息堆叠'],
  },
  events: ['charge.gather', 'ui.target'],
  kind: 'growth',
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.2,
  extent: 2.35,
  center: [0, 1.05],
  extentMax: 4.1,
  params: {
    frameCount: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of stacked glass call-frame panes rising from the base; rounded to a whole number.',
    },
    frameOpacity: {
      default: 0.55,
      min: 0.2,
      max: 0.95,
      about: 'Optical density of each glass pane; lower values let lower panes show more clearly through upper ones.',
    },
    frameSpacing: {
      default: 0.36,
      min: 0.22,
      max: 0.48,
      about: 'Vertical spacing separating neighbouring glass call-frame panes, in units.',
    },
    paneWidth: {
      default: 1.65,
      min: 0.95,
      max: 2.25,
      about: 'Horizontal width of the isometric glass panes and emitter pedestal, in units.',
    },
    edgeHairline: {
      default: 1,
      min: 0.4,
      max: 2,
      about: 'Brightness and weight of the hairline of light tracing each glass pane top edge.',
    },
    pulseSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Upward call-trace light pulses climbing the glass tower per 2 s cycle; rounded to a whole number.',
    },
    spineGlow: {
      default: 1,
      min: 0,
      max: 2,
      about: 'Width of the vertical data-bus spine ribbons flanking the glass tower; 0 for none.',
    },
    dataSparks: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Rising call motes and falling return-value sparks drifting around the tower per second; 0 for none.',
    },
  },
  variants: {
    amberDebug: {
      about: 'A warm amber-gold debugger call stack with six crisp panes, bright hairline rims and brisk trace pulses.',
      colors: ['#f0a830', '#7a4514', '#ffe57f', '#fff8dc'],
      params: { frameCount: 6, frameOpacity: 0.65, edgeHairline: 1.5, pulseSpeed: 3, dataSparks: 16 },
    },
    deepRecursion: {
      about: 'A tall eight-pane cobalt-and-violet recursion tower with luminous double data spines and rapid pulses.',
      colors: ['#3c8dff', '#5830c8', '#52f0e0', '#ffffff'],
      params: { frameCount: 8, frameSpacing: 0.42, frameOpacity: 0.48, spineGlow: 1.7, pulseSpeed: 4, dataSparks: 22 },
    },
    shallowTrace: {
      about: 'A compact three-pane emerald stack with crystal-clear low-opacity glass and no ambient sparks.',
      colors: ['#2ad68c', '#186b52', '#a8ff60', '#eafff0'],
      params: { frameCount: 3, frameOpacity: 0.3, paneWidth: 1.25, pulseSpeed: 1, spineGlow: 0.6, dataSparks: 0 },
      parts: { stackSparks: { off: true } },
      volume: 0.6,
    },
    faultUnwind: {
      about: 'A high-alert crimson-orange stack nearing overflow with wide frosted panes, bold rims and rapid sparks.',
      colors: ['#ff4638', '#8a1a28', '#ffc436', '#fff2cc'],
      params: { frameCount: 7, frameOpacity: 0.82, paneWidth: 2.05, edgeHairline: 1.85, pulseSpeed: 4, dataSparks: 24 },
      shake: 1.5,
      pitch: 1.15,
    },
    quietIdle: {
      about: 'A serene translucent four-pane glass tower hovering quietly without data spines or sparks.',
      colors: ['#7aa6d8', '#3c5478', '#b8dcff', '#ffffff'],
      params: { frameCount: 4, frameOpacity: 0.38, pulseSpeed: 1, spineGlow: 0, dataSparks: 0 },
      parts: { spineBeams: { off: true }, stackSparks: { off: true } },
      shake: 0,
      volume: 0.4,
    },
    plateCharge: {
      about: 'Golden sparks gather in the gaps between three pulsing blue capacitor plates.',
      colors: ['#194f96', '#0c2147', '#ffce39', '#d8bc68'],
      params: {
        frameCount: 3, frameSpacing: 0.48, paneWidth: 1.42, frameOpacity: 0.62,
        edgeHairline: 0.88, pulseSpeed: 1, spineGlow: 0, dataSparks: 28,
      },
      parts: { basePedestal: { off: true }, activeRim: { off: true }, stackSparks: { size: 1.2 } },
      scale: 1.45,
      intensity: 1.9,
      speed: 0.65,
      glow: 1.4,
    },
    redBarsClimb: {
      about: 'Eight narrow, tightly stacked red bars rise as one solid column climbing upward from the base.',
      colors: ['#ff3030', '#7c1114', '#ff7a45', '#ffe2cf'],
      params: {
        frameCount: 8, frameSpacing: 0.22, paneWidth: 1.02, frameOpacity: 0.94,
        edgeHairline: 1.65, pulseSpeed: 3, spineGlow: 0, dataSparks: 0,
      },
      parts: { spineBeams: { off: true }, stackSparks: { off: true } },
      speed: 1.35,
      glow: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
