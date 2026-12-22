import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { floatingPigment, pigmentThread } from '../../shapes/paint-pour-ring.ts';

type Param = 'radius' | 'depth' | 'width' | 'curl' | 'flow' | 'pourTime' | 'count';

function pour(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const reach = k * p.radius * (calm ? 0.84 : 1);
  const phase = fx.rand.angle();
  const hit = 0.16;
  const life = fx.duration - hit - 0.12;
  const bath = { space: 'ground' as const, size: [reach, reach*p.depth] as const, glow: 0 };
  const flat = fx.look.solid > 0;
  // Narrow crests run out ahead of the slower paint; the last crosses the clearing centre.
  const n = calm ? 1 : Math.round(p.count);
  for (let i = 0; i < n; i++) {
    const at = hit + i * p.pourTime / n;
    fx.shape(floatingPigment, {
      ...bath, name: 'ripples', at, dur: 1.18,
      color: 'secondary', color2: 'core', alpha: flat ? 1 : keys([0, 0.8], [0.5, 0.86], [0.96, 0]),
      p: {
        wave: 1, phase: phase + i, drift: (u) => u * 1.4,
        reach: (u) => calm ? 0.56 + 0.33*u : 0.08 + 0.85*ease.out(u),
        width: (u) => (0.023 + 0.06*p.flow) * (1 - 0.58*u),
        loss: keys([0, 0], [0.46, 0.08], [0.78, 0.68], [0.95, 1.6]),
      },
    });
  }
  const front = (u: number) => calm ? 0.54 + 0.21*ease.out(u) : 0.065 + 0.715*ease.outCubic(clamp01(u*1.13));
  fx.shape(floatingPigment, {
    ...bath, name: 'paint', at: hit, dur: life,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: flat ? 1 : keys([0, 0.9], [0.08, 1], [0.64, 1], [0.98, 0]),
    p: {
      phase, reach: front, curl: p.curl,
      drift: (u) => (calm ? 0.15 : 1.1) * ease.out(u),
      width: (u) => front(u) * (p.width + (1.06 - p.width) * (1 - ease.out(clamp01(u*life/p.pourTime)))),
      loss: keys([0, 0], [0.52, 0], [0.72, 0.27], [0.9, 0.94], [0.99, 1.65]),
    },
  });
  const time = hit + p.pourTime;
  const foot = (u: number) => k * (0.18 + p.flow) * keys([0, 0.4], [0.19, 1.1], [0.66, 0.9], [0.85, 1.3], [1, 1.55])(u);
  fx.shape(disc, {
    name: 'pool', space: 'ground', at: hit, dur: p.pourTime + 0.18,
    size: [foot, (u) => foot(u)*p.depth], color: 'secondary', color2: 'accent', glow: 0,
    p: { radius: 0.88, hole: keys([0, -0.1], [p.pourTime/(p.pourTime + 0.18), -0.1], [0.99, 0.98]), bloom: 0 },
  });
  const height = k * (calm ? 0.88 : 1.56);
  fx.shape(pigmentThread, {
    name: 'stream', dur: time, pos: [0, height/2], size: [height*0.35, height*0.76],
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    alpha: keys([0, 0], [0.08, 1], [0.88, 1], [1, 0]),
    p: {
      width: p.flow, phase: (u) => phase + u * (calm ? 0.6 : 9),
      tip: (u) => calm ? 0 : 1 - clamp01(u*time/hit)**2,
      end: (u) => 1 - clamp01((u - 0.65)/0.35)**2,
    },
  });
  fx.sound('pop', { at: hit, pitch: 0.72, volume: 0.38 });
  fx.sound('pop', { at: time - 0.04, pitch: 1.21, volume: 0.19 });
}

export default defineEffect({
  id: 'water.paint-pour-ring',
  title: 'Paint poured in a ring on water',
  category: 'water',
  use: 'Place at the point where liquid paint meets still water and spreads into a floating marbled ring.',
  find: {
    en: ['pouring paint ring on water', 'paint spreading on water', 'marbled pigment ring', 'floating ink bloom', 'fluid paint pour'],
    zh: ['水面倒颜料形成圆环', '水拓画', '颜料在水面扩散', '漂浮的彩色墨环'],
  },
  events: ['water.splash'], kind: 'liquid', objects: [], elemental: true,
  timing: 'once', duration: 2.6, extent: 2.35, extentMax: 3.2,
  params: {
    radius: { default: 2.35, min: 1.68, max: 3.2, about: 'Outer reach of the water disturbed by the pour.' },
    depth: { default: 0.63, min: 0.43, max: 1, about: 'Depth of the water plane relative to its width.' },
    width: { default: 0.46, min: 0.25, max: 0.65, about: 'Fraction of the paint radius occupied by the floating band.' },
    curl: { default: 0.71, min: 0.12, max: 1, about: 'How deeply the colours fold and curl into each other.' },
    flow: { default: 0.155, min: 0.08, max: 0.23, about: 'Thickness of the pouring thread and the resulting wave crests.' },
    pourTime: { default: 0.85, min: 0.51, max: 1.28, about: 'Seconds of pouring before the stream pinches off and the middle clears.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of ripples sent across the surface.' },
  },
  variants: {
    sumi: {
      about: 'A fine dark ink thread leaves a nearly circular hairline band on a pale bath.',
      colors: ['#344962', '#171732', '#829da7'], params: { width: 0.25, depth: 0.95, curl: 0.16, flow: 0.08, count: 1 },
    },
    acrylic: {
      about: 'Thick red, violet and golden acrylics fold into a wide slow bloom.',
      colors: ['#f83d62', '#56239f', '#ffbd3c'], speed: 0.78, params: { width: 0.62, curl: 1, flow: 0.22, pourTime: 1.25 },
    },
    oilSlick: {
      about: 'A low iridescent slick fans out quickly with a train of small waves.',
      colors: ['#20d3bc', '#183a68', '#d58af8'], params: { depth: 0.44, radius: 2.94, count: 5, pourTime: 0.6 }, speed: 1.28,
    },
    flourMarble: {
      about: 'Water poured into dry flour branches into thin wet tan streaks across a pale powder bed.',
      colors: ['#b98954', '#f1e4c8', '#8f6033'],
      params: { width: 0.26, curl: 1, flow: 0.095, pourTime: 1.2, count: 5, depth: 0.52, radius: 2.8 },
      speed: 1.02,
    },
  },
  build(fx) { pour(fx, false); },
  reduced(fx) { pour(fx, true); },
});
