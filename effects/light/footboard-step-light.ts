import { clamp01, defineEffect } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { footboardSpill, footboardTread, footboardTrim } from '../../shapes/footboard-trim.ts';

type Params = 'steps' | 'span' | 'depth' | 'trim' | 'cells' | 'sweep' | 'stagger' | 'hold' | 'glow' | 'motes';

/** Seconds of the effect, the fade-out window, and where the nosing bar sits along a tread's depth. */
const D = 2.45;
const FADE = 0.4;
const BAR_OFF = -0.32;

const smooth = (x: number): number => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** Shared builder for the normal play and the calm reduced-motion play, so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { steps, span, depth, trim, cells, sweep, stagger, hold, glow, motes } = fx.p;
  const grow = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.round(steps));
  const sp = span * grow;
  const dp = depth * grow;
  const tr = trim * grow;
  const gl = glow * grow;
  const cellCount = Math.max(4, Math.round(cells));
  const tfade = Math.min(stagger + sweep + hold, D - FADE);
  const soft = fx.look.edge > 0.2;
  const calmFlag = calm ? 1 : 0;

  // Every layer shares one visibility curve: a quick grow-in at the start, then a clean fade after the hold.
  const show = (u: number): number => {
    const t = u * D;
    return smooth(t / 0.1) * (1 - smooth((t - tfade) / FADE));
  };

  // Row quad extents in ground units. Each shape draws the whole step run in one draw.
  const treadHW = sp * 1.04;
  const treadHH = n * dp * 0.5 * 1.04;
  const trimHW = sp * 0.94 + 0.42;
  const trimHH = (n * 0.5 - 0.165) * dp + 0.42;
  const spillHW = sp * 0.94 + gl * 1.4;
  const spillHH = n * dp * 0.5 + tr * 2 + gl * 1.05;
  const row = { count: n, span: sp, depth: dp, trim: tr, stagger, sweep, calm: calmFlag };

  // 1. Treads: the carriage footboard / stair step plates with their nosing channels and brass end caps.
  fx.shape(footboardTread, {
    name: 'treads', space: 'ground',
    size: [treadHW, treadHH],
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: show, glow: soft ? 0.12 : 0.02,
    p: { ...row, cells: cellCount },
  });

  // 2. Spill: light thrown over the tread and floor around each lit nosing, following its sweep.
  fx.shape(footboardSpill, {
    name: 'spill', space: 'ground',
    size: [spillHW, spillHH],
    color: 'accent', color2: 'primary', color3: 'core',
    alpha: show, glow: soft ? 0.5 : 0.08,
    p: { ...row, glow: gl },
  });

  // 3. Trim: the glowing nosing bars, each igniting along its edge with a segmented sweep and a hot head.
  fx.shape(footboardTrim, {
    name: 'trim', space: 'ground',
    size: [trimHW, trimHH],
    color: 'primary', color2: 'core', color3: 'accent',
    alpha: show, glow: 0.9,
    p: { ...row, cells: cellCount },
  });

  // 4. Per-edge motes, light and sounds, timed to when each edge lights.
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? i / (n - 1) : 0;
    const yBar = (i - (n - 1) / 2) * dp + BAR_OFF * dp;
    const start = calm ? 0 : stagger * t;
    const emit = calm ? 0.28 : sweep * 0.85;
    const life = Math.max(0.05, tfade + FADE - start);
    fx.field({
      name: 'motes', space: 'ground', sprite: 'mote', at: start, emit,
      count: Math.max(1, Math.round(motes * fx.intensity)),
      life: [0.42, 0.78],
      from: { shape: 'box', at: [0, yBar], w: sp * 1.72, h: dp * 0.06 },
      from3d: { shape: 'box', at: [0, yBar, 0.03 * grow], w: sp * 1.72, h: dp * 0.06, d: 0.04 * grow },
      spread: 1.2, tilt: 1.1,
      speed: [0.12, 0.46], drag: 1.1, dragZ: 0.7, gravityZ: -0.85,
      size: [0.045 * grow, 0.09 * grow],
      sizeOver: (u) => smooth(u / 0.16) * (1 - smooth((u - 0.55) / 0.45)),
      alphaOver: (u) => smooth(u / 0.12) * (1 - smooth((u - 0.5) / 0.5)),
      color: ['core', 'accent', 'primary'], glow: 0.92,
    });
    fx.light({
      name: 'trim', at: start, dur: life, space: 'ground',
      pos: [0, yBar], color: 'primary',
      radius: (sp + gl) * 0.95,
      intensity: (u) => {
        const lt = u * life;
        const rise = calm ? 0.3 : Math.max(0.14, sweep * 0.55);
        return 1.35 * smooth(lt / rise) * (1 - smooth((lt - (tfade - start)) / FADE));
      },
    });
    fx.sound('click', { at: calm ? 0.12 * t : start, pitch: 0.95 + 0.18 * t, volume: 0.16 });
    fx.sound('chime', { at: (calm ? 0.12 * t : start) + (calm ? 0.15 : sweep * 0.62), pitch: 0.82 + 0.3 * t, volume: 0.2 });
  }
  fx.signal('lit', tfade);
  fx.feel({ at: calm ? 0 : stagger, shake: 0.03 });
}

