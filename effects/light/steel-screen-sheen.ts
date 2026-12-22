import { defineEffect, fade } from '../../core/index.ts';
import { steelWeave } from '../../shapes/steel-weave.ts';

const duration = 1.8;

export default defineEffect({
  id: 'light.steel-screen-sheen',
  title: 'Faint light on a steel screen',
  category: 'light',
  use: 'Centre on a grille to let a passing light briefly pick out the interlaced steel wires.',
  find: {
    en: ['faint light on steel screen', 'dim reflection on wire mesh', 'soft glint across a metal grille', 'steel mesh sheen'],
    zh: ['钢网上的微光', '金属格栅反光', '掠过铁丝网的微弱光线'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration,
  extent: 2.3,
  extentMax: 3.1,
  kind: 'sweep',
  objects: ['screen'],
  params: {
    size: { default: 2.35, min: 1.6, max: 3.2, about: 'Half size of the screen and its reflection in world units.' },
    height: { default: 0.57, min: 0.4, max: 0.81, about: 'Height of the woven panel relative to the drawing area.' },
    count: { default: 11, min: 7, max: 16, about: 'Number of mesh diamonds across the grille.' },
    gauge: { default: 0.14, min: 0.09, max: 0.21, about: 'Wire thickness as a fraction of the mesh spacing.' },
    rim: { default: 0.065, min: 0.04, max: 0.11, about: 'Width of the rolled lip around the mesh.' },
    breadth: { default: 0.33, min: 0.19, max: 0.56, about: 'Width of the travelling reflection.' },
    slant: { default: 0.46, min: -0.86, max: 0.88, about: 'Lean of the light from the bottom to the top wire.' },
    crossing: { default: 0.49, min: 0.35, max: 0.65, about: 'Fraction of the play when the light crosses the middle.' },
  },
  variants: {
    moonlit: { about: 'Cool moonlight lingers on a tall fine screen.', colors: ['#8cbbdc', '#475f80', '#b4dfed'], speed: 0.72, params: { height: 0.78, count: 15, breadth: 0.5 } },
    furnace: { about: 'A low amber reflection slides over a heavy furnace guard.', colors: ['#f7a64d', '#87483d', '#ffe397'], params: { count: 7, gauge: 0.2, rim: 0.1, height: 0.45, slant: -0.73 } },
    passingTorch: { about: 'A narrow beam catches the wire crowns in a quick pass.', speed: 1.45, params: { breadth: 0.2, slant: 0.82, crossing: 0.39, gauge: 0.11 }, parts: { knots: { off: true } } },
    heatCreep: { about: 'Red heat creeps slowly across the mesh and glows hot through the wires.', colors: ['#ff2f28', '#6b1210', '#ff9b52'], speed: 0.42, glow: 2, intensity: 1.3, params: { count: 13, breadth: 0.55, slant: 0.22, crossing: 0.5 } },
  },
  build(fx) {
    const { size, height, count, gauge, rim, breadth, slant, crossing } = fx.p;
    const strength = Math.sqrt(fx.intensity);
    const travel = (u: number) => {
      const t = (u - crossing) / (u < crossing ? crossing : 1 - crossing);
      return 1.21 * t * (0.86 + 0.14 * t * t);
    };
    const open = fade(0.16, 0.22);
    const p = { height, count, gauge, rim, breadth, slant, travel, reveal: (u: number) => open(Math.min(1, u / 0.94)) };
    const common = { size: size * strength, dur: duration, facing: 'upright' as const, alpha: fade(0.025, 0.15) };
    const reflection = fade(0.25, 0.29);
    const knots = fade(0.32, 0.36);
    fx.shape(steelWeave, {
      ...common, name: 'screen', pos: [0, 0, 0], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...p, pass: 0, tint: fx.recoloured('screen') ? 1 : 0.29 },
    });
    fx.shape(steelWeave, {
      ...common, name: 'reflection', pos: [0, 0, 0.015], color: 'primary', color2: 'accent', color3: 'core', glow: 0.24,
      p: { ...p, pass: 1, strength: (u) => reflection(u) * strength * 1.45 },
    });
    fx.shape(steelWeave, {
      ...common, name: 'knots', pos: [0, 0, 0.03], color: 'accent', color2: 'core', glow: 0.36,
      p: { ...p, pass: 2, strength: (u) => knots(u) * strength * 1.2 },
    });
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: duration * crossing, volume: 0.08, pitch: 1.3 });
  },
});
