import { defineEffect, ease, fade } from '../../core/index.ts';
import { diskCrest, turnedDisk } from '../../shapes/metal-disk-ripple.ts';

export default defineEffect({
  id: 'light.metal-disk-ripple',
  title: 'Light ripple across a metal disk',
  category: 'light',
  use: 'Place at the centre of a metal disk when a tap sends rings of reflected light across its face.',
  find: {
    en: ['light ripple across metal disk', 'rings of light on brushed steel', 'radiating reflection on a metal disc', 'polished plate ripple'],
    zh: ['金属圆盘上的光波', '金属盘光纹扩散', '拉丝钢盘反光涟漪'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.5, extent: 1.75, extentMax: 2.35,
  kind: 'rings', objects: ['disk'], elemental: true,
  params: {
    radius: { default: 1.5, min: 0.9, max: 2.1, about: 'Radius of the metal disk in effect units.' },
    tilt: { default: 0.73, min: 0.46, max: 0.97, about: 'Apparent height of the round face relative to its width.' },
    depth: { default: 0.11, min: 0.045, max: 0.19, about: 'Thickness of the turned edge relative to the disk radius.' },
    polish: { default: 0.76, min: 0.28, max: 1, about: 'Strength of the two opposed reflections on the metal.' },
    grain: { default: 18, min: 7, max: 28, about: 'Number of concentric machining marks per unit of the face.' },
    offset: { default: 0.31, min: 0.04, max: 0.56, about: 'Distance from the centre to the source of the ripple in disk radii.' },
    count: { default: 3, min: 2, max: 4, about: 'Number of crests, including the leading band of light.' },
    band: { default: 0.088, min: 0.052, max: 0.14, about: 'Breadth of the leading reflection relative to the disk radius.' },
    travel: { default: 0.62, min: 0.45, max: 0.73, about: 'Base crossing time as a fraction of the play, shortened to fit extra echoes.' },
  },
  variants: {
    cymbal: { about: 'A low brass cymbal with a tightly spaced train of bright reflections.', colors: ['#ffd376', '#924420', '#ffad39'], params: { tilt: 0.49, depth: 0.055, count: 4, band: 0.056, offset: 0.12 } },
    medallion: { about: 'A small, nearly face-on medallion with two broad ripples from its centre.', params: { radius: 1.06, tilt: 0.96, offset: 0.05, count: 2, band: 0.135, travel: 0.51 } },
    coldSteel: { about: 'A thick steel plate catches a slow wave from near its edge.', colors: ['#98c8e7', '#354c72', '#70fff1'], params: { offset: 0.55, depth: 0.18, polish: 0.98, travel: 0.72, grain: 25 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, tilt, depth, polish, grain, offset, count, band, travel } = fx.p as Record<
      'radius' | 'tilt' | 'depth' | 'polish' | 'grain' | 'offset' | 'count' | 'band' | 'travel', number>;
    const calm = fx.reduced;
    const angle = 1.93 + fx.rand.next() * 0.76;
    const plane = { tilt, depth, angle };
    const span = radius * Math.sqrt(fx.intensity) / 0.92;
    // Finish before the last held drawing, even on a stepped pixel grid.
    const envelope = fade(0.11, 0.22);
    const envScale = (u: number) => ease.smooth(envelope(u / 0.94));
    const size = (u: number) => {
      const scale = envScale(u);
      return fx.look.theme.pixel > 0 && scale < 0.07 ? 0 : span * scale;
    };
    const slab = Math.max(0.08, depth * 1.5) * radius;
    // Lay the brushed metal disk flat on the floor as a thick layered cylinder with proud light ripples on top.
    for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) {
      fx.shape(turnedDisk, {
        name: 'disk', dur: fx.duration, space: 'ground',
        pos: u => [0, 0, 0.02 + t * slab * envScale(u)], size,
        color: t < 1 ? 'secondary' : 'primary', color2: 'secondary', color3: t < 1 ? 'secondary' : 'core', glow: 0,
        p: { ...plane, grain, polish },
      });
    }

    // All the crests use the same projected surface, including while the disk closes.
    const waves = calm ? 2 : Math.round(count);
    // Reserve radial space for each echo even on a slow, four-crest crossing.
    const spacing = 0.105 + 0.66 * band;
    const crossing = travel / (1 + Math.max(0, waves - 2) * spacing * 0.68);
    const gap = crossing * spacing;
    for (let i = waves - 1; i >= 0; i--) {
      const lead = i === 0;
      const start = 0.055 + gap * i;
      const front = (u: number) => {
        if (calm) return 0.46 - i * 0.21 + 0.23 * ease.smooth(u);
        const t = Math.min(1.5, (u - start) / crossing);
        return (0.96 + offset) * (t + 0.27 * t * (1 - t));
      };
      fx.shape(diskCrest, {
        name: lead ? 'crest' : 'echoes', dur: fx.duration, space: 'ground',
        pos: u => [0, 0, 0.02 + (slab + (lead ? 0.04 : 0.02)) * envScale(u)], size,
        color: lead ? 'primary' : 'accent', color2: lead ? 'accent' : 'secondary', color3: lead ? 'core' : 'primary',
        glow: calm ? 0.06 : lead ? 0.46 : 0.18,
        p: { ...plane, front, offset, band: band * (lead ? 1 : 0.64 / Math.sqrt(i)) },
      });
    }
    fx.sound('hit', { at: 0.07, volume: 0.24, pitch: 1.55 });
  },
});
