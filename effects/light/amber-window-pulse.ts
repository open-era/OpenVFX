import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  windowPulseFrames,
  windowPulsePanes,
  windowPulseRays,
  windowPulseSpill,
} from '../../shapes/light-amber-window-pulse.ts';

type Params =
  | 'cols'
  | 'rows'
  | 'windowSize'
  | 'spacing'
  | 'pulseRate'
  | 'pulseDepth'
  | 'waveOffset'
  | 'spillReach'
  | 'arch'
  | 'motes';

/** Two seconds: an exact whole number of frames at both 15 fps (toon: 30) and 12 fps (pixel: 24). */
const PERIOD = 2;
const RELEASE = 0.6;
const UP = Math.PI / 2;

/** Shared builder for full and reduced-motion (`calm`) plays so parts, colours and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const cols = Math.max(1, Math.round(fx.p.cols));
  const rows = Math.max(1, Math.round(fx.p.rows));
  const winSize = fx.p.windowSize;
  const spacing = fx.p.spacing;
  const pulses = calm ? 1 : Math.max(1, Math.round(fx.p.pulseRate));
  const depth = calm ? fx.p.pulseDepth * 0.35 : fx.p.pulseDepth;
  const wave = calm ? fx.p.waveOffset * 0.3 : fx.p.waveOffset;
  const spillWorld = fx.p.spillReach * 0.5 * (0.92 + 0.08 * Math.sqrt(fx.intensity));
  const arch = fx.p.arch;
  const moteRate = fx.p.motes * fx.intensity * (calm ? 0.45 : 1);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const seedPhase = fx.rand.next();

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'gold' : 'core');

  // Classic tall architectural window proportions (3:4) arranged on an isotropic grid centred at (0, 0).
  const winHW = winSize * 0.42;
  const winHH = winSize * 0.56;
  const stepX = winHW * 2 + spacing;
  const stepY = winHH * 2 + spacing * 1.32;
  const gridHW = ((cols - 1) * stepX) / 2 + winHW;
  const gridHH = ((rows - 1) * stepY) / 2 + winHH;

  const spillQuadW = gridHW + spillWorld * 1.35 + 0.14;
  const spillQuadH = gridHH + spillWorld * 1.55 + 0.16;
  const paneQuadW = gridHW + winHW * 0.55;
  const paneQuadH = gridHH + winHH * 0.48;
  const frameQuadW = gridHW + winHW * 0.62;
  const frameQuadH = gridHH + winHH * 0.62;
  const rayQuadW = gridHW + spillWorld * 1.15 + 0.18;
  const rayQuadH = gridHH + spillWorld * 1.35 + 0.2;

  const shared = {
    cols,
    rows,
    winHW,
    winHH,
    stepX,
    stepY,
    pulses,
    wave,
    depth,
    seedPhase,
  };

  // Clean release curves on stop(): all four facade shapes share the exact same scale curve so panes,
  // frames, spill and rays stay locked in registration as they shrink shut with zero residual ghost.
  const shrinkShut = keys([0, 1], [0.08, 1.03], [0.58, 0], [1, 0]);
  const fadeDim = keys([0, 1], [0.76, 0], [1, 0]);
  const shrinkFast = keys([0, 1], [0.34, 0], [1, 0]);

  const facadeClose = flat ? { size: shrinkShut } : { size: ramp(1, 0.54, ease.in), alpha: fadeDim };

  // ---- 1. Outer pulsing light spill radiating onto the dark facade around every window.
  fx.shape(windowPulseSpill, {
    name: 'spill',
    pos: [0, 0],
    size: [spillQuadW, spillQuadH],
    color: 'gold',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.62,
    p: { ...shared, quadW: spillQuadW, quadH: spillQuadH, arch, spill: spillWorld },
    close: facadeClose,
  });

  // ---- 2. Glowing pulsing window panes: hot interior lamp heart expanding through radiant amber glass.
  fx.shape(windowPulsePanes, {
    name: 'panes',
    pos: [0, 0],
    size: [paneQuadW, paneQuadH],
    color: 'gold',
    color2: hot('panes'),
    color3: 'secondary',
    glow: flat ? 0 : 0.48,
    p: { ...shared, quadW: paneQuadW, quadH: paneQuadH, arch },
    close: facadeClose,
  });

  // ---- 3. Architectural window casings, protruding sills and cross mullions (object part, removable via objects: false).
  fx.shape(windowPulseFrames, {
    name: 'frames',
    pos: [0, 0],
    size: [frameQuadW, frameQuadH],
    color: 'secondary',
    color2: 'gold',
    color3: 'accent',
    glow: 0,
    p: { ...shared, quadW: frameQuadW, quadH: frameQuadH, arch },
    close: facadeClose,
  });

  // ---- 4. Pulsing specular window cross-glints and warm downward sill light shafts.
  fx.shape(windowPulseRays, {
    name: 'rays',
    pos: [0, 0],
    size: [rayQuadW, rayQuadH],
    color: 'accent',
    color2: hot('rays'),
    color3: 'gold',
    glow: flat ? 0 : 0.48,
    p: { ...shared, quadW: rayQuadW, quadH: rayQuadH, spill: spillWorld },
    close: facadeClose,
  });

  // ---- 5. Warm drifting air motes and winking glints rising gently from the lit windows.
  if (moteRate > 0) {
    const dustRate = moteRate * 0.65;
    const glintRate = moteRate * 0.35;
    const moteSizeOver = pix
      ? keys([0, 0.45], [0.2, 1], [0.72, 0.82], [1, 0])
      : flat
        ? keys([0, 0.38], [0.2, 1], [0.74, 0.72], [1, 0])
        : keys([0, 0.25], [0.2, 1], [0.76, 0.68], [1, 0.08]);

    // Longest life 1.0 s divides PERIOD = 2.0 s for a seamless loop; negative gravity responds to game wind and gravity.
    fx.sprites({
      name: 'motes',
      sprite: 'mote',
      rate: dustRate,
      life: [0.5, 1],
      from: { shape: 'box', w: gridHW * 1.65, h: gridHH * 1.55, at: [0, 0] },
      dir: UP,
      spread: 0.9,
      speed: [0.16, 0.34],
      gravity: -0.65,
      drag: 1.15,
      wobble: { amp: 0.06, freq: 1.3 },
      size: [0.075, 0.13],
      sizeOver: moteSizeOver,
      alphaOver: flat ? undefined : fade(0.16, 0.36),
      color: ['accent', 'gold', 'secondary'],
      glow: flat ? 0 : 0.85,
      close: { size: shrinkFast },
    });

    fx.sprites({
      name: 'motes',
      sprite: 'flare',
      rate: glintRate,
      life: [0.35, 0.5],
      from: { shape: 'box', w: gridHW * 1.7, h: gridHH * 1.5, at: [0, 0] },
      dir: UP,
      spread: 1.05,
      speed: [0.08, 0.2],
      gravity: -0.42,
      drag: 1.35,
      size: [0.09, 0.155],
      sizeOver: keys([0, 0.2], [0.24, 1], [0.74, 0.72], [1, 0]),
      alphaOver: flat ? undefined : fade(0.14, 0.34),
      color: ['accent', 'gold', 'secondary'],
      glow: flat ? 0 : 0.9,
      close: { size: shrinkFast },
    });
  }

  // ---- 6. Dynamic ambient light cast onto the scene in rhythm with the pulsing windows.
  const lightSwell = (u: number): number => {
    const x = u * pulses + seedPhase;
    const bp = x - Math.floor(x);
    const env = bp < 0.28 ? ease.smooth(bp / 0.28) : 0.5 + 0.5 * Math.cos(((bp - 0.28) / 0.72) * Math.PI);
    return (0.45 + 1.15 * (1 - depth * 0.72 + depth * 0.72 * env)) * fx.intensity;
  };
  fx.light({
    name: 'light',
    pos: [0, 0],
    color: 'gold',
    intensity: lightSwell,
    radius: Math.max(2.6, Math.max(gridHW, gridHH) * 2.1 + spillWorld * 2.2),
    close: { alpha: fall(0, ease.out) },
  });

  // ---- Audio & subtle feel.
  fx.sound('shield', { loop: true, volume: 0.16, pitch: 0.92 });
  for (let i = 0; i < pulses; i += 1) {
    fx.sound('sparkle', {
      at: (i / pulses) * PERIOD + 0.06,
      volume: calm ? 0.16 : 0.26,
      pitch: 0.82,
    });
  }
  fx.sound('whoosh', { when: 'stop', volume: 0.22, pitch: 0.78 });
  fx.feel(calm ? {} : { at: 0, zoom: 0.01 });
}

export default defineEffect({
  id: 'light.amber-window-pulse',
  title: 'Amber lights pulsing in windows',
  category: 'light',
  kind: 'lamprow',
  objects: ['frames'],
  use: 'A facade of lit windows whose warm amber interior lights pulse rhythmically and cast glowing halos and sill rays into the night. Place it on a building front or town background and stop it when the lights go out.',
  find: {
    en: [
      'amber lights pulsing in windows',
      'pulsing window lights',
      'amber window glow',
      'glowing building windows',
      'warm lights in windows',
      'flashing window lights',
      'night facade windows',
      'hearthlight windows',
      'pulsing amber windows',
    ],
    zh: [
      '窗户琥珀色脉冲灯',
      '闪烁的琥珀窗光',
      '建筑窗户暖光脉冲',
      '夜晚发光窗户',
      '琥珀色窗灯呼吸',
      '暖黄窗户灯光',
    ],
  },
  events: ['ambient.fireflies', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 2.0,
  extentMax: 3.4,
  params: {
    cols: {
      default: 3,
      min: 1,
      max: 4,
      about: 'Number of lit windows side by side across the facade, rounded to a whole number.',
    },
    rows: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of stories of windows stacked vertically, rounded to a whole number.',
    },
    windowSize: {
      default: 0.72,
      min: 0.45,
      max: 0.92,
      about: 'Size of each illuminated window opening, in units.',
    },
    spacing: {
      default: 0.34,
      min: 0.16,
      max: 0.44,
      about: 'Gap between neighbouring windows in the grid, in units.',
    },
    pulseRate: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of amber light pulses per 2 s cycle, rounded to a whole beat for a seamless loop.',
    },
    pulseDepth: {
      default: 0.78,
      min: 0.3,
      max: 1,
      about: 'How deeply the interior window lights dim and swell on each pulse beat.',
    },
    waveOffset: {
      default: 0.55,
      min: 0,
      max: 1,
      about: 'Phase stagger across the windows: 0 pulses every window in unison, 1 cascades a full wave across the facade.',
    },
    spillReach: {
      default: 0.52,
      min: 0.2,
      max: 0.9,
      about: 'How far the pulsing light halo and sill shafts spill outside each window.',
    },
    arch: {
      default: 0.25,
      min: 0,
      max: 1,
      about: 'Curvature of the top of each window: 0 for crisp square lintels, 1 for full semicircular arches.',
    },
    motes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Warm drifting air motes and glints rising outside the lit windows each second; 0 for none.',
    },
  },
  variants: {
    hearth: {
      about: 'Slow, cozy deep amber hearthlight breathing warmly through tall arched cottage windows with rich drifting embers.',
      colors: ['#ff9d2e', '#a83c10', '#ffd970', '#fff5d6'],
      speed: 0.65,
      params: { cols: 2, rows: 1, windowSize: 0.88, spacing: 0.38, pulseRate: 1, pulseDepth: 0.62, waveOffset: 0.2, spillReach: 0.78, arch: 0.95, motes: 22 },
    },
    alert: {
      about: 'Brisk, high-contrast amber warning lights pulsing in unison across a wide factory bank of square windows.',
      colors: ['#ffb300', '#c44600', '#ffea61', '#fffbe0'],
      glow: 1.25,
      params: { cols: 4, rows: 2, windowSize: 0.66, spacing: 0.24, pulseRate: 3, pulseDepth: 1, waveOffset: 0, spillReach: 0.66, arch: 0, motes: 16 },
    },
    chase: {
      about: 'A cascading horizontal marquee wave of golden-cyan lights rippling across a single row of four wide windows.',
      colors: ['#ffd045', '#3e62f0', '#48f0ff', '#ffffff'],
      params: { cols: 4, rows: 1, windowSize: 0.76, spacing: 0.28, pulseRate: 2, pulseDepth: 0.92, waveOffset: 0.95, spillReach: 0.64, arch: 0.15, motes: 10 },
    },
    bareGlow: {
      about: 'Warm rose-amber pulsing window lights with the frames switched off, ready to overlay directly on a game building facade.',
      colors: ['#ffae42', '#d14b34', '#ffdf78', '#fff7e2'],
      params: { cols: 3, rows: 2, windowSize: 0.74, spacing: 0.36, pulseRate: 2, pulseDepth: 0.85, waveOffset: 0.5, spillReach: 0.74, arch: 0.1, motes: 14 },
      parts: { frames: { off: true } },
    },
    haunted: {
      about: 'Eerie emerald-violet spectral candlelight flickering slowly through tall arched manor windows with sparse floating wisps.',
      colors: ['#5eff99', '#572db8', '#c8ff5e', '#f2fff7'],
      speed: 0.72,
      params: { cols: 3, rows: 2, windowSize: 0.78, spacing: 0.34, pulseRate: 1, pulseDepth: 0.94, waveOffset: 0.68, spillReach: 0.62, arch: 1, motes: 8 },
    },
    deepArches: {
      about: 'A deep shaft of tall full-arched windows whose deep amber pulse cascades one by one into the distance.',
      colors: ['#ff8c1a', '#331004', '#ffbd3d', '#ffe0a3'],
      glow: 1.25,
      speed: 0.7,
      params: { cols: 1, rows: 3, windowSize: 0.92, spacing: 0.44, pulseRate: 1, pulseDepth: 1, waveOffset: 1, spillReach: 0.88, arch: 1, motes: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
