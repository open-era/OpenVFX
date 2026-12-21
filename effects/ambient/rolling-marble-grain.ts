import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { marbleCaustic, marbleGlass, marbleShadow, woodTable } from '../../shapes/rolling-marble.ts';

const FRAME = 2.15;
type P = 'radius' | 'travel' | 'bend' | 'grain' | 'planks' | 'knots' | 'settle' | 'focus';

function make(fx: Fx<P>, calm: boolean): void {
  const { radius, travel, bend, grain, planks, knots, settle, focus } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const dur = fx.duration;
  const phase = fx.rand.angle();
  const lane = fx.rand.range(-0.13, 0.13) * (calm ? 0.35 : 1);
  const jitter = calm ? 0 : fx.rand.range(-0.05, 0.05);
  const roll0 = fx.rand.angle();
  const pathLen = travel * (calm ? 0.24 : 1);
  const x0 = calm ? -pathLen * 0.5 : -travel * 0.5 + jitter;
  const span = calm
    ? keys([0, 0], [0.12, 1], [0.58, 1], [0.74, 0.76], [0.88, 0.34], [0.97, 0])
    : keys([0, 1], [0.82, 1], [0.88, 0.68], [0.93, 0.22], [0.96, 0]);
  const progress = (u: number): number => ease.smooth(clamp01(u / settle));
  const ballX = (u: number): number => x0 + pathLen * progress(u);
  const bxAt = (u: number): number => ballX(u) / FRAME;
  const by = lane / FRAME;
  const br = radius / FRAME;
  const frameSize = (u: number): number => FRAME * k * span(u);
  const ballPos = (u: number): [number, number] => [ballX(u) * k * span(u), lane * k * span(u)];
  const ballSize = (u: number): number => (radius * k / 0.72) * span(u);
  const rollAt = (u: number): number => roll0 - (ballX(u) - x0) / Math.max(radius, 0.05);

  fx.shape(woodTable, {
    name: 'tabletop', dur, size: frameSize,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { bx: bxAt, by, br, bend, grain, planks, knots, phase },
  });
  fx.shape(marbleShadow, {
    name: 'shadow', dur, size: frameSize,
    color: 'secondary', glow: 0,
    p: { bx: bxAt, by, br },
  });
  fx.shape(marbleCaustic, {
    name: 'caustic', dur, size: frameSize,
    color: 'accent', color2: 'core', color3: 'primary', glow: 0.55,
    p: { bx: bxAt, by, br, focus, phase },
  });
  fx.shape(marbleGlass, {
    name: 'marble', dur, pos: ballPos, size: ballSize,
    color: 'core', color2: 'primary', color3: 'secondary', glow: 0.35,
    p: { cx: bxAt, cy: by, scale: br, roll: rollAt, bend, grain, planks, knots, phase },
  });
  fx.sound('sweep', { at: 0.04, volume: 0.18, pitch: 0.82 });
  fx.sound('shimmer', { at: dur * 0.42, volume: 0.13, pitch: 1.08 });
}

export default defineEffect({
  id: 'ambient.rolling-marble-grain',
  title: 'Rolling marble over wood grain',
  category: 'ambient',
  use: 'Place on a wooden tabletop when a glass marble rolls across it and bends the grain under the glass.',
  find: {
    en: ['rolling marble refracts tabletop grain', 'glass marble rolling on wood table', 'marble bends wood grain', 'glass sphere over wooden surface', 'rolling glass ball on tabletop'],
    zh: ['玻璃弹珠滚过木纹桌面', '弹珠折射桌面木纹', '玻璃球滚动木桌', '桌面木纹扭曲'],
  },
  events: ['pickup.item', 'item.drop'],
  timing: 'once',
  duration: 2.2,
  extent: FRAME,
  extentMax: FRAME,
  kind: 'shimmer',
  objects: ['tabletop'],
  params: {
    radius: { default: 0.42, min: 0.3, max: 0.46, about: 'Radius of the glass marble in effect units.' },
    travel: { default: 2.3, min: 1.5, max: 2.3, about: 'Distance the marble rolls across the tabletop.' },
    bend: { default: 1.2, min: 0.4, max: 1.8, about: 'How strongly the glass refracts and twists the wood grain.' },
    grain: { default: 13, min: 7, max: 22, about: 'Number of wood grain lines across the tabletop.' },
    planks: { default: 3, min: 1, max: 6, about: 'Number of boards the tabletop is joined from.' },
    knots: { default: 2, min: 0, max: 4, about: 'Knots in the wood, 0 for straight grain without knots.' },
    settle: { default: 0.8, min: 0.55, max: 0.9, about: 'Fraction of the play when the marble finishes its roll.' },
    focus: { default: 1, min: 0.5, max: 1.25, about: 'Size of the bright caustic patch the glass casts.' },
  },
  variants: {
    amber: { about: 'A heavy amber marble rolls slowly across honey-colored boards.', speed: 0.85, colors: ['#e8a85a', '#7a4a24', '#ffd898'], params: { radius: 0.46, travel: 2.0, settle: 0.9, bend: 1.5, knots: 3 } },
    mini: { about: 'A small pale marble zips quickly over fine cool grain.', speed: 1.25, colors: ['#9ad8ff', '#3a5e9c', '#eefbff'], params: { radius: 0.3, travel: 2.3, settle: 0.62, bend: 0.7, grain: 18 } },
    oak: { about: 'Coarse dark oak boards with many knots under a broad slow marble.', colors: ['#c28245', '#5a3217', '#ffd18c'], params: { grain: 8, planks: 5, knots: 4, bend: 1.35, radius: 0.45, focus: 1.2 } },
    frost: { about: 'A large frosted-glass sphere drifts over pale icy grain with a wide caustic.', speed: 0.75, colors: ['#bfe6ea', '#456d86', '#f2ffff'], params: { radius: 0.46, travel: 1.9, settle: 0.9, bend: 1.7, focus: 1.25, knots: 1 } },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
