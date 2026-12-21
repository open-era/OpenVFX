import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { dustedEnamel } from '../../shapes/dusted-enamel.ts';

export default defineEffect({
  id: 'ambient.dust-dulls-gloss',
  title: 'Dust dulls glossy black',
  category: 'ambient',
  use: 'Centre on a polished black panel as airborne dust settles and obscures the reflection of a window.',
  find: {
    en: ['grey dust dulls glossy black', 'gray dust settling on black lacquer', 'dust film dims highlights', 'polished surface turns matte', 'powder coating shiny enamel'],
    zh: ['灰尘落在黑色亮面上', '积灰使反光变暗', '黑漆蒙尘', '光泽变哑光'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 3, center: [0, 0.39], extent: 2.15, extentMax: 2.8,
  kind: 'motes', objects: ['panel'],
  params: {
    radius: { default: 2.1, min: 1.35, max: 2.7, about: 'Half-width of the projected panel and shower.' },
    depth: { default: 0.62, min: 0.4, max: 0.84, about: 'Front-to-back depth relative to panel width.' },
    gloss: { default: 1, min: 0.52, max: 1.6, about: 'Width of the two clean window reflections.' },
    count: { default: 138, min: 54, max: 240, about: 'Number of airborne particles in the settling cloud.' },
    grain: { default: 1, min: 0.62, max: 1.65, about: 'Size of the suspended grains and coarseness of the deposit.' },
    settle: { default: 1.75, min: 1.05, max: 2.18, about: 'Seconds for the dust shower to finish coating the face.' },
    coverage: { default: 1, min: 0.46, max: 1.25, about: 'Final thickness of powder obscuring the gloss.' },
  },
  variants: {
    faintHaze: { about: 'A few fine grains leave a faint haze with the window still visible.', params: { count: 58, grain: 0.68, coverage: 0.51, gloss: 1.48, settle: 2.1 } },
    ashFall: { about: 'A thick shower of coarse ash quickly buries a wide lacquered surface.', params: { grain: 1.48, count: 213, coverage: 1.21, depth: 0.45, radius: 2.48, settle: 1.24 } },
    redClay: { about: 'Dry terra-cotta dust settles on a small dark tile.', colors: ['#c87247', '#482433', '#ffcb89', '#ffefd1'], params: { radius: 1.5, depth: 0.81, gloss: 0.64, grain: 1.24 }, speed: 0.82 },
  },
  build(fx) {
    const { radius, depth, gloss, count, grain, settle, coverage } = fx.p as Record<
      'radius' | 'depth' | 'gloss' | 'count' | 'grain' | 'settle' | 'coverage', number>;
    const width = radius * Math.sqrt(fx.intensity);
    const height = width * depth;
    const salt = fx.rand.range(0.1, 8.9);
    const tilt = fx.rand.range(-0.05, 0.05);
    const shut = (u: number) => ease.smooth(clamp01(Math.min(u / 0.08, (0.97 - u) / 0.19)));
    // Share the closing motion between the geometry and its mask to keep a margin for soft edges.
    const aperture = (u: number) => Math.sqrt(shut(u));
    const size = [(u: number) => width * aperture(u), (u: number) => height * aperture(u)] as const;
    const slide = fx.reduced ? 0.02 : 0.19;
    const slip = (u: number) => tilt + slide * (0.5 - ease.smooth(clamp01(u * 1.7)));
    const load = (u: number) => coverage * clamp01(((u * fx.duration - 0.055) / settle - 0.32) / 0.68);
    fx.shape(dustedEnamel, {
      name: 'panel', size, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { aperture, salt, slip, gloss, neutral: fx.recoloured('panel') ? 0 : 1 },
    });
    fx.shape(dustedEnamel, {
      name: 'powder', size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { aperture, coat: 1, salt, grain, load, neutral: fx.recoloured('powder') ? 0 : 1 },
    });

    // Each row starts one fall above its own landing strip. Wind can carry motes off the panel.
    const natural = !fx.recoloured('motes');
    const dustSize = grain * Math.min(1, radius / 2.1) / Math.sqrt(fx.look.chunk);
    for (let row = 0; row < 4; row++) {
      const band = (row - 1.5) * 0.28;
      const drop = width * (fx.reduced ? 0.27 : 0.63) * fx.rand.range(0.79, 1.04);
      const life = settle * (0.34 + 0.044 * row);
      fx.sprites({
        name: 'motes', sprite: 'mote', count: count * 0.25 * fx.intensity, at: 0.055,
        emit: settle - life, life, gravity: 2 * drop / (life * life), speed: 0,
        from: { shape: 'box', w: width * (1.51 - band * 0.24), h: 0.26 * height, at: [band * width * 0.11, drop + band * height] },
        wobble: { amp: drop * 0.048, freq: 5.4 }, size: [0.033 * dustSize, (fx.look.solid > 0 ? 0.067 : 0.096) * dustSize],
        sizeOver: u => ease.smooth(clamp01(Math.min(u / 0.18, (1 - u) / 0.14))),
        color: row % 2 === 0 ? ['accent', 'secondary', 'secondary'] : ['primary', 'accent', 'primary'], glow: 0,
        each(p) {
          if (natural) {
            const grey = Math.max(...p.rgb) * (0.58 + 0.32 * p.r[1]);
            p.rgb[0] = p.rgb[1] = p.rgb[2] = grey;
          }
        },
      });
    }
    fx.sound('hit', { at: settle * 0.39, volume: 0.045, pitch: 0.72 });
  },
});
