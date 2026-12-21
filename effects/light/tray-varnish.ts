import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { varnishedTray } from '../../shapes/light-tray-varnish.ts';

type Controls = 'radius' | 'depth' | 'coats' | 'workTime' | 'grain' | 'slope' | 'shine';
const duration = 3;

function build(fx: Fx<Controls>) {
  const { radius, depth, coats, workTime, grain, slope, shine } = fx.p as Record<Controls, number>;
  const count = Math.round(coats);
  const seed = fx.rand.next();
  const calm = fx.reduced ? 1 : 0;
  const half = radius * (0.84 + 0.16 * Math.sqrt(fx.intensity));
  const size = (u: number) => half * ease.outCubic(clamp01(u / 0.095)) * ease.smooth(clamp01((0.98 - u) / 0.15));
  const phase = (u: number) => count * clamp01((u - 0.09) / workTime);
  const frame = {
    space: 'ground' as const, dur: duration,
    size: [size, (u: number) => depth * size(u)] as const,
  };
  const surface = { phase, coats: count, seed, slope, shine, grain, calm };
  fx.shape(varnishedTray, {
    ...frame, name: 'tray', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { ...surface, layer: 0 },
  });
  fx.shape(varnishedTray, {
    ...frame, name: 'reflection', color: 'accent', color2: 'primary', color3: 'core',
    p: { ...surface, layer: 1 },
  });
  if (!calm) fx.shape(varnishedTray, {
    ...frame, name: 'wetEdge', color: 'secondary', color2: 'accent', color3: 'core',
    p: { ...surface, layer: 2 },
  });
  for (let i = 0; i < count; i++) {
    fx.sound('whoosh', { at: duration * (0.09 + workTime * i / count), pitch: 0.76 + 0.24 * i / count, volume: 0.13 });
  }
  fx.sound('sparkle', { at: duration * (0.09 + workTime), volume: 0.19, pitch: 1.18 });
}

export default defineEffect({
  id: 'light.tray-varnish', category: 'light', title: 'Varnish deepens tray reflections',
  use: 'Centre on a serving tray as each coat of varnish darkens the grain and brings a reflected window into focus.',
  find: {
    en: ['varnish layers deepen tray reflections', 'lacquer a wooden serving tray', 'successive clear coats', 'polished wood window reflection'],
    zh: ['木托盘逐层上漆', '清漆加深倒影', '漆面窗户反光', '漆盘抛光'],
  },
  events: ['reward.big'], kind: 'reflect', objects: ['tray'], timing: 'once', duration,
  extent: 2, extentMax: 2.6,
  params: {
    radius: { default: 1.94, min: 1.35, max: 2.5, about: 'Half span of the tray including its grips.' },
    depth: { default: 0.76, min: 0.55, max: 1, about: 'Front to back depth relative to the span.' },
    coats: { default: 3, min: 2, max: 5, about: 'Number of brush passes before the varnish sets.' },
    workTime: { default: 0.61, min: 0.43, max: 0.73, about: 'Fraction of the play spent laying down coats.' },
    grain: { default: 1, min: 0.25, max: 1.55, about: 'Relief of the grain showing through the wet film.' },
    slope: { default: 0.32, min: -0.35, max: 0.62, about: 'Slant of the reflected window across the tray.' },
    shine: { default: 1, min: 0.58, max: 1.25, about: 'Clarity of the reflection as the surface seals.' },
  },
  variants: {
    mahogany: { about: 'Slow amber coats on richly figured red wood.', colors: ['#db813e', '#641e20', '#ffc674', '#fff6d4'], params: { grain: 1.5, workTime: 0.73, coats: 4 } },
    satin: { about: 'Two quick passes leave a hazy sheen on a narrow tea tray.', params: { depth: 0.56, shine: 0.63, coats: 2, workTime: 0.45 }, speed: 1.2 },
    pianoBlack: { about: 'A broad black lacquer tray catches a sharply angled silver reflection.', colors: ['#465471', '#16112c', '#a8c5de', '#f9ffff'], params: { depth: 0.97, slope: -0.32, grain: 0.3, shine: 1.23 } },
  },
  build, reduced: build,
});
