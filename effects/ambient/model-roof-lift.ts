import { defineEffect, ease } from '../../core/index.ts';
import { modelShell, modelRooms, modelRoof } from '../../shapes/model-roof-lift.ts';

const unit = (x: number) => Math.min(1, Math.max(0, x));

export default defineEffect({
  id: 'ambient.model-roof-lift',
  title: 'Model roof lifting to reveal rooms',
  category: 'ambient',
  use: 'Place at the centre of a miniature house when a player lifts the roof to inspect its rooms.',
  find: {
    en: ['model lid lifting revealing rooms', 'lift off dollhouse roof', 'miniature house cutaway', 'remove roof to show floor plan', 'architectural model opening'],
    zh: ['模型屋顶抬起露出房间', '揭开微缩房屋盖子', '玩具屋内部展示', '建筑模型户型展示'],
  },
  events: ['chest.open'],
  timing: 'once', duration: 2.4, extent: 2.12, extentMax: 2.64, center: [0, 0.98],
  kind: 'peel', objects: ['facade', 'rooms'],
  params: {
    span: { default: 1.92, min: 1.48, max: 2.29, about: 'Half-width of the model, including the projecting eaves.' },
    wall: { default: 0.23, min: 0.16, max: 0.30, about: 'Height of the windowed facade relative to the plan.' },
    windows: { default: 3, min: 1, max: 5, about: 'Number of windows on each side of the front door.' },
    split: { default: -0.09, min: -0.23, max: 0.08, about: 'Position of the dividing wall between the bedroom and living space.' },
    lift: { default: 2.03, min: 1.72, max: 2.42, about: 'Vertical travel of the roof in model units.' },
    liftTime: { default: 0.88, min: 0.54, max: 1.22, about: 'Seconds from unlatching until the roof clears the rooms.' },
    courses: { default: 5, min: 3, max: 8, about: 'Number of overlapping tile rows on the roof.' },
    grip: { default: 0.16, min: 0.095, max: 0.27, about: 'Half-width of the carrying handle on the ridge.' },
  },
  variants: {
    cottage: { about: 'A little cottage opens quickly beneath three broad courses of tiles.', params: { span: 1.53, windows: 1, courses: 3, lift: 1.74, liftTime: 0.58 }, hue: 76 },
    manor: { about: 'A long manor with tall walls and a heavy roof opens slowly.', params: { span: 2.28, wall: 0.3, windows: 5, liftTime: 1.21, lift: 2.39, grip: 0.25 }, hue: -65 },
    floorPlan: { about: 'A shallow display model raises its finely tiled lid high above a wide bedroom.', params: { wall: 0.16, split: 0.08, courses: 8, lift: 2.42 }, colors: ['#26b8ac', '#243958', '#ffc05c', '#fff6ce'] },
  },
  build(fx) {
    const { span, wall, windows, split, lift, liftTime, courses, grip } = fx.p as Record<
      'span' | 'wall' | 'windows' | 'split' | 'lift' | 'liftTime' | 'courses' | 'grip', number>;
    const dur = fx.duration;
    const calm = fx.reduced;
    const seam = fx.rand.next();
    const rug = 0.13 + 0.09 * fx.rand.next();
    const start = 0.32;
    const progress = (u: number) => ease.smooth(unit((u * dur - start) / liftTime));
    const scale = (u: number) => (0.85 + 0.15 * Math.sqrt(fx.intensity)) *
      ease.outCubic(unit(u / 0.115)) * ease.smooth(unit((0.965 - u) / 0.21));
    const width = (u: number) => span * scale(u);
    const height = (u: number) => 1.57 * scale(u);
    const raised = (u: number) => {
      const rest = unit((u * dur - start - liftTime) / 0.38);
      const travel = calm ? 0.58 + 0.42 * progress(u) : progress(u) + 0.03 * Math.sin(rest * Math.PI * 2) * (1 - rest);
      return lift * travel * scale(u);
    };
    fx.shape(modelShell, {
      name: 'facade', dur, facing: 'upright', size: [width, u => 0.66 * height(u)], pos: u => [0, -0.15 * height(u), 0],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { wall, windows: Math.round(windows) }, glow: 0,
    });
    fx.shape(modelRooms, {
      name: 'rooms', dur, facing: 'upright', size: [width, u => 0.48 * height(u)], pos: u => [0, 0, 0.045 * height(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: { split, rug, daylight: u => calm ? 1 : ease.out(unit(progress(u) * 1.25)) },
    });
    fx.shape(modelRoof, {
      name: 'lid', dur, facing: 'upright', size: [width, u => 0.605 * height(u)], pos: u => [0, raised(u) + 0.03 * height(u), 0.1 * height(u) + 0.09 * raised(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { courses: Math.round(courses), grip, seam },
    });
    fx.sound('hit', { at: start, volume: 0.23, pitch: 1.6 });
    fx.signal('revealed', start + liftTime);
  },
});
