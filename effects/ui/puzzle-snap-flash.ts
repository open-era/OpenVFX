import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Vec3 } from '../../core/index.ts';

// Each side starts just after a rounded corner and includes the next corner.
// The neck turns back on itself before the bulb, so sockets have a real lip.
const STEPS = 5;
const TILE_DEPTH = 0.2;
const tiles = new Map<number, { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number }>();
function contour(tab: number) {
  const points: [number, number][] = [];
  for (let side = 0; side < 4; side++) {
    const h = side === 0 || side === 3 ? tab : -tab;
    let x = -0.86, y = 1;
    function curve(a: number, b: number, c: number, d: number, endX: number, endY: number) {
      for (let i = 0; i < STEPS; i++) {
        const t = i / STEPS, f = 1 - t;
        const u = f ** 3 * x + 3 * f * t * (f * a + t * c) + t ** 3 * endX;
        const v = f ** 3 * y + 3 * f * t * (f * b + t * d) + t ** 3 * endY;
        points.push(side === 0 ? [u, v] : side === 1 ? [v, -u] : side === 2 ? [-u, -v] : [-v, u]);
      }
      x = endX;
      y = endY;
    }
    curve(-0.66, 1, -0.49, 1, -0.31, 1);
    curve(-0.09, 1, -0.23, 1 + h * 0.21, -0.26, 1 + h * 0.36);
    curve(-0.33, 1 + h * 0.7, -0.21, 1 + h, 0, 1 + h);
    curve(0.21, 1 + h, 0.33, 1 + h * 0.7, 0.26, 1 + h * 0.36);
    curve(0.23, 1 + h * 0.21, 0.09, 1, 0.31, 1);
    curve(0.49, 1, 0.66, 1, 0.86, 1);
    curve(0.94, 1, 1, 0.94, 1, 0.86);
  }
  const at = (s: number, radius: number): [number, number] => {
    const p = (s - Math.floor(s)) * points.length;
    const i = Math.floor(p), t = p - i;
    const [x, y] = points[i]!;
    const [a, b] = points[(i + 1) % points.length]!;
    return [(x + t * (a - x)) * radius, (y + t * (b - y)) * radius];
  };
  return { points, at };
}

// One extruded solid per tab depth, shared by every play so the geometry and its silhouette stay cached together.
function tile(tab: number) {
  let solid = tiles.get(tab);
  if (!solid) {
    solid = { kind: 'extrude', outline: contour(tab).points, depth: TILE_DEPTH };
    tiles.set(tab, solid);
  }
  return solid;
}

