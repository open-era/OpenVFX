import { defineEffect, fall } from '../../core/index.ts';
import { brushStock, brushTracks, brushTufts } from '../../shapes/spinning-brush-bristles-blur.ts';

const HUB_PROFILE: readonly [number, number][] = [
  [0, 0],
  [0.37, 0.015],
  [0.35, 0.16],
  [0.39, 0.29],
  [0.4, 0.325],
  [0, 0.34],
];
const HUB_SOLID = { kind: 'lathe' as const, profile: HUB_PROFILE, segments: 18 };

export default defineEffect({
  id: 'tech.spinning-brush-bristles-blur',
  title: 'Spinning brush bristles blur',
  category: 'tech',
  use: 'Place at a rotary scrubber spindle while its bristles sweep the surface, and stop when the head lifts.',
  find: {
    en: ['spinning brush bristles blur', 'rotary scrubber', 'street sweeper brush', 'polishing wheel', 'whirling brush head', 'circular bristle motion blur'],
    zh: ['旋转刷毛模糊', '滚刷旋转', '扫地车边刷', '旋转清洁刷', '抛光刷盘', '刷毛拖影'],
  },
  kind: 'orbit',
  objects: ['hub'],
  events: ['slide'],
  timing: 'loop',
  duration: 2,
  release: 0.42,
  extent: 1.58,
  extentMax: 2.12,
  params: {
    radius: { default: 1.5, min: 0.95, max: 2, about: 'Radius of the brush including its outer tip streaks.' },
    count: { default: 21, min: 12, max: 32, about: 'Number of fibre bundles crimped around the plate.' },
    turns: { default: 3, min: 1, max: 6, about: 'Complete turns of the spindle every two seconds.' },
    lean: { default: 0.34, min: 0.08, max: 0.62, about: 'How far the flexible ends bend back against rotation.' },
    spread: { default: 0.72, min: 0.42, max: 0.94, about: 'Width of each fanned tuft relative to its neighbours.' },
    tilt: { default: 0.7, min: 0.52, max: 0.86, about: 'Roundness of the head as seen from above.' },
    blur: { default: 0.68, min: 0.16, max: 1, about: 'Length of the curved trails left by passing fibres.' },
  },
  variants: {
    wireWheel: { about: 'Fine taut metal filaments skim the work at high speed.', colors: ['#87b2cb', '#344968', '#f5d099'], params: { count: 32, lean: 0.1, turns: 5, spread: 0.55, tilt: 0.83 } },
    streetSweeper: { about: 'Long separated yellow tufts bend low under a heavy sweeper.', colors: ['#f5b339', '#733925', '#ffe17c'], params: { radius: 1.88, tilt: 0.54, count: 13, lean: 0.59, turns: 2, blur: 0.38 } },
    buffingPad: { about: 'A compact soft polishing pad leaves a nearly continuous rim of colour.', colors: ['#e969ad', '#613090', '#fcddfa'], params: { radius: 1.13, spread: 0.94, count: 28, blur: 1, turns: 4 } },
  },
  build(fx) {
    const { radius, count, turns, lean, spread, tilt, blur } = fx.p as Record<'radius' | 'count' | 'turns' | 'lean' | 'spread' | 'tilt' | 'blur', number>;
    const seed = fx.rand.range(0, 47);
    const phase = (u: number) => seed + Math.PI * 2 * Math.round(turns) * u;
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: fall(0.06) };
    const body = { size, close, space: 'ground' as const };
    const hubTop = 0.175 * size;
    const fibres = { phase, count: Math.round(count), lean, spread, tilt, blur, seed };
    fx.shape(brushTufts, { ...body, pos: [0, 0, 0.036], name: 'blur', color: 'secondary', color2: 'accent', p: { ...fibres, ghost: 1 } });
    fx.shape(brushTufts, { ...body, pos: [0, 0, 0.06], name: 'bristles', color: 'primary', color2: 'accent', color3: 'secondary', p: fibres });
    fx.shape(brushTracks, { ...body, size: size * 1.14, pos: [0, 0, 0.016], name: 'tipStreaks', color: 'accent', color2: 'primary', p: { phase, tilt, blur } });
    fx.mesh({
      name: 'hub', geometry: HUB_SOLID, count: 1, variation: 0, rot: 0, tilt: 0,
      pos: [0, 0.09 * size, 0], size: 0.5 * size, close, color: 'secondary', color2: 'primary', color3: 'core',
      alpha: 1, rim: 0.45, fallback: 'none',
    });
    fx.shape(brushStock, { ...body, pos: [0, 0, hubTop], name: 'hub', color: 'primary', color2: 'secondary', color3: 'core', p: { phase, tilt } });
    fx.sound('hit', { volume: 0.15, pitch: 0.73 });
  },
  reduced(fx) {
    const { radius, count, lean, spread, tilt, blur } = fx.p as Record<'radius' | 'count' | 'lean' | 'spread' | 'tilt' | 'blur', number>;
    const seed = fx.rand.range(0, 47);
    const phase = (u: number) => seed + 0.025 * Math.sin(2 * Math.PI * u);
    const size = radius * Math.sqrt(fx.intensity);
    const close = { size: fall(0.06) };
    const body = { size, close, space: 'ground' as const };
    const hubTop = 0.175 * size;
    const fibres = { phase, count: Math.round(count), lean, spread, tilt, blur: blur * 0.45, seed };
    fx.shape(brushTufts, { ...body, pos: [0, 0, 0.036], name: 'blur', color: 'secondary', color2: 'accent', p: { ...fibres, ghost: 1 } });
    fx.shape(brushTufts, { ...body, pos: [0, 0, 0.06], name: 'bristles', color: 'primary', color2: 'accent', color3: 'secondary', p: fibres });
    fx.shape(brushTracks, { ...body, size: size * 1.14, pos: [0, 0, 0.016], name: 'tipStreaks', color: 'accent', color2: 'primary', p: { phase, tilt, blur: blur * 0.45 } });
    fx.mesh({
      name: 'hub', geometry: HUB_SOLID, count: 1, variation: 0, rot: 0, tilt: 0,
      pos: [0, 0.09 * size, 0], size: 0.5 * size, close, color: 'secondary', color2: 'primary', color3: 'core',
      alpha: 1, rim: 0.45, fallback: 'none',
    });
    fx.shape(brushStock, { ...body, pos: [0, 0, hubTop], name: 'hub', color: 'primary', color2: 'secondary', color3: 'core', p: { phase, tilt } });
    fx.sound('hit', { volume: 0.15, pitch: 0.73 });
  },
});
