import { bump, clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { boomboxEqBezel, boomboxLedColumns, boomboxPeakCaps } from '../../shapes/ui-boombox-equalizer-bars.ts';

type Param =
  | 'segmentCount'
  | 'riseSpeed'
  | 'peakHold'
  | 'barCount'
  | 'panelScale'
  | 'barGlow'
  | 'sparkRate'
  | 'moteRate';

function buildEqualizer(fx: Fx<Param>, calm: boolean): void {
  const n = fx.intensity;
  const k = Math.sqrt(n);
  const soft = fx.look.edge > 0.2;
  const solid = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const segs = Math.round(fx.p.segmentCount);
  const speed = Math.max(1, Math.round(calm ? 1 : fx.p.riseSpeed));
  const hold = fx.p.peakHold;
  const bars = Math.round(fx.p.barCount);
  const sc = fx.p.panelScale * k;
  const glow = fx.p.barGlow;

  const panelW = 1.94 * sc;
  const panelH = 1.52 * sc;

  // Periodic bass beat pulse repeating `speed` whole times per 2 s period (exact seamless loop).
  const bassPulse = (u: number): number => {
    const w = 0.5 - 0.5 * Math.cos(u * speed * 6.2831853);
    return calm ? 0.35 + 0.45 * w : Math.pow(w, 1.4);
  };

  // Clean release closing: side bass arcs collapse first (e = 0..0.2), then faceplate & LEDs snap shut by e = 0.58.
  const panelClose = {
    size: (e: number): number => (e < 0.68 ? 1 + 0.03 * ease.out(e / 0.68) : 1.03 * (1 - (e - 0.68) / 0.32)),
    alpha: solid ? 1 : keys([0, 1], [0.36, 1], [0.6, 0]),
    p: {
      open: keys([0, 1], [0.14, 1], [0.5, 0]),
    },
  };
  const arcClose = {
    size: keys([0, 1], [0.12, 0.85], [0.2, 0]),
    alpha: solid ? keys([0, 1], [0.2, 1], [0.26, 0]) : keys([0, 1], [0.24, 0]),
  };

  // 1. Recessed 1980s boombox smoked faceplate bezel with brushed trim and dB scale ticks.
  fx.shape(boomboxEqBezel, {
    name: 'meterBezel',
    size: [panelW, panelH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: solid ? 1 : 0.98,
    glow: soft ? 0.16 : 0,
    p: {
      open: 1,
      pulse: bassPulse,
      bloom: soft ? 0.8 : 0,
    },
    close: panelClose,
  });

  // 2. Multi-column discrete LED segment bars lighting bottom-to-top in harmonic musical waves.
  fx.shape(boomboxLedColumns, {
    name: 'ledBars',
    size: [panelW, panelH],
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    alpha: solid ? 1 : 0.96,
    glow: soft ? 0.72 : 0,
    p: {
      bars,
      segs,
      speed,
      hold,
      glow,
      open: 1,
      bloom: soft ? 0.9 : 0,
    },
    close: panelClose,
  });

  // 3. Dedicated luminous floating peak-hold LED cap markers lingering above each dropping bar.
  fx.shape(boomboxPeakCaps, {
    name: 'peakCaps',
    size: [panelW, panelH],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    alpha: solid ? 1 : 0.98,
    glow: soft ? 0.96 : 0,
    p: {
      bars,
      segs,
      speed,
      hold,
      glow,
      open: 1,
      bloom: soft ? 0.95 : 0,
    },
    close: panelClose,
  });

  // 4. Twin side bass-rim soundwave arcs pulsing outward beside the stereo bezel on every beat.
  const arcBaseW = 0.14 * sc * (solid ? Math.min(1.22, chunk * 0.8) : 1);
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'bassArcs',
      segments: 18,
      path: (s, u) => {
        const beat = bassPulse(u);
        const angle = (s - 0.5) * 1.48;
        const baseX = side * (panelW * 0.82 + (0.06 + 0.18 * beat) * sc);
        const bowX = side * Math.cos(angle) * (0.24 + 0.14 * beat) * sc;
        const y = Math.sin(angle) * panelH * 0.72;
        return [baseX + bowX, y];
      },
      head: 1,
      tail: 0,
      width: (u) => arcBaseW * (0.55 + 0.65 * bassPulse(u)) * (0.75 + 0.25 * Math.min(glow, 1.8)),
      taper: (s) => Math.sin(s * Math.PI),
      color: ['accent', 'accent', 'primary'],
      alpha: solid ? 1 : (u) => 0.48 + 0.5 * bassPulse(u),
      glow: soft ? 0.86 : 0,
      close: arcClose,
    });
  }

  // 5. Rhythmic LED beat sparks popping upward off the top bar peaks and falling under real gravity.
  // Max life 0.5 s divides the 2 s period evenly so the loop closes seamlessly.
  if (fx.p.sparkRate >= 1) {
    fx.sprites({
      name: 'beatSparks',
      sprite: 'spark',
      rate: fx.p.sparkRate * n,
      life: [0.22, 0.5],
      from: { shape: 'line', from: [-panelW * 0.56, panelH * 0.32], to: [panelW * 0.56, panelH * 0.32] },
      dir: Math.PI * 0.5,
      spread: 1.45,
      speed: calm ? [0.6 * k, 1.3 * k] : [1.4 * k, 2.9 * k],
      drag: 3.2,
      gravity: 3.4 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: [1.6, 2.8],
      rot: 'velocity',
      sizeOver: fall(0.32),
      alphaOver: solid ? 1 : fall(0.42),
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.94 : 0,
      close: { size: keys([0, 1], [0.34, 0]) },
    });

    // Crisp power-down spark pop framing the outer bezel when the boombox switches off.
    fx.sprites({
      name: 'beatSparks',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(6, Math.round(fx.p.sparkRate * 0.7 * n)),
      life: [0.16, 0.32],
      from: { shape: 'ring', r: panelW * 0.72 },
      spread: 6.283,
      speed: calm ? [0.7 * k, 1.4 * k] : [1.5 * k, 3.0 * k],
      drag: 3.6,
      gravity: 3.6 * k,
      size: [0.055 * k, 0.095 * k],
      aspect: [1.6, 2.8],
      rot: 'velocity',
      sizeOver: fall(0.3),
      alphaOver: solid ? 1 : fall(0.45),
      color: ['core', 'primary', 'accent'],
      glow: soft ? 0.94 : 0,
    });
  }

  // 6. Floating phosphor dust motes lifting off the warm backlit equalizer glass (buoyant negative gravity).
  if (fx.p.moteRate >= 1) {
    fx.sprites({
      name: 'soundMotes',
      sprite: 'mote',
      rate: fx.p.moteRate * n,
      life: [0.34, 0.5],
      from: { shape: 'box', w: panelW * 1.25, h: panelH * 0.95 },
      dir: Math.PI * 0.5,
      spread: 1.5,
      speed: [0.24 * k, 0.72 * k],
      drag: 2.0,
      gravity: -0.78 * k,
      size: [0.055 * k, 0.095 * k],
      sizeOver: bump(0.36),
      alphaOver: solid ? 1 : bump(0.36),
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.82 : 0,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // 7. Backlit stereo LED panel light pulsing with the music.
  fx.light({
    name: 'eqLight',
    color: 'primary',
    radius: 4.2 * sc,
    intensity: (u) => (calm ? 0.8 : 1.45) * (0.35 + 0.65 * clamp01(bassPulse(u))) * Math.min(glow, 1.8),
    close: { alpha: keys([0, 1], [0.42, 0]) },
  });

  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.04 });
    fx.feel({ when: 'stop', shake: 0.05 });
  }
  fx.sound('charge', { loop: true, pitch: 0.82, volume: 0.34 });
  fx.sound('pop', { when: 'stop', pitch: 0.88, volume: 0.48 });
}

