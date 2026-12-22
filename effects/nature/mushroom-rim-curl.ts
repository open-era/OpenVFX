import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { mushroomRoll } from '../../shapes/mushroom-rim-curl.ts';

export default defineEffect({
  id: 'nature.mushroom-rim-curl',
  title: 'Mushroom edge curls and glows',
  category: 'nature',
  use: 'Place at the base of a mushroom when its cap curls upward to show that it is ready to harvest.',
  find: {
    en: ['mushroom edge curls and glows', 'glowing mushroom rim', 'toadstool cap rolls upward', 'luminous curling gills'],
    zh: ['蘑菇边缘卷起发光', '菌盖上卷', '发光菌褶', '蘑菇卷边'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once', duration: 2.4, elemental: true,
  center: [0, 1.28], extent: 1.65, extentMax: 2.15,
  kind: 'glow', objects: ['stem', 'cap', 'gills'],
  params: {
    radius: { default: 1.55, min: 1.24, max: 1.86, about: 'Scale of the fungus from foot to crown.' },
    crown: { default: 0.69, min: 0.48, max: 0.83, about: 'Height of the dome above its rim.' },
    curl: { default: 1, min: 0.52, max: 1.12, about: 'How far the lip turns up and rolls back.' },
    opening: { default: 0.37, min: 0.23, max: 0.49, about: 'Fraction of the play spent unfolding the margin.' },
    ribs: { default: 14, min: 8, max: 20, about: 'Number of pleats across the underside.' },
    band: { default: 0.029, min: 0.017, max: 0.043, about: 'Thickness of the glowing seam relative to the cap.' },
    fleck: { default: 1, min: 0.55, max: 1.36, about: 'Size of the pale scales on the cap.' },
  },
  variants: {
    lantern: { about: 'A broad amber lantern with a thick, slowly unfurling lip.', colors: ['#ef751e', '#852542', '#ffe26d'], params: { crown: 0.51, opening: 0.47, band: 0.042 } },
    frost: { about: 'A slender ice blue bell with closely spaced silver gills.', colors: ['#76cfff', '#243785', '#bffffe'], params: { crown: 0.82, ribs: 20, fleck: 0.6, curl: 0.68 }, stretch: [0.82, 1] },
    poison: { about: 'A squat spotted cap with a fast, tight green curl.', colors: ['#9ce939', '#51218e', '#f9ff82'], params: { curl: 1.12, opening: 0.24, fleck: 1.34, ribs: 10 }, speed: 1.35 },
  },
  build(fx) {
    const { radius, crown, curl, opening, ribs, band, fleck } = fx.p as Record<
      'radius' | 'crown' | 'curl' | 'opening' | 'ribs' | 'band' | 'fleck', number>;
    const phase = fx.rand.range(0, TAU);
    const lean = fx.rand.range(-0.062, 0.062);
    const calm = fx.reduced;
    const smooth = (v: number) => ease.smooth(clamp01(v));
    const reach = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => reach * ease.outCubic(clamp01(u / 0.15)) * smooth((0.96 - u) / 0.21);
    const open = (u: number) => smooth((u - 0.14) / opening) * smooth((0.91 - u) / 0.22);
    const roll = (u: number) => curl * (calm ? 0.28 + 0.43 * open(u) : open(u));
    const heat = (u: number) => smooth((u - 0.17) / opening) * smooth((0.87 - u) / 0.25);
    const soft = fx.look.edge > 0.2;
    const body = { dur: fx.duration, size, pos: (u: number): [number, number, number] => [0, 0.82 * size(u), 0] };
    const section = { roll, heat, crown, lean, ribs, band, phase, fleck };
    for (const facing of ['upright', [1, 0, 0] as const] as const) {
      fx.shape(mushroomRoll, { ...body, facing, name: 'stem', color: 'accent', color2: 'secondary', color3: 'primary', p: { ...section, part: 0 } });
      fx.shape(mushroomRoll, { ...body, facing, name: 'cap', color: 'primary', color2: 'secondary', color3: 'core', p: { ...section, part: 1 } });
      fx.shape(mushroomRoll, { ...body, facing, name: 'gills', color: 'secondary', color2: 'accent', color3: 'primary', p: { ...section, part: 2 } });
      fx.shape(mushroomRoll, { ...body, facing, name: 'rim', color: 'primary', color2: 'accent', color3: 'core', glow: facing === 'upright' ? 0.5 : 0.35, p: { ...section, part: 3 } });
    }
    // A level 360-degree luminous rim ring connecting all four curled spiral bases around the cap margin.
    fx.ribbon({
      name: 'rim', dur: fx.duration,
      path: (s, u) => {
        const ang = s * TAU;
        const turn = roll(u);
        const sc = size(u);
        const span = (0.735 - 0.039 * turn) * sc;
        const rimY = (0.82 - 0.07 + 0.475 * turn) * sc;
        return [lean * sc + Math.cos(ang) * span, rimY, Math.sin(ang) * span];
      },
      width: (u) => band * 1.45 * size(u) * (0.45 + 1.15 * heat(u)) * (size(u) > 0.04 ? 1 : 0),
      taper: () => 1,
      color: ['primary', 'accent', 'core', 'accent', 'primary'],
      alpha: (u) => (size(u) > 0.04 && heat(u) > 0.03 ? (soft ? 0.78 : 1) : 0),
      glow: soft ? 0.5 : 0,
      segments: 29,
    });
    fx.sound('shimmer', { at: fx.duration * (0.16 + opening * 0.57), volume: 0.28, pitch: 1.28 });
  },
});
