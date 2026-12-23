import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { shadowSheen, sheenBead } from '../../shapes/liquid-drying-shadow-sheen.ts';

type Param = 'radius' | 'depth' | 'roughness' | 'gloss' | 'dryTime' | 'beads' | 'beadSize' | 'plates';
const duration = 2;

function paint(fx: Fx<Param>, calm: boolean) {
  const { radius, depth, roughness, gloss, dryTime, beads, beadSize, plates } = fx.p;
  const r = radius * Math.sqrt(fx.intensity);
  const shell = Math.round(plates);
  const grain = fx.rand.range(0, 6);
  const advance = (u: number) => clamp01((u - 0.05) / dryTime);
  const wet = (u: number) => shell ? ease.out(advance(u)) : 1 - advance(u);
  const span = (u: number) => {
    const t = clamp01((u - 0.68) / 0.31);
    return 1 - 1.22 * t * t * (3 - 2 * t);
  };
  const travel = (u: number) => calm ? -0.13 : -0.58 + 1.16 * ease.out(advance(u));
  const shrink = (u: number) => r * Math.sqrt(clamp01(span(u)));
  const surface = {
    dur: duration, size: [shrink, (u: number) => shrink(u) * depth] as const, glow: 0,
    space: 'ground' as const,
  };
  const mask = { grain, wet, span: (u: number) => Math.sqrt(clamp01(span(u))), travel, rough: roughness, gloss, plates: shell };
  fx.shape(shadowSheen, {
    ...surface, name: 'shadow', color: fx.recoloured('shadow') ? 'secondary' : 'dark',
    color2: fx.recoloured('shadow') ? 'accent' : 'secondary', color3: 'accent', p: { ...mask, layer: 0 },
  });
  fx.shape(shadowSheen, {
    ...surface, name: 'film', color: 'secondary', color2: 'primary', color3: 'accent',
    p: { ...mask, layer: 1 },
  });
  fx.shape(shadowSheen, {
    ...surface, name: 'reflection', color: 'primary', color2: 'accent', color3: 'core',
    p: { ...mask, layer: 2 }, glow: fx.look.glow * 0.22,
  });

  // Water beads stay pinned to the surface. Each one drains on its own clock.
  const count = Math.round(beads * Math.sqrt(fx.intensity));
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + grain;
    const distance = fx.rand.range(0.46, 0.84);
    const x = distance * Math.cos(angle);
    const y = distance * Math.sin(angle) * 0.83 + x * 0.11;
    const half = r * beadSize * fx.rand.range(0.62, 1.25);
    const drain = fx.rand.range(0.38, 0.9) - x * 0.12;
    const size = (u: number) => {
      const remaining = clamp01((span(u) - distance) * 6);
      const moisture = clamp01((wet(u) + drain - 0.94) * 2.6);
      return half * remaining * ease.out(moisture);
    };
    fx.shape(sheenBead, {
      name: 'beads', space: 'ground', pos: [x * r, y * r * depth], dur: duration,
      size: [size, u => size(u) * 0.79], color: 'secondary', color2: 'primary', color3: 'core',
      p: { tilt: u => travel(u) * -0.19 }, glow: 0,
    });
  }
  fx.sound('sweep', { volume: 0.21, pitch: 1.31 });
  fx.sound('pop', { at: duration * dryTime * 0.64, volume: 0.14, pitch: 1.57 });
}

export default defineEffect({
  id: 'liquid.drying-shadow-sheen',
  title: 'Drying wet sheen over shadows',
  category: 'liquid',
  use: 'Place at the centre of a damp shadow as reflected light breaks into little islands and the ground turns matte.',
  find: {
    en: ['drying wet sheen over shadows', 'wet gloss drying off', 'evaporating water film', 'shadow losing its shine', 'receding wet reflections'],
    zh: ['阴影上的水光渐干', '湿润光泽消退', '水膜蒸发', '反光逐渐消失'],
  },
  events: ['water.splash'], timing: 'once', duration, extent: 1.9, extentMax: 2.55,
  kind: 'creep', objects: [],
  params: {
    radius: { default: 1.9, min: 1.1, max: 2.55, about: 'Half-width of the area that catches the light.' },
    depth: { default: 0.72, min: 0.46, max: 1, about: 'Depth of the wet patch relative to its width.' },
    roughness: { default: 1, min: 0.25, max: 1.35, about: 'Amount of waviness along the edge of the film.' },
    gloss: { default: 1, min: 0.5, max: 1.85, about: 'Width of the pair of reflected light bands.' },
    dryTime: { default: 0.69, min: 0.46, max: 0.81, about: 'Fraction of the play spent changing from wet to dry or back.' },
    beads: { default: 8, min: 3, max: 12, about: 'Number of water beads clinging to the surface.' },
    beadSize: { default: 0.069, min: 0.044, max: 0.11, about: 'Radius of each bead relative to the patch.' },
    plates: { default: 0, min: 0, max: 1, about: 'Round to 1 for shell plates gaining water, or 0 for a continuous drying surface.' },
  },
  variants: {
    glossyDryOff: {
      about: 'A broad silver reflection dries off clear water over the game’s own surface.',
      parts: { shadow: { off: true } }, params: { gloss: 1.7, beads: 6, roughness: 0.42 },
      colors: ['#78c8df', '#2d617e', '#bfeeff', '#ffffff'],
    },
    wetShell: {
      about: 'Dull shell plates take on an olive and gold sheen as water spreads over them.',
      params: { plates: 1, depth: 1, roughness: 0.32, beads: 7, gloss: 1.32 },
      colors: ['#50c2a0', '#234b4b', '#ffdc80', '#fff9df'],
    },
    oilSlick: {
      about: 'A low violet slick flashes a narrow pink reflection before drying slowly.',
      params: { gloss: 0.62, depth: 0.5, beads: 12, roughness: 1.3 }, speed: 0.72,
      colors: ['#9586ff', '#292658', '#ff75bb', '#fff4c2'],
    },
    wetBarkWaterline: {
      about: 'A long brown band of wet bark sheen thins along its waterline and dries matte.',
      params: { radius: 2.35, depth: 0.46, roughness: 1.12, gloss: 1.08, dryTime: 0.66, beads: 6, beadSize: 0.072 },
      colors: ['#6b4a33', '#241a14', '#c9a26b', '#fff2d6'],
    },
    wetCobbles: {
      about: 'Rain-wet cobbles slowly lose their shine stone by stone as the wet joints turn matte first.',
      reverse: true, speed: 0.64,
      params: { plates: 1, radius: 2.25, depth: 0.95, roughness: 0.42, gloss: 1.18, dryTime: 0.78, beads: 9, beadSize: 0.072 },
      colors: ['#5c6b7a', '#1b2129', '#cfdcea', '#f5f9ff'],
    },
    glossyLineMatte: {
      about: 'A narrow stroke of wet varnish loses its glossy sheen along its length and settles to a flat matte line where it was laid.',
      stretch: [1.2, 0.32], speed: 0.85,
      params: { depth: 0.46, roughness: 0.42, gloss: 1.02, dryTime: 0.8, beads: 3, beadSize: 0.044 },
      parts: { beads: { off: true } },
      colors: ['#e8c98e', '#877250', '#fff4d4', '#ffffff'],
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
