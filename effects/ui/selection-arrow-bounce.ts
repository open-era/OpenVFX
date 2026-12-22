import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { bounceRipple, impactTicks, selectionBar, selectionPointer } from '../../shapes/selection-arrow-bounce.ts';

type Params =
  | 'arrowSize'
  | 'barWidth'
  | 'barHeight'
  | 'hopHeight'
  | 'bounces'
  | 'hover'
  | 'rippleReach'
  | 'tickReach'
  | 'tilt'
  | 'squash';

// Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel),
// and 1, 2 or 3 bounce cycles fit it cleanly.
const PERIOD = 2;
const RELEASE = 0.5;
// Width ratio of the pointer's quad: leaves a clear border margin around the arrow and its glow.
const POINTER_WIDE = 1.14;

/** Shared builder for normal and reduced-motion (`calm` replaces the bounce with a gentle hover). */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const count = Math.max(1, Math.min(3, Math.round(p.bounces)));
  const bw = p.barWidth * 0.5 * k;
  const bh = p.barHeight * 0.5 * k;
  const ah = p.arrowSize * k;
  const hop = p.hopHeight * k;
  const hov = p.hover * k;
  const rr = p.rippleReach * k;
  const tr = p.tickReach * k;
  const soft = fx.look.edge > 0.2;
  const barTop = bh;
  const margin = 0.12 * k;

  // Per-play seeded variation: bounce timing, which way the pointer leans, how hard, and a small sideways offset.
  const lean = fx.rand.sign();
  const leanAmp = fx.rand.range(0.65, 1.05);
  const drift = fx.rand.range(-0.05, 0.05) * k;
  const phase0 = fx.rand.range(0, 1);
  const wave = (u: number): number => Math.sin(TAU * (u + phase0));

  // Bounce cycle phase: 0.5 at the apex, 0 at touchdown.
  const phaseAt = (u: number): number => {
    if (calm) return 0.5;
    const raw = u * count + 0.5 + phase0;
    return raw - Math.floor(raw);
  };
  const distAt = (u: number): number => {
    const ph = phaseAt(u);
    return Math.min(ph, 1 - ph);
  };
  const touchAt = (u: number): number => (calm ? 0.34 + 0.16 * wave(u) : Math.exp(-distAt(u) * 20));
  const apexAt = (u: number): number => (calm ? 0 : Math.exp(-(((phaseAt(u) - 0.5) / 0.16) ** 2)));
  const hopFrac = (u: number): number => (calm ? 0.34 + 0.07 * wave(u) : 4 * phaseAt(u) * (1 - phaseAt(u)));
  const squashY = (u: number): number =>
    calm ? 1 + p.squash * 0.05 * wave(u) : 1 + p.squash * (0.28 * apexAt(u) - 0.82 * touchAt(u));
  const squashX = (u: number): number =>
    calm ? 1 - p.squash * 0.03 * wave(u) : 1 + p.squash * (0.55 * touchAt(u) - 0.18 * apexAt(u));
  const swayAt = (u: number): number => (calm ? drift : drift + 0.05 * k * lean * Math.sin(TAU * phaseAt(u)));
  const rotAt = (u: number): number =>
    calm ? p.tilt * lean * leanAmp * 0.3 * wave(u) : p.tilt * lean * leanAmp * Math.sin(TAU * phaseAt(u));
  const arrowY = (u: number): number => barTop + hov + hop * hopFrac(u) + 0.78 * ah * squashY(u);

  // Every standing part collapses its drawing inside its own quad and fades shut over the release,
  // so flat themes leave no ghost or checkerboard and no shape is cut off by its quad edge.
  const close = {
    alpha: keys([0, 1], [0.4, 1], [0.78, 0]),
    p: { fit: keys([0, 1], [0.25, 1], [0.78, 0]) },
  };

  // ---- 1. Bouncing selection pointer: hops above the bar, squashes at touchdown, stretches at the apex.
  fx.shape(selectionPointer, {
    name: 'arrow',
    pos: (u) => [swayAt(u), arrowY(u)],
    size: [(u) => POINTER_WIDE * ah * squashX(u), (u) => ah * squashY(u)],
    rot: rotAt,
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.55 : 0.12,
    close,
  });

  // ---- 2. Selected-item bar under the pointer: swells and brightens on every touchdown.
  const barQuadW = bw + margin;
  const barQuadH = bh + margin;
  fx.shape(selectionBar, {
    name: 'highlight',
    pos: [0, 0],
    size: [barQuadW, barQuadH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.35 : 0.08,
    close,
    p: {
      boxW: bw / barQuadH,
      boxH: bh / barQuadH,
      round: 1,
      pulse: (u) => Math.max(0, Math.min(1, touchAt(u))),
    },
  });

  // ---- 3. Impact ripple: a squashed double ring that expands from the touchdown point on each bounce.
  const rippleY = barTop + 0.01 * k;
  const rippleQuadW = 1.12 * rr;
  const rippleQuadH = 0.36 * rr;
  const rippleProg = (u: number): number => (calm ? 0 : Math.min(1, phaseAt(u) / 0.46));
  const rippleRadius = (u: number): number => (calm ? 0.42 + 0.1 * wave(u) : 0.16 + 0.58 * ease.outCubic(rippleProg(u)));
  const rippleThick = (u: number): number => {
    if (calm) return 0.12 + 0.02 * wave(u);
    const x = 1 - rippleProg(u);
    return 0.24 * x ** 0.8 * (1 + 0.25 * x);
  };
  fx.shape(bounceRipple, {
    name: 'ripple',
    pos: [0, rippleY],
    size: [rippleQuadW, rippleQuadH],
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: soft ? 0.6 : 0.12,
    close,
    p: { radius: rippleRadius, thick: rippleThick, inner: 0.56, bloom: 1 },
  });

  // ---- 4. Impact ticks: paired short dashes that fan out to the sides at each touchdown.
  const ticksY = barTop + hov + 0.02 * k;
  const tickQuadW = 1.56 * tr;
  const tickQuadH = 0.42 * tr;
  const tickProg = (u: number): number => (calm ? 0 : Math.min(1, phaseAt(u) / 0.42));
  const tickSpan = (u: number): number =>
    calm ? (0.42 + 0.03 * wave(u)) / 0.42 : (0.28 + 0.6 * ease.outCubic(tickProg(u))) / 0.42;
  const tickLen = (u: number): number => (calm ? 0.18 / 0.42 : (0.34 * (1 - tickProg(u)) ** 1.35) / 0.42);
  const tickThick = (u: number): number => (calm ? 0.052 / 0.42 : (0.1 * (1 - 0.85 * tickProg(u))) / 0.42);
  fx.shape(impactTicks, {
    name: 'ticks',
    pos: [0, ticksY],
    size: [tickQuadW, tickQuadH],
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: soft ? 0.65 : 0.12,
    close,
    p: { span: tickSpan, len: tickLen, thick: tickThick, tilt: 0.34 },
  });

  // One soft UI tick per bounce in the first loop period.
  const beat = PERIOD / count;
  for (let i = 0; i < count; i += 1) {
    fx.sound('tick', { at: i * beat, pitch: 1.5 + 0.14 * i, volume: 0.16 });
  }
}