export default defineEffect({
  id: 'ui.boombox-equalizer-bars',
  title: 'Boombox Equalizer Bars',
  category: 'ui',
  kind: 'hud',
  objects: ['meterBezel'],
  use: 'Columns of retro LED equalizer segments light from the bottom up inside a smoked boombox faceplate while floating peak-hold markers linger above each dropping bar. Place it on a music player, speaker prop or rhythm HUD.',
  find: {
    en: [
      'boombox equalizer bars',
      'led equalizer',
      'audio visualizer',
      'spectrum bars',
      'level meter',
      'peak hold',
      'retro stereo',
      'vu meter',
      'music bars',
      'sound bars',
    ],
    zh: ['收录机均衡器', '音频柱', '音乐频谱', '峰值保持', '复古音响', 'LED电平条'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: 2,
  release: 0.45,
  attack: 0.16,
  extent: 2.7,
  extentMax: 4.1,
  elemental: true,
  source: 'boombox-equalizer-bars/boombox-segment-column-rise',
  params: {
    segmentCount: {
      default: 8,
      min: 4,
      max: 12,
      about: 'How many discrete stacked LED brick segments divide each vertical equalizer column from bottom to top.',
    },
    riseSpeed: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Musical beat cycles pulsing the LED columns every 2 seconds; rounded to a whole number so the loop closes seamlessly.',
    },
    peakHold: {
      default: 0.72,
      min: 0.15,
      max: 1,
      about: 'How high and how long the floating top peak-hold LED marker lingers above each dropping bar before falling.',
    },
    barCount: {
      default: 5,
      min: 3,
      max: 8,
      about: 'How many vertical frequency equalizer columns stand side by side across the smoked boombox display.',
    },
    panelScale: {
      default: 1,
      min: 0.65,
      max: 1.45,
      about: 'Overall size of the boombox equalizer faceplate, LED matrix and side bass rim arcs.',
    },
    barGlow: {
      default: 1.15,
      min: 0.35,
      max: 2,
      about: 'LED brightness, backlit display bloom and floating peak-cap intensity across the equalizer.',
    },
    sparkRate: {
      default: 12,
      min: 0,
      max: 32,
      about: 'Rhythmic beat sparks popped off the peaking LED bars per second; 0 for none.',
    },
    moteRate: {
      default: 8,
      min: 0,
      max: 24,
      about: 'Floating phosphor motes drifting upward off the warm equalizer window per second; 0 for none.',
    },
  },
  variants: {
    classicGreen: {
      about: 'Retro 1980s emerald-green LED equalizer bars with warm amber peak caps on a dark smoked faceplate.',
      colors: ['#3bff72', '#1d4d3e', '#ffd43b', '#f2fff5'],
      params: { segmentCount: 9, barCount: 6, peakHold: 0.85, barGlow: 1.4 },
    },
    sunsetDeck: {
      about: 'Synthwave magenta and hot-gold eight-column stereo deck bouncing at rapid three-beat tempo.',
      colors: ['#ff3d9a', '#4a1f6e', '#ffcb3d', '#fff4d6'],
      params: { barCount: 8, segmentCount: 11, riseSpeed: 3, barGlow: 1.75, sparkRate: 26 },
    },
    bassThump: {
      about: 'Chunky four-column low-end bass meter with big bold LED bricks, heavy glow and slow deep thumps.',
      colors: ['#3de8ff', '#213a70', '#ff6b4a', '#ffffff'],
      params: { barCount: 4, segmentCount: 5, riseSpeed: 1, panelScale: 1.28, barGlow: 1.65 },
    },
    quietMonitor: {
      about: 'Compact, tidy studio level monitor with short peak hold and no loose sparks or floating motes.',
      scale: 0.8,
      params: { panelScale: 0.85, peakHold: 0.28, barGlow: 0.8, sparkRate: 0, moteRate: 0 },
    },
  },
  build(fx) {
    buildEqualizer(fx, false);
  },
  reduced(fx) {
    buildEqualizer(fx, true);
  },
});