export default defineEffect({
  id: 'ui.puzzle-snap-flash',
  title: 'Puzzle piece snap flash',
  category: 'ui',
  use: 'Play at the centre of a correctly placed jigsaw piece to flash its outline as it snaps into place.',
  find: {
    en: ['puzzle outline flash on snap', 'jigsaw piece locks in place', 'correct puzzle placement', 'interlocking tile edge highlight'],
    zh: ['拼图吸附时轮廓闪光', '拼图块就位', '拼图拼对提示', '拼块边缘高亮'],
  },
  events: ['ui.confirm'],
  timing: 'once',
  duration: 0.55,
  extent: 1.75,
  extentMax: 2.45,
  kind: 'glow',
  objects: [],
  params: {
    radius: { default: 0.95, min: 0.68, max: 1.22, about: 'Half the width of the square between the tabs.' },
    tab: { default: 0.53, min: 0.38, max: 0.64, about: 'Depth of both sockets and height of both tabs relative to the half width.' },
    width: { default: 0.16, min: 0.1, max: 0.21, about: 'Thickness of the coloured border around the bright seam.' },
    hold: { default: 0.39, min: 0.29, max: 0.5, about: 'Seconds the outline remains after the piece lands.' },
    count: { default: 3, min: 1, max: 6, about: 'Number of sparks released by each corner.' },
    reach: { default: 2.6, min: 1.2, max: 4.2, about: 'Launch speed of the outward corner sparks.' },
  },
  variants: {
    quietFit: { about: 'A fine, short mint seam confirms a routine placement without sparks.', colors: '#51dfad', params: { width: 0.1, hold: 0.31 }, parts: { sparks: { off: true } } },
    lastPiece: { about: 'A thick gold rim and longer corner showers mark the final piece.', colors: ['#ffbf30', '#ef6230', '#fff5a4'], params: { count: 6, reach: 3.9, hold: 0.49, width: 0.2 } },
    tinyTile: { about: 'A small violet snap with shallow tabs fits a compact puzzle grid.', colors: '#ae79ff', params: { radius: 0.69, tab: 0.4, reach: 1.4, count: 2 }, speed: 1.25 },
  },
  build(fx) {
    const { radius, tab, width, hold, count, reach } = fx.p as Record<'radius' | 'tab' | 'width' | 'hold' | 'count' | 'reach', number>;
    const { at } = contour(tab);
    const k = Math.sqrt(fx.intensity);
    const weight = width * radius * k;
    const flat = fx.look.solid > 0;
    const seat = (u: number) => radius * (1 + 0.085 * (1 - ease.outCubic(Math.min(1, u * 5))));
    // The solid tile faces forward in world space; its front face moves with the snap settle so the rim stays on it.
    const front = (u: number) => 0.5 * TILE_DEPTH * seat(u);
    const rim = (dz: number) => (s: number, u: number): Vec3 => {
      const [x, y] = at(s, seat(u));
      return [x, y, front(u) + dz];
    };
    // The tile snaps out at the very end of the hold, closing while the thinning rim lingers a beat.
    const shrink = (u: number) => {
      const t = Math.max(0, Math.min(1, (u - 0.9) / 0.05));
      return (1 - t) ** 1.5;
    };
    fx.mesh({
      name: 'tile', geometry: tile(tab), dur: hold, size: (u) => seat(u) * shrink(u), variation: 0,
      color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.62, emissive: flat ? 0.14 : 0.4,
      alpha: flat ? 1 : 0.62, fallback: 'none',
    });
    const line = rim(0.006);
    fx.ribbon({
      name: 'outline', dur: hold, segments: 140, path: line, taper: () => 1,
      width: keys([0, weight * 0.65], [0.15, weight * 1.2], [0.44, weight], [1, 0]),
      color: ['primary', 'secondary', 'primary', 'secondary', 'primary'], glow: 0.32,
    });
    fx.ribbon({
      name: 'flash', dur: hold, segments: 140, path: rim(0.014), taper: () => 1,
      width: keys([0, weight * 0.24], [0.14, weight * 0.65], [0.42, weight * 0.38], [0.78, 0], [1, 0]),
      color: ['accent', 'core', 'accent', 'core', 'accent'], glow: 0.85,
    });
    for (const offset of [0, 0.5]) {
      fx.ribbon({
        name: 'gleam', at: 0.045, dur: hold * 0.76, segments: 36,
        path: (s, u) => {
          const [x, y] = at(offset + 0.5 * u * (1.4 - 0.4 * u) + 0.13 * s, radius);
          return [x, y, front(u) + 0.022];
        },
        width: u => weight * 0.93 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
        color: ['primary', 'core', 'accent'], glow: 0.9,
      });
    }
    for (let i = 0; i < 4; i++) {
      const dir = (i + 0.5) * Math.PI / 2;
      fx.sprites({
        name: 'sparks', at: 0.045, sprite: 'spark', count: count * fx.intensity, life: [0.17, 0.35],
        from: { shape: 'point', at: [Math.cos(dir) * radius * 1.36, Math.sin(dir) * radius * 1.36] },
        dir, spread: 0.72, speed: [reach * 0.72, reach], drag: 3.4, size: [0.055, 0.085], aspect: [1.7, 3.2],
        sizeOver: u => (1 - u) ** 1.1, color: ['core', 'accent', 'primary'], glow: 0.75,
        depthOffset: p => 0.5 * TILE_DEPTH * radius + (p.r[3] - 0.5) * 0.72 * radius * p.u,
      });
    }
    fx.sound('hit', { volume: 0.32 });
  },
});
