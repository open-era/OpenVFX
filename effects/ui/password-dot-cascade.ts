import { clamp01, defineEffect, ease, fade, fall, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { brassLockplate, cascadeDotsRow, cascadePopRings } from '../../shapes/ui-password-dot-cascade.ts';

type Param =
  | 'dotFillSpeed'
  | 'dotGlow'
  | 'rowLength'
  | 'plateWidth'
  | 'dotSize'
  | 'dotSwell'
  | 'ringReach'
  | 'glintRate';

function buildPasswordCascade(fx: Fx<Param>, calm: boolean): void {
  const { dotFillSpeed, dotGlow, plateWidth, dotSize, dotSwell, ringReach, glintRate } = fx.p;
  const slots = Math.max(4, Math.round(fx.p.rowLength));
  const soft = fx.look.edge > 0.2;
  const lightBg = fx.look.backdrop === 'light';
  const own = (part: string): boolean => fx.recoloured(part, true);

  // Quad dimensions: plate spans +/-0.78 horizontally and +/-0.5 vertically in isotropic uv space (ample 22% margin).
  const quadW = plateWidth * 0.65;
  const quadH = 1.28 + (dotSize - 1) * 0.16;

  // Live reactive fill: follows fx.input('fill', -1) when the game sets it (0..1); otherwise runs a steady, unhurried
  // left-to-right cascade phase-shifted by 0.24 so u = 0 / u = 1 sit seamlessly mid-cascade (exact loop closure).
  const fillEndU = clamp01(0.06 + 0.66 / Math.max(0.5, dotFillSpeed));
  const phaseOf = (u: number): number => (u + 0.24) % 1;
  const fillAt = (u: number): number => {
    const live = fx.input('fill', -1);
    if (live >= 0) return clamp01(live);
    const p = phaseOf(u);
    if (p <= 0.04) return 0;
    if (p < fillEndU) return ease.linear((p - 0.04) / Math.max(0.08, fillEndU - 0.04));
    return 1;
  };

  // Smooth left-to-right clear sweep over the last 13% of each cycle phase so the autonomous loop closes cleanly.
  const clearAt = (u: number): number => {
    const live = fx.input('fill', -1);
    if (live >= 0) return 0;
    const p = phaseOf(u);
    if (p < 0.86) return 0;
    return ease.inOut(clamp01((p - 0.86) / 0.13));
  };

  // Clean geometric close curves so flat themes shrink to 0 within 55% of release (zero ghost, zero pop).
  const plateClose = {
    size: keys([0, 1], [0.58, 0]),
    alpha: keys([0, 1], [0.45, 1], [0.64, 0]),
  };
  const dotClose = {
    size: keys([0, 1], [0.5, 0]),
    alpha: keys([0, 1], [0.38, 1], [0.56, 0]),
  };
  const ribbonClose = {
    size: keys([0, 1], [0.42, 0]),
    alpha: keys([0, 1], [0.3, 1], [0.48, 0]),
  };

  // 1. Beveled brass lockplate with recessed trough and evenly spaced round empty dot sockets.
  fx.shape(brassLockplate, {
    name: 'lockplate',
    size: [quadW, quadH],
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: soft && !lightBg ? 0.18 : 0,
    close: plateClose,
    p: {
      slots,
      fill: fillAt,
      glow: dotGlow,
      dotScale: dotSize,
    },
  });

  // 2. Round masked dots lighting up left-to-right in vivid accent, swelling on keystroke and settling into their sockets.
  fx.shape(cascadeDotsRow, {
    name: 'maskedDots',
    size: [quadW, quadH],
    color: own('maskedDots') ? 'primary' : 'accent',
    color2: own('maskedDots') ? 'accent' : soft && lightBg ? 'primary' : 'core',
    color3: 'secondary',
    glow: soft && !lightBg ? clamp01(0.36 + dotGlow * 0.34) : 0,
    close: dotClose,
    p: {
      slots,
      fill: fillAt,
      clear: clearAt,
      glow: dotGlow,
      dotScale: dotSize,
      swell: calm ? dotSwell * 0.35 : dotSwell,
    },
  });

  // Warm moving keystroke light tracking the active fill across the brass lockplate.
  fx.light({
    name: 'maskedDots',
    color: 'accent',
    radius: 1.7 + plateWidth * 0.25,
    intensity: (u) => (0.28 + 0.68 * dotGlow * fillAt(u) * (1 - clearAt(u))) * fx.intensity,
    close: { alpha: keys([0, 1], [0.45, 0]) },
  });

  // 3. Round outward confirmation pop rings blooming around each slot right as its masked dot lights.
  fx.shape(cascadePopRings, {
    name: 'keystrokeRings',
    size: [quadW, quadH],
    color: own('keystrokeRings') ? 'primary' : 'accent',
    color2: 'primary',
    glow: soft && !lightBg ? clamp01(0.42 + dotGlow * 0.3) : 0,
    close: {
      size: keys([0, 1], [0.42, 0]),
      alpha: keys([0, 1], [0.3, 1], [0.48, 0]),
    },
    p: {
      slots,
      fill: fillAt,
      reach: calm ? ringReach * 0.65 : ringReach,
      glow: dotGlow,
    },
  });

  // 4. Sleek progress sweep ribbon running along the lower edge of the recessed trough beneath the lit dot run.
  const barHalf = plateWidth * 0.41;
  const barY = -0.27 * quadH;
  const barW = (0.068 + 0.032 * Math.min(1.5, dotGlow)) * (soft ? 1.0 : 1.18);
  fx.ribbon({
    name: 'sweepLine',
    path: (s) => [lerp(-barHalf, barHalf, s), barY],
    head: (u) => ease.out(fillAt(u)),
    tail: (u) => clearAt(u),
    width: (u) => barW * (1 - clearAt(u) * 0.85),
    taper: (s) => 0.42 + 0.58 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary', 'accent', 'accent'],
    alpha: 0.94,
    glow: soft && !lightBg ? clamp01(0.48 + dotGlow * 0.28) : 0,
    segments: 20,
    close: ribbonClose,
  });

  // 5. Fine brass glints and settling keystroke sparks emitted along the entry row (longest life 0.5 s divides 2 s cleanly).
  if (glintRate >= 1) {
    const rate = Math.max(2, glintRate * (calm ? 0.45 : 1) * fx.intensity);
    const sz = (0.078 + 0.03 * dotSize) * (soft ? 1.22 : 1.06);
    fx.sprites({
      name: 'brassGlints',
      sprite: 'flare',
      rate,
      life: [0.25, 0.5],
      from: { shape: 'line', from: [-barHalf * 0.92, 0.04], to: [barHalf * 0.92, 0.04] },
      dir: Math.PI * 0.5,
      spread: Math.PI * 1.15,
      speed: calm ? [0.25, 0.65] : [0.6, 1.45],
      gravity: calm ? 1.5 : 3.4,
      drag: 1.9,
      size: [sz * 0.8, sz * 1.42],
      sizeOver: keys([0, 0.25], [0.25, 1], [0.7, 0.72], [1, 0]),
      rot: [0, 6.28],
      spin: calm ? [-0.4, 0.4] : [-2.6, 2.6],
      color: own('brassGlints') ? ['primary', 'accent'] : ['accent', 'primary', 'secondary'],
      alpha: 0.95,
      alphaOver: fade(0.12, 0.42),
      glow: soft && !lightBg ? clamp01(0.45 + dotGlow * 0.35) : 0,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // Subtle mechanical release ring when the entry completes / stops (finishes cleanly well inside release = 0.45 s).
  fx.shape(ring, {
    name: 'keystrokeRings',
    when: 'stop',
    at: 0,
    dur: 0.28,
    size: 0.95 * ringReach,
    color: 'accent',
    color2: 'primary',
    alpha: fall(0.35),
    glow: soft && !lightBg ? 0.65 : 0,
    p: {
      radius: (u) => lerp(0.18, 0.84, ease.outCubic(u)),
      width: (u) => lerp(0.15, 0.015, ease.out(u)),
      bloom: soft ? 0.5 : 0,
    },
  });

  // Clean keystroke tick audio on start and soft latch click on stop.
  fx.sound('pop', { at: 0.08, pitch: 1.25, volume: 0.36 });
  fx.sound('sparkle', { when: 'stop', at: 0, pitch: 1.15, volume: 0.4 });
}

export default defineEffect({
  id: 'ui.password-dot-cascade',
  title: 'Password dot cascade',
  category: 'ui',
  kind: 'hud',
  objects: ['lockplate'],
  use: 'Each keystroke lights a masked dot on a brass lockplate that swells and settles into its slot, sweeping steadily left to right as the entry fills.',
  find: {
    en: ['password dots', 'lockplate', 'masked input', 'keystroke cascade', 'pin entry', 'ui input', 'dot fill'],
    zh: ['密码圆点级联', '黄铜锁板输入', '掩码圆点填充', '按键密码框'],
  },
  events: ['ui.target', 'objective'],
  timing: 'reactive',
  duration: 2,
  release: 0.45,
  attack: 0.14,
  extent: 2.35,
  extentMax: 3.55,
  elemental: false,
  params: {
    dotFillSpeed: {
      default: 1.0,
      min: 0.55,
      max: 1.85,
      about: 'How briskly the lit dot run sweeps left to right across the brass lockplate slots.',
    },
    dotGlow: {
      default: 1.0,
      min: 0.25,
      max: 1.85,
      about: 'Brightness of each lit masked dot core, halo glow and brass lockplate sheen.',
    },
    rowLength: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of masked entry dot slots spaced evenly along the lockplate; rounded to a whole number.',
    },
    plateWidth: {
      default: 3.4,
      min: 2.2,
      max: 4.8,
      about: 'Total horizontal width of the brass lockplate entry bar in effect units.',
    },
    dotSize: {
      default: 1.0,
      min: 0.6,
      max: 1.45,
      about: 'Size of the masked dots and their recessed circular sockets inside the lockplate.',
    },
    dotSwell: {
      default: 0.45,
      min: 0.08,
      max: 0.9,
      about: 'How strongly each newly lit dot swells before settling snugly into its lockplate slot.',
    },
    ringReach: {
      default: 1.0,
      min: 0.4,
      max: 1.7,
      about: 'Reach of the outward keystroke confirmation rings blooming around each lit slot.',
    },
    glintRate: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Rate of fine brass glints and settling keystroke sparks emitted per second; 0 for none.',
    },
  },
  variants: {
    brassVault: {
      about: 'An antique-brass lockplate with rich amber-gold masked dots, deep bronze sockets and lively glints.',
      colors: ['#e8b648', '#5c3b14', '#fff0a8'],
      params: { dotGlow: 1.35, dotSwell: 0.65, rowLength: 6, glintRate: 18 },
    },
    cipherLong: {
      about: 'A wide ten-slot cryptographic entry strip filling briskly with crisp emerald-cyan pulses.',
      colors: ['#26e8b8', '#114d48', '#b8ff6b'],
      speed: 1.3,
      params: { rowLength: 10, plateWidth: 4.4, dotFillSpeed: 1.55, dotSize: 0.82 },
    },
    pinCode: {
      about: 'A compact four-slot vault keypad with large ruby dots, dramatic swell and wide confirmation rings.',
      colors: ['#ff5470', '#5e142e', '#ffd166'],
      params: { rowLength: 4, plateWidth: 2.5, dotSize: 1.35, dotSwell: 0.8, ringReach: 1.5 },
    },
    stealthEntry: {
      about: 'A muted cool-slate entry bar filling slowly without pop rings or loose keystroke glints.',
      colors: ['#6b88b8', '#242e47', '#9ad4ff'],
      speed: 0.78,
      params: { dotGlow: 0.35, dotFillSpeed: 0.65, dotSwell: 0.15 },
      parts: { keystrokeRings: { off: true }, brassGlints: { off: true } },
    },
  },
  source: 'password-dot-cascade/lockplate-dot-fill-sweep',
  build(fx) {
    buildPasswordCascade(fx, false);
  },
  reduced(fx) {
    buildPasswordCascade(fx, true);
  },
});
