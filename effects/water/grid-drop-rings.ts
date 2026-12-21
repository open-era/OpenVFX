import { defineEffect, ease, keys } from '../../core/index.ts';
import { gridCrest, gridRaindrop } from '../../shapes/water-grid-drop-rings.ts';

export default defineEffect({
  id: 'water.grid-drop-rings', category: 'water', title: 'Water drops making grid rings',
  use: 'Place at the waterline where three drops strike in sequence and send interlocking square ripples across a tiled pool.',
  find: {
    en: ['water drops making grid rings', 'square raindrop ripples', 'tiled water waves', 'digital rain splash', 'pixel grid pond rings'],
    zh: ['水滴激起网格涟漪', '方形水波纹', '像素雨滴', '水面方格波环'],
  },
  events: ['water.splash'], kind: 'rings', objects: [], elemental: true,
  timing: 'once', duration: 1.65, extent: 2.32, extentMax: 3.04, center: [0, 0.14],
  params: {
    radius: { default: 1.14, min: 0.8, max: 1.5, about: 'Half span of the outer square at full reach.' },
    spacing: { default: 1.04, min: 0.72, max: 1.36, about: 'Spacing between adjacent drops on the waterline.' },
    width: { default: 0.15, min: 0.09, max: 0.2, about: 'Thickness of the leading water crest.' },
    tiles: { default: 8, min: 4, max: 13, about: 'Number of wet grid cells along each edge.' },
    gap: { default: 0.12, min: 0.02, max: 0.38, about: 'Fraction of a cell left dry between reflections.' },
    dropSize: { default: 0.19, min: 0.13, max: 0.26, about: 'Half width of each falling bead before its impact.' },
    height: { default: 1.61, min: 0.93, max: 2.15, about: 'Height at which the falling beads appear.' },
    interval: { default: 0.166, min: 0.085, max: 0.21, about: 'Seconds between drops landing on adjacent cells.' },
    count: { default: 12, min: 5, max: 24, about: 'Number of small beads kicked up by each impact.' },
  },
  variants: {
    drizzle: { about: 'Small beads make fine, slow ripples on distant water.', speed: 0.83, params: { radius: 0.82, dropSize: 0.13, width: 0.09, count: 6, interval: 0.21 } },
    downpour: { about: 'Three heavy drops land close together and throw a high fan of spray.', speed: 1.18, params: { interval: 0.09, dropSize: 0.26, count: 23, width: 0.165, radius: 1.46 } },
    mosaic: { about: 'Broad separated squares light up like a mosaic floor under rain.', params: { tiles: 5, gap: 0.36, spacing: 1.25, width: 0.16 }, colors: ['#32d3d9', '#2656b8', '#ffe19a'] },
  },
  build(fx) {
    const { radius, spacing, width, tiles, gap, dropSize, height, interval, count } = fx.p as Record<
      'radius' | 'spacing' | 'width' | 'tiles' | 'gap' | 'dropSize' | 'height' | 'interval' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const side = fx.rand.next() < 0.5 ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const x = (i === 0 ? 0 : i === 1 ? side : -side) * spacing * k;
      const at = i * interval;
      const hit = at + 0.32;
      const phase = fx.rand.next();
      const size = dropSize * k * (i ? 0.88 : 1.08) * (0.94 + 0.12 * fx.rand.next());
      const rise = height * (calm ? 0.32 : 1) * k * (0.88 + 0.12 * fx.rand.next());
      const reach = radius * k * (i ? 0.91 : 1) * (0.94 + 0.06 * fx.rand.next());
      // The bead rides a timed path to the contact point; only the loose spray drifts.
      const stretch = keys([0, 1.15], [0.83, 1.83], [1, 0.69]);
      const grow = keys([0, 0.3], [0.18, 1], [0.86, 1], [1, 1.25]);
      fx.shape(gridRaindrop, {
        name: 'drops', at, dur: 0.32, pos: u => [x, rise * (1 - u*u) + size * 0.55],
        size: [u => size * grow(u), u => size * stretch(u) * grow(u)],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
      });
      for (let j = 0; j < 2; j++) {
        const box = reach * (j ? 0.78 : 1.15);
        fx.shape(gridCrest, {
          name: j ? 'echoes' : 'gridRings', space: 'ground', at: hit + j * 0.132, dur: j ? 0.65 : 0.79,
          pos: [x, 0], size: box, color: j ? 'accent' : 'primary', color2: 'secondary', color3: j ? 'primary' : 'core',
          glow: 0.23, alpha: u => 1 - u ** 4,
          p: {
            radius: u => calm ? 0.51 + 0.25 * ease.out(u) : 0.12 + 0.74 * ease.out(u),
            width: u => width * k / box * (j ? 0.74 : 1) * (1.18 - 0.6 * u),
            tiles: Math.round(tiles * (j ? 0.7 : 1)), gap, phase: phase + j * 0.35, age: u => u,
          },
        });
      }
      const spray = k * (calm ? 0.42 : 1);
      for (const sign of [-1, 1]) {
        const origin = x + sign * size * 0.42;
        fx.sprites({
          name: 'spray', at: hit, sprite: 'mote', count: Math.round(count * fx.intensity * 0.5), life: [0.22, 0.38],
          from: { shape: 'disc', at: [origin, 0], r: size * 0.35 },
          flight: { from3d: { shape: 'sphere', at: [origin, 0, 0], r: size * 0.44 }, tilt: sign * 0.36, dragZ: 1.3 },
          dir: Math.PI / 2 + sign * 0.72, spread: 0.98, speed: [2.7 * spray, 4.7 * spray], gravity: 14 * spray, drag: 1.1,
          size: [size * 0.17, size * 0.34], sizeOver: u => 1 - u * u, aspect: [1, 1.56], rot: 'velocity',
          color: ['core', 'accent', 'primary', 'secondary'], glow: 0.42,
        });
      }
      fx.sound('splash', { at: hit, volume: i ? 0.18 : 0.26, pitch: 1.12 + phase * 0.41 });
    }
  },
});
