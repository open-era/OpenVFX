import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { weatherSymbol } from '../../shapes/weather-symbols.ts';

type Param =
  | 'symbols' | 'size' | 'spread' | 'gather' | 'lineWidth' | 'stars' | 'drift' | 'dust' | 'nodeSize';

/** Seconds the whole omen plays; every layer is gone a little before the end. */
const DURATION = 3;
/** When the last layer closes, leaving an empty frame before the effect ends. */
const END = DURATION - 0.14;
/** Seconds the finished constellation takes to shrink away. */
const OUT_DUR = 0.38;
/** The symbol shape lays its drawing out in the middle 1/Q of its quad, leaving room for the glow. */
const Q = 1.34;

interface Layout {
  /** Socket centre of each symbol, in units at spread 1: 0 sun, 1 rain cloud, 2 snowflake, 3 lightning, 4 wind. */
  readonly pts: readonly Vec2[];
  /** The order the sockets are linked around the figure. */
  readonly ring: readonly number[];
  /** Radius of the socket ring, for the stardust burst. */
  readonly r: number;
}

const LAYOUTS: Readonly<Record<number, Layout>> = {
  3: { pts: [[0, 1.10], [-0.953, -0.55], [0.953, -0.55]], ring: [0, 1, 2], r: 1.10 },
  4: { pts: [[0, 1.22], [-1.22, 0], [1.22, 0], [0, -1.22]], ring: [0, 1, 3, 2], r: 1.22 },
  5: {
    pts: [[0, 1.22], [-1.160, 0.377], [0.718, -0.988], [-0.718, -0.988], [1.160, 0.377]],
    ring: [0, 1, 3, 2, 4],
    r: 1.22,
  },
};

/**
 * The whole constellation. `calm` is the reduced-motion version: the symbols are already gathered in their sockets,
 * with no drifting or turning, and the links close and the flash wakes just as clearly.
 */
