import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { buildFoldedChartExtrude, foldedChart, routeFountainPen } from '../../shapes/ui-map-route-pen.ts';

type Control = 'size' | 'fold' | 'grid' | 'bend' | 'width' | 'penSize' | 'drawTime' | 'marker';
const duration = 2.6;

function chartBuilder(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { size, fold, grid, bend, width, penSize, drawTime, marker } = fx.p as Record<Control, number>;
    const k = size * Math.sqrt(fx.intensity);
    const curl = fx.rand.range(-0.15, 0.15);
    const arrival = (0.32 + drawTime) / duration;
    const floorLift = (0.75 + fold) * 1.65 * k;
    const page = (u: number) => k * ease.outCubic(clamp01(u / 0.12)) * (1 - ease.inOut(clamp01((u - 0.765) / 0.165)));
    const progress = (u: number) => clamp01((duration * u - 0.32) / drawTime);
    const head = (u: number) => calm ? 1 : 0.4 * progress(u) + 0.6 * ease.inOut(progress(u));
    const ridgeAt = (xLocal: number): number => {
      const panel = (xLocal / 2.35 + 0.93) / 0.62;
      const frac = ((panel * 0.5) % 1 + 1) % 1;
      return Math.abs(2 * frac - 1);
    };
    const route = (s: number, u: number): [number, number, number] => {
      const wave = Math.sin(2 * Math.PI * s) + 0.23 * Math.sin(4 * Math.PI * s);
      const lx = 2.61 * s - 1.5;
      const ly = -0.39 + 0.78 * s + bend * wave + curl * Math.sin(Math.PI * s);
      const lz = 0.135 + fold * 0.55 + fold * 0.45 * (2 * ridgeAt(lx) - 1) + 0.04 * Math.sin(Math.PI * s);
      return [page(u) * lx, floorLift + page(u) * ly, page(u) * lz];
    };
    const pen = (u: number) => page(u) * penSize * ease.outCubic(clamp01((u - 0.06) / 0.062))
      * (1 - ease.inOut(clamp01((u - arrival) / 0.095)));
    const lift = (u: number) => calm ? 0 : page(u) * 0.28 * (1 - clamp01((u - 0.065) / 0.058) + clamp01((u - arrival) / 0.095));

    const mapMesh = buildFoldedChartExtrude(fold);
    fx.mesh({
      name: 'map', geometry: mapMesh, pos: [0, 0, floorLift], size: page,
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.35, emissive: 0.08,
      fallback: 'none',
    });
    fx.shape(foldedChart, {
      name: 'map', pos: u => [0, floorLift, page(u) * 0.088], facing: 'upright',
      size: [u => page(u) * 2.35, u => page(u) * 1.65],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { fold, grid: Math.round(grid) }, glow: 0,
    });
    // Two 3D strokes share the nib's exact head position, bowing over the chart folds with a fine keyline.
    for (const outline of [true, false]) {
      fx.ribbon({
        name: 'route',
        path: (s, u) => {
          const [x, y, z] = route(s, u);
          return [x, y, z + (outline ? 0 : page(u) * 0.014)];
        },
        head, tail: u => ease.inOut(clamp01((u - 0.82) / 0.10)),
        segments: 54, color: outline ? 'ink' : 'core', glow: 0,
        width: u => page(u) * width * (outline ? 1.5 : 1) * (calm ? ease.outCubic(progress(u)) : 1),
        taper: s => 0.97 + 0.09 * Math.sin(13 * s + curl) - 0.06 * Math.cos(25 * s),
      });
    }
    for (const s of [0, 1]) {
      const start = s === 0 ? 0.055 : arrival - 0.014;
      const stamp = (u: number) => page(u) * marker * ease.outCubic(clamp01((u - start) / 0.061));
      fx.shape(disc, {
        name: 'waypoints', facing: 'upright',
        pos: u => { const [x, y, z] = route(s, u); return [x, y, z + page(u) * 0.024]; },
        size: stamp, color: 'secondary', color2: 'secondary',
        p: { hole: -0.1, radius: 0.89, bloom: 0 }, glow: 0,
      });
      fx.shape(ring, {
        name: 'waypoints', facing: 'upright',
        pos: u => { const [x, y, z] = route(s, u); return [x, y, z + page(u) * 0.032]; },
        size: stamp, color: 'core', color2: 'core',
        p: { radius: 0.54, width: 0.24, bloom: 0 }, glow: 0,
      });
    }
    fx.shape(routeFountainPen, {
      name: 'pen', facing: 'upright', size: pen, pos: u => {
        const [x, y, z] = route(head(u), u);
        return [x + pen(u) * 0.78, y + pen(u) * 0.78 + lift(u), z + page(u) * 0.065 + lift(u) * 0.45];
      },
      color: 'core', color2: 'secondary', color3: 'accent', p: { gleam: u => calm ? 1.1 : 2.4 - 2.2 * head(u) }, glow: 0,
    });
    fx.sound('sweep', { at: 0.32, volume: 0.26, pitch: 0.87 });
    fx.sound('pop', { at: 0.32 + drawTime, volume: 0.32, pitch: 1.24 });
    fx.signal('arrived', 0.32 + drawTime);
  };
}

