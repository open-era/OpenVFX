import { defineEffect } from '../../core/index.ts';
import type { ShapeSpec } from '../../core/types.ts';
import { estuary } from '../../shapes/estuary-front.ts';

function currents(radius: number, reach: number, curl: number, ripples: number, froth: number,
  drift: number, seed: number, calm: boolean, tinted: boolean): ShapeSpec[] {
  const phase = (u: number) => seed + (calm ? 0.09 * Math.sin(u * Math.PI * 2) : u * Math.PI * 2);
  const shared = {
    space: 'ground' as const, size: radius, glow: 0,
    close: { size: (u: number) => Math.max(0, 1 - u * 1.2) ** 2 },
  };
  const p = { phase, reach, curl, ripples, froth, drift, seed };
  return [
    { ...shared, name: 'sea', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...p, layer: 0 } },
    { ...shared, name: 'sediment', color: tinted ? 'accent' : 'gold', color2: 'secondary', color3: 'core', p: { ...p, layer: 1 } },
    { ...shared, name: 'foam', color: 'core', color2: 'primary', p: { ...p, layer: 2 } },
  ];
}

export default defineEffect({
  id: 'water.estuary-front',
  title: 'Muddy river meets the sea',
  category: 'water',
  use: 'Place on the water at a river mouth with the sediment flowing from the left into the sea on the right.',
  find: {
    en: ['muddy water meeting blue sea', 'river mouth', 'estuary sediment plume', 'two currents mixing', 'silt swirling into the ocean', 'tidal front'],
    zh: ['浑浊的河水汇入蓝色大海', '河口泥沙', '泾渭分明', '两股水流交汇', '海水与淡水交界', '潮汐锋面'],
  },
  events: ['water.splash'],
  timing: 'loop', duration: 5, release: 0.8,
  extent: 3, extentMax: 4,
  kind: 'reflect', objects: [], elemental: true,
  params: {
    radius: { default: 3, min: 1.9, max: 4, about: 'Half span of the surface patch in world units.' },
    reach: { default: 0.02, min: -0.23, max: 0.24, about: 'How far the river plume pushes into open water.' },
    curl: { default: 1, min: 0.35, max: 1.65, about: 'How tightly the opposing eddies fold the sediment edge.' },
    ripples: { default: 8, min: 3, max: 14, about: 'Number of wave crests per radius across the two currents.' },
    froth: { default: 1, min: 0.45, max: 2.1, about: 'Thickness of the broken foam ribbons at the mixing line.' },
    drift: { default: 1, min: 0.3, max: 1.65, about: 'Distance surface patterns travel during one tide cycle.' },
  },
  variants: {
    muddyDelta: {
      about: 'Ochre floodwater rolls out into deep blue sea in a broad fan.',
      colors: { primary: '#218cc7', secondary: '#063765', accent: '#d19349', core: '#f4fffa' },
      parts: { sediment: { colors: { gold: '#cf8c46', secondary: '#74401b', core: '#ffdc9a' } }, sea: { colors: { accent: '#52dcdf' } } },
      params: { reach: 0.16, curl: 1.42, froth: 1.45 },
    },
    slackTide: {
      about: 'A small, slow plume leaves a hairline of foam across still shallows.',
      speed: 0.58, params: { radius: 2.35, curl: 0.46, drift: 0.39, ripples: 4, froth: 0.55, reach: -0.16 },
    },
    glacialRunoff: {
      about: 'Fast pale meltwater braids into a dark fjord with a choppy white seam.',
      colors: ['#008eaa', '#102654', '#a3ebe5', '#f1ffff'], speed: 1.45,
      params: { ripples: 13, froth: 1.95, drift: 1.5, curl: 1.6 },
    },
    sandFan: {
      about: 'Golden sand spreads from the river mouth into a wide fan downstream.',
      colors: { primary: '#166fb8', secondary: '#062a52', accent: '#63c8e8', core: '#fff3cf' },
      parts: { sediment: { colors: { gold: '#e3b35c', secondary: '#9a692b', core: '#ffdf9a' } } },
      speed: 1.2,
      params: { reach: 0.24, curl: 0.35, ripples: 10, froth: 0.62, drift: 1.6 },
    },
  },
  build(fx) {
    const { radius, reach, curl, ripples, froth, drift } = fx.p as Record<'radius' | 'reach' | 'curl' | 'ripples' | 'froth' | 'drift', number>;
    const layers = currents(radius * Math.sqrt(fx.intensity), reach, curl, ripples, froth, drift,
      fx.rand.range(0, 6.28), false, fx.recoloured('sediment'));
    for (const layer of layers) fx.shape(estuary, layer);
    fx.sound('rain', { loop: true, volume: 0.25, pitch: 0.65 });
  },
  reduced(fx) {
    const { radius, reach, curl, ripples, froth, drift } = fx.p as Record<'radius' | 'reach' | 'curl' | 'ripples' | 'froth' | 'drift', number>;
    const layers = currents(radius * Math.sqrt(fx.intensity), reach, curl, ripples, froth, drift,
      fx.rand.range(0, 6.28), true, fx.recoloured('sediment'));
    for (const layer of layers) fx.shape(estuary, layer);
    fx.sound('rain', { loop: true, volume: 0.25, pitch: 0.65 });
  },
});
