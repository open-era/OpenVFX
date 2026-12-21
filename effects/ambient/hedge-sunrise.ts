import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { boxwood, gardenHalo } from '../../shapes/hedge-sunrise.ts';

function step(u: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (u - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'ambient.hedge-sunrise', category: 'ambient', title: 'Sunrise halo over hedges',
  use: 'Place at the garden horizon as a new day begins and the sun lifts clear of the clipped hedgerows.',
  find: {
    en: ['sunrise halo climbing over hedges', 'sun rising behind bushes', 'garden dawn', 'morning light over a hedgerow', 'sunbow above topiary'],
    zh: ['日出光晕升过树篱', '朝阳从灌木后升起', '花园黎明', '绿篱晨光'],
  },
  events: ['level.start'], timing: 'once', duration: 3.6,
  extent: 2.58, extentMax: 3.55, center: [0, 0.31],
  kind: 'sky', objects: ['hedges'], elemental: true,
  params: {
    radius: { default: 0.54, min: 0.34, max: 0.67, about: 'Radius of the rising sun.' },
    halo: { default: 1.76, min: 1.46, max: 2.16, about: 'Reach of the outer shafts around the sun.' },
    rays: { default: 15, min: 8, max: 24, about: 'Number of sunbeams around the bow.' },
    climb: { default: 1.79, min: 1.37, max: 2.12, about: 'Vertical distance the sun climbs from behind the leaves.' },
    pace: { default: 0.74, min: 0.46, max: 0.85, about: 'Fraction of the scene before the sun reaches its high point.' },
    span: { default: 2.47, min: 1.97, max: 3.05, about: 'Half the width of the back hedge.' },
    trim: { default: 0.46, min: 0.16, max: 0.62, about: 'Height of the raised shoulders flanking the low cut in the hedge.' },
    pollen: { default: 38, min: 10, max: 82, about: 'Grains of pollen catching sunlight between the two rows.' },
  },
  variants: {
    honey: { about: 'A wide amber sun hangs over dark green boxwood on a warm morning.', colors: ['#ffac40', '#f26b32', '#ffe681', '#fff9cd'], parts: { hedges: { colors: ['#376939', '#143d39', '#ffde69'] } }, params: { radius: 0.66, halo: 2.1, rays: 11, pollen: 72 } },
    frost: { about: 'Pale icy light climbs slowly above tall blue hedges with just a few drifting grains.', colors: ['#75ccff', '#354394', '#adeef2', '#fcfcff'], params: { radius: 0.35, pace: 0.84, trim: 0.62, rays: 22, pollen: 12 } },
    rose: { about: 'A quick pink dawn breaks low over a broad, closely cropped border.', colors: ['#ff748a', '#673875', '#ffc365', '#fff4da'], params: { pace: 0.47, climb: 1.4, span: 3, trim: 0.18, rays: 8 } },
  },
  build(fx) {
    const { radius, halo, rays, climb, pace, span, trim, pollen } = fx.p as Record<
      'radius' | 'halo' | 'rays' | 'climb' | 'pace' | 'span' | 'trim' | 'pollen', number>;
    const seed = fx.rand.range(1, 24);
    const start = fx.rand.range(-0.24, 0.02);
    const phase = fx.rand.range(-0.3, 0.3);
    const calm = fx.reduced;
    const ascent = (u: number) => step(u, 0.025, pace);
    const scale = (u: number) => step(u, 0, 0.095) * (1 - step(u, 0.8, 0.985));
    const fade = (u: number) => fx.look.solid > 0 ? 1 : 1 - step(u, 0.82, 0.97);
    const hedgeScale = (u: number) => 1.28 * scale(u);
    const sunX = (u: number) => start + (calm ? 0.06 : 0.31) * ascent(u);
    const sun = (u: number): [number, number] => [sunX(u) * scale(u),
      (-0.97 + climb * (calm ? 0.45 + 0.43 * ascent(u) : ascent(u))) * scale(u)];
    // Keep the lower rim within the hedge while the disc is still behind it.
    const bowSize = (u: number) => Math.min(halo * scale(u), 1.76 * scale(u) + sun(u)[1]);
    fx.shape(gardenHalo, {
      name: 'halo', pos: sun, alpha: fade, size: bowSize, color: 'primary', color2: 'secondary', color3: 'accent',
      glow: 0.48, p: { rays: Math.round(rays), phase: u => phase + (calm ? 0 : 0.14 * ascent(u)), spread: ascent },
    });
    fx.shape(disc, {
      name: 'sun', pos: sun, alpha: fade, size: u => radius * scale(u) / 0.59, color: 'accent', color2: 'core',
      glow: 0.35, p: { radius: 0.59, hole: -0.35, bloom: 0.7 },
    });
    // The rear row masks the lower sun; pollen drifts through the air in front of it.
    fx.shape(boxwood, {
      name: 'hedges', glow: 0, pos: u => [0, -0.7 * scale(u)], alpha: fade, size: [u => span * hedgeScale(u), u => 0.81 * hedgeScale(u)],
      color: 'secondary', color2: 'primary', color3: 'accent',
      p: { seed, trim, face: 1, sun: u => sunX(u) / span, light: u => 0.18 + 0.82 * ascent(u) },
    });
    fx.field({
      name: 'pollen', sprite: 'mote', at: 0.49, emit: 1.68, life: [0.62, 1.18], count: pollen * fx.intensity,
      from3d: { shape: 'box', at: [0, -0.44, 0.15], w: 1.53 * span, h: 0.54, d: 0.85 },
      speed: [0.04, 0.23], gravity: calm ? -0.24 : -1.13, drag: 0.62, dragZ: 0.76,
      flow: { strength: calm ? 0.03 : 0.15, scale: 1.8, z: 0.17 },
      size: [0.034, 0.078], sizeOver: u => 4 * u * (1 - u), color: ['primary', 'core', 'accent'], glow: 0.8,
    });
    fx.shape(boxwood, {
      name: 'hedges', glow: 0, pos: u => [0, -1.24 * scale(u)], alpha: fade, size: [u => 0.86 * span * hedgeScale(u), u => 0.57 * hedgeScale(u)],
      color: 'secondary', color2: 'primary', color3: 'primary',
      p: { seed: seed + 6, trim: trim * 0.65, face: 0.64, sun: u => sunX(u) / span, light: u => 0.1 + 0.47 * ascent(u) },
    });
    fx.sound('rise', { at: 0.25, volume: 0.19 });
    fx.sound('sparkle', { at: fx.duration * pace * 0.62, volume: 0.12 });
  },
});
