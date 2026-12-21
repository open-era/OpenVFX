import { defineEffect, ease } from '../../core/index.ts';
import { butterSwipe, griddleBread, pastryBrush } from '../../shapes/flatbread-butter-brush.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => ease.smooth(unit(x));

type Knob = 'radius' | 'depth' | 'toast' | 'passes' | 'coverage' | 'tufts' | 'shine' | 'brushing' | 'handle';

export default defineEffect({
  id: 'ambient.flatbread-butter-brush',
  title: 'Brushing butter onto warm flatbread',
  category: 'ambient',
  use: 'Play at the centre of a hot naan or roti as the cook brushes on melted butter before serving.',
  find: {
    en: ['butter brushed onto warm flatbread', 'buttering naan', 'pastry brush spreading melted butter', 'glossy ghee strokes on roti', 'basting hot bread'],
    zh: ['热烤饼刷黄油', '给馕饼刷酥油', '毛刷涂抹融化的黄油', '印度薄饼刷油', '油亮的刷痕'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4, extent: 2.32, extentMax: 3.3, center: [0.33, 0.12],
  kind: 'sweep', objects: ['flatbread', 'brush'],
  params: {
    radius: { default: 1.85, min: 1.25, max: 2.25, about: 'Half-width of the bread and its working area in units.' },
    depth: { default: 0.72, min: 0.55, max: 0.88, about: 'Depth of the foreshortened round of bread relative to its width.' },
    toast: { default: 1, min: 0.4, max: 1.55, about: 'How deeply the raised bubbles have browned on the griddle.' },
    passes: { default: 3, min: 2, max: 4, about: 'Number of alternating strokes across the bread.' },
    coverage: { default: 0.85, min: 0.5, max: 1.05, about: 'Spread of the bristles and width of the butter left by each pass.' },
    tufts: { default: 9, min: 5, max: 14, about: 'Number of combed grooves across the wet brush tip.' },
    shine: { default: 1, min: 0.35, max: 1.65, about: 'Strength of the moving reflections on the melting butter.' },
    brushing: { default: 0.64, min: 0.46, max: 0.72, about: 'Fraction of the play spent brushing before the butter settles.' },
    handle: { default: 0.42, min: 0.32, max: 0.5, about: 'Length of the pastry brush relative to the bread diameter.' },
  },
  variants: {
    ghee: { about: 'Amber ghee spread in two generous strokes on deeply toasted naan.', colors: ['#ffbc23', '#8b391d', '#ffdf72', '#fff8cd'], params: { passes: 2, coverage: 1.03, toast: 1.34, shine: 1.48 } },
    roti: { about: 'A small round roti finished with four quick, fine strokes.', scale: 0.8, speed: 1.22, params: { depth: 0.87, passes: 4, coverage: 0.65, brushing: 0.56, tufts: 6 } },
    lightCoat: { about: 'A narrow brush leaves a light sheen on a pale, oblong flatbread.', params: { depth: 0.59, coverage: 0.52, toast: 0.55, shine: 0.52, handle: 0.35 }, speed: 0.86 },
  },
  build(fx) {
    const { radius, depth, toast, passes, coverage, tufts, shine, brushing, handle } = fx.p as Record<Knob, number>;
    const calm = fx.reduced;
    const count = calm ? 1 : Math.round(passes);
    const grain = fx.rand.angle() + 1;
    const r = radius * Math.sqrt(fx.intensity);
    const size = (u: number) => r * ease.outCubic(unit(u / 0.115)) * (1 - smooth((u - 0.82) / 0.16));
    const step = brushing / count;
    const phase = (u: number) => (u - 0.09) / step;
    const travel = (t: number) => smooth(t / 0.81);
    const band = depth * coverage * (calm ? 0.31 : 0.58 / count);
    const lanes = Array.from({ length: count }, (_, i) => {
      const row = (0.5 - (i + 0.5) / count) * 1.14;
      return {
        dir: i % 2 ? -1 : 1, y: 0.025 + row * depth,
        span: (calm ? 0.43 : 0.735) * Math.sqrt(1 - 1.65 * row * row),
        bend: depth * (0.062 + 0.045 * Math.sin(grain + i * 2)) * (i % 2 ? -1 : 1),
      };
    });
    const styledBread = fx.recoloured('flatbread');
    // Stack the uneven crust up from the griddle. The same grain keeps its
    // blistered outline registered to the surface as the loaf grows.
    const crust = (u: number) => size(u) * depth * 0.13;
    for (const level of [0.08, 0.36, 0.68, 1]) {
      fx.shape(griddleBread, {
        name: 'flatbread', space: 'ground', pos: u => [0, 0, level * crust(u)],
        size: u => size(u) * (1 - 0.025 * (1 - level) ** 2),
        color: styledBread ? 'primary' : 'gold', color2: styledBread ? 'secondary' : 'gold', color3: styledBread ? 'accent' : 'core', glow: 0,
        p: { depth, grain, toast },
      });
    }
    for (const [i, lane] of lanes.entries()) {
      fx.shape(butterSwipe, {
        name: 'butter', space: 'ground', size, pos: u => [0, lane.y * size(u), crust(u) * 1.04], glow: 0,
        color: fx.recoloured('butter') ? (fx.recoloured('butter', true) ? 'primary' : 'accent') : 'gold',
        color2: fx.recoloured('butter') ? 'primary' : 'accent', color3: fx.recoloured('butter') ? 'core' : 'light',
        p: { progress: u => travel(phase(u) - i), span: lane.span, dir: lane.dir, bend: lane.bend,
          band, stripes: Math.round(tufts), phase: grain + i * 0.37, shine: calm ? shine * 0.57 : shine },
      });
      fx.sound('hit', { at: (0.09 + step * i) * fx.duration, volume: 0.075, pitch: 1.25 - i * 0.05 });
    }
    // The bristle tip traces the same parabola as the butter. Between passes it lifts and changes rows.
    const width = Math.max(0.25, band * 1.92);
    const angle = (u: number) => 0.53 + (calm ? 0 : 0.12 * Math.cos(Math.PI * phase(u)));
    const press = (u: number) => smooth((u - 0.025) / 0.064) * (1 - smooth((u - 0.09 - brushing + step * 0.17) / 0.092));
    const length = (u: number) => handle * press(u) * size(u);
    const breadth = (u: number) => width * press(u) * size(u);
    const pitch = 0.57;
    for (const layer of [0, 1]) fx.shape(pastryBrush, {
      space: 'ground', facing: [0, -Math.sin(pitch), Math.cos(pitch)],
      name: 'brush', color: fx.recoloured('brush') ? 'primary' : 'gold', color2: 'secondary', color3: 'core', glow: 0,
      size: [length, breadth], rot: angle,
      pos: u => {
        const t = Math.max(0, Math.min(count, phase(u)));
        const i = Math.min(count - 1, Math.floor(t));
        const lane = lanes[i]!;
        const next = lanes[i + 1] ?? lane;
        const move = travel(t - i) * 2 - 1;
        const lift = smooth((t - i - 0.81) / 0.19);
        const x = lane.dir * move * (lane.span + (next.span - lane.span) * lift);
        const y = lane.y + lane.bend * (1 - move * move) + (next.y - lane.y) * lift + 0.066 * Math.sin(lift * Math.PI);
        const a = angle(u);
        const dx = length(u) * 0.84, dy = breadth(u) * 0.39;
        const offset = dx * Math.sin(a) + dy * Math.cos(a);
        const above = crust(u) * 1.06 + offset * Math.sin(pitch) + size(u) * 0.12 * Math.sin(lift * Math.PI)
          + layer * breadth(u) * 0.046;
        return [x * size(u) + dx * Math.cos(a) - dy * Math.sin(a), y * size(u) + offset, above];
      },
      p: { flex: u => calm ? 0 : 0.078 * Math.sin(Math.PI * phase(u)), tufts: Math.round(tufts) },
    });
  },
});
