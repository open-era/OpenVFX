import { defineEffect, keys } from '../../core/index.ts';
import { coalCrust } from '../../shapes/coal-crust.ts';

export default defineEffect({
  id: 'fire.creeping-ash-over-coals',
  title: 'Creeping ash over coals',
  category: 'fire',
  use: 'Place on the campfire at the end of a run as a powdery crust spreads over the coals and chokes out their glow.',
  find: {
    en: ['creeping ash over coals', 'ash spreading across embers', 'dying charcoal fire', 'coals turning to ash', 'cooling hearth'],
    zh: ['炉灰蔓延', '炭火覆灰', '余烬冷却', '炭火逐渐熄灭'],
  },
  events: ['game.over'],
  timing: 'once',
  duration: 3.6,
  extent: 2.1,
  extentMax: 2.8,
  kind: 'creep',
  objects: ['coals'],
  elemental: true,
  params: {
    radius: { default: 2, min: 1.3, max: 2.7, about: 'Half-width of the hearth area.' },
    depth: { default: 0.68, min: 0.45, max: 0.92, about: 'Depth of the coal bed relative to its width.' },
    grain: { default: 3.6, min: 2.4, max: 5.6, about: 'Number of coal faces per radius.' },
    heat: { default: 1, min: 0.6, max: 1.5, about: 'Strength of the glow in exposed fissures.' },
    roughness: { default: 0.34, min: 0.12, max: 0.65, about: 'How far tongues of ash stray ahead of the advancing edge.' },
    spreadTime: { default: 0.72, min: 0.48, max: 0.8, about: 'Fraction of the play the ash takes to cover the coals.' },
    flakes: { default: 25, min: 8, max: 52, about: 'Number of drifting flakes stirred up by the last breath of heat.' },
  },
  variants: {
    forge: { about: 'Cover a broad, fiercely glowing forge with fine clinker.', params: { radius: 2.5, heat: 1.45, grain: 5.2, flakes: 45 }, colors: ['#fa5924', '#721f14', '#ffc747'] },
    lastCoal: { about: 'Leave only a small knot of cooling charcoal with a few flecks of ash.', params: { radius: 1.35, grain: 2.4, flakes: 9, heat: 0.72 }, speed: 0.76 },
    gust: { about: 'Sweep a ragged tongue of ash quickly across a shallow grate.', params: { depth: 0.46, spreadTime: 0.49, roughness: 0.62, flakes: 50 }, speed: 1.3 },
    sandstorm: {
      about: 'Blow a dense veil of pale sand across the coals, dimming the embers beneath.',
      params: { radius: 2.15, depth: 0.62, heat: 0.6, roughness: 0.42, spreadTime: 0.6, flakes: 52 },
      colors: ['#e8b96a', '#7c4e26', '#fff0c0'],
      speed: 1.5,
      parts: { flakes: { colors: ['#ffe9b0', '#e6b264', '#fff6dc'], density: 1.6, size: 1.45 } },
    },
  },
  build(fx) {
    const { radius, depth, grain, heat, roughness, spreadTime, flakes } = fx.p as Record<
      'radius' | 'depth' | 'grain' | 'heat' | 'roughness' | 'spreadTime' | 'flakes', number>;
    const key = 1 + 12 * fx.rand.next();
    const end = keys([0, 1], [0.82, 1], [0.92, 0.9], [0.985, 0], [1, 0]);
    const width = (u: number) => radius * end(u);
    const bed = {
      space: 'ground' as const, dur: 3.6, size: [width, (u: number) => width(u) * depth] as const,
      glow: 0,
    };
    const surface = {
      grain, roughness, key, heat: heat * Math.sqrt(fx.intensity),
      front: (u: number) => -0.93 + 2.09 * Math.min(1, u / spreadTime),
      clear: keys([0, -0.1], [0.78, -0.1], [0.96, 1.1], [1, 1.1]),
    };
    fx.shape(coalCrust, {
      ...bed, name: 'coals', color: 'primary', color2: 'secondary', color3: 'accent', p: surface,
    });
    fx.shape(coalCrust, {
      ...bed, name: 'ash', color: 'primary', color2: 'secondary', color3: fx.recoloured('ash') ? 'accent' : 'core',
      p: { ...surface, ash: 1, tint: fx.recoloured('ash') ? 1 : 0.09 },
    });
    // Emit in small groups along the moving front, never from the cooled rear of the bed.
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.27;
      fx.sprites({
        name: 'flakes', sprite: 'shard', at: (x + 0.93) / 2.09 * spreadTime * 3.6,
        count: flakes * fx.intensity / 5, emit: 0.25, life: [0.32, 0.7],
        from: { shape: 'disc', at: [x * radius, 0], r: radius * depth * 0.24 },
        dir: 0.95, spread: 1.3, gravity: fx.reduced ? -0.65 : -3.6, speed: [0.32, 0.86], drag: 1.1,
        rot: [0, Math.PI], spin: fx.reduced ? 0 : [-5, 5], size: [0.055, 0.095], aspect: [1, 1.7],
        sizeOver: keys([0, 0], [0.18, 1], [0.58, 0.75], [1, 0]), color: ['accent', 'core', 'secondary'], glow: 0.18,
      });
    }
    fx.sound('pop', { at: 0.17, volume: 0.24, pitch: 0.78 });
    fx.sound('whoosh', { at: 1.15 * spreadTime, volume: 0.16, pitch: 0.58 });
  },
});
