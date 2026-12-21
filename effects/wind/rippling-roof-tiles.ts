import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { roofTileCourse, roofTileRidge } from '../../shapes/roof-ripple-tiles.ts';

type Param = 'span' | 'rows' | 'tiles' | 'roundness' | 'taper' | 'lift' | 'travel' | 'skew' | 'gustWidth' | 'streaks' | 'grit' | 'dust';

/** The whole play in seconds. */
const DURATION = 2.3;
/** Seconds before the gust sets off across the roof. */
const LEAD = 0.08;

/** Full and reduced motion share this builder; `calm` soothes the gust and thins the streaks. */
function ripple(fx: Fx<Param>, calm: boolean): void {
  const { span, rows, tiles, roundness, taper, lift, travel, skew, gustWidth, streaks, grit, dust } = fx.p as Record<Param, number>;
  const D = DURATION;
  const k = Math.sqrt(fx.intensity);
  const radius = span * k;
  const courses = Math.round(rows);
  const count = Math.round(tiles);
  const salt = fx.rand.range(1, 37);
  const cross = Math.max(0.05, travel * D);
  const lead = calm ? 0.3 : LEAD;
  const done = lead + cross;
  const exitStart = Math.min(Math.max(done + 0.08, D - 0.36), D - 0.14);
  const exitLen = Math.max(0.12, D - 0.02 - exitStart);
  // Reduced motion opens and closes the roof gently so no wide patch of light changes at once.
  const open = (u: number) => (calm ? clamp01((u * D) / 0.34) : 1);
  const leave = (u: number) => (calm
    ? 1 - clamp01((u * D - (D - 0.52)) / 0.5)
    : 1 - ease.inOut(clamp01((u * D - exitStart) / exitLen)));
  const size = (u: number) => radius * open(u) * leave(u);
  const front = (u: number) => -0.18 + 1.44 * clamp01((u * D - lead) / cross);
  const clock = (u: number) => (calm ? 0.55 : 1) * u * D;
  const liftNow = lift * (calm ? 0.42 : 1);
  const rattle = calm ? 0.12 : 0.58;
  const calmK = calm ? 1 : 0;

  // Overlapping courses from the eave upward; each later course is laid over the head of the one below.
  const course = { rows: courses, count, roundness, taper, salt, front, span: gustWidth, skew, lift: liftNow, t: clock, rattle, calm: calmK };
  for (let row = 0; row < courses; row++) {
    fx.shape(roofTileCourse, {
      name: 'tiles', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...course, row },
    });
  }
  fx.shape(roofTileRidge, {
    name: 'ridge', space: 'ground', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { count: Math.max(3, Math.round(count * 0.62)), taper, salt, front, span: gustWidth, skew, lift: liftNow, t: clock, rattle, calm: calmK },
  });

  // Wind streaks skimming across the roof along the gust front.
  const flat = fx.look.solid > 0;
  const ribbonAlpha = flat ? 1 : keys([0, 0.96], [0.68, 0.88], [1, 0]);
  const roofHalf = radius * 0.94;
  const nStreams = calm ? 1 : Math.round(streaks);
  for (let i = 0; i < nStreams; i++) {
    const frac = nStreams > 1 ? i / (nStreams - 1) : 0.5;
    const y0 = (frac - 0.5) * radius * 0.72 + fx.rand.range(-0.06, 0.06) * radius;
    const at = lead * 0.6 + frac * cross * 0.14 + fx.rand.range(0, 0.06);
    const dur = Math.min(D - at - 0.16, cross * (0.84 + fx.rand.range(0, 0.12)) + 0.14);
    const amp = radius * fx.rand.range(0.09, 0.14);
    const phase = fx.rand.range(0, TAU);
    const push = radius * (calm ? 0.05 : 0.14);
    const w = radius * fx.rand.range(0.042, 0.072) * (calm ? 0.7 : 1);
    const bend = (frac - 0.5) * 0.12 * radius;
    const palette: readonly Role[] = calm ? ['secondary', 'primary', 'accent'] : i % 2 === 0 ? ['secondary', 'primary', 'core'] : ['primary', 'accent', 'core'];
    fx.ribbon({
      name: 'gust', space: 'ground', at, dur,
      path: (s, u) => {
        const along = -roofHalf * 1.14 + roofHalf * 2.28 * s + push * u;
        const y = y0 + bend * Math.sin(Math.PI * s) + amp * Math.sin(Math.PI * 1.35 * s + phase) * (0.25 + 0.75 * s)
          + radius * 0.035 * Math.sin(s * 9.0 + phase * 2.0);
        return [along, y];
      },
      head: ramp(0, 1, ease.outCubic),
      tail: keys([0, 0], [0.26, 0], [0.93, 1], [1, 1]),
      width: keys([0, 0], [0.16, w], [0.72, w * 0.84], [0.95, 0], [1, 0]),
      taper: s => Math.sin(Math.PI * s) ** 0.65,
      color: palette, alpha: ribbonAlpha, glow: calm ? 0.12 : 0.5, segments: 26,
    });
  }

  // Loose grains and tile flakes lifted off the roof and carried downwind past the eave.
  const drift = calm ? 0.68 : 1;
  fx.field({
    name: 'grit', space: 'ground', sprite: 'shard', count: grit * fx.intensity,
    at: lead, emit: Math.max(0.08, cross * 0.9),
    from3d: { shape: 'box', at: [0, 0, 0], w: radius * 1.62, h: radius * 1.16, d: radius * 0.04 },
    dir: -0.05, spread: 0.55, tilt: 0.34,
    speed: [0.85 * k * drift, 2.3 * k * drift],
    gravity: 2.0 * k, gravityZ: -5.5 * k, drag: 1.5, dragZ: 1.8,
    life: [0.44, 0.94],
    size: [0.026 * k, 0.058 * k], aspect: [1.25, 2.2], spin: [-9, 9],
    sizeOver: keys([0, 0.6], [0.16, 1], [0.62, 0.86], [1, 0]),
    alphaOver: fade(0.08, 0.5),
    color: ['accent', 'primary', 'secondary'], glow: 0.12,
  });

  // Soft dust puffs skimming over the lifted tiles on the crest of the gust.
  fx.sprites({
    name: 'dust', space: 'ground', sprite: 'puff', count: dust * fx.intensity,
    at: lead, emit: Math.max(0.08, cross * 0.85),
    from: { shape: 'box', w: radius * 1.5, h: radius * 1.0 },
    dir: 0.02, spread: 0.5, speed: [0.7 * k * drift, 2.0 * k * drift],
    gravity: 0.55 * k, drag: 1.85,
    life: [0.5, 1.0],
    size: [0.075 * k, 0.16 * k], aspect: [1.6, 2.5], rot: [-0.12, 0.12], spin: [-0.5, 0.5],
    sizeOver: keys([0, 0.2], [0.32, 1], [0.68, 0.86], [1, 0]),
    alphaOver: fade(0.14, 0.52),
    color: ['accent', 'primary', 'secondary'], glow: 0.05,
  });

  fx.sound('whoosh', { at: lead, volume: 0.48, pitch: 0.86 });
  fx.sound('wind', { at: lead + 0.06, volume: 0.32, pitch: 1.04 });
}

