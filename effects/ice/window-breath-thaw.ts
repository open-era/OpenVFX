import { defineEffect, keys } from '../../core/index.ts';
import { warmExhale, windowRime } from '../../shapes/window-breath-thaw.ts';

export default defineEffect({
  id: 'ice.window-breath-thaw',
  title: 'Breath on a frosted window',
  category: 'ice',
  use: 'Place at eye level on a frozen pane when a warm breath melts a peephole through the frost.',
  find: {
    en: ['breath melts feathery window frost', 'exhale on frozen glass', 'warm breath clears a patch of frost', 'window ice ferns thaw into droplets'],
    zh: ['哈气融化窗花', '对着结霜的玻璃哈气', '冰窗上融出一小片透明玻璃', '羽毛状冰霜化成水珠'],
  },
  timing: 'once', duration: 2.6, extent: 2.65, extentMax: 3.55,
  events: ['spell.cast'], elemental: true, kind: 'creep', objects: [],
  params: {
    radius: { default: 2.4, min: 1.6, max: 3.25, about: 'Half width of the frosted area on the pane.' },
    fans: { default: 4, min: 2, max: 6, about: 'Number of ice ferns per half width.' },
    grain: { default: 1, min: 0.55, max: 1.65, about: 'Thickness of the feather shafts and their needles.' },
    opening: { default: 0.62, min: 0.37, max: 0.81, about: 'Width of the clear patch relative to the frost.' },
    puff: { default: 0.86, min: 0.52, max: 1.2, about: 'Duration in seconds of the warm exhalation.' },
    spread: { default: 0.72, min: 0.4, max: 1, about: 'Height of the breath fan relative to its length.' },
    drops: { default: 16, min: 6, max: 28, about: 'Number of water beads that collect around the opening.' },
  },
  variants: {
    peephole: { about: 'A brief puff clears a small spot in dense frost.', params: { opening: 0.39, puff: 0.55, fans: 5.7, drops: 8, spread: 0.44 } },
    deepBreath: { about: 'A long exhale melts a wide opening and leaves heavy condensation.', params: { opening: 0.81, puff: 1.16, spread: 0.97, drops: 28, fans: 2.9 } },
    moonlit: { about: 'Slender silver ferns flank a cold blue opening in a night window.', colors: ['#83c9ef', '#253766', '#bbfaff', '#efffff'], params: { fans: 2.4, grain: 0.64, drops: 10 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, fans, grain, opening, puff, spread, drops } = fx.p as Record<'radius' | 'fans' | 'grain' | 'opening' | 'puff' | 'spread' | 'drops', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const size = [r, r * 0.86] as const;
    const contact = puff * 0.26;
    const clear = puff * 0.86 + 0.22;
    // Melt the centre first, leave the rim in place to frame the view, then
    // let the last thin corners dissolve outwards rather than scaling the pane.
    const reach = keys([0, -0.14], [contact / 2.4, -0.06], [(contact + 0.18) / 2.4, opening * 0.49],
      [clear / 2.4, opening], [0.69, opening * 1.04], [0.84, 0.98], [0.99, 1.58]);
    const field = { phase, fans, grain, reach };
    const coolFilm = fx.look.solid > 0 && !fx.look.element && !fx.recoloured('film');
    const coolFerns = fx.look.solid > 0 && !fx.look.element && !fx.recoloured('ferns');
    fx.shape(windowRime, { name: 'film', dur: 2.4, facing: 'upright', pos: [0, 0, -0.02], size, color: coolFilm ? 'accent' : 'secondary', color2: coolFilm ? 'core' : 'primary', color3: 'accent', glow: 0,
      p: { ...field, layer: 0 } });
    fx.shape(windowRime, { name: 'ferns', dur: 2.4, facing: 'upright', pos: [0, 0, 0.05], size, color: coolFerns ? 'core' : 'accent', color2: coolFerns ? 'accent' : 'primary', color3: 'core', glow: 0.09,
      p: { ...field, layer: 1 } });
    fx.shape(warmExhale, { name: 'breath', dur: puff, facing: 'upright',
      pos: (u) => [-0.32 * r, -0.14 * r, (0.72 - 0.56 * Math.min(1, u * 1.3)) * r * 0.42],
      size: [0.69 * r, 0.69 * r * spread],
      color: 'accent', color2: 'core', glow: 0.12, p: { phase, roll: fx.reduced ? 0.16 : 1 } });

    const n = Math.round(drops * fx.intensity);
    for (let i = 0; i < n; i++) {
      const angle = phase + i * 2.4 + 0.37 * Math.sin(i * 5.7 + phase);
      const f = 0.48 + 0.46 * Math.abs(Math.sin(phase + i * 7.1));
      const x = r * (Math.cos(angle) * opening * f / 0.96 - 0.056);
      const y = r * 0.86 * (Math.sin(angle) * opening * f / 1.16 - 0.04);
      const at = contact + (clear - contact) * (f - 0.19) + 0.12;
      const life = 2.27 - at - 0.23 * (i % 4) / 3;
      fx.sprites({ name: 'beads', at, count: 1, life, sprite: 'mote', from: { shape: 'point', at: [x, y] },
        depthOffset: (p) => 0.065 + 0.045 * p.r[3],
        speed: 0, gravity: r * (fx.reduced ? 0.08 : 0.24 + 0.25 * (i % 3)), drag: 1.6,
        size: [0.018 * r, 0.043 * r], sizeOver: keys([0, 0], [0.21, 1], [0.71, 0.88], [1, 0]),
        aspect: [1.04, 1.64], rot: 1.57, color: ['accent', 'core', 'primary'], glow: 0.2 });
    }
    fx.sound('whoosh', { pitch: 0.82, volume: 0.28 });
    fx.sound('rain', { at: clear, volume: 0.16, pitch: 1.5 });
  },
});
