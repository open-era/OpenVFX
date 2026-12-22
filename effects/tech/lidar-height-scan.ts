import { defineEffect, keys } from '../../core/index.ts';
import { lidarReturns } from '../../shapes/lidar-returns.ts';

export default defineEffect({
  id: 'tech.lidar-height-scan',
  title: 'LiDAR height scan',
  category: 'tech',
  use: 'Center on a survey display when a scan reveals a terrain point cloud coloured by elevation.',
  find: {
    en: ['lidar points colored by height', 'laser mapping', 'terrain point cloud', 'elevation scan', 'topographic survey', 'depth scanner'],
    zh: ['激光雷达点云', '按高度着色', '高程扫描', '地形测绘', '三维点云'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.4, center: [0, 1.92], extent: 3.2, extentMax: 4,
  kind: 'sweep', objects: [],
  params: {
    radius: { default: 3.2, min: 2.5, max: 4, about: 'Half-width of the survey window.' },
    columns: { default: 44, min: 28, max: 56, about: 'Laser samples across each pass.' },
    point: { default: 0.016, min: 0.012, max: 0.021, about: 'Radius of each return relative to the window.' },
    relief: { default: 0.94, min: 0.62, max: 1.07, about: 'Vertical exaggeration of the surveyed peaks.' },
    depth: { default: 0.55, min: 0.36, max: 0.72, about: 'Projected distance from the far edge to the near edge.' },
    sweep: { default: 0.56, min: 0.36, max: 0.71, about: 'Fraction of the display time spent acquiring returns.' },
    band: { default: 0.12, min: 0.06, max: 0.28, about: 'Breadth of the bright band of fresh returns.' },
  },
  variants: {
    alpine: { about: 'Tall peaks with fine violet valleys and gold summits for a mountain survey.',
      colors: ['#41d9fa', '#7953fc', '#ffb544'], params: { relief: 1.07, columns: 56, point: 0.013, depth: 0.46 } },
    quickRange: { about: 'A quick coarse scan for a handheld rangefinder.',
      speed: 1.4, params: { radius: 2.6, columns: 28, point: 0.021, sweep: 0.39, band: 0.24 } },
    wetlands: { about: 'Low, widely separated rows chart shallow terrain in cool water colours.',
      colors: ['#28dfac', '#286adf', '#e6ff81'], params: { depth: 0.72, relief: 0.62, sweep: 0.68 } },
  },
  build(fx) {
    const { radius, columns, point, relief, depth, sweep, band } = fx.p as Record<
      'radius' | 'columns' | 'point' | 'relief' | 'depth' | 'sweep' | 'band', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const lift = 1.92;
    const zSpan = depth * 1.65 * size;
    const phase = fx.rand.angle();
    const calm = fx.reduced === true;
    const front = calm ? 1 : keys([0, -0.96], [sweep, 1.01], [1, 1.01]);
    const end = keys([0, calm ? 0 : 1], [0.14, 1], [0.75, 1], [0.94, 0], [1, 0]);
    const cols = Math.round(columns);
    const slices: readonly [string, number][] = [
      ['farReturns', 0], ['farReturns', 2], ['farReturns', 4],
      ['ridgeReturns', 6], ['ridgeReturns', 8], ['ridgeReturns', 10],
      ['nearReturns', 12], ['nearReturns', 14], ['nearReturns', 16],
    ];
    // Nine upright depth slices spread the 18 terrain scanlines across real 3D z while preserving 2D projection.
    for (const [name, row] of slices) {
      const zOff = ((row + 0.5) / 17 - 0.5) * zSpan;
      fx.shape(lidarReturns, {
        name, facing: 'upright', pos: [0, lift, zOff], size,
        color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.24,
        p: { row, count: 2, columns: cols, point, relief, depth, phase, front, band, end, calm: calm ? 1 : 0 },
        alpha: keys([0, 1], [0.87, 1], [0.96, 0], [1, 0]),
      });
    }
    // A moving pair of gates brackets the active scan column at the far and near z edges.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'cursor', dur: fx.duration * sweep, segments: 2, color: ['primary', 'core', 'primary'],
        path: (s, u) => [
          size * ((calm ? 0 : 1.97 * u - 0.96) + 0.12 * (s - 0.5)),
          lift + size * side * (0.755 + 0.06 * Math.abs(2 * s - 1)),
          -side * zSpan * 0.5,
        ],
        width: keys([0, 0], [0.09, size * point * 2.6], [0.88, size * point * 2.6], [1, 0]),
        taper: () => 1, glow: 0.55,
      });
    }
    // A laser scan line draped over the actual 3D elevation profile from far to near edge.
    const terrainY = (x: number, zn: number) => {
      const ridge = x + 0.19 - 0.13 * Math.sin(5 * zn + phase);
      const spur = x - 0.37 + 0.07 * Math.cos(zn * 6 + phase);
      const summit = Math.exp(-16 * ridge * ridge - 7.5 * (zn - 0.37) * (zn - 0.37));
      const shoulder = 0.68 * Math.exp(-23 * spur * spur - 10 * (zn - 0.56) * (zn - 0.56));
      const elev = Math.max(summit, shoulder) + 0.22 * Math.min(summit, shoulder);
      const h = 0.038 + elev * (0.91 + 0.08 * Math.sin(29 * x + 5 * zn + phase));
      return lift + size * (-0.32 + depth * (0.5 - zn) + h * relief * 0.91);
    };
    fx.ribbon({
      name: 'cursor', dur: fx.duration * sweep, segments: 18, color: ['primary', 'core', 'accent'],
      path: (s, u) => {
        const xn = calm ? 0 : 1.97 * u - 0.96;
        return [xn * size, terrainY(xn, s), (s - 0.5) * zSpan];
      },
      width: keys([0, 0], [0.08, size * point * 2.4], [0.88, size * point * 2.4], [1, 0]),
      taper: () => 1, glow: 0.5,
      alpha: calm ? 0 : keys([0, 0], [0.06, 0.9], [0.86, 0.9], [1, 0]),
    });
    fx.sound('pop', { volume: 0.24, pitch: 1.45 });
    fx.sound('pop', { at: fx.duration * sweep, volume: 0.32, pitch: 1.9 });
  },
});
