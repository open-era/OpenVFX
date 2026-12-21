import { defineEffect, ease } from '../../core/index.ts';
import { sharedCast } from '../../shapes/shared-cast.ts';

function progress(u: number, start: number, span: number): number {
  return ease.smooth(Math.max(0, Math.min(1, (u - start) / span)));
}

export default defineEffect({
  id: 'shadow.shared-shadow-split',
  title: 'Shared shadow split',
  category: 'shadow',
  use: 'Place at the shared feet of two overlapping characters as their single cast shadow pulls apart into two.',
  find: {
    en: ['shared shadow splits in half', 'one shadow becomes two', 'cast shadow separates', 'twin silhouettes peel apart', 'shadow double'],
    zh: ['共同的影子一分为二', '人影分离', '双重投影', '影子分身'],
  },
  events: ['spell.cast', 'spawn'],
  timing: 'once', duration: 1.85, kind: 'shadow', objects: [], elemental: true,
  center: [0, 1.23], extent: 1.68, extentMax: 2.34,
  params: {
    length: { default: 1.6, min: 1.15, max: 1.95, about: 'Half length of the illuminated ground in units.' },
    spread: { default: 0.49, min: 0.4, max: 0.55, about: 'How far each head fans out across the lit ground.' },
    stance: { default: 0.29, min: 0.23, max: 0.39, about: 'Final distance of each pair of heels from the centre line.' },
    breadth: { default: 0.92, min: 0.72, max: 1.07, about: 'Width of the bodies relative to the projection.' },
    penumbra: { default: 0.055, min: 0.025, max: 0.09, about: 'Softness and width of the coloured margin around the shadows.' },
    pool: { default: 0.98, min: 0.8, max: 1.12, about: 'Breadth of the light falling around each silhouette.' },
    delay: { default: 0.21, min: 0.1, max: 0.34, about: 'Fraction of the play spent sharing one shadow before separation.' },
  },
  variants: {
    longDusk: { about: 'Long, narrow shadows slip apart in a low amber light.', colors: ['#ef8b41', '#613353', '#ffe198'], params: { length: 1.95, breadth: 0.75, spread: 0.41 }, speed: 0.8 },
    fork: { about: 'A sharp, quick fork with the heels close and the heads far apart.', params: { spread: 0.55, stance: 0.23, delay: 0.1, penumbra: 0.025, length: 1.2 }, speed: 1.32 },
    reunion: { about: 'Two cool shadows draw together into one under a broad light.', reverse: true, colors: ['#88cbff', '#5743ae', '#b2f5ff'], params: { stance: 0.39, pool: 1.1, penumbra: 0.08 } },
  },
  build(fx) {
    const { length, spread, stance, breadth, penumbra, pool, delay } = fx.p as Record<
      'length' | 'spread' | 'stance' | 'breadth' | 'penumbra' | 'pool' | 'delay', number>;
    const lean = fx.rand.range(-0.085, 0.085);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const heads = (u: number) => spread * (calm ? 0.88 : progress(u, delay, 0.34));
    const heels = (u: number) => stance * (calm ? 1 : progress(u, delay + 0.14, 0.29));
    // Keep the base of the projection fixed as the light rises and recedes.
    const lit = (u: number) => progress(u, 0, 0.115) * (1 - progress(u, 0.74, 0.215));
    const height = (u: number) => length * k * lit(u);
    const width = (u: number) => 1.55 * k * lit(u);
    const projection = {
      space: 'ground' as const, dur: fx.duration,
      size: [width, height] as const, pos: (u: number) => [0, 0.77 * height(u)] as const, glow: 0,
    };
    const cast = { heads, heels, lean, build: breadth, reach: pool, fringe: penumbra };
    fx.shape(sharedCast, { ...projection, name: 'lightPool', color: 'primary', color2: 'secondary', color3: 'accent', p: { ...cast, layer: 0 } });
    fx.shape(sharedCast, { ...projection, name: 'penumbra', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...cast, layer: 1 } });
    fx.shape(sharedCast, { ...projection, name: 'umbra', color: 'secondary', color2: 'primary', color3: 'accent', p: { ...cast, layer: 2 } });
    fx.sound('hit', { at: (delay + 0.22) * fx.duration, pitch: 0.62, volume: 0.24 });
  },
});