export default defineEffect({
  id: 'ui.selection-arrow-bounce',
  title: 'Selection arrow bounce',
  category: 'ui',
  use: 'Place over the selected menu row, card or inventory slot to point out the current choice with a bouncing arrow above a glowing selection bar.',
  find: {
    en: ['selection arrow bounce', 'bouncing selection pointer', 'selected item arrow indicator', 'menu selection pointer', 'bouncing cursor marker'],
    zh: ['选择箭头弹跳', '选中指示箭头', '菜单选择指针', '弹跳选择光标', '选项高亮箭头'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  center: [0, 0.8],
  extent: 1.2,
  extentMax: 2.4,
  kind: 'hud',
  objects: [],
  params: {
    arrowSize: { default: 0.52, min: 0.34, max: 0.78, about: 'Half-height of the bouncing pointer arrow in units.' },
    barWidth: { default: 1.6, min: 1.0, max: 2.3, about: 'Full width of the selection bar under the pointer.' },
    barHeight: { default: 0.44, min: 0.26, max: 0.64, about: 'Full height of the selection bar.' },
    hopHeight: { default: 0.55, min: 0.2, max: 0.95, about: 'How high the pointer rises off the bar on each bounce.' },
    bounces: { default: 2, min: 1, max: 3, about: 'Bounces the pointer makes in one two-second loop.' },
    hover: { default: 0.16, min: 0.06, max: 0.3, about: 'Gap between the bar top and the pointer tip at touchdown.' },
    rippleReach: { default: 0.82, min: 0.48, max: 1.25, about: 'Size of the impact ripple that spreads from the touchdown point.' },
    tickReach: { default: 0.62, min: 0.35, max: 0.95, about: 'How far the touchdown tick marks fan out to the sides.' },
    tilt: { default: 0.1, min: 0, max: 0.22, about: 'Rocking tilt of the pointer in radians; 0 keeps it upright.' },
    squash: { default: 0.16, min: 0, max: 0.3, about: 'Squash at touchdown and stretch at the apex; 0 keeps the pointer rigid.' },
  },
  variants: {
    quick: {
      about: 'A brisk triple bounce over a compact narrow bar for fast menu scanning.',
      params: { bounces: 3, hopHeight: 0.34, barWidth: 1.3, barHeight: 0.34, arrowSize: 0.44, hover: 0.12, rippleReach: 0.66, tickReach: 0.48, tilt: 0.07, squash: 0.13 },
    },
    heavy: {
      about: 'One big slow squash-and-stretch plop onto a broad amber bar.',
      colors: ['#ff9d2e', '#b34a16', '#ffe066'],
      params: { bounces: 1, hopHeight: 0.92, barWidth: 2.2, barHeight: 0.62, arrowSize: 0.72, hover: 0.24, rippleReach: 1.18, tickReach: 0.92, tilt: 0.16, squash: 0.28 },
    },
    neon: {
      about: 'A fast cyan-and-magenta pointer with a taller hop and a wide ripple.',
      colors: ['#2de2ff', '#2a4dff', '#ff4fd8'],
      params: { bounces: 2, hopHeight: 0.66, barWidth: 1.78, barHeight: 0.4, arrowSize: 0.56, hover: 0.2, rippleReach: 1, tickReach: 0.78, tilt: 0.2, squash: 0.2 },
    },
    minimal: {
      about: 'Just the steady upright pointer over a thin underline bar, with no impact rings or ticks.',
      parts: { ripple: { off: true }, ticks: { off: true } },
      params: { bounces: 2, hopHeight: 0.44, barWidth: 1.45, barHeight: 0.3, arrowSize: 0.5, hover: 0.14, tilt: 0, squash: 0.1 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
