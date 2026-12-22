import { defineEffect } from '../../core/index.ts';
import { bentPortrait, lookingGlass, mirrorGleam } from '../../shapes/anamorphic-mirror-face.ts';

type Builder = Parameters<typeof defineEffect>[0]['build'];

function mirror(fx: Parameters<Builder>[0], calm: boolean) {
  const { radius, rim, width, bend, drift, speed, band, flutes } = fx.p as Record<'radius' | 'rim' | 'width' | 'bend' | 'drift' | 'speed' | 'band' | 'flutes', number>;
  const phase = fx.rand.range(0, Math.PI * 2);
  const strength = radius * Math.sqrt(fx.intensity);
  const angle = (u: number) => phase + (calm ? 0.23 : speed) * Math.PI * 2 * u;
  const size = (u: number) => {
    const v = Math.max(0, Math.min(1, u / 0.17, (0.98 - u) / 0.21));
    return strength * v * v * (3 - 2 * v);
  };
  const shared = { size, dur: 2.8, glow: 0, facing: 'upright' as const };
  const glass = { rim, flutes: Math.round(flutes), turn: (u: number) => 0.65 * Math.sin(angle(u)) };
  fx.shape(lookingGlass, {
    ...shared, name: 'mirror', pos: u => [0, 0, -0.095 * size(u)],
    color: 'secondary', color2: 'secondary', color3: 'accent', p: glass,
  });
  fx.shape(lookingGlass, {
    ...shared, name: 'mirror', pos: u => [0, 0, -0.04 * size(u)],
    color: 'primary', color2: 'secondary', color3: 'accent', p: glass,
  });
  fx.shape(bentPortrait, {
    ...shared, name: 'reflection', pos: [0, 0, 0],
    color: 'primary', color2: 'secondary', color3: 'core',
    p: {
      edge: 1 - rim, width, bend: bend * (calm ? 0.65 : 1), crest: angle,
      offset: u => drift * Math.sin(angle(u) - 0.9) * (calm ? 0.28 : 1),
      gaze: u => 0.046 * Math.cos(angle(u)),
      lid: u => 1 - 0.96 * Math.exp(-Math.pow((u - 0.57) / 0.027, 2)),
    },
  });
  fx.shape(mirrorGleam, {
    ...shared, name: 'gleam', pos: u => [0, 0, 0.045 * size(u)],
    color: 'accent', color2: 'core',
    p: { edge: 1 - rim, band, travel: u => calm ? -0.62 + 0.1 * u : 0.77 * Math.sin(5.4*u - 1.2) },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0]);
}

export default defineEffect({
  id: 'light.anamorphic-mirror-face',
  title: 'Anamorphic mirror reflection of a face',
  category: 'light',
  use: 'Center on a magic mirror to show a blinking face stretching and twisting as it looks through the glass.',
  find: {
    en: ['anamorphic mirror reflection face', 'funhouse mirror', 'warped portrait', 'distorted face in glass', 'haunted looking glass'],
    zh: ['变形镜中的人脸', '哈哈镜倒影', '扭曲面孔', '魔镜映像'],
  },
  events: ['spell.cast'],
  timing: 'once', duration: 2.8, extent: 2, extentMax: 2.6,
  kind: 'reflect', objects: ['mirror'],
  params: {
    radius: { default: 2, min: 1.3, max: 2.6, about: 'Half-height of the mirror and its reflection in world units.' },
    rim: { default: 0.11, min: 0.07, max: 0.19, about: 'Fraction of the glass taken up by the metal bevel.' },
    width: { default: 1, min: 0.72, max: 1.24, about: 'Horizontal magnification of the reflected portrait.' },
    bend: { default: 0.44, min: 0.12, max: 0.65, about: 'How strongly the curved glass pinches and stretches the face.' },
    drift: { default: 0.09, min: 0.02, max: 0.17, about: 'Distance the face sways from the center of the glass.' },
    speed: { default: 1.2, min: 0.5, max: 2.1, about: 'Number of lens waves that travel across the face.' },
    band: { default: 0.08, min: 0.035, max: 0.17, about: 'Width of the reflected window streaks.' },
    flutes: { default: 24, min: 8, max: 40, about: 'Number of facets catching light around the bevel.' },
  },
  variants: {
    funhouse: { about: 'A broad carnival reflection bends rapidly across a narrow rim.', params: { bend: 0.64, width: 1.21, speed: 1.85, rim: 0.075 }, colors: ['#ffab51','#84215f','#44e7dc'] },
    ghost: { about: 'A long pale face peers slowly through a misty blue silvering.', params: { width: 0.74, speed: 0.55, drift: 0.04, band: 0.15 }, colors: ['#86e6dd','#283270','#c6efff'], speed: 0.78 },
    locket: { about: 'A small gilded keepsake holds a steadier reflection behind a heavy bevel.', scale: 0.68, params: { rim: 0.18, bend: 0.18, flutes: 12 }, colors: ['#ffd782','#813745','#f2ad3f'] },
  },
  build(fx) { mirror(fx, false); },
  reduced(fx) { mirror(fx, true); },
});
