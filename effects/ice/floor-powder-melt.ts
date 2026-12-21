import { defineEffect, ease } from '../../core/index.ts';
import { floorJoints, loosePowder, meltFilm, thawCrust } from '../../shapes/floor-powder-melt.ts';

const smooth = (v: number) => ease.smooth(Math.max(0, Math.min(1, v)));

export default defineEffect({
  id: 'ice.floor-powder-melt',
  title: 'White powder melts off the floor',
  category: 'ice',
  use: 'Place at the centre of a dusting of frozen powder as it melts into a shrinking wet patch; hide the tile joints over an existing floor.',
  find: {
    en: ['white powder melts off floor', 'snow dust thawing on tiles', 'frost dissolves into a puddle', 'melting powder on the ground', 'snow residue melts away'],
    zh: ['地板上的白色粉末融化', '瓷砖上的积雪消融', '地面冰霜化成水洼', '雪粉融化消失'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2,
  extent: 1.8, extentMax: 2.35,
  kind: 'creep', objects: ['floor'],
  params: {
    radius: { default: 1.75, min: 1.1, max: 2.3, about: 'Half width of the area dusted with loose powder.' },
    depth: { default: 0.66, min: 0.46, max: 0.91, about: 'Depth of the spill relative to its width.' },
    count: { default: 16, min: 9, max: 24, about: 'Number of grain clusters per radius of the spill.' },
    grain: { default: 0.29, min: 0.18, max: 0.4, about: 'Coarseness of the powder and its outlying granules.' },
    roughness: { default: 0.94, min: 0.4, max: 1.3, about: 'How deeply the thaw cuts into the sides of the powder bank.' },
    meltTime: { default: 1.06, min: 0.65, max: 1.32, about: 'Seconds for the last island of powder to melt.' },
    spread: { default: 0.71, min: 0.51, max: 0.76, about: 'Radius of the liquid film as a fraction of the dusted area.' },
  },
  variants: {
    dusting: { about: 'Fine grains on a narrow strip of floor melt almost immediately.', params: { depth: 0.46, count: 23, grain: 0.19, meltTime: 0.66, spread: 0.54 }, speed: 1.24 },
    slush: { about: 'A thick blue-white drift breaks into coarse slush and leaves a broad pool.', params: { depth: 0.85, roughness: 1.28, grain: 0.39, count: 10, meltTime: 1.3 }, colors: ['#79cbed', '#325977', '#d4f2fa', '#ffffff'] },
    salt: { about: 'A small scattering of warm salt crystals dissolves directly on the game floor.', parts: { floor: { off: true } }, params: { radius: 1.24, count: 12, grain: 0.36, spread: 0.52 }, colors: ['#e6bb86', '#7e635b', '#f8ead3', '#fffaf0'] },
    echoPool: { about: 'A ringing chime sends a smooth, mirror-bright snowmelt pool spreading wide across the floor.', params: { radius: 1.9, depth: 0.6, count: 14, grain: 0.22, roughness: 0.42, meltTime: 1.24, spread: 0.76 }, colors: ['#3fc6ea', '#06203d', '#ffffff', '#ffffff'], parts: { water: { brightness: 1.22, saturation: 1.35, size: 1.03 }, powder: { brightness: 1.06 } }, sounds: { hit: 'chime' }, pitch: 1.6, volume: 2.4, speed: 0.86 },
  },
  build(fx) {
    const { radius, depth, count, grain, roughness, meltTime, spread } = fx.p as Record<'radius' | 'depth' | 'count' | 'grain' | 'roughness' | 'meltTime' | 'spread', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const size = [r, r * depth] as const;
    const seed = fx.rand.range(0.4, 9.6);
    const dryAt = 0.68 * meltTime;
    const end = 1.78;
    const floorSize = (u: number) => r * smooth((1 - u) / 0.32);
    fx.shape(floorJoints, {
      name: 'floor', space: 'ground', dur: 1.82, size: [floorSize, u => floorSize(u) * depth],
      color: 'secondary', color2: 'primary', glow: 0,
      p: { reach: 0.89 },
    });
    fx.shape(meltFilm, {
      name: 'water', space: 'ground', dur: end, size, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { seed, rough: roughness, reach: u => 0.36 + (spread - 0.36) * smooth(u * end / dryAt),
        drain: u => 1.2 * smooth((u * end - dryAt) / (end - dryAt)) },
    });
    fx.shape(thawCrust, {
      name: 'powder', space: 'ground', dur: meltTime, size, material: 'ice', color: 'core', color2: 'accent', color3: 'primary', glow: 0,
      p: { seed, rough: roughness, grit: 13 / grain, thaw: u => 0.105 + 0.94 * u },
    });
    fx.shape(loosePowder, {
      name: 'grains', space: 'ground', dur: meltTime * 1.1, size, material: 'ice', color: 'core', color2: 'accent', glow: 0,
      p: { seed, cells: Math.round(count), grain, thaw: u => u * u },
    });
    fx.sound('hit', { at: meltTime * 0.46, pitch: 1.6, volume: 0.08 });
  },
});
