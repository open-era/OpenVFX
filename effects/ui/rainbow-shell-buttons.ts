import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { shellAura, shellButtons, shellSheen } from '../../shapes/ui-rainbow-shell-buttons.ts';

type Params = 'buttons' | 'buttonSize' | 'spacing' | 'ribs' | 'rainbow' | 'sheenSpeed' | 'warmth' | 'sparkles';

// 2 s period = 30 drawings at 15 fps (toon) and 24 drawings at 12 fps (pixel): seamless in stepped themes.
const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.5;
// Shell radius inside the row quad's p-space, where the quad is 1 unit tall half-height.
const R0 = 0.66;

/** Shared builder for full motion and the calm reduced-motion version (`calm`). */
function make(fx: Fx<Params>, calm: boolean): void {
  const n = Math.max(1, Math.min(5, Math.round(fx.p.buttons)));
  const S = fx.p.buttonSize;
  const spacing = fx.p.spacing;
  const ribs = Math.max(5, Math.min(14, Math.round(fx.p.ribs)));
  const bands = fx.p.rainbow;
  const speed = fx.p.sheenSpeed;
  const warmth = fx.p.warmth;
  const motes = fx.p.sparkles;
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;

  // Row geometry: the quad is tall enough to hold each shell with its warm halo and wide enough for the whole row.
  const halfH = S / R0;
  const reach = 0.09 + 0.17 * warmth;
  const halfSpan = (n - 1) * 0.5 * spacing;
  const aspect = halfSpan / halfH + R0 * 0.86 + reach + 0.08;
  const halfW = halfH * aspect;
  const cell = spacing / halfH;
  const rowSpan = halfSpan * 2 + S * 1.4;

  const drift = 1.5 * speed * (calm ? 0.3 : 1);
  const phase = fx.rand.next() * TAU;

  // Clean end: every standing piece shrinks to nothing well before the release ends, in every theme.
  const shut = (e: number): number => 1 - ease.in(Math.min(1, e / 0.72));
  const shrinkOut = { size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.68)) };
  const breathOff = OPEN / PERIOD;
  const breathAt = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * (u + breathOff));
  const pulse = (u: number): number => 0.5 + 0.5 * Math.sin(TAU * u);
  const pop = ramp(0.55, 1, ease.outCubic);

  // ---- 1. Warm glow: layered halo behind the row (a crisp warm ring in flat themes) and a short warm light.
  fx.shape(shellAura, {
    name: 'warmGlow',
    facing: 'upright',
    pos: [0, 0, -0.22 * S],
    size: [halfW, halfH],
    color: 'secondary' as Role,
    color2: 'accent' as Role,
    color3: 'core' as Role,
    glow: soft ? 0.85 : 0,
    p: { count: n, cell, radius: R0, reach, breath: pulse, strength: 0.95 * (0.82 + 0.18 * k) * (calm ? 0.9 : 1) },
    close: { size: shut },
  });
  fx.light({
    name: 'warmGlow',
    color: 'secondary' as Role,
    intensity: (u: number): number => (0.72 + 0.22 * Math.sin(TAU * u)) * warmth * (0.7 + 0.3 * k) * (calm ? 0.85 : 1),
    radius: Math.max(1.6, halfW * 1.15 + S * 1.2),
    close: { alpha: (e: number): number => Math.max(0, 1 - e / 0.8) },
  });

  // ---- 2. Shell buttons: the row pops in, then holds glowing warmly with stacked button thickness and drifting rainbow sheen.
  const shellSize = { w: halfW, h: halfH };
  fx.shape(shellButtons, {
    name: 'shells',
    loop: false,
    dur: OPEN,
    facing: 'upright',
    pos: [0, 0, 0],
    size: [(u: number): number => shellSize.w * pop(u), (u: number): number => shellSize.h * pop(u)],
    color: 'primary' as Role,
    color2: 'secondary' as Role,
    color3: 'accent' as Role,
    glow: soft ? 0.2 : 0,
    p: { count: n, cell, radius: R0, ribs, phase, drift: 0, bands, gloss: calm ? 0.85 : 1, breath: 0.5 },
  });
  for (const slice of [4, 3, 2, 1, 0] as const) {
    fx.shape(shellButtons, {
      name: 'shells',
      at: OPEN,
      facing: 'upright',
      pos: [0, 0, -slice * 0.048 * S],
      size: [halfW, halfH],
      color: (slice === 0 ? 'primary' : 'secondary') as Role,
      color2: (slice === 0 ? 'secondary' : 'accent') as Role,
      color3: 'accent' as Role,
      glow: slice === 0 && soft ? 0.2 : 0,
      p: { count: n, cell, radius: R0, ribs, phase, drift, bands, gloss: calm ? 0.85 : 1, breath: breathAt },
      close: { size: shut },
    });
  }

  // ---- 3. Rainbow sheen: spectral glint bands and a pearly sweep gliding across each button face.
  fx.shape(shellSheen, {
    name: 'sheen',
    at: 0.08,
    facing: 'upright',
    pos: [0, 0, 0.045 * S],
    size: [halfW, halfH],
    color: 'primary' as Role,
    color2: 'secondary' as Role,
    color3: 'accent' as Role,
    glow: soft ? 0.55 : 0,
    p: { count: n, cell, radius: R0, phase, drift, bands },
    close: { size: shut },
  });

  // ---- 4. Warm motes: a small opening twinkle burst plus slow sparkles rising off the row on real buoyancy.
  if (motes > 0) {
    const burstCount = Math.max(1, Math.round(motes * 0.8 * fx.intensity));
    fx.sprites({
      name: 'motes',
      loop: false,
      at: 0.03,
      sprite: 'flare',
      count: burstCount,
      emit: 0.2,
      life: [0.5, 0.85],
      from: { shape: 'box', w: rowSpan, h: 0.7 * S },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * S * (0.3 + p.u),
      dir: Math.PI / 2,
      spread: 1.15,
      speed: calm ? [0.12, 0.3] : [0.25, 0.6],
      drag: 1.5,
      gravity: calm ? -0.4 : -0.85,
      size: [0.13 * S, 0.21 * S],
      sizeOver: keys([0, 0.25], [0.62, 0.9], [0.8, 1], [1, 0]),
      alphaOver: pix ? undefined : fade(0.06, 0.4),
      color: ['primary', 'secondary', 'accent'] as readonly Role[],
      glow: soft ? 0.95 : 0.2,
    });
    fx.sprites({
      name: 'motes',
      at: 0.12,
      sprite: 'mote',
      rate: motes * fx.intensity,
      // Longest life (1.0 s) divides PERIOD (2.0 s) cleanly.
      life: [0.5, 1.0],
      from: { shape: 'box', w: rowSpan, h: 0.7 * S },
      depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * S * (0.25 + p.u),
      dir: Math.PI / 2,
      spread: 0.9,
      speed: calm ? [0.1, 0.24] : [0.18, 0.5],
      drag: 1.2,
      gravity: calm ? -0.45 : -1.0,
      wobble: { amp: calm ? 0.03 : 0.07, freq: 1.5 },
      size: [0.13 * S, 0.22 * S],
      sizeOver: keys([0, 0.3], [0.2, 1], [0.75, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.12, 0.34),
      color: ['primary', 'secondary', 'accent'] as readonly Role[],
      glow: soft ? 0.95 : 0.2,
      close: shrinkOut,
    });
  }

  // Rising warm chime, gentle held hum, soft settle click on stop.
  fx.sound('shimmer', { at: 0.02, pitch: 1.25, volume: calm ? 0.34 : 0.42 });
  fx.sound('chime', { at: 0.05, pitch: 1.1, volume: 0.3 });
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 1.05 });
  fx.sound('pop', { when: 'stop', volume: 0.4, pitch: 0.95 });
}

