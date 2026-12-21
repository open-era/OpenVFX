import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { paleRoad } from '../../shapes/pale-road.ts';

type Param = 'length' | 'width' | 'lineWidth' | 'sweepTime' | 'lanes' | 'motes' | 'spread' | 'rise' | 'bloom' | 'sparks';

// The road quad leaves a 0.2 uv margin past each end of the lane and 0.38 uv past each edge, so the shape never reaches
// the border of its own quad.
const SPAN = 0.62;
const ROAD_X = 0.8;
const DISSOLVE_FROM = 0.64;
const DISSOLVE_TO = 0.94;

function openRoad(fx: Fx<Param>, calm: boolean) {
  const { length, width, lineWidth, sweepTime, lanes, motes, spread, rise, bloom, sparks } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const uHead = calm ? Math.min(0.1, sweepTime * 0.45) : sweepTime;
  const openDur = calm ? 0.32 : 0.12;
  const phase = fx.rand.next();
  const bow = fx.rand.range(-0.06, 0.06);
  const lw = lineWidth * k;
  const ew = lw * 0.62;
  const halfL = length / 2;
  const cx = halfL;
  const headAt = (u: number) => clamp01(u / uHead);
  const passed = (s: number, u: number) => clamp01((u - s * uHead) / openDur);
  const opened = (s: number, u: number) => {
    const a = passed(s, u);
    return Math.sqrt(Math.max(0, 1 - (1 - a) * (1 - a)));
  };
  const lineFade = (u: number) => 1 - ease.smooth(clamp01((u - 0.36) / 0.22));
  const edgeFade = (u: number) => 1 - ease.smooth(clamp01((u - 0.64) / 0.26));
  const dissolve = (u: number) => ease.smooth(clamp01((u - DISSOLVE_FROM) / (DISSOLVE_TO - DISSOLVE_FROM)));
  const endAlpha = (u: number) => 1 - ease.smooth(clamp01((u - 0.94) / 0.03));

  // The road itself: a pale strip lying on the ground that widens behind the passing line, then breaks apart.
  fx.shape(paleRoad, {
    name: 'road',
    space: 'ground',
    pos: [cx, 0, 0.015],
    size: [halfL / ROAD_X, width / SPAN],
    color: 'primary',
    color2: 'secondary',
    color3: 'core',
    glow: 0.35,
    alpha: endAlpha,
    p: {
      clock: u => u,
      head: uHead,
      openDur,
      span: SPAN,
      lanes: Math.round(lanes),
      phase,
      dissolve,
      glow: bloom,
      edgeW: Math.min(0.22, lw * SPAN / width),
    },
  });
  fx.light({
    name: 'road',
    space: 'ground',
    color: 'core',
    radius: width * 1.6 * k,
    pos: [cx, 0],
    intensity: u =>
      fx.intensity * 1.8 * ease.smooth(clamp01(u / 0.12)) * (1 - ease.smooth(clamp01((u - 0.64) / 0.28))),
  });

  // The pale light line that races along the lane on the ground from the near end to the far end.
  const linePath = (s: number): readonly [number, number, number] => [s * length, bow * Math.sin(Math.PI * s), 0.035];
  fx.ribbon({
    name: 'line',
    space: 'ground',
    path: (s) => linePath(s),
    head: headAt,
    tail: 0,
    width: u => lw * 3.2 * lineFade(u),
    taper: s => 0.55 + 0.45 * Math.sin(Math.PI * s),
    color: ['secondary', 'primary', 'core'],
    glow: 0.9,
    alpha: endAlpha,
    segments: 40,
  });
  fx.ribbon({
    name: 'line',
    space: 'ground',
    path: (s) => linePath(s),
    head: headAt,
    tail: 0,
    width: u => lw * lineFade(u),
    taper: s => 0.6 + 0.4 * Math.sin(Math.PI * s),
    color: 'core',
    glow: 0.3,
    alpha: endAlpha,
    segments: 40,
  });

  // Two bright rims on the ground that split apart behind the travelling line as the road opens.
  for (const side of [-1, 1]) {
    const rim = (s: number, u: number): readonly [number, number, number] => [
      s * length,
      side * width * opened(s, u) * 0.93 + bow * Math.sin(Math.PI * s),
      0.045,
    ];
    fx.ribbon({
      name: 'edges',
      space: 'ground',
      path: rim,
      head: headAt,
      tail: 0,
      width: u => ew * 3.0 * edgeFade(u),
      taper: s => 0.75 + 0.25 * Math.sin(Math.PI * s),
      color: 'primary',
      glow: 0.85,
      alpha: endAlpha,
      segments: 44,
    });
    fx.ribbon({
      name: 'edges',
      space: 'ground',
      path: rim,
      head: headAt,
      tail: 0,
      width: u => ew * edgeFade(u),
      taper: s => 0.75 + 0.25 * Math.sin(Math.PI * s),
      color: 'core',
      glow: 0.25,
      alpha: endAlpha,
      segments: 44,
    });
  }

  // Pale motes lift off the opened edges as the line passes.
  const perSide = Math.max(1, Math.round(motes * 0.5 * fx.intensity * (calm ? 0.5 : 1)));
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'motes',
      space: 'ground',
      sprite: 'mote',
      count: perSide,
      emit: Math.max(0.05, uHead * fx.duration),
      at: 0.03,
      life: [0.45, 0.9],
      from: { shape: 'line', from: [0.25, side * width * 0.9], to: [length * 0.94, side * width * 0.9] },
      dir: (side * Math.PI) / 2,
      spread: 0.7,
      speed: [0.12, spread],
      gravity: -rise,
      drag: 1.2,
      size: [0.03, 0.062],
      sizeOver: u => 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, u)),
      depthOffset: p => 0.06 + (0.28 + 0.55 * rise * p.r[3]) * p.u,
      color: ['core', 'primary', 'secondary'],
      alphaOver: fade(0.12, 0.55),
      glow: 0.7,
    });
  }

  // A quick spray of pale sparks flies ahead along the ground as the line launches.
  fx.sprites({
    name: 'sparks',
    space: 'ground',
    sprite: 'spark',
    count: Math.max(1, Math.round(sparks * fx.intensity * (calm ? 0.5 : 1))),
    emit: 0.03,
    life: [0.22, 0.48],
    from: { shape: 'disc', r: 0.12 },
    dir: 0,
    spread: 1.1,
    speed: [1.6, 4.4],
    drag: 3.2,
    size: [0.035, 0.07],
    aspect: [2.2, 4.2],
    rot: 'velocity',
    depthOffset: p => 0.08 + p.r[3] * 0.55 * Math.sin(Math.min(1, p.u) * Math.PI * 0.85),
    color: ['core', 'primary', 'secondary'],
    alphaOver: fade(0.05, 0.6),
    glow: 0.9,
  });

  if (!calm) {
    fx.feel({ shake: 0.06, zoom: 0.015 });
  }
  fx.sound('sweep', { volume: 0.34, pitch: 1.15 });
  fx.sound('shimmer', { at: 0.05, pitch: 1.08, volume: 0.3 });
}