export default defineEffect({
  id: 'light.footboard-step-light',
  title: 'Footboard step lights',
  category: 'light',
  use: 'Place on a carriage boarding step or stair trim when its front edge lights up in a sweep to welcome a boarding player.',
  find: {
    en: ['carriage footboard lights up', 'footboard lights along its edge', 'boarding step light strip', 'stair trim lights up', 'illuminated step nosing', 'welcome step edge lights'],
    zh: ['马车脚踏板亮起', '登车踏板边缘灯带', '台阶边缘灯依次点亮', '楼梯踏步灯带', '踏板灯亮起'],
  },
  events: ['level.start', 'checkpoint', 'scene.change'],
  timing: 'once',
  duration: D,
  extent: 2.2,
  extentMax: 3.5,
  kind: 'lamprow',
  objects: ['treads'],
  params: {
    steps: { default: 3, min: 1, max: 5, about: 'Number of treads whose front edges light in order; 1 for a single carriage footboard.' },
    span: { default: 1.5, min: 1.1, max: 2.2, about: 'Half-width of each tread across the step.' },
    depth: { default: 0.68, min: 0.45, max: 0.95, about: 'Depth of each tread from its front nosing to the next step.' },
    trim: { default: 0.055, min: 0.032, max: 0.085, about: 'Half-thickness of the glowing nosing bar.' },
    cells: { default: 28, min: 14, max: 42, about: 'Number of light cells along each nosing bar and matching grip studs across its tread.' },
    sweep: { default: 0.62, min: 0.35, max: 0.74, about: 'Seconds the light takes to run along one edge from end to end.' },
    stagger: { default: 0.32, min: 0, max: 0.42, about: 'Seconds from the first step lighting to the last; 0 lights every step together.' },
    hold: { default: 0.72, min: 0.45, max: 0.89, about: 'Seconds the lit edges stay bright before they fade out.' },
    glow: { default: 0.5, min: 0.25, max: 0.8, about: 'Reach of the light spilled over each tread and the floor.' },
    motes: { default: 14, min: 4, max: 26, about: 'Light motes released along each edge as it lights.' },
  },
  variants: {
    footboard: {
      about: 'A single broad amber carriage footboard whose edge lights in one slow sweep.',
      colors: ['#ffae42', '#8a4a1e', '#ffe08a', '#fff4cf'],
      speed: 0.9,
      params: { steps: 1, span: 2.05, depth: 0.86, trim: 0.062, cells: 34, sweep: 0.72, stagger: 0, hold: 0.8, glow: 0.62, motes: 22 },
    },
    stairs: {
      about: 'Five narrow teal steps chase upward quickly as exit stair trim.',
      colors: ['#34e0b8', '#145c6b', '#b9ffe6', '#f0fffa'],
      params: { steps: 5, span: 1.6, depth: 0.66, trim: 0.05, cells: 24, sweep: 0.6, stagger: 0.42, hold: 0.55, glow: 0.4, motes: 8 },
    },
    redCarpet: {
      about: 'Two wide crimson and gold carpeted steps light up with a deep warm spill.',
      colors: ['#ff3d55', '#6e1026', '#ffd066', '#fff0d6'],
      speed: 0.9,
      params: { steps: 2, span: 1.85, depth: 0.8, trim: 0.072, cells: 22, sweep: 0.56, stagger: 0.36, hold: 0.74, glow: 0.74, motes: 12 },
    },
    whisper: {
      about: 'Three pale slender steps light quietly with a thin trim and a faint glow for a calm interior.',
      colors: ['#cfd8ff', '#3a4466', '#ffffff', '#f2f5ff'],
      speed: 0.8,
      params: { steps: 3, span: 1.35, depth: 0.6, trim: 0.036, cells: 18, sweep: 0.5, stagger: 0.3, hold: 0.5, glow: 0.28, motes: 4 },
      parts: { motes: { opacity: 0.5 } },
    },
  },
  build(fx) {
    make(fx as Fx<Params>, false);
  },
  reduced(fx) {
    make(fx as Fx<Params>, true);
  },
});
