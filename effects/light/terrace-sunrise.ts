import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { terraceSunrise } from '../../shapes/terrace-sunrise.ts';

function morning(calm: boolean) {
  return function build(fx: Fx) {
    const { radius, count, bend, depth, sun, breadth, pace } = fx.p as
      Record<'radius' | 'count' | 'bend' | 'depth' | 'sun' | 'breadth' | 'pace', number>;
    const span = radius * Math.sqrt(fx.intensity);
    const size = keys([0, 0], [0.07, span * 0.82], [0.16, span], [0.77, span], [0.89, span * 0.68], [0.97, 0]);
    const x = fx.rand.range(-0.26, 0.18);
    const phase = fx.rand.range(-0.9, 0.9);
    const progress = (u: number) => clamp01((u - 0.06) * pace / 0.68);
    const rise = (u: number) => calm ? 0.28 : 0.33 * (1 - (1 - progress(u)) ** 2);
    const front = (u: number) => calm ? 1.34 + 0.15 * u : 1.84 * progress(u) - 0.22;
    const p = { rows: Math.round(count), depth, bend, x, phase, rise, front, sun, breadth };
    const warm = (part: string) => fx.recoloured(part) || fx.look.element ? 'primary' : 'gold';
    fx.shape(terraceSunrise, { name: 'rays', size, facing: 'upright', pos: [0, 0, -0.46], color: 'accent', color2: warm('rays'), glow: 0.56, p: { ...p, pass: 1 } });
    fx.shape(terraceSunrise, { name: 'sun', size, facing: 'upright', pos: [0, 0, -0.34], color: warm('sun'), color2: 'core', glow: 0.34, p: { ...p, pass: 0 } });
    fx.shape(terraceSunrise, { name: 'terraces', size, facing: 'upright', pos: [0, 0, 0], color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...p, pass: 2 } });
    fx.shape(terraceSunrise, { name: 'bands', size, facing: 'upright', pos: [0, 0, 0.08], color: warm('bands'), color2: 'accent', color3: 'core', glow: 0.32, p: { ...p, pass: 3 } });
    fx.sound('rise', { at: 0.12, volume: 0.3 });
    fx.sound('sparkle', { at: fx.duration * (0.06 + 0.3 / pace), volume: 0.18 });
  };
}

export default defineEffect({
  id: 'light.terrace-sunrise',
  title: 'Sunrise bands on terraces',
  category: 'light',
  use: 'Place at the centre of terraced fields as dawn spills from the ridge into each flooded step.',
  find: {
    en: ['orange sunrise bands on terraces', 'first light across rice paddies', 'sunlit hillside steps', 'terraced fields at dawn', 'morning reflection on stepped pools'],
    zh: ['梯田日出', '橙色晨光洒满梯田', '稻田水面反光', '山坡上的日出光带'],
  },
  events: ['level.start', 'checkpoint'],
  timing: 'once', duration: 3.6, extent: 2.6, extentMax: 3.5,
  kind: 'sweep', objects: ['terraces'], elemental: true,
  params: {
    radius: { default: 2.6, min: 1.8, max: 3.5, about: 'Half the width of the sunrise view in units.' },
    count: { default: 5, min: 3, max: 7, about: 'Number of flooded terraces down the hillside, rounded to whole steps.' },
    bend: { default: 1, min: 0.35, max: 1.3, about: 'How tightly the banks curve around the hillside.' },
    depth: { default: 1, min: 0.72, max: 1.04, about: 'Vertical drop from the highest bank to the foot of the fields.' },
    sun: { default: 0.23, min: 0.15, max: 0.27, about: 'Radius of the rising sun as a fraction of the view radius.' },
    breadth: { default: 0.48, min: 0.25, max: 0.68, about: 'Share of each step covered by reflected light.' },
    pace: { default: 1, min: 0.82, max: 1.6, about: 'Speed of the sun climbing and light travelling down the slope.' },
  },
  variants: {
    orange: { about: 'Wide orange sunrise bands reflect in the paddies over russet banks.', colors: ['#ff871f', '#6b2840', '#ffbe52', '#fff4c0'], params: { breadth: 0.61, sun: 0.26 } },
    highlands: { about: 'Seven narrow winding terraces catch a slow pink dawn high in the mountains.', colors: ['#ff9892', '#3e3866', '#dd6c98', '#ffefce'], params: { count: 7, bend: 1.28, sun: 0.17, breadth: 0.36, pace: 0.87 } },
    reflections: { about: 'Three shallow bands sweep quickly across existing scenery without drawing the banks or sun.', objects: false, parts: { sun: { off: true }, rays: { off: true } }, params: { count: 3, depth: 0.74, pace: 1.5, bend: 0.5 } },
    quarrySteps: { about: 'Pale dawn light climbs down straight slate quarry benches, lighting each rock shelf in turn.', colors: ['#e6b072', '#3f4d5c', '#9cc8e6', '#fff6e0'], params: { count: 5, bend: 0.36, depth: 1.04, breadth: 0.56, sun: 0.16, pace: 1.5 } },
    copperDawn: { about: 'A cold blue terraced hillside turns copper as sunrise light floods down each flooded step.', colors: ['#c97233', '#3a7fe8', '#ffa55a', '#ffe9c2'], params: { count: 6, bend: 0.95, depth: 1.04, breadth: 0.68, sun: 0.25, pace: 1.4 } },
    steppedMould: { about: 'Amber light sweeps quickly down seven straight graphite mould ledges, lighting each hard step in turn.', colors: ['#ff9d3c', '#363d48', '#ffc96a', '#fff6e0'], params: { count: 7, bend: 0.35, depth: 1.04, breadth: 0.64, sun: 0.15, pace: 1.6 } },
  },
  build: morning(false),
  reduced: morning(true),
});