function scene(fx: Fx<Param>, calm: boolean): void {
  const { symbols, size, spread, gather, lineWidth, stars, drift, dust, nodeSize } = fx.p as Record<Param, number>;
  const count = Math.max(3, Math.min(5, Math.round(symbols)));
  const layout = LAYOUTS[count] as Layout;
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const S = size * k;
  const sp = spread * k;
  const motion = calm ? 0 : 1;
  const solid = fx.look.solid;
  const pixel = fx.look.theme.pixel;
  const seedPhase = fx.rand.angle();

  // Socket centres of the joined constellation.
  const socket = layout.pts.map(([x, y]) => [x * sp, y * sp] as const);
  // Where each symbol floats before it is drawn in: spread around the same ring of sky, kept apart from each other.
  const scatter = layout.pts.map((_, i) => {
    const a = seedPhase + (i * Math.PI * 2) / count + fx.rand.range(-0.5, 0.5);
    const r = sp * (0.68 + 0.34 * fx.rand.next());
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  });
  const phases = layout.pts.map(() => fx.rand.angle());
  // Each symbol settles at its own moment, the last one at `gather`.
  const arrivals = layout.pts.map((_, i) => gather * (0.55 + 0.45 * (i / Math.max(1, count - 1))) + fx.rand.range(0, 0.03));

  const drawDur = calm ? 0.45 : 0.36;
  const linkStep = 0.1;
  const linkAt = (j: number): number => gather * 0.9 + j * linkStep;
  const linkCount = layout.ring.length;
  const lastLinkEnd = linkAt(linkCount - 1) + drawDur;
  const outAt = Math.min(END - OUT_DUR, Math.max(lastLinkEnd + 0.28, DURATION - 0.72));
  const joinAt = lastLinkEnd - 0.04;

  // Background stars: a wide frame of faint motes twinkling while the chart forms.
  fx.field({
    name: 'sky',
    sprite: 'mote',
    count: Math.round(stars * n),
    emit: 0.65,
    life: [1.0, 2.0],
    from: { shape: 'box', w: 4.2 * sp, h: 4.2 * sp, at: [0, 0] },
    speed: [0, 0.05 * k],
    size: [0.028 * k, 0.07 * k],
    sizeOver: keys([0, 0.15], [0.18, 1], [0.75, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.16, 1], [0.72, 0.85], [1, 0]),
    color: ['secondary', 'primary', 'accent', 'core'],
    glow: 0.55,
  });

  // Constellation links: drawn star to star around the ring as the symbols arrive at their sockets.
  const linkWeight = k * (0.05 * lineWidth + 0.016 * solid + 0.005 * pixel);
  for (let j = 0; j < linkCount; j++) {
    const a = layout.ring[j] as number;
    const b = layout.ring[(j + 1) % linkCount] as number;
    const [ax, ay] = socket[a] as readonly [number, number];
    const [bx, by] = socket[b] as readonly [number, number];
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy);
    const reach = dist * 0.33;
    const trim = Math.min(S * 0.74, reach);
    const ux = dx / Math.max(dist, 1e-4);
    const uy = dy / Math.max(dist, 1e-4);
    const x0 = ax + ux * trim;
    const y0 = ay + uy * trim;
    const x1 = bx - ux * trim;
    const y1 = by - uy * trim;
    const at = linkAt(j);
    const dur = END - at;
    const drawFrac = Math.min(1, drawDur / dur);
    fx.ribbon({
      name: 'links',
      at,
      dur,
      segments: 6,
      path: (s) => [lerp(x0, x1, s), lerp(y0, y1, s)],
      head: (u) => ease.out(clamp01(u / drawFrac)),
      tail: () => 0,
      width: (t) => {
        const time = at + t * dur;
        const grow = ease.outCubic(clamp01((time - at) / 0.08));
        const away = 1 - ease.smooth(clamp01((time - outAt) / OUT_DUR));
        return linkWeight * grow * away;
      },
      taper: () => 1,
      color: ['secondary', 'primary', 'accent'],
      glow: 0.42,
    });
  }

  // The weather symbols themselves, each a little constellation drifting in and settling onto its socket.
  const symWeight = 0.062 * lineWidth + 0.02 * solid + 0.008 * pixel;
  const nodeRad = 0.084 * nodeSize + 0.014 * solid + 0.004 * pixel;
  for (let i = 0; i < count; i++) {
    const [x, y] = socket[i] as readonly [number, number];
    const [sx, sy] = scatter[i] as readonly [number, number];
    const arrive = arrivals[i] as number;
    const phase = phases[i] as number;
    const at = i * 0.03;
    const dur = END - at;
    const glide = (t: number): number => (motion === 0 ? 1 : ease.inOut(clamp01((t - 0.06) / Math.max(0.3, arrive - 0.06))));
    fx.shape(weatherSymbol, {
      name: 'symbols',
      at,
      dur,
      pos: (u) => {
        const t = at + u * dur;
        const g = glide(t);
        const bob = (1 - g) * motion * drift * k * 0.14;
        const wx = bob * Math.sin(t * 4.6 + phase);
        const wy = bob * Math.cos(t * 3.7 + phase * 1.6);
        return [sx + (x - sx) * g + wx, sy + (y - sy) * g + wy];
      },
      rot: (u) => {
        const t = at + u * dur;
        const g = glide(t);
        return motion * (1 - g) * (0.22 * Math.sin(t * 2.4 + phase) + 0.14 * Math.sin(t * 3.9 + phase * 2.1));
      },
      size: (u) => {
        const t = at + u * dur;
        const grow = ease.outCubic(clamp01((t - at) / 0.16));
        const settle = 1 + 0.12 * Math.sin(Math.PI * clamp01((t - arrive) / 0.28));
        const vanish = ease.smooth(clamp01((t - outAt) / OUT_DUR));
        return S * Q * grow * settle * (1 - vanish);
      },
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0.36,
      p: {
        symbol: i,
        weight: symWeight,
        node: nodeRad,
        pulse: (u) => 0.5 + 0.5 * Math.sin((at + u * dur) * 7.5 + seedPhase + i * 1.7),
      },
    });
  }

  // A ring of stardust bursts out along the constellation as the last link closes.
  fx.sprites({
    name: 'stardust',
    at: joinAt,
    sprite: 'mote',
    count: Math.round(dust * n),
    emit: 0.05,
    from: { shape: 'ring', r: layout.r * sp },
    life: [0.32, 0.62],
    speed: [0.7 * k, 2.0 * k],
    drag: 2.2,
    size: [0.045 * k, 0.1 * k],
    sizeOver: keys([0, 0.2], [0.2, 1], [1, 0]),
    alphaOver: keys([0, 0], [0.15, 1], [0.65, 0.85], [1, 0]),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 0.8,
  });

  // The join: a brief four-pointed star glint wakes in the middle of the finished chart.
  fx.shape(burst, {
    name: 'flash',
    at: joinAt,
    dur: 0.5,
    pos: [0, 0],
    size: (u) => S * 1.25 * (0.35 + 1.0 * ease.outCubic(clamp01(u / 0.18))) * (1 - ease.in(clamp01((u - 0.22) / 0.78))),
    rot: (u) => 0.5 * u,
    color: 'accent',
    color2: 'core',
    glow: 0.7,
    p: { radius: 0.8, spikes: 4, sharp: 1.7, inner: 0.14, jitter: 0.12 },
  });

  fx.sound('wind', { volume: 0.4 });
  fx.sound('chime', { at: gather, volume: 0.5 });
  fx.sound('sparkle', { at: joinAt, volume: 0.7 });
}

