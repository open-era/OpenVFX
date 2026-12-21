import { defineEffect, fall, keys } from '../../core/index.ts';
import { quakeHouse } from '../../shapes/quake-house.ts';

export default defineEffect({
  id: 'destruction.roof-tile-quake',
  title: 'Shaking house with falling roof tiles',
  category: 'destruction',
  use: 'Play at the centre of a building when a tremor rocks its walls and knocks tiles off both eaves.',
  find: {
    en: ['shaking building falling tiles', 'earthquake shaking house', 'roof tiles tumbling off eaves', 'falling shingles', 'building tremor'],
    zh: ['房屋震动瓦片掉落', '地震楼房摇晃', '屋瓦掉落', '屋檐落瓦'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.8, extent: 2.85, extentMax: 3.45,
  kind: 'debris', objects: ['house'], elemental: true,
  params: {
    count: { default: 9, min: 4, max: 11, about: 'Number of loose tiles along the eaves.' },
    sway: { default: 0.12, min: 0.045, max: 0.17, about: 'Sideways displacement per unit of wall height.' },
    frequency: { default: 4.2, min: 2.6, max: 5.2, about: 'Rocking cycles per second during the first shock.' },
    pitch: { default: 0.45, min: 0.31, max: 0.54, about: 'Height of the tiled slope relative to the house half-size.' },
    size: { default: 0.132, min: 0.095, max: 0.16, about: 'Half-width of a falling tile.' },
    speed: { default: 1.38, min: 0.65, max: 1.95, about: 'Sideways speed of tiles thrown free of the roof.' },
    dust: { default: 9, min: 3, max: 16, about: 'Puffs of mortar dust blooming at each foundation corner.' },
  },
  variants: {
    aftershock: { about: 'A mild second jolt loosens just the corner tiles.', speed: 1.15, params: { count: 4, sway: 0.05, dust: 4, speed: 0.8 }, colors: ['#c5b498', '#66574d', '#fff2ac'] },
    clay: { about: 'A steep terracotta roof throws broad clay tiles in a slow roll.', colors: ['#f0c788', '#943f37', '#ff8b45'], params: { size: 0.142, pitch: 0.54, frequency: 2.9, speed: 1.85 } },
    violent: { about: 'A violent quake strips the eaves and kicks up heavy dust.', params: { count: 11, sway: 0.17, frequency: 5, dust: 16, pitch: 0.32 }, colors: ['#8193b3', '#39416a', '#ffd463'], shake: 1.5 },
  },
  build(fx) {
    const { count, sway, frequency, pitch, size, speed, dust } = fx.p as Record<'count' | 'sway' | 'frequency' | 'pitch' | 'size' | 'speed' | 'dust', number>;
    const k = Math.sqrt(fx.intensity);
    const r = 2.15 * k;
    const phase = fx.rand.range(-0.6, 0.6);
    const beats = keys([0, 0], [0.16, 1], [0.48, 0.52], [0.66, 0.88], [0.97, 0.24], [1.3, 0]);
    const lean = (t: number) => sway * beats(t) * Math.sin(phase + t * (fx.reduced ? 9 : 2 * Math.PI * frequency)) * (fx.reduced ? 0.14 : 1);
    const n = Math.round(count);
    const releases = Array.from({ length: n }, (_, i) => 0.16 + 0.68 * i / (n - 1) + fx.rand.range(-0.022, 0.022));
    const settle = keys([0, 0.84], [0.07, 1], [0.79, 1], [0.88, 0.85], [0.96, 0], [1, 0]);
    fx.shape(quakeHouse, {
      name: 'house', dur: fx.duration, size: u => r * settle(u), color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { pitch, lean: u => lean(u * fx.duration), shed: u => releases.filter(t => t <= u * fx.duration).length },
    });

    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'mortarDust', sprite: 'puff', at: 0.12, count: dust * fx.intensity, emit: 0.75,
        from: { shape: 'disc', at: [side * 0.56 * r, -0.735 * r], r: 0.115 * k }, life: [0.38, 0.76],
        dir: side < 0 ? Math.PI : 0, spread: 0.64, speed: [0.8 * k, 1.85 * k], drag: 1.6, gravity: -1.85 * k,
        size: [0.14 * k, 0.3 * k], sizeOver: keys([0, 0.2], [0.35, 1], [0.67, 0.85], [1, 0]),
        color: ['secondary', 'primary', 'core'], alphaOver: fall(0.28), glow: 0,
      });
    }

    // Detach each tile at the sheared position of its slot, not the resting roofline.
    for (let i = 0; i < n; i++) {
      const at = releases[i]!;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (5 - Math.floor(i / 2)) * 0.15 + lean(at) * 1.02;
      const kick = speed * k * fx.rand.range(0.69, 1.06) * (fx.reduced ? 0.52 : 1);
      const tile = size * k * fx.rand.range(0.87, 1.14) / Math.sqrt(fx.look.chunk);
      fx.sprites({
        name: 'eaveChips', sprite: 'shard', at, count: 2 * fx.intensity, life: [0.28, 0.48],
        from: { shape: 'point', at: [x * r, 0.24 * r] }, dir: side < 0 ? Math.PI : 0, spread: 1.25,
        speed: [kick * 0.55, kick * 1.45], gravity: 13 * k, spin: [-8, 8], size: [tile * 0.28, tile * 0.48],
        sizeOver: fall(0.46), color: ['core', 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'tiles', sprite: 'square', at, count: fx.intensity, life: 0.69,
        from: { shape: 'point', at: [x * r, 0.24 * r] }, dir: side < 0 ? Math.PI : 0, spread: 0.15,
        speed: kick, gravity: 11.5 * k, rot: fx.rand.range(-0.32, 0.32), spin: side * fx.rand.range(5, 11) * (fx.reduced ? 0.25 : 1),
        aspect: 1.45, size: tile, sizeOver: fall(0.86), color: ['accent', 'core', 'accent', 'core'], glow: 0.22,
        alphaOver: fall(0.86),
      });
    }
    fx.feel({ at: 0.14, shake: 0.22 });
    fx.feel({ at: 0.61, shake: 0.12 });
    fx.sound('hit', { at: 0.12, pitch: 0.56, volume: 0.7 });
    fx.sound('hit', { at: 0.63, pitch: 0.7, volume: 0.45 });
    fx.sound('hit', { at: 0.83, pitch: 1.52, volume: 0.24 });
  },
});