export default defineEffect({
  id: 'wind.rippling-roof-tiles',
  title: 'Wind rippling roof tiles',
  category: 'wind',
  use: 'Play over a building roof when a gust of wind crosses it, lifting the toes of the tiles in a travelling wave while loose grit and dust skim off the surface.',
  find: {
    en: ['wind rippling roof tiles', 'gust lifting roof tiles', 'wind wave across tiles', 'roof tiles rattle in the wind', 'breeze rippling a tiled roof', 'wind on shingles'],
    zh: ['风掀起屋顶瓦片', '风吹瓦片起伏', '屋顶瓦片波浪', '大风吹过屋瓦', '瓦片随风暴动'],
  },
  events: ['weather.thunder'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 4.6,
  center: [0.25, 0],
  kind: 'wave',
  objects: ['tiles', 'ridge'],
  elemental: true,
  params: {
    span: { default: 2.55, min: 1.8, max: 3.15, about: 'Half-width of the tiled roof patch in units; the whole roof scales with it.' },
    rows: { default: 5, min: 3, max: 7, about: 'Number of tile courses from the eave to the ridge.' },
    tiles: { default: 8, min: 5, max: 11, about: 'Number of whole tiles across the eave.' },
    roundness: { default: 0.34, min: 0.14, max: 0.54, about: 'Depth of the rounded lower corners of each tile.' },
    taper: { default: 0.22, min: 0.06, max: 0.36, about: 'How much narrower the ridge is than the eave.' },
    lift: { default: 0.85, min: 0.35, max: 1.15, about: 'How high each tile toe lifts off the course below as the gust passes.' },
    travel: { default: 0.52, min: 0.34, max: 0.72, about: 'Share of the play the gust takes to cross the roof.' },
    skew: { default: 0.34, min: 0, max: 1, about: 'Wave direction: 0 across left to right, 1 row by row from the eave to the ridge.' },
    gustWidth: { default: 0.26, min: 0.12, max: 0.38, about: 'Breadth of the gust front in roof-order units.' },
    streaks: { default: 4, min: 1, max: 6, about: 'Number of wind streaks skimming across the roof.' },
    grit: { default: 70, min: 20, max: 150, about: 'Loose grains and tile flakes lifted off the roof.' },
    dust: { default: 12, min: 4, max: 24, about: 'Soft dust puffs skimming over the lifted tiles.' },
  },
  variants: {
    gale: {
      about: 'A fierce squall tears across the roof, flinging many flakes and thick dust over the tiles.',
      colors: ['#7fa8c9', '#33405e', '#d7efff', '#f6fcff'],
      params: { lift: 1.12, grit: 148, dust: 23, streaks: 5, travel: 0.42, gustWidth: 0.36 },
      speed: 1.2,
    },
    breeze: {
      about: 'A light warm wind gently ruffles the tiles with a single streak and a few drifting grains.',
      colors: ['#d8b06a', '#7a5238', '#ffe6ac'],
      params: { lift: 0.4, grit: 28, dust: 5, streaks: 1, travel: 0.71, gustWidth: 0.15 },
      speed: 0.82,
    },
    slate: {
      about: 'A steep slate roof of many small tiles rattles row by row from the eave to the ridge in a climbing gust.',
      colors: ['#6d89a8', '#243350', '#c7d9e6'],
      params: { rows: 7, tiles: 11, roundness: 0.14, taper: 0.1, skew: 0.85, lift: 1.05, travel: 0.58, grit: 110 },
      parts: { dust: { off: true } },
    },
    clatter: {
      about: 'Broad terracotta tiles jump high and shed chunks as the gust clatters across them.',
      colors: ['#e0713f', '#7c2f1e', '#ffbf6e'],
      params: { rows: 4, tiles: 6, roundness: 0.48, taper: 0.28, lift: 1.1, grit: 140, dust: 10, streaks: 2 },
    },
  },
  build(fx) {
    ripple(fx, false);
  },
  reduced(fx) {
    ripple(fx, true);
  },
});
