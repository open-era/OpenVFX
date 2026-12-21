import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Vec2 } from '../../core/index.ts';
import { lunarPhase } from '../../shapes/moon-phase-arcs.ts';

const smooth = (x: number) => ease.smooth(clamp01(x));
const polar = (a: number, r: number): Vec2 => [Math.sin(a) * r, Math.cos(a) * r];

export default defineEffect({
  id: 'cosmic.moon-phase-arcs', category: 'cosmic', title: 'Stacked moon phase arcs',
  use: 'Centre this fading lunar calendar on a spell or time indicator when the moon changes phase.',
  find: {
    en: ['stacked fading moon phase arcs', 'waxing and waning moons', 'nested crescent arcs', 'lunar calendar', 'moon phase sigil'],
    zh: ['层叠渐隐的月相弧线', '月相变化', '新月与满月', '月相法阵', '弯月光弧'],
  },
  kind: 'hud', objects: [], events: ['spell.cast'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.2, extentMax: 3.1,
  params: {
    radius: { default: 1.64, min: 1.2, max: 2.15, about: 'Distance from the central moon to the row of phases.' },
    span: { default: 1.5, min: 1.22, max: 2.7, about: 'Angle in radians to either end of the phase row; a wide span wraps into a dial.' },
    rows: { default: 4, min: 2, max: 5, about: 'Number of nested bows below the central moon, rounded to whole arcs.' },
    weight: { default: 0.085, min: 0.052, max: 0.105, about: 'Thickness of a bow at its belly as a fraction of the radius.' },
    moon: { default: 0.94, min: 0.68, max: 1.16, about: 'Size of the moon faces relative to the spacing of the phases.' },
    phase: { default: 1.93, min: 0.4, max: 2.34, about: 'Shadow angle on the central moon in radians, from full to crescent.' },
    stagger: { default: 0.19, min: 0.06, max: 0.31, about: 'Fraction of the play between the first and last bow fading away.' },
    ticks: { default: 13, min: 7, max: 35, about: 'Number of graduated marks along the inner calendar scale.' },
  },
  variants: {
    glowingDial: {
      about: 'Seven luminous phases encircle a graduated dial with a slowly turning hand for a lunar clock.',
      params: { span: 2.7, weight: 0.056, rows: 2, ticks: 35, phase: 1.35, moon: 1.1 },
      colors: ['#71defc', '#705fea', '#ffcf78', '#fffbde'], glow: 1.45, speed: 0.7,
    },
    harvest: {
      about: 'A broad amber moon and two heavy bows announce a harvest night.',
      params: { phase: 0.45, rows: 2, weight: 0.09, moon: 1.16, span: 1.3, stagger: 0.3 },
      colors: ['#ffc466', '#e15c41', '#fda54b', '#fffade'], speed: 0.84,
    },
    sliver: {
      about: 'A fine crescent tucked into five quick silver arcs marks a short spell.',
      params: { phase: 2.34, rows: 5, weight: 0.054, moon: 0.78, ticks: 7, stagger: 0.1 },
      colors: ['#c1d7ff', '#7487cf', '#81f4ef'], scale: 0.8, speed: 1.38,
    },
    nestedCrescents: {
      about: 'A single crescent moon unfolds into five nested crescent bows with the phase row and dial marks hidden.',
      params: { rows: 5, weight: 0.064, phase: 2.34, moon: 1, span: 1.22, radius: 1.72, stagger: 0.31 },
      parts: { phases: { off: true }, ticks: { off: true }, hand: { off: true } },
      colors: ['#d8e0ff', '#6f5cf2', '#ffe0a0', '#fffdf0'], glow: 1.3, speed: 0.8,
    },
  },
  build(fx) {
    const { radius, span, rows, weight, moon, phase, stagger, ticks } = fx.p as Record<
      'radius' | 'span' | 'rows' | 'weight' | 'moon' | 'phase' | 'stagger' | 'ticks', number>;
    const R = radius * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const wrap = smooth((span - 1.5) / 1.2);
    const tilt = fx.rand.range(-0.09, 0.09);
    const drift = fx.rand.range(0.18, 0.36) * (calm ? 0 : 1);
    const show = (u: number, delay: number) => ease.outCubic(clamp01((u - delay * 0.15) / 0.21))
      * smooth((0.96 - u - (1 - delay) * stagger) / 0.29);
    const count = Math.round(rows);
    const denseDial = wrap * smooth((count - 2) / 2);
    // Each bow keeps its centreline as the two horns retreat toward the belly.
    for (let i = 0; i < count; i++) {
      const f = i / (count - 1);
      const r = R * (0.49 + f * (0.47 - wrap * 0.28));
      const half = 1.12 + f * 0.36 + wrap * (Math.PI - 1.12 - f * 0.36);
      const body = (u: number) => show(u, 1 - f);
      const path = (s: number, u: number): Vec2 => polar(Math.PI + (s * 2 - 1) * half
        * (calm ? 1 : 0.46 + 0.54 * body(u)) + tilt * (1 - f), r);
      fx.ribbon({
        name: 'bows', path, segments: 72, color: i % 2 ? ['secondary', 'accent', 'secondary'] : ['accent', 'primary', 'accent'],
        width: u => R * weight * (1.27 - 0.36 * f) * body(u) * (1 - wrap * (0.1 + 0.14 * (count - 2))),
        taper: s => wrap * 0.64 + (1 - wrap * 0.64) * Math.sin(Math.PI * s) ** 0.7,
        alpha: u => flat ? smooth(body(u) * 3) : (1 - 0.26 * f) * body(u), glow: 0.65,
      });
    }
    const steps = Math.round(ticks);
    for (let i = 0; i < steps; i++) {
      const f = i / (steps - 1);
      const a = span * (2 * f - 1);
      const length = i % 3 === 0 ? 0.12 : 0.061;
      fx.ribbon({
        name: 'ticks', segments: 2, path: s => polar(a, R * (0.73 - wrap * 0.092 + denseDial * 0.197
          - length * s * (1 - 0.32 * wrap) * (1 - 0.35 * denseDial))),
        width: u => R * (i % 3 === 0 ? 0.043 : 0.028) * show(u, f),
        alpha: u => smooth(show(u, f) * 3), color: i % 3 === 0 ? 'accent' : 'secondary', glow: 0.42,
      });
    }
    // Sample both halves of the month symmetrically around the full moon.
    const bead = R * Math.min(0.29, 0.18 * span) * moon;
    for (let i = -3; i <= 3; i++) {
      const f = (i + 3) / 6;
      fx.shape(lunarPhase, {
        name: 'phases', pos: polar(i * span / 3, R), size: u => bead * show(u, f),
        color: i === 0 ? 'accent' : Math.abs(i) === 2 ? 'secondary' : 'primary', color2: 'core', color3: 'secondary',
        alpha: u => flat ? 1 : show(u, f), glow: 0.57,
        p: { phase: i * TAU / 8.9, rim: flat ? 0.008 : 0.017 },
      });
    }
    const pointer = (u: number) => tilt + (calm ? 0 : span * (2 * smooth((u - 0.1) / 0.72) - 1));
    fx.ribbon({
      name: 'hand', segments: 8, path: (s, u) => polar(pointer(u), R * (0.41 + s * (0.37 - 0.13 * wrap))),
      taper: s => 1 - Math.abs(2 * s - 1), width: u => R * 0.087 * show(u, 0.54),
      alpha: u => smooth(show(u, 0.54) * 3), color: ['secondary', 'accent', 'core'], glow: 0.9,
    });
    fx.shape(lunarPhase, {
      name: 'moon', size: u => R * 0.46 * moon * show(u, 0.65), rot: tilt - 0.32,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0.48,
      alpha: u => flat ? 1 : show(u, 0.65), p: { phase: u => phase + drift * (0.5 - u), rim: 0.025 },
    });
    fx.sound('sweep', { volume: 0.18, pitch: 1.12 });
  },
});
