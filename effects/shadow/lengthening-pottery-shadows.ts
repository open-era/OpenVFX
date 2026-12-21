import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { potteryCast, shelfBoard } from '../../shapes/lengthening-pottery-shadows.ts';

// Profiles of the three stacked pots, [radius, height] bottom to top at unit height.
const BASE: readonly Vec2[] = [
  [0.40, 0], [0.42, 0.03], [0.50, 0.10], [0.56, 0.28], [0.55, 0.46], [0.49, 0.64], [0.40, 0.78], [0.33, 0.88], [0.32, 0.93], [0.40, 0.97], [0.37, 1],
];
const MIDDLE: readonly Vec2[] = [
  [0.34, 0], [0.36, 0.04], [0.45, 0.16], [0.48, 0.34], [0.44, 0.52], [0.35, 0.68], [0.26, 0.80], [0.24, 0.90], [0.34, 0.96], [0.31, 1],
];
const TOP: readonly Vec2[] = [
  [0.38, 0], [0.41, 0.05], [0.52, 0.20], [0.54, 0.40], [0.49, 0.58], [0.40, 0.74], [0.32, 0.86], [0.40, 0.94], [0.37, 1],
];
// A shelf board cut from a flat outline: wide in front, deep in the floor, a shallow lip of thickness.
const SHELF = { kind: 'extrude', outline: [[-1, 0], [1, 0], [1, 0.034], [-1, 0.034]], depth: 1.036, bevel: 0.012 } as const;
const CAST_X = 2.45;
const CAST_Y = 0.84;
const TABLE_X = 1;
const TABLE_Y = -0.42;
const QUAD_X = 2.55;
const QUAD_Y = 1.35;
const BOARD_FX = 0.9;
const BOARD_FY = 0.88;
const BOARD_W = QUAD_X * BOARD_FX;
const FOOT_X = -0.55;
const SEAT = 0.084;

type Params = 'stack' | 'breadth' | 'reach' | 'sunset' | 'lean' | 'waist' | 'shade' | 'stagger' | 'motes';

const smooth = (x: number): number => {
  const v = clamp01(x);
  return v * v * (3 - 2 * v);
};

// Narrow the shoulders, necks and rims of a pot by `waist` while the belly keeps its breadth.
const shaped = (points: readonly Vec2[], breadth: number, waist: number): Vec2[] =>
  points.map(([r, h]): Vec2 => [r * breadth * (1 + (waist - 1) * clamp01((h - 0.55) / 0.35)), h]);

