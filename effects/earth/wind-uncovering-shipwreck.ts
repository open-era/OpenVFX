import { defineEffect, fade } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { scouredDune, strandedHull } from '../../shapes/earth-wind-uncovering-shipwreck.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

export default defineEffect({
  id: 'earth.wind-uncovering-shipwreck',
  title: 'Wind uncovering a buried shipwreck',
  category: 'earth',
  use: 'Play at the keel of a wreck when a gust strips the dune off its broken timbers.',
  find: {
    en: ['wind uncovering buried shipwreck', 'sand blowing off a wrecked hull', 'desert gale reveals a stranded sailing ship', 'unearth a buried boat'],
    zh: ['风吹开沙丘露出沉船', '风沙散去露出破船', '沙漠中埋藏的船骸', '狂风吹走船身积沙'],
  },
  events: ['spawn', 'chest.open'], timing: 'once', duration: 2.8,
  extent: 2.65, extentMax: 3.35, center: [0.14, 0.75],
  kind: 'sweep', objects: ['wreck'], elemental: true,
  params: {
    radius: { default: 2.2, min: 1.65, max: 2.65, about: 'Half span of the sandbank in world units.' },
    beam: { default: 0.8, min: 0.63, max: 0.86, about: 'Length of the hull relative to the dune.' },
    rake: { default: 0.19, min: 0.06, max: 0.38, about: 'Backwards lean of the broken mast.' },
    height: { default: 0.83, min: 0.61, max: 0.91, about: 'Height of the dune before the gust arrives.' },
    sweep: { default: 1.46, min: 1.05, max: 1.74, about: 'Seconds for the slip face to cross the ship.' },
    count: { default: 380, min: 130, max: 720, about: 'Number of grains lifted along the retreating ridge.' },
    speed: { default: 1.64, min: 0.92, max: 2.1, about: 'Speed of airborne sand in dune radii per second.' },
  },
  variants: {
    sandstorm: { about: 'A dense ochre squall tears through a tall dune.', colors: ['#e09a49', '#653937', '#ffe190'], params: { count: 720, speed: 2.1, height: 0.9, sweep: 1.07 } },
    skiff: { about: 'A small fishing boat appears under a thin drift of pale sand.', scale: 0.75, params: { beam: 0.64, height: 0.63, count: 165, rake: 0.08 }, colors: ['#ffce88', '#295862', '#ffffc4'] },
    ghostShip: { about: 'A long, listing wreck emerges slowly through silvery moonlit grit.', speed: 0.78, params: { rake: 0.37, beam: 0.86, speed: 1.1, sweep: 1.71 }, colors: ['#79c7ca', '#343064', '#eaffea'] },
  },
  build(fx) {
    const { radius, beam, rake, height, sweep, count, speed } = fx.p as Record<'radius' | 'beam' | 'rake' | 'height' | 'sweep' | 'count' | 'speed', number>;
    const phase = fx.rand.angle();
    const r = radius * Math.sqrt(fx.intensity);
    const dur = 2.72;
    const start = 0.18;
    const size = (u: number) => r * smooth(u / 0.065) * (1 - smooth((u - 0.795) / 0.155));
    const front = (u: number) => -1.16 + 2.38 * Math.min(1, Math.max(0, (dur * u - start) / sweep));
    fx.shape(disc, {
      name: 'sandbar', space: 'ground', dur, size: [u => 1.05 * size(u), u => 0.155 * size(u)],
      color: 'secondary', color2: 'accent', p: { radius: 0.79, hole: -0.1 }, glow: 0,
    });
    fx.shape(strandedHull, {
      name: 'wreck', dur, size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { beam, rake, phase: u => phase + (fx.reduced ? 0.4 : 1.6) * Math.sin(15 * u) },
    });
    fx.shape(scouredDune, {
      name: 'dune', dur, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { front, height, phase },
    });

    // Sample successive slices of the slip face. Each box spans the depth of the crest,
    // not the whole vessel, so the last grains leave at the bow rather than the stern.
    const slices = 8;
    for (let i = 0; i < slices; i++) {
      const x = -0.9 + (i + 0.5) * 1.8 / slices;
      const bank = 1 - 1.14 * x * x;
      const y = bank * (0.09 + height * 0.68 * (0.98 - 0.24 * Math.abs(x + 0.22)));
      const at = start + sweep * (x + 0.96) / 2.38;
      const drift = (fx.reduced ? 0.45 : 1) * r * speed * (1 - 0.6 * smooth((x - 0.1) / 0.8));
      const reach = (fx.reduced ? 0.39 : 0.72) * (1 - 0.55 * smooth((x - 0.12) / 0.7));
      if (i % 2 === 0) fx.ribbon({
        name: 'gust', at, dur: 0.58 / Math.sqrt(speed), segments: 22,
        path: (s, u) => [r * (x - 0.15 + reach * s),
          r * (y + 0.055 * Math.cos(phase + i) + 0.14 * s + 0.062 * Math.sin(5 * s - 2 * u + phase + i))],
        width: u => 0.026 * r * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
        head: u => smooth(u / 0.65), tail: u => smooth((u - 0.27) / 0.73),
        color: ['primary', 'accent', 'core'], glow: 0.14,
      });
      fx.field({
        name: 'grains', at, emit: sweep * 1.17 / slices, count: count * fx.intensity / slices,
        from3d: { shape: 'box', at: [x * r, y * r, 0], w: 1.9 * r / slices, h: 0.26 * bank * r, d: 0.38 * r },
        dir: 0.21, spread: 0.56, tilt: 0.12 * Math.sin(i + phase), speed: [0.52 * drift, drift],
        gravity: 1.25 * r, drag: 0.66, flow: { strength: r * 0.09, scale: 0.36, z: 0.19 },
        life: [0.24, 0.51], sprite: 'mote', size: [0.009 * r, 0.024 * r], aspect: [1, 2.3],
        sizeOver: fade(0.08, 0.35), color: ['accent', 'core', 'primary', 'secondary'], glow: 0.09,
      });
    }
    fx.sound('whoosh', { at: start, volume: 0.56, pitch: 0.82 });
    fx.sound('rise', { at: start + sweep * 0.65, volume: 0.26, pitch: 0.72 });
    fx.signal('uncovered', start + sweep);
  },
});