export default defineEffect({
  id: 'ui.rainbow-shell-buttons',
  title: 'Rainbow Shell Buttons',
  category: 'ui',
  use: 'A row of scallop shell buttons lights up with a warm glow and drifting rainbow sheen; place it over a menu button row and call stop() when the row closes or the selection ends.',
  find: {
    en: [
      'rainbow shell buttons', 'shell buttons', 'pearl buttons', 'iridescent buttons', 'glowing buttons',
      'warm button glow', 'scallop shell', 'mother of pearl', 'button row', 'menu buttons glow',
    ],
    zh: ['彩虹贝壳按钮', '贝壳纽扣', '彩虹按钮', '暖光按钮', '珠光按钮', '发光按钮', '贝壳按钮', '彩虹贝壳', '纽扣发光'],
  },
  events: ['ui.target'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.5,
  // With five buttons, spacing 2.4, buttonSize 0.92 and warmth 1.8 the row reaches about 6.15 units.
  extentMax: 6.4,
  elemental: true,
  kind: 'glow',
  objects: ['shells'],
  params: {
    buttons: {
      default: 3, min: 1, max: 5,
      about: 'Number of shell buttons in the row (rounded to a whole number).',
    },
    buttonSize: {
      default: 0.62, min: 0.36, max: 0.92,
      about: 'Radius of each shell button in units.',
    },
    spacing: {
      default: 1.5, min: 1.0, max: 2.4,
      about: 'Distance between button centres in units; needs two or more buttons to show.',
    },
    ribs: {
      default: 10, min: 5, max: 14,
      about: 'Number of scallop ribs and rim lobes on each shell.',
    },
    rainbow: {
      default: 1.6, min: 0.6, max: 3.2,
      about: 'Density of the rainbow shell bands and sheen stripes across each button.',
    },
    sheenSpeed: {
      default: 1, min: 0.25, max: 2.5,
      about: 'How fast the rainbow sheen drifts and sweeps across the buttons.',
    },
    warmth: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Reach and brightness of the warm glow halo around the buttons.',
    },
    sparkles: {
      default: 16, min: 0, max: 36,
      about: 'Warm sparkles drifting up off the buttons per second; 0 for none.',
    },
  },
  variants: {
    single: {
      about: 'One large shell button with a slow, broad rainbow sheen and a close warm halo.',
      colors: ['#ff6aa8', '#ffb86b', '#8be0ff', '#fff1d6'],
      params: { buttons: 1, buttonSize: 0.88, rainbow: 1.1, sheenSpeed: 0.55, warmth: 1.2, sparkles: 16 },
      pitch: 1.08,
    },
    quad: {
      about: 'A compact row of four smaller shell buttons with tight spacing and a brisk rainbow sheen.',
      params: { buttons: 4, buttonSize: 0.5, spacing: 1.15, rainbow: 2.3, sheenSpeed: 1.6, warmth: 0.85, sparkles: 18 },
      pitch: 1.16,
    },
    prism: {
      about: 'A vivid full-spectrum rainbow row with dense bands and many bright sparkles.',
      colors: ['#ff3b6b', '#ffd23f', '#39e07a', '#3fb0ff'],
      params: { rainbow: 2.8, sheenSpeed: 1.35, warmth: 1.15, sparkles: 22 },
      pitch: 1.22,
    },
    ember: {
      about: 'Warm ember-lit shell buttons with copper bands, a deep orange halo and rising embers.',
      colors: ['#ff6a2b', '#ffc857', '#ff4d6d', '#fff3d6'],
      params: { warmth: 1.7, rainbow: 1.1, sheenSpeed: 0.55, sparkles: 30, ribs: 12 },
      pitch: 0.9,
    },
    quiet: {
      about: 'A calm dim glow with barely drifting sheen and no rising sparkles for resting menus.',
      params: { warmth: 0.65, sheenSpeed: 0.3, sparkles: 0, rainbow: 1.2 },
      parts: { motes: { off: true } },
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