function stackedPots(fx: Fx<Params>, calm: boolean): void {
  const { stack, breadth, reach, sunset, lean, waist, shade, stagger, motes } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const growth = (u: number): number => ease.out(clamp01(u / 0.085)) * smooth((0.99 - u) / 0.16);
  const dusk = (u: number): number => smooth((u - 0.07) / sunset);
  const stretch = (u: number): number => reach * (calm ? 0.82 + 0.26 * dusk(u) : 0.56 + 0.68 * dusk(u));
  const leanAt = (u: number): number => lean * (calm ? 0.86 : 0.56 + 0.44 * dusk(u));
  const ha = 0.95 * stack * k;
  const hb = 0.72 * stack * k;
  const hc = 0.44 * stack * k;
  const total = ha + hb + hc - 0.04 * stack * k;
  const girth = 0.56 * ha * breadth;
  // Seeded hand-stacked offset and lean of the upper pots, measured against the belly of the base pot.
  const mdx = fx.rand.range(-0.1, 0.1) * stagger * girth;
  const mdy = fx.rand.range(-0.07, 0.07) * stagger * girth;
  const tdx = mdx + fx.rand.range(-0.11, 0.11) * stagger * girth;
  const tdy = mdy + fx.rand.range(-0.07, 0.07) * stagger * girth;
  const mtilt = fx.rand.range(-0.05, 0.05) * stagger;
  const ttilt = fx.rand.range(-0.07, 0.07) * stagger;
  const ax = CAST_X * k;
  const ay = CAST_Y * k;
  const pad = 1.15 * girth;
  const seat = SEAT * k;

  // The shelf board: a solid slab for its lip and a laid-plank top that receives the shadow.
  fx.mesh({
    name: 'shelf', geometry: SHELF, size: (u) => BOARD_W * k * growth(u), pos: [TABLE_X, TABLE_Y, 0],
    variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.3, emissive: 0, fallback: 'none',
  });
  fx.shape(shelfBoard, {
    name: 'shelf', space: 'ground', dur: D,
    pos: (u) => [TABLE_X, TABLE_Y, (0.078 * growth(u) + 0.004) * k],
    size: [(u) => QUAD_X * k * growth(u), (u) => QUAD_Y * k * growth(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { planks: 5, grain: fx.rand.range(1, 30), warm: (u) => 0.2 + 0.8 * dusk(u) },
  });

  // The lengthening cast shadow, anchored at the foot of the stack and swinging as the sun lowers.
  const shadowTone = fx.recoloured('shadows') ? 'secondary' : 'dark';
  const shadowTone2 = fx.recoloured('shadows') ? 'accent' : 'secondary';
  fx.shape(potteryCast, {
    name: 'shadows', space: 'ground', dur: D,
    pos: (u) => {
      const a = -leanAt(u);
      const back = ax - pad;
      return [FOOT_X + back * Math.cos(a), 0.866 * seat + back * Math.sin(a), 0.092 * k];
    },
    rot: (u) => -leanAt(u),
    size: [ax, ay],
    color: shadowTone, color2: shadowTone2, color3: 'primary', glow: 0,
    alpha: (u) => clamp01((0.985 - u) / 0.07),
    p: { stretch, height: total, girth, soft: 0.58, live: growth, shade, ax, ay, waist },
  });

  // The stacked clay pots, solid turned forms resting one on the next.
  fx.mesh({
    name: 'pots', geometry: { kind: 'lathe', profile: shaped(BASE, breadth, waist), segments: 24 },
    size: (u) => ha * growth(u), pos: [FOOT_X, 0, seat], variation: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.32, emissive: 0, fallback: 'none',
  });
  fx.mesh({
    name: 'pots', geometry: { kind: 'lathe', profile: shaped(MIDDLE, breadth, waist), segments: 24 },
    size: (u) => hb * growth(u), pos: [FOOT_X + mdx, mdy, seat + ha - 0.02 * stack * k],
    tilt: mtilt, variation: 0, color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.34, emissive: 0,
    fallback: 'none',
  });
  fx.mesh({
    name: 'pots', geometry: { kind: 'lathe', profile: shaped(TOP, breadth, waist), segments: 24 },
    size: (u) => hc * growth(u), pos: [FOOT_X + tdx, tdy, seat + ha + hb - 0.04 * stack * k],
    tilt: ttilt, variation: 0, color: 'accent', color2: 'primary', color3: 'secondary', rim: 0.36, emissive: 0,
    fallback: 'none',
  });

  // Dust motes drifting through the low light.
  const dust = Math.round(motes * fx.intensity);
  if (dust >= 1) {
    fx.field({
      name: 'motes', sprite: 'mote', at: 0.2, dur: 2.6, emit: 1.1, count: dust, life: [0.8, 1.5],
      from3d: { shape: 'box', at: [FOOT_X + 0.1, 1.05 * k, 0], w: 1.1 * k, h: 1.5 * k, d: 0.9 * k },
      speed: [0.02, 0.1], gravity: -0.18, drag: 0.9, size: [0.03, 0.06],
      sizeOver: keys([0, 0.5], [0.18, 1], [1, 0.2]),
      color: ['core', 'accent', 'primary'], alphaOver: keys([0, 0], [0.12, 0.9], [0.7, 0.8], [1, 0]),
      flow: { strength: 0.05, scale: 0.45, scroll: 0.35, z: 0.04 }, glow: 0.8,
    });
  }
  fx.sound('whoosh', { at: D * sunset * 0.5, volume: 0.1, pitch: 0.52 });
}

export default defineEffect({
  id: 'shadow.lengthening-pottery-shadows',
  title: 'Lengthening shadows on stacked pottery',
  category: 'shadow',
  use: 'Place on a shelf or floor where a stack of clay pots stands to stretch their cast shadows long as the sun sinks.',
  find: {
    en: ['lengthening shadows on stacked pottery', 'stacked clay pots with long moving shadows', 'sunset shadows of a pottery stack', 'pots stacked on a shelf as shadows stretch'],
    zh: ['堆叠陶器上拉长的影子', '陶罐堆叠的长影', '夕阳下拉长的陶器影子', '架子上陶罐堆的影子'],
  },
  events: ['checkpoint'],
  timing: 'once', duration: 4,
  center: [1.22, 0.01], extent: 2.65,
  kind: 'shadow', objects: ['shelf', 'pots'],
  params: {
    stack: { default: 1, min: 0.82, max: 1.12, about: 'Height scale of the stacked pottery.' },
    breadth: { default: 1, min: 0.8, max: 1.18, about: 'Width of the pot bellies and of the cast shadow.' },
    reach: { default: 1, min: 0.6, max: 1.25, about: 'How far the shadows stretch as the sun sinks.' },
    sunset: { default: 0.72, min: 0.38, max: 0.9, about: 'Fraction of the play over which the sun descends.' },
    lean: { default: 0.26, min: -0.3, max: 0.42, about: 'Sideways angle of the cast shadows in radians, positive toward the viewer.' },
    waist: { default: 1, min: 0.78, max: 1.22, about: 'Narrowness of the necks and rims of the pots and of their shadow.' },
    shade: { default: 1, min: 0.5, max: 1, about: 'Strength of the cast shadow, 1 for the deepest and 0.5 for a faint one.' },
    stagger: { default: 1, min: 0, max: 2.2, about: 'How far the upper pots lean and sit off-centre from the one below.' },
    motes: { default: 24, min: 0, max: 48, about: 'Dust motes drifting through the low light; 0 for none.' },
  },
  variants: {
    dusk: {
      about: 'Deep amber evening light stretches long, soft shadows across a low shelf of pots.',
      colors: ['#ffb066', '#8c3f2e', '#ffe2b0'], speed: 0.78,
      params: { reach: 1.22, sunset: 0.86, motes: 36, stack: 1.02, breadth: 1.04 },
    },
    midday: {
      about: 'A short, crisp shadow under a high sun with clean dustless air.',
      speed: 1.3, params: { reach: 0.62, sunset: 0.5, motes: 0, stack: 0.92, breadth: 0.92, stagger: 0.35, lean: 0.12 },
    },
    moonlight: {
      about: 'Slender blue-glazed pots throw long, narrow moonlit shadows.',
      colors: ['#9fc4ff', '#40559c', '#eef6ff'],
      params: { waist: 1.18, stack: 1.08, breadth: 0.88, lean: 0.08, reach: 1.12, sunset: 0.7, motes: 12 },
    },
    tower: {
      about: 'A tall leaning stack of warm terracotta pots casts a staggered shadow.',
      colors: ['#e07a4c', '#5c2c3d', '#ffcf96'],
      params: { stack: 1.1, breadth: 0.86, stagger: 2.1, waist: 0.82, reach: 0.94, sunset: 0.62 },
    },
  },
  build(fx) { stackedPots(fx, false); },
  reduced(fx) { stackedPots(fx, true); },
});
