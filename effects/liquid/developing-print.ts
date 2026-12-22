import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { developingBath, developingDish, developingFumes, developingPhoto, developingRipples } from '../../shapes/developing-print.ts';

type Param = 'dish' | 'paper' | 'developTime' | 'contrast' | 'grain' | 'ripple' | 'bubbles' | 'vapour' | 'sheen';

/** Seconds for the whole play: blank paper soaks, the print emerges, it holds, then the bath fades out. */
const DURATION = 5.2;
/** Top of the dish solid in lathe-local height; paper and liquid sit just above it. */
const TOP = 0.118;
/** Landscape ratio of the paper quad (half width over half height). */
const PAPER_ASPECT = 1.24;
/** Shallow round developing dish: foot, belly and a rolled lip, revolved around the up axis. */
const DISH_SOLID = {
  kind: 'lathe' as const,
  profile: [[0.12, 0], [0.88, 0.012], [0.96, 0.05], [1.0, 0.10], [0.98, TOP]] as const,
  segments: 28,
};

function build(fx: Fx<Param>) {
  const { dish, paper, developTime, contrast, grain, ripple, bubbles, vapour, sheen } = fx.p;
  const calm = !!fx.reduced;
  const k = Math.sqrt(fx.intensity);
  const R = dish * k;
  const T = fx.duration;
  const flat = fx.look.solid > 0;
  const skew = fx.rand.range(-0.06, 0.06);
  const phase = fx.rand.next();
  const ripPhase = fx.rand.next();
  const exitFade = keys([0, 1], [0.9, 1], [1, 0]);
  const shrink = keys([0, 1], [0.9, 1], [0.985, 0.2], [1, 0]);
  const out = (u: number): number => (flat ? shrink(u) : 1);
  const alpha: number | Curve = flat ? 1 : exitFade;
  const paperHalf = R * paper;
  const grow = (u: number): number => clamp01((u * T - 0.3) / Math.max(0.4, developTime));
  const lift = (n: number): number => (TOP + n) * R;

  // 1. The round darkroom dish on the floor: a lathe solid with a rolled lip and a low foot.
  fx.mesh({
    name: 'dish', geometry: DISH_SOLID, size: (u: number): number => R * out(u), pos: [0, 0, 0], variation: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.55, emissive: 0.14, alpha,
    fallback: {
      shape: developingDish,
      spec: {
        space: 'ground', size: (u: number): number => R * out(u),
        color: 'secondary', color2: 'primary', color3: 'accent', alpha, glow: 0,
        p: { lip: 1 },
      },
    },
  });

  // 2. Blank photo paper lying in the dish; the landscape slowly emerges through a wet chemical front.
  fx.shape(developingPhoto, {
    name: 'print', space: 'ground', pos: [0, 0, lift(0.002)],
    size: [(u: number): number => paperHalf * out(u), (u: number): number => (paperHalf / PAPER_ASPECT) * out(u)],
    rot: skew, color: 'core', color2: 'accent', color3: 'secondary', alpha, glow: 0,
    p: { develop: grow, contrast, grain: grain * (calm ? 0.9 : 1), wet: sheen },
  });

  // 3. The developer bath lying over the sheet: drifting currents, a rocking swell and a bright meniscus.
  fx.shape(developingBath, {
    name: 'bath', space: 'ground', pos: [0, 0, lift(0.004)], size: (u: number): number => R * out(u),
    color: 'primary', color2: 'secondary', color3: 'accent', alpha, glow: 0.05,
    p: { cover: 0.9, wave: ripple, sheen: sheen * (calm ? 0.7 : 1), phase: ripPhase, swirl: calm ? 0.55 : 1 },
  });

  // 4. Ripple rings and rocking crests travelling across the surface of the bath.
  fx.shape(developingRipples, {
    name: 'ripples', space: 'ground', pos: [0, 0, lift(0.008)], size: (u: number): number => R * out(u),
    color: 'accent', color2: 'core', color3: 'primary', alpha, glow: 0.15,
    p: { phase: ripPhase + 0.3, strength: ripple * (calm ? 0.45 : 1), cover: 0.88 },
  });

  // 5. Small bubbles rising out of the developer, in true 3D above the surface and over the sheet.
  fx.field({
    name: 'bubbles', space: 'ground', sprite: 'mote',
    count: Math.round(bubbles * fx.intensity), emit: 2.4, life: [0.65, 1.35],
    from: { shape: 'disc', r: 0.78 * R },
    from3d: { shape: 'box', w: 1.56 * R, h: 1.56 * R, d: 0.05 * R, at: [0, 0, lift(0.014)] },
    speed: [0.03 * R, 0.13 * R], drag: 0.35, gravityZ: (calm ? 0.45 : 0.85) * (R / 1.64), dragZ: 0.4,
    size: [0.022 * R, 0.05 * R],
    sizeOver: keys([0, 0.3], [0.4, 1], [0.75, 1.25], [1, 0]),
    alphaOver: keys([0, 0.1], [0.18, 1], [0.8, 1], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.4,
    close: { size: keys([0, 1], [0.4, 0]) },
  });

  // 6. Developer fumes lifting off the warm bath as an upright volume, with its billow fallback in flat hosts.
  fx.volume({
    name: 'fumes', material: 'steam', fallback: developingFumes,
    pos: (u: number): [number, number, number] => [0, (TOP + 0.18 + 0.05 * u) * R, 0],
    size: [(u: number): number => 0.52 * R * out(u), (u: number): number => 0.28 * R * out(u)],
    thickness: 0.72,
    density: (0.42 + 0.55 * vapour) * (calm ? 0.8 : 1),
    turbulence: calm ? 0.6 : 0.85, flow: 0.4,
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: flat ? 1 : (u: number): number => keys([0, 0], [0.12, 1], [0.72, 0.85], [1, 0])(u),
    glow: flat ? 0 : 0.12,
    p: { age: (u: number): number => 0.12 + 0.5 * u, phase },
  });

  fx.sound('water', { at: 0.04, pitch: 0.72, volume: 0.2 });
  fx.sound('bubble', { at: 0.42, pitch: 0.65, volume: 0.15 });
}

export default defineEffect({
  id: 'liquid.developing-print',
  title: 'Photo slowly developing in the bath',
  category: 'liquid',
  use: 'Play at the centre of a darkroom workbench or laboratory sink when a blank print is slipped into the developer and its image slowly comes up in the liquid.',
  find: {
    en: ['photo slowly developing in liquid', 'developing photograph in bath', 'image appearing on blank photo paper', 'darkroom developing print', 'chemical bath revealing picture', 'black and white print emerging', 'tray of developer rising image'],
    zh: ['显影液中的照片慢慢显影', '空白相纸浮现影像', '暗房显影盘', '照片在药水中显影', '黑白照片渐渐显现', '显影液波纹'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 1.72,
  extentMax: 2.16,
  kind: 'creep',
  objects: ['dish', 'print'],
  params: {
    dish: { default: 1.64, min: 1.28, max: 2.08, about: 'Half-width of the round developing dish in scene units: 1.28 a compact dish, 2.08 a broad one.' },
    paper: { default: 0.68, min: 0.48, max: 0.82, about: 'Share of the dish spanned by the landscape print sheet.' },
    developTime: { default: 3.4, min: 1.6, max: 4.3, about: 'Seconds the image takes to emerge across the paper.' },
    contrast: { default: 1, min: 0.55, max: 1.45, about: 'Depth of the emerged tones: 0.55 pale and soft, 1.45 hard and dark.' },
    grain: { default: 0.5, min: 0.12, max: 1, about: 'Strength of the silver grain in the developing print.' },
    ripple: { default: 1, min: 0.35, max: 1.6, about: 'Strength of the rocking crests and ring ripples on the bath.' },
    bubbles: { default: 22, min: 6, max: 40, about: 'How many small bubbles rise out of the developer during the play.' },
    vapour: { default: 0.7, min: 0.25, max: 1.15, about: 'Density of the developer fumes lifting off the warm bath.' },
    sheen: { default: 0.6, min: 0.2, max: 1.1, about: 'Strength of the wet gloss and moving sheen on the liquid and paper.' },
  },
  variants: {
    cyanotype: {
      about: 'A cool blue bath that brings up a crisp blue-grey photograph with lively fizz.',
      colors: ['#3f8fd6', '#12325e', '#7fb8ee', '#eaf6ff'],
      params: { contrast: 1.28, sheen: 0.85, bubbles: 30, ripple: 1.15 },
    },
    slowSepia: {
      about: 'A warm sepia bath that reveals a soft grainy print over a longer, lazier soak.',
      colors: ['#b98555', '#4f2c15', '#e0b079', '#fff2d6'],
      params: { developTime: 4.2, contrast: 0.86, grain: 0.8, ripple: 0.7, vapour: 0.95 },
      speed: 0.92,
    },
    briskFix: {
      about: 'A quick, busy fixer bath: a fast high-contrast print, strong ripples and little vapour.',
      colors: ['#7d8a96', '#1e2830', '#c2ccd4', '#ffffff'],
      params: { developTime: 1.8, contrast: 1.34, bubbles: 38, ripple: 1.5, vapour: 0.3, sheen: 1 },
      speed: 1.12,
    },
  },
  build,
  reduced: build,
});
