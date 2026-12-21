import { defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { fracturedIce } from '../../shapes/prismatic-fracture.ts';

type Controls = 'radius' | 'branches' | 'width' | 'jag' | 'spread' | 'glint' | 'depth';

function split(fx: Fx<Controls>, calm: boolean) {
  const { radius, branches, jag, width, spread, glint, depth } = fx.p;
  const r = radius * Math.sqrt(fx.intensity);
  const size = [r, r * depth] as const;
  const flat = fx.look.solid > 0;
  const cool = (name: string) => flat && !fx.look.element && !fx.recoloured(name);
  const field = {
    phase: fx.rand.angle(), branches: Math.round(branches), jag, width, glint,
    reach: (u: number) => ease.out(Math.min(1, u / spread)),
    hold: (u: number) => 1 - ease.smooth(Math.max(0, (u - 0.63) / 0.34)),
    calm: calm ? 1 : 0,
  };
  fx.shape(fracturedIce, {
    name: 'ice', space: 'ground', dur: 1.2, size, glow: 0,
    color: cool('ice') ? 'accent' : 'secondary', color2: cool('ice') ? 'core' : 'primary', color3: 'accent',
    p: { ...field, layer: 0, prism: 0 },
  });
  fx.shape(fracturedIce, {
    name: 'fissures', space: 'ground', dur: 1.2, size, glow: flat ? 0 : 0.2,
    color: cool('fissures') ? 'accent' : 'secondary', color2: 'accent', color3: 'core',
    p: { ...field, layer: 1, prism: 0 },
  });
  fx.shape(fracturedIce, {
    name: 'glints', space: 'ground', dur: 1.2, size, glow: flat ? 0 : 0.10,
    color: 'primary', color2: 'accent', color3: 'core',
    p: { ...field, layer: 2, prism: fx.recoloured('glints') || fx.look.element ? 0 : 1 },
  });
  fx.sound('hit', { pitch: 1.65, volume: 0.35 });
  fx.sound('sparkle', { at: spread * 0.6, pitch: 1.25, volume: 0.48 });
}

export default defineEffect({
  id: 'ice.prismatic-fracture',
  title: 'Ice cracks with rainbow glints',
  category: 'ice',
  use: 'Place where a blow splits a sheet of ice and its broken edges catch the light.',
  find: {
    en: ['cracking ice with rainbow glints', 'prismatic ice fracture', 'iridescent frost cracks', 'sparkling ice break'],
    zh: ['冰面开裂彩虹闪光', '冰裂纹', '冰晶折射', '冰层破碎'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.25,
  extent: 2.4,
  extentMax: 3.3,
  elemental: true,
  kind: 'branch',
  objects: [],
  params: {
    radius: { default: 2.4, min: 1.45, max: 3.3, about: 'Radius of the splitting ice.' },
    branches: { default: 7, min: 4, max: 8, about: 'Number of cracks radiating from the blow.' },
    width: { default: 0.027, min: 0.014, max: 0.05, about: 'Width of each split relative to the radius.' },
    jag: { default: 0.10, min: 0.035, max: 0.16, about: 'Sideways deflection at each bend in a crack.' },
    spread: { default: 0.34, min: 0.14, max: 0.56, about: 'Fraction of the play taken to split the sheet.' },
    glint: { default: 0.18, min: 0.10, max: 0.27, about: 'Length of the star reflections on the edges.' },
    depth: { default: 0.8, min: 0.52, max: 1, about: 'Depth of the sheet relative to its width.' },
  },
  variants: {
    hairline: { about: 'Thin slow cracks creep across lake ice underfoot.', params: { width: 0.014, branches: 5, spread: 0.54, depth: 0.6 } },
    splinter: { about: 'A sudden hard strike opens wide jagged splits.', params: { width: 0.047, jag: 0.155, spread: 0.14, branches: 8 } },
    jewel: { about: 'Large glints on a small round patch of enchanted ice.', params: { radius: 1.6, glint: 0.26, branches: 4, depth: 1 } },
    rainbowSparks: {
      about: 'Rainbow star sparks spread wide between the many cracks in bright ice.',
      colors: { primary: '#ff57d9', secondary: '#7fb2ff', accent: '#54e0ff', core: '#fff7b0' },
      parts: { ice: { saturation: 0.85, brightness: 0.95 }, glints: { saturation: 1.4, brightness: 1.2 } },
      params: { glint: 0.27, spread: 0.5, branches: 8, width: 0.03, jag: 0.13, radius: 2.8, depth: 0.95 },
    },
  },
  build(fx) { split(fx, false); },
  reduced(fx) { split(fx, true); },
});
