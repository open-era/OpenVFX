import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { harvestSun, hayrick, stubble } from '../../shapes/haystack-sunset.ts';

export default defineEffect({
  id: 'light.haystack-sunset', title: 'Sunset warming rows of haystacks', category: 'light',
  use: 'Place at the middle of a harvested field to let low evening light reach each row of hay in turn.',
  find: {
    en: ['sunset warming rows of haystacks', 'last light on stacked hay', 'golden hour sweeping a harvest field', 'sunlit hayricks at dusk'],
    zh: ['夕阳照暖一排排干草垛', '落日下的草堆', '黄昏的收割田野', '金色余晖掠过干草垛'],
  },
  events: ['checkpoint'], timing: 'once', duration: 4.2, extent: 2.7, extentMax: 3.2,
  kind: 'sweep', objects: ['haystacks', 'stubble'],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Stacks across the near row, with one more in the middle row.' },
    breadth: { default: 2.42, min: 2.08, max: 2.85, about: 'Half the width of the nearest furrow.' },
    height: { default: 1.1, min: 0.86, max: 1.36, about: 'Height of the nearest straw crowns in field units.' },
    spacing: { default: 0.79, min: 0.65, max: 0.98, about: 'Depth between consecutive furrows.' },
    sunlight: { default: 0.82, min: 0.56, max: 1, about: 'How far the light wraps around each mound of straw.' },
    delay: { default: 0.21, min: 0.1, max: 0.25, about: 'Fraction of the sunset between rows catching light.' },
    sunSize: { default: 0.83, min: 0.56, max: 1.04, about: 'Radius of the evening sun and its halo.' },
    sunX: { default: -0.78, min: -1.45, max: 1.45, about: 'Horizontal position of the sun above the far row.' },
    chaff: { default: 14, min: 5, max: 26, about: 'Loose straw flecks lifted from each row as it lights up.' },
  },
  variants: {
    amber: { about: 'Wide amber heaps bask in slow copper light at the close of harvest.',
      colors: ['#f19834', '#712d35', '#ffe39a', '#fff4cc'], params: { count: 2, height: 1.36, sunSize: 1.04, delay: 0.25 }, speed: 0.78 },
    afterglow: { about: 'A small sun sets on the right, leaving violet shadows across closely packed rows.',
      colors: ['#ff8565', '#53325c', '#ffd19f', '#fff5cd'], params: { sunX: 1.23, sunSize: 0.6, count: 4, spacing: 0.66, chaff: 6 } },
    windy: { about: 'Chaff blows across a broad field as the light races over low haystacks.',
      params: { chaff: 26, delay: 0.1, breadth: 2.85, height: 0.89, spacing: 0.94 }, wind: 1.2, speed: 1.3 },
    harvestStubble: { about: 'Bare cut stubble furrows catch the low sun after the haystacks have been carried off.',
      colors: ['#e8b345', '#d9b98a', '#ffe6a8', '#fff8dc'],
      parts: { haystacks: { off: true } },
      params: { count: 4, breadth: 2.85, height: 0.86, spacing: 0.94, sunlight: 1, delay: 0.1, sunSize: 1, chaff: 6 },
      speed: 0.9 },
  },
  build(fx) {
    const { count, breadth, height, spacing, sunlight, delay, sunSize, sunX, chaff } = fx.p as Record<
      'count' | 'breadth' | 'height' | 'spacing' | 'sunlight' | 'delay' | 'sunSize' | 'sunX' | 'chaff', number>;
    const k = Math.sqrt(fx.intensity);
    const scale = (u: number) => k * ease.outCubic(clamp01(u / 0.13)) * ease.smooth(clamp01((0.985 - u) / 0.18));
    const dusk = (u: number) => ease.smooth(clamp01((u - 0.07) / 0.75));
    const sunY = spacing + 0.77 + (height - 1.1) * 0.6;
    const drift = fx.rand.range(-0.19, 0.19);
    fx.shape(harvestSun, {
      name: 'sun', pos: u => [sunX * scale(u), sunY * scale(u)], size: u => sunSize * scale(u),
      color: 'gold', color2: 'core', color3: 'accent', glow: 0.24,
      p: { sink: u => fx.reduced ? 0.38 + 0.12 * dusk(u) : dusk(u), drift: u => drift + 0.27 * dusk(u) },
    });

    // Rows run from the far side of the field towards the viewer. Project each standing
    // stack from its foot; the ground strips and airborne chaff retain the row depth.
    for (let row = 0; row < 3; row++) {
      const z = (1 - row) * spacing - 0.45;
      const perspective = 0.7 + 0.15 * row;
      const n = Math.round(count) + (row === 1 ? 1 : 0);
      const reach = breadth * perspective;
      const halfH = height * perspective * 0.67;
      const start = 0.08 + row * delay;
      const lit = (u: number) => sunlight * ease.smooth(clamp01((u - start) / 0.24)) * (1 - 0.35 * ease.smooth(clamp01((u - 0.74) / 0.14)));
      fx.shape(stubble, {
        name: 'stubble', space: 'ground', pos: u => [0, z * scale(u)],
        size: [u => reach * scale(u), u => spacing * 0.85 * scale(u)],
        color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
        p: { count: n, light: lit, length: u => 0.27 + 0.65 * dusk(u), side: sunX / breadth, grain: fx.rand.range(1, 25) },
      });
      fx.shape(hayrick, {
        name: 'haystacks', pos: u => [0, (z + 0.74 * halfH) * scale(u)],
        size: [u => reach * scale(u), u => halfH * scale(u)],
        color: 'gold', color2: 'secondary', color3: 'accent', glow: 0,
        p: { count: n, warmth: lit, sun: sunX, reach, grain: fx.rand.range(1, 40), straw: fx.rand.range(10, 18) },
      });
      fx.field({
        name: 'chaff', sprite: 'spark', count: Math.round(chaff * fx.intensity), at: (start + 0.03) * fx.duration,
        emit: 0.45, life: [0.34, 0.72], size: [0.026, 0.05], aspect: [1.3, 2.6], spin: [-3, 3],
        from3d: { shape: 'box', at: [0, (z + height * perspective * 0.76) * k, z * k], w: reach * 1.62 * k, h: 0.38 * k, d: spacing * 0.65 * k },
        dir: 0.5, tilt: -0.25, spread: 1.2, speed: [0.12, 0.47], gravity: -0.44, drag: 0.8,
        sizeOver: u => Math.sin(Math.PI * u), color: ['gold', 'core', 'accent'], glow: 0.55,
      });
    }
    fx.sound('wind', { at: 0.25, volume: 0.14, pitch: 0.82 });
  },
});