export default defineEffect({
  id: 'ui.map-route-pen', title: 'Pen drawing a line on a map', category: 'ui',
  use: 'Play at the centre of a travel panel to draw a winding route between two stops on a folded map.',
  find: {
    en: ['pen drawing line on map', 'fountain pen plotting a course', 'hand drawn travel route', 'ink trail across a folded map', 'mark a destination', 'treasure map path'],
    zh: ['钢笔在地图上画线', '手绘旅行路线', '地图路线绘制', '规划航线', '藏宝图路径', '标记目的地'],
  },
  events: ['ui.confirm', 'ui.select'], kind: 'trace', objects: ['map', 'pen'],
  timing: 'once', duration, center: [0, 1.44], extent: 2.45, extentMax: 3.35,
  params: {
    size: { default: 1, min: 0.7, max: 1.25, about: 'Scale of the unfolded map and its annotations.' },
    fold: { default: 0.12, min: 0.03, max: 0.19, about: 'Depth of the accordion folds at the edges of the chart.' },
    grid: { default: 7, min: 4, max: 12, about: 'Number of longitude divisions on the chart.' },
    bend: { default: 0.47, min: 0.16, max: 0.68, about: 'How far the ink line winds away from a direct crossing.' },
    width: { default: 0.093, min: 0.056, max: 0.158, about: 'Width of the ink left by the moving nib.' },
    penSize: { default: 0.72, min: 0.52, max: 0.91, about: 'Length and thickness of the fountain pen.' },
    drawTime: { default: 1.28, min: 0.75, max: 1.52, about: 'Seconds between touching down and marking the destination.' },
    marker: { default: 0.19, min: 0.14, max: 0.27, about: 'Radius of the two circular waypoint stamps.' },
  },
  variants: {
    treasure: { about: 'A heavy vermilion trail snakes across an old parchment treasure map.', colors: ['#fff1bc', '#b27039', '#58332c', '#dc3721'], params: { bend: 0.65, width: 0.13, grid: 4, fold: 0.17 } },
    seaChart: { about: 'A fine, nearly straight crossing on a blue navigator’s chart.', colors: ['#e6ffff', '#449abc', '#112859', '#f78b39'], params: { grid: 12, fold: 0.04, width: 0.068, bend: 0.19, drawTime: 1.48 } },
    quickTrip: { about: 'A pocket map with bold stops for a quick travel confirmation.', speed: 1.32, params: { size: 0.75, marker: 0.265, penSize: 0.87, drawTime: 0.81, grid: 5 } },
    glowingCities: {
      about: 'A dark night chart lights up as glowing golden city markers link across its deep blue folds.',
      colors: { primary: '#0a1533', secondary: '#143468', accent: '#3a7cb5', core: '#ffe08a', ink: '#040c1c' },
      params: { fold: 0.19, grid: 9, bend: 0.3, marker: 0.27, width: 0.158, drawTime: 1.4 },
      parts: {
        pen: { off: true },
        route: { colors: { core: '#8ff7ff' } },
        waypoints: { size: 1.3, colors: { secondary: '#ffc24b', core: '#fffbe6' } },
      },
    },
  },
  build: chartBuilder(false), reduced: chartBuilder(true),
});
