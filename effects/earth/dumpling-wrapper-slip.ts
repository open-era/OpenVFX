import { defineEffect, ease } from '../../core/index.ts';
import { dumplingSkin } from '../../shapes/dumpling-skin.ts';

const duration = 1.9;
const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'earth.dumpling-wrapper-slip',
  title: 'Dumpling wrapper slipping from a stack',
  category: 'earth',
  use: 'Place at the top of a stack of round dough skins when a single wrapper slides loose during food preparation.',
  find: {
    en: ['dumpling wrapper slipping from stack', 'one round dough skin sliding off a pile', 'gyoza wrapper peeling away', 'floured dumpling skins'],
    zh: ['一张饺子皮从一摞上滑落', '饺子皮滑下来', '圆面皮滑落', '撒了面粉的饺子皮'],
  },
  events: ['spawn', 'hit.light'],
  timing: 'once', duration,
  extent: 2.24, extentMax: 3.14, center: [0.88, -0.28],
  kind: 'peel', objects: ['stack'],
  params: {
    radius: { default: 1.12, min: 0.84, max: 1.3, about: 'Radius of each hand-rolled round in the pile.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of wrappers left in the stack.' },
    thickness: { default: 0.087, min: 0.062, max: 0.116, about: 'Thickness of each layer relative to the radius.' },
    reach: { default: 1.78, min: 1.32, max: 2.05, about: 'Distance the loose skin travels in wrapper radii.' },
    slideTime: { default: 1, min: 0.68, max: 1.2, about: 'Seconds from the first tug to the last bit of slip.' },
    bend: { default: 0.55, min: 0.22, max: 0.75, about: 'Amount the unsupported leading edge curls over the rim.' },
    depth: { default: 0.425, min: 0.31, max: 0.51, about: 'Foreshortening of the round skins viewed from above.' },
    flour: { default: 15, min: 6, max: 27, about: 'Grains of loose flour dislodged along the sliding edge.' },
  },
  variants: {
    wheat: { about: 'A tall stack of pale wheat wrappers with a generous dusting of flour.', colors: ['#e9bb7c', '#9d643b', '#ffe6b4', '#fff8e0'], params: { count: 10, flour: 24, thickness: 0.082 } },
    spinach: { about: 'A small batch of green dough rounds that slip apart quickly.', colors: ['#95bd56', '#446535', '#c7df82', '#f0f8cd'], params: { count: 4, radius: 0.94, slideTime: 0.72, depth: 0.5 } },
    delicate: { about: 'A thin soft skin curls deeply and clings to the edge a little longer.', params: { thickness: 0.065, bend: 0.74, reach: 1.39, slideTime: 1.18, flour: 7 }, speed: 0.88 },
  },
  build(fx) {
    const { radius, count, thickness, reach, slideTime, bend, depth, flour } = fx.p as Record<
      'radius' | 'count' | 'thickness' | 'reach' | 'slideTime' | 'bend' | 'depth' | 'flour', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const n = Math.round(count);
    const grain = fx.rand.next() * 6.28;
    const travel = reach * (calm ? 0.68 : 1);
    const g = Math.max(-1, Math.min(1, fx.look.gravity));
    const slide = (u: number) => smooth((duration * u - 0.13) / slideTime);
    const scale = (u: number) => r * (1 - smooth((u - 0.75) / 0.19));
    const width = (u: number) => scale(u) / 0.91;
    const lip = thickness * 0.84;

    // Offset the cut rims independently but let the whole pile close towards the same point.
    for (let i = n - 1; i >= 0; --i) {
      const dx = (fx.rand.next() - 0.5) * 0.088;
      const phase = fx.rand.next() * 6.28;
      const dz = Math.sin(phase * 1.7) * 0.032;
      fx.shape(dumplingSkin, {
        name: 'stack', facing: 'floor', size: [width, scale],
        pos: u => [dx * scale(u), -i * thickness * scale(u), dz * scale(u)],
        color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
        p: { depth, phase, lip },
      });
    }

    // The contact line sweeps across the dough. Its far edge remains on the pile while the near edge drapes.
    const curl = (u: number) => {
      const t = slide(u);
      return bend * g * smooth(t * 2.1) * (1 - 0.88 * smooth((t - 0.63) / 0.37)) * (calm ? 0.5 : 1);
    };
    fx.shape(dumplingSkin, {
      name: 'wrapper', facing: 'floor', size: [width, scale], glow: 0,
      color: 'core', color2: 'primary', color3: 'secondary',
      pos: u => {
        const t = slide(u);
        const drop = g * (n * thickness * smooth((t - 0.46) / 0.54)) + curl(u) * 0.5;
        return [r * (travel * t + 0.14 * Math.tanh(fx.look.wind / 12) * t * t), r * (thickness - drop - 0.32 * t), 0];
      },
      p: { depth, phase: grain, lip, loose: 1, bend: curl, hinge: u => 1 - travel * slide(u) },
    });
    fx.sprites({
      name: 'flour', at: 0.13 + slideTime * 0.32, emit: slideTime * 0.38,
      count: flour * fx.intensity, life: [0.26, 0.49], sprite: 'mote',
      from: { shape: 'line', from: [0.12 * r, -depth * r], to: [0.58 * r, -depth * r * 0.92] },
      depthOffset: p => (p.r[0] - 0.5) * 0.64 * r,
      speed: [0.22 * r, 1.08 * r], dir: 0.2, spread: 1.45, gravity: 5.3 * r, drag: 1.5,
      size: [0.022 * r, 0.053 * r], sizeOver: u => 1 - u * u, color: ['core', 'primary', 'secondary'], glow: 0.08,
    });
    fx.sound('sweep', { at: 0.13 + slideTime * 0.22, pitch: 1.24 / Math.sqrt(slideTime), volume: 0.24 });
  },
});