export default defineEffect({
  id: 'weather.symbol-constellation',
  title: 'Weather constellation',
  category: 'weather',
  use: 'Weather omens: scattered sun, rain, snow, lightning and wind constellations drift together and link into one sky chart. Play it above a weather shrine, at the end of a forecast spell, or wherever a storm omen gathers.',
  find: {
    en: ['weather symbols join into constellation', 'weather constellation', 'weather symbols', 'sun rain cloud constellation', 'weather glyphs', 'sky chart symbols', 'forecast omen', 'constellation of weather icons'],
    zh: ['天气符号连成星座', '天气星座', '太阳雨云星星', '天气图标星座', '星图天象', '气象符纹'],
  },
  events: ['spell.cast', 'levelup', 'achievement'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 2.95,
  kind: 'glyph',
  objects: [],
  params: {
    symbols: { default: 4, min: 3, max: 5, about: 'How many weather symbols are in the sky: 3 is sun, rain cloud and snowflake in a triangle, 4 adds the lightning bolt and 5 the wind curls. Rounded to a whole number.' },
    size: { default: 0.5, min: 0.34, max: 0.68, about: 'Half-size of each weather symbol.' },
    spread: { default: 1, min: 0.8, max: 1.25, about: 'How far apart the joined constellation sockets sit, with the star field around them.' },
    gather: { default: 0.95, min: 0.65, max: 1.35, about: 'Seconds until the last symbol settles in its socket and the links start closing.' },
    lineWidth: { default: 1, min: 0.55, max: 1.75, about: 'Thickness of the symbol lines and the constellation links.' },
    stars: { default: 60, min: 0, max: 120, about: 'Faint background stars twinkling behind the symbols; 0 for none. Rounded to a whole number.' },
    drift: { default: 1, min: 0.2, max: 1.8, about: 'How widely the scattered symbols bob and sway before they glide into their sockets.' },
    dust: { default: 18, min: 0, max: 40, about: 'Stardust motes thrown out along the chart when the last link closes; 0 for none. Rounded to a whole number.' },
    nodeSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the star dots at each symbol node.' },
  },
  variants: {
    frost: {
      about: 'A cold pale-blue sky: large, widely spaced symbols gathered slowly among faint stars.',
      colors: ['#a9e2ff', '#3d6dd9', '#ffffff'],
      params: { size: 0.56, spread: 1.15, gather: 1.15, drift: 0.6 },
      speed: 0.88,
    },
    storm: {
      about: 'A fast, heavy violet sky chart with all five symbols, bold links and a wide stardust burst.',
      colors: ['#c77dff', '#5b2be0', '#ffe066'],
      params: { symbols: 5, gather: 0.72, lineWidth: 1.55, dust: 34, nodeSize: 1.25 },
      speed: 1.15,
    },
    golden: {
      about: 'A warm amber omen: sun, rain cloud and snowflake linked in a compact glowing triangle.',
      colors: ['#ffb347', '#e2553d', '#fff3b0'],
      params: { symbols: 3, size: 0.54, spread: 0.88, lineWidth: 1.25, dust: 24 },
    },
    mini: {
      about: 'A tiny quiet corner chart for small icons or map markers.',
      params: { size: 0.34, spread: 0.85, symbols: 3, stars: 20, dust: 8, lineWidth: 0.8, nodeSize: 0.8 },
      volume: 0.5,
    },
  },
  build(fx) {
    scene(fx, false);
  },
  reduced(fx) {
    scene(fx, true);
  },
});