export default defineEffect({
  id: 'light.pale-road-opening',
  title: 'Pale light line opening a road',
  category: 'light',
  use: 'Place at the near end of a lane pointing along +x when an ability splits a pale line down the ground and opens a luminous road toward the target.',
  find: {
    en: ['pale light line opening road', 'pale light line opens a road', 'light line parts the road', 'glowing seam opening a lane', 'luminous line reveals a path'],
    zh: ['浅色光线开辟道路', '光线划开道路', '光之线打开道路', '发光线条开辟路面', '淡色光路'],
  },
  events: ['spell.cast', 'teleport.in'],
  timing: 'once',
  duration: 1.7,
  extent: 2.4,
  extentMax: 3.5,
  center: [2.1, 0],
  kind: 'trace',
  objects: ['road'],
  elemental: true,
  params: {
    length: { default: 4.2, min: 2.8, max: 5.2, about: 'Length of the road the line opens, in units along +x.' },
    width: { default: 1.05, min: 0.7, max: 1.4, about: 'Half-width of the opened road.' },
    lineWidth: { default: 0.12, min: 0.06, max: 0.2, about: 'Thickness of the pale line and of the road rims.' },
    sweepTime: { default: 0.34, min: 0.18, max: 0.46, about: 'Fraction of the play the line takes to reach the far end.' },
    lanes: { default: 7, min: 3, max: 12, about: 'Number of broken centre-line dashes along the road.' },
    motes: { default: 26, min: 8, max: 48, about: 'Pale motes lifting off the opening edges.' },
    spread: { default: 0.5, min: 0.15, max: 0.8, about: 'How far the motes drift out from the edges, in units per second.' },
    rise: { default: 0.8, min: 0.15, max: 1.4, about: 'Buoyant upward drift of the motes, in units per second squared.' },
    bloom: { default: 0.9, min: 0.3, max: 1.4, about: 'Breadth and strength of the soft glow around the road edges.' },
    sparks: { default: 14, min: 4, max: 28, about: 'Pale sparks that fly ahead when the line launches.' },
  },
  variants: {
    moonlit: {
      about: 'A long cool blue-white lane opens slowly under a pale moonlight thread.',
      colors: ['#9dc3ff', '#3f5fa8', '#f4fbff'],
      speed: 0.78,
      params: { length: 4.8, width: 1.25, bloom: 1.15, lanes: 6, sweepTime: 0.4, motes: 32 },
    },
    emberPath: {
      about: 'A warm golden lane snaps open quickly with bright amber sparks.',
      colors: ['#ffd07a', '#b9642a', '#fff7dc'],
      speed: 1.25,
      params: { width: 0.9, sweepTime: 0.24, lanes: 9, sparks: 22, rise: 1.1 },
    },
    quick: {
      about: 'A small narrow road opens in a blink for a fast dash or short corridor.',
      scale: 0.75,
      speed: 1.55,
      glow: 0.4,
      params: { length: 3.2, width: 0.8, sweepTime: 0.2, motes: 12, sparks: 8, lanes: 4 },
    },
    grand: {
      about: 'A broad, bright highway opens with a wide halo and many motes.',
      scale: 1.15,
      params: { length: 5, width: 1.4, bloom: 1.4, lanes: 11, motes: 44, sparks: 26, sweepTime: 0.4 },
    },
  },
  build(fx) { openRoad(fx, false); },
  reduced(fx) { openRoad(fx, true); },
});
