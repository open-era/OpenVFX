import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Controls = 'count' | 'radius' | 'spread' | 'rise' | 'release' | 'froth' | 'pop';

function source(x: number, y: number, z: number) {
  return {
    from: { shape: 'point' as const, at: [x, y] as [number, number] },
    flight: { from3d: { shape: 'sphere' as const, at: [x, y, z] as [number, number, number], r: 0 } },
  };
}

function makeFizz(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, radius, spread, rise, release, froth, pop } = fx.p as Record<Controls, number>;
    // A bead consists of three single marks. Thin whole beads together so their
    // rims and highlights stay attached; the engine thins the froth separately.
    const n = Math.ceil(count * fx.intensity * (calm ? 0.45 : 1));
    const lift = rise * (calm ? 0.42 : 1);
    const scale = radius * (fx.look.solid > 0 ? 1 : 1.19) / Math.sqrt(fx.look.chunk);
    const film = keys([0, 0], [0.15, 0.72], [0.72, 1], [0.79, 1.07], [0.86, 0]);
    const rim = keys([0, 0], [0.15, 0.72], [0.72, 1], [0.79, 1.07], [0.9, pop], [0.95, pop], [1, 0]);
    const fade = keys([0, 0], [0.12, 1], [0.86, 1], [1, 0]);

    // Small pockets of fizz across the patch, each with a shallow birth volume.
    const pockets = Math.ceil(spread / 0.14);
    for (let j = 0; j < pockets; j++) {
      const x = ((j + 0.5) / pockets - 0.5) * spread * 1.85;
      const z = Math.sin(j * 2.4) * Math.sqrt(spread * spread - x * x) * 0.72;
      fx.sprites({
        name: 'froth', sprite: 'mote', count: froth * fx.intensity / pockets, emit: release * 1.12,
        from: { shape: 'box', at: [x, 0], w: spread * 1.85 / pockets, h: 0.15 },
        flight: { from3d: { shape: 'sphere', at: [x, 0, z], r: spread / pockets } },
        life: [0.29, 0.53], speed: [0.05, 0.36], gravity: -2.8 * lift, drag: 1.2,
        size: [scale * 0.26, scale * 0.58], sizeOver: keys([0, 0], [0.19, 1], [0.64, 0.8], [1, 0]),
        color: ['secondary', 'accent', 'core'], glow: 0.38,
      });
    }

    // Each bead and its reflection share a launch and buoyancy. The thin shell
    // carries on for a fraction of a second after its liquid centre collapses.
    // Alternate between strips so a short burst still covers the wet patch.
    const firstStrip = Math.floor(fx.rand.next() * 5);
    for (let i = 0; i < n; i++) {
      const strip = (firstStrip + 2 * i) % 5;
      const x = ((strip + fx.rand.next()) * 2 / 5 - 1) * spread;
      const y = (fx.rand.next() - 0.5) * 0.22;
      const r = scale * (0.52 + 0.48 * fx.rand.next());
      const at = release * (i + fx.rand.next()) / n;
      const life = 0.4 + 0.2 * fx.rand.next() + 0.1 * i / n;
      const travel = { at, life, count: 1, speed: 0, gravity: -2 * lift / (0.7 * 0.7) };
      // Sample a chord of the wet patch without narrowing the frontal spread.
      const z = (fx.rand.next() * 2 - 1) * Math.sqrt(spread * spread - x * x);
      const origin = source(x, y, z);
      fx.sprites({ ...travel, name: 'beads', ...origin, sprite: 'disc', size: r, sizeOver: film,
        color: ['secondary', 'primary', 'secondary'], alpha: fx.look.solid > 0 ? 1 : 0.84, glow: 0.12 });
      fx.sprites({ ...travel, name: 'shells', ...origin, sprite: 'ring', size: r, sizeOver: rim,
        color: ['primary', 'accent', 'primary'], alphaOver: fade, glow: 0.34 });
      fx.sprites({ ...travel, name: 'reflections', sprite: 'disc', size: r * 0.41, sizeOver: film,
        ...source(x - 0.29 * r, y + 0.33 * r, z), color: 'core', glow: 0.6 });
    }
    fx.sound('hit', { at: release * 0.14, pitch: 1.8, volume: 0.09 });
    fx.sound('hit', { at: release + 0.12, pitch: 2, volume: 0.05 });
  };
}

export default defineEffect({
  id: 'liquid.fizzing-beads',
  title: 'Tiny fizzing liquid beads',
  category: 'liquid',
  use: 'Play at the wet spot where a drop hits a drink or a potion starts to fizz.',
  find: {
    en: ['tiny fizzing liquid beads', 'carbonation bubbles', 'soda fizz', 'effervescent droplets', 'potion froth', 'little bubbles popping'],
    zh: ['细小液珠冒泡', '汽水气泡', '细密泡沫', '药水冒泡', '小气泡破裂'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 1.32,
  extent: 1.16,
  extentMax: 1.72,
  center: [0, 0.38],
  elemental: true,
  kind: 'bubbles',
  objects: [],
  params: {
    count: { default: 27, min: 15, max: 42, about: 'How many glossy beads form in the wet patch.' },
    radius: { default: 0.095, min: 0.068, max: 0.13, about: 'Radius of the largest beads before they pop.' },
    spread: { default: 0.78, min: 0.4, max: 1.12, about: 'Half-width of the patch that releases the beads.' },
    rise: { default: 1.1, min: 0.52, max: 1.55, about: 'How far a long-lived bead floats before breaking.' },
    release: { default: 0.48, min: 0.24, max: 0.58, about: 'Seconds between the first and last groups of bubbles.' },
    froth: { default: 44, min: 18, max: 78, about: 'Number of much smaller droplets around the base.' },
    pop: { default: 1.48, min: 1.12, max: 1.92, about: 'How wide each hollow rim springs as its film breaks.' },
  },
  variants: {
    soda: { about: 'A tall narrow stream of fine golden bubbles for a freshly poured drink.', colors: ['#ffb82f', '#bd5514', '#ffe98b'], params: { spread: 0.43, rise: 1.5, radius: 0.072, count: 39 } },
    cauldron: { about: 'Large, slow green blisters swell and burst across a bubbling brew.', colors: ['#84f54e', '#178970', '#eaff7b'], speed: 0.75, params: { radius: 0.13, count: 16, pop: 1.88, rise: 0.6 } },
    seafoam: { about: 'A shallow band of blue foam crackles across a wide patch of water.', colors: ['#4dd7ee', '#2169cf', '#a7fff3'], params: { spread: 1.1, rise: 0.55, froth: 76, release: 0.28 }, speed: 1.24 },
  },
  build: makeFizz(false),
  reduced: makeFizz(true),
});
