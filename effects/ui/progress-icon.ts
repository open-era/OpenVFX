import { clamp01, defineEffect, ease, TAU, type Fx } from '../../core/index.ts';
import { progressCheck, progressScale, progressWater, progressWell } from '../../shapes/progress-icon.ts';

type Params = 'radius' | 'count' | 'weight' | 'wave' | 'fillTime' | 'pen';

function draw(fx: Fx<Params>, calm: boolean): void {
  const { radius, count, weight, wave, fillTime, pen } = fx.p;
  const dur = fx.duration;
  const phase = fx.rand.angle();
  const end = fillTime / dur;
  const level = (u: number) => clamp01((u - 0.04) / (end - 0.04));
  const size = (u: number) => {
    const open = ease.outCubic(clamp01(u / 0.1));
    const t = clamp01((u - 0.805) / 0.12);
    const close = t * t * (3 - 2 * t);
    const bounce = calm ? 0 : 0.06 * Math.sin(Math.PI * clamp01((u - end) / 0.13));
    return radius * Math.sqrt(fx.intensity) * (open + bounce) * (1 - close);
  };
  fx.shape(progressWell, {
    name: 'well', dur, size, color: 'secondary', color2: 'primary', glow: 0,
  });
  fx.shape(progressWater, {
    name: 'fill', dur, size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
    p: { level, wave: calm ? 0 : wave, phase: u => phase + level(u) * TAU * 1.5 },
  });
  fx.shape(progressScale, {
    name: 'rim', dur, size, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    p: { level, count: Math.round(count), weight },
  });
  const trace = (u: number) => clamp01((u - end) / 0.1);
  fx.shape(progressCheck, {
    name: 'check', dur, size: u => size(u) * clamp01(trace(u) * 9),
    color: 'core', color2: 'secondary', glow: 0, p: { pen, trace: calm ? 1 : trace },
  });
  fx.signal('full', fillTime);
  fx.sound('pop', { pitch: 1.4, volume: 0.23 });
  fx.sound('sparkle', { at: fillTime, pitch: 1.25, volume: 0.38 });
}

export default defineEffect({
  id: 'ui.progress-icon',
  title: 'Filling progress icon',
  category: 'ui',
  use: 'Place over an action button to show a timed task filling up and tick it off when complete.',
  find: {
    en: ['blue progress icon filling up', 'loading gauge', 'circular progress indicator', 'cooldown refill', 'completion check mark'],
    zh: ['蓝色进度图标', '圆形加载进度条', '液面上升', '冷却完成', '完成打勾'],
  },
  events: ['ui.ready', 'ui.confirm'],
  timing: 'once',
  duration: 2,
  extent: 1.25,
  extentMax: 1.8,
  kind: 'hud',
  objects: [],
  params: {
    radius: { default: 1.25, min: 0.8, max: 1.8, about: 'Sets the size of the gauge and its rim.' },
    count: { default: 12, min: 4, max: 24, about: 'Divides the rim into this many steps.' },
    weight: { default: 0.14, min: 0.075, max: 0.2, about: 'Sets the thickness of each rim segment.' },
    wave: { default: 0.056, min: 0, max: 0.14, about: 'Sets the ripple height, with 0 for a level surface.' },
    fillTime: { default: 1.25, min: 0.72, max: 1.4, about: 'Seconds until the icon fills and the check begins.' },
    pen: { default: 0.078, min: 0.042, max: 0.13, about: 'Sets the stroke weight of the completion check.' },
  },
  variants: {
    blue: {
      about: 'A blue pool with a fine cyan dial for a long loading action.',
      colors: ['#0080ff', '#1636ab', '#49dfff'], params: { count: 20, weight: 0.1, fillTime: 1.4 },
    },
    quick: {
      about: 'A short green confirmation with four thick steps and a bold check.',
      colors: '#28d572', speed: 1.5, params: { fillTime: 0.81, count: 4, weight: 0.2, pen: 0.12 },
    },
    minimal: {
      about: 'A small level meter without the outer scale for compact controls.',
      scale: 0.75, parts: { rim: { off: true } }, params: { wave: 0, pen: 0.055 },
    },
    crimson: {
      about: 'A deep red wine pool that brims and sloshes in a wide basin with no outer dial, for a red cooldown timer.',
      colors: ['#ff3030', '#7a1220', '#ff9a6a', '#ffe3d2'],
      parts: { rim: { off: true } },
      params: { radius: 1.6, wave: 0.13, fillTime: 1.35, pen: 0.095 },
    },
  },
  build(fx) { draw(fx, false); },
  reduced(fx) { draw(fx, true); },
});
