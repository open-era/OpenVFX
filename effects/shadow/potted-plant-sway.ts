import { defineEffect } from '../../core/index.ts';
import { sillShadow } from '../../shapes/potted-plant-sway.ts';

export default defineEffect({
  id: 'shadow.potted-plant-sway', category: 'shadow', title: 'Swaying potted plant shadow',
  use: 'Centre on a sunlit wall to cast the shadow of a houseplant stirring in an open window.',
  find: {
    en: ['potted plant shadow swaying', 'houseplant silhouette in window light', 'flowerpot shadow on wall', 'leaves moving in a breeze on a windowsill'],
    zh: ['摇曳的盆栽影子', '窗台上随风摆动的盆栽投影', '墙上的花盆和叶影', '窗光中的植物剪影'],
  },
  kind: 'shadow', objects: [], events: ['ambient.dust'],
  timing: 'loop', duration: 4, release: 0.55, extent: 2, extentMax: 2.7,
  params: {
    radius: { default: 2, min: 1.35, max: 2.7, about: 'Half size of the projection on the wall.' },
    leaves: { default: 7, min: 5, max: 8, about: 'Number of leaf shadows growing from the pot.' },
    breadth: { default: 0.091, min: 0.052, max: 0.125, about: 'Half width of a broad leaf in projection radii.' },
    spread: { default: 0.69, min: 0.48, max: 0.76, about: 'Distance between the centre and the outside leaf tips.' },
    height: { default: 1.07, min: 0.78, max: 1.15, about: 'Height of the crown above the pot rim.' },
    potWidth: { default: 0.29, min: 0.21, max: 0.39, about: 'Half width of the shadow of the rolled pot rim.' },
    sway: { default: 0.14, min: 0.035, max: 0.22, about: 'Sideways travel of the tallest stem in the breeze.' },
    cycles: { default: 1, min: 1, max: 3, about: 'Whole sways in a four second loop.' },
    slant: { default: 0.13, min: -0.18, max: 0.2, about: 'Slope of the window light across the wall.' },
  },
  variants: {
    dusk: { about: 'A sparse, broad-leaved shadow barely moves in the late afternoon sun.',
      colors: ['#e99768', '#583551', '#ffdb95'], params: { leaves: 5, breadth: 0.122, sway: 0.058, slant: -0.17 }, speed: 0.64 },
    gust: { about: 'A draught tosses long narrow leaves above a small flowerpot.',
      params: { cycles: 2, sway: 0.22, potWidth: 0.215, breadth: 0.056, height: 1.14, leaves: 8 } },
    tabletop: { about: 'A squat planter casts a compact shadow without the window light for an already bright wall.',
      params: { height: 0.8, potWidth: 0.38, spread: 0.59, leaves: 6 }, parts: { windowLight: { off: true } } },
  },
  build(fx) {
    const { radius, leaves, breadth, spread, height, potWidth, sway, cycles, slant } = fx.p as Record<
      'radius' | 'leaves' | 'breadth' | 'spread' | 'height' | 'potWidth' | 'sway' | 'cycles' | 'slant', number>;
    const phase = fx.rand.angle();
    const turn = fx.rand.range(-0.08, 0.08);
    const angle = (u: number) => phase + Math.PI * 2 * u * (fx.reduced ? 1 : Math.round(cycles));
    const travel = sway * (fx.reduced ? 0.09 : 1);
    const size = radius * Math.sqrt(fx.intensity);
    const parts = ['windowLight', 'foliage', 'planter'] as const;
    const depths = [-0.14, 0.09, -0.01] as const;
    parts.forEach((name, pass) => {
      fx.shape(sillShadow, {
        name, facing: 'upright', pos: [0, 0, depths[pass]! * size], size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        close: { size: u => Math.max(0, 1 - 1.35 * u * u) ** 2 },
        p: {
          pass, leaves: Math.round(leaves), breadth, spread, height, potWidth, slant, turn,
          drift: u => travel * (0.82 * Math.sin(angle(u)) + 0.18 * Math.sin(2 * angle(u) + 0.7)),
          flutter: u => travel * Math.sin(2 * angle(u) - 0.82),
          tone: fx.recoloured(name) ? 0.58 : 0.22,
        },
      });
    });
    fx.sound('wind', { loop: true, volume: 0.08 });
  },
});
