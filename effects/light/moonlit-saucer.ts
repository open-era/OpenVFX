import { defineEffect } from '../../core/index.ts';
import { buildSaucerSolid, chinaGlints, lunarPool, teaSaucer } from '../../shapes/moonlit-saucer.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'light.moonlit-saucer',
  title: 'Moonlight widens over a saucer',
  category: 'light',
  use: 'Place at the centre of a saucer when moonlight reveals a clue in its glaze.',
  find: {
    en: ['moonlight widens over saucer', 'moonlit china', 'pool of moonlight spreading across a dish', 'crescent reflection on porcelain'],
    zh: ['月光在茶碟上铺开', '月光照亮瓷碟', '茶托上的弯月倒影'],
  },
  events: ['pickup.key'],
  timing: 'once', duration: 2.8, extent: 1.85, extentMax: 2.45,
  kind: 'glow', objects: ['saucer'],
  params: {
    radius: { default: 1.7, min: 1.2, max: 2.3, about: 'Half span of the dish and its reflection.' },
    depth: { default: 0.56, min: 0.4, max: 0.8, about: 'Foreshortening of the saucer seen from above.' },
    well: { default: 0.43, min: 0.32, max: 0.59, about: 'Radius of the recessed cup seat relative to the rim.' },
    petals: { default: 16, min: 7, max: 24, about: 'Scallops in the painted border.' },
    spread: { default: 0.77, min: 0.43, max: 0.93, about: 'Final half width of the pool in saucer radii.' },
    opening: { default: 0.59, min: 0.32, max: 0.74, about: 'Fraction of the play spent widening the light.' },
    slant: { default: 0.26, min: -0.48, max: 0.48, about: 'Slope of the light across the glaze.' },
    gleam: { default: 0.13, min: 0.08, max: 0.21, about: 'Length of each reflected star point.' },
  },
  variants: {
    narrow: { about: 'A slit of pale light moves slowly across a finely scalloped saucer.', params: { opening: 0.73, spread: 0.44, petals: 23, slant: -0.44 }, speed: 0.8 },
    fullMoon: { about: 'A broad silver pool opens quickly on deep indigo china.', colors: ['#719ed3', '#273259', '#b2dfff', '#f1fbff'], params: { spread: 0.93, opening: 0.36, depth: 0.76, well: 0.55 } },
    teaSet: { about: 'A small low saucer catches a warm reflection on a russet border.', colors: ['#da9170', '#723249', '#f6bd75', '#fff2da'], params: { radius: 1.24, depth: 0.43, gleam: 0.2, petals: 9 } },
  },
  build(fx) {
    const { radius, depth, well, petals, spread, opening, slant, gleam } = fx.p as Record<
      'radius' | 'depth' | 'well' | 'petals' | 'spread' | 'opening' | 'slant' | 'gleam', number>;
    const offset = (fx.rand.next() - 0.5) * 0.15;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const span = radius * Math.sqrt(fx.intensity);
    const show = (u: number) => smooth(u / 0.11) * smooth((0.98 - u) / 0.21);
    const size = [(u: number) => span * show(u), (u: number) => span * depth * show(u)] as const;
    const saucerSolid = buildSaucerSolid(well, depth, 24);
    const rimZ = span * 0.265;
    const reach = (u: number) => {
      const f = smooth((u - 0.06) / opening);
      const start = calm ? 0.58 : 0.09;
      return spread * (start + (1 - start) * f);
    };
    fx.mesh({
      name: 'saucer',
      dur: fx.duration,
      pos: [0, 0, 0],
      geometry: saucerSolid,
      size: (u) => span * show(u),
      variation: 0,
      color: 'secondary', color2: 'primary', color3: 'accent',
      rim: 0.52, emissive: fx.look.solid ? 0.04 : 0.16,
      fallback: 'none',
    });
    fx.shape(teaSaucer, {
      name: 'saucer', space: 'ground', pos: (u) => [0, 0, rimZ * show(u) * 0.94], size, dur: fx.duration,
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { well, petals: Math.round(petals) }, glow: 0,
    });
    fx.shape(lunarPool, {
      name: 'moonlight', space: 'ground', pos: (u) => [0, 0, rimZ * show(u) * 0.99], size, dur: fx.duration,
      color: 'core', color2: 'primary', color3: 'accent',
      p: { reach, well, slant, offset, softness: 0.13 }, glow: 0.22,
    });
    fx.shape(chinaGlints, {
      name: 'reflection', space: 'ground', pos: (u) => [0, 0, rimZ * show(u) * 1.06], size, dur: fx.duration,
      color: 'secondary', color2: 'core',
      p: { reach, offset, slant, gleam: u => gleam * smooth((u - 0.12) / 0.26),
        phase: u => calm ? 0 : Math.sin(phase + u * 12) }, glow: 0.07,
    });
    fx.sound('hit', { at: 0.14, volume: 0.08 });
  },
});
