import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { gravelBed, gravelWet } from '../../shapes/gravel-drops.ts';

type Param = 'radius' | 'count' | 'interval' | 'height' | 'dropSize' | 'spread' | 'soak' | 'splash';

/** Downward acceleration of the drops in effect units per second squared. */
const FALL = 20;

/**
 * A few water drops fall onto a bed of loose gravel and darken the stones where they land.
 * `calm` is the reduced-motion version: a shorter fall and gentler splashes, same drops and wet darkening.
 */
function shower(fx: Fx<Param>, calm: boolean): void {
  const { radius, count, interval, height, dropSize, spread, soak, splash } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const h = height * k * (calm ? 0.78 : 1);
  const r0 = dropSize * k;
  const wet = spread * k;
  const pull = FALL * fx.look.gravity - fx.look.lift;
  const falling = pull > 0.5;
  const flight = falling ? Math.sqrt(2 * h / pull) : 0.4;
  const n = Math.max(1, Math.min(5, Math.round(count * Math.sqrt(fx.intensity))));
  const seed = fx.rand.next();
  const phase = fx.rand.next() * Math.PI * 2;
  // Landing points spread through an ellipse across the gravel patch; the same list drives the wet shader.
  const spots: { x: number; away: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const a = phase + i * 2.399963;
    const q = Math.sqrt((i + 0.5) / Math.max(1, n));
    spots.push({ x: R * 0.58 * (0.35 + 0.63 * q) * Math.cos(a), away: R * 0.34 * (0.35 + 0.63 * q) * Math.sin(a) });
  }
  const start = 0.08;
  const first = start + flight;
  const bedSize = keys([0, 0.62], [0.05, 1], [0.955, 1], [0.997, 0]);
  const wetSize = keys([0, 1], [0.965, 1], [0.997, 0]);
  const calmScale = calm ? 0.72 : 1;

  // 1. The gravel bed itself: the object the drops fall on, lying flat on the floor.
  fx.shape(gravelBed, {
    name: 'gravel', space: 'ground', at: 0, dur: fx.duration, size: u => R * bedSize(u), glow: 0,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      seed, tint: fx.recoloured('gravel') ? 1 : 0.22,
      recede: keys([0, 0], [0.93, 0], [0.995, 1], [1, 1]),
    },
  });

  // 2. One wet-shader layer draws all the darkening patches at their impact points on the same stone grid.
  const at = (i: number): [number, number] => (falling && i < n ? [spots[i]!.x / R, spots[i]!.away / R] : [9, 9]);
  const [x1, y1] = at(0);
  const [x2, y2] = at(1);
  const [x3, y3] = at(2);
  const [x4, y4] = at(3);
  const [x5, y5] = at(4);
  fx.shape(gravelWet, {
    name: 'wetSpots', space: 'ground', at: 0, dur: fx.duration, size: u => R * wetSize(u), glow: 0.1,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      seed, tint: fx.recoloured('wetSpots') ? 1 : 0.2, spread: wet / R, first, gap: interval, soak,
      x1, y1, x2, y2, x3, y3, x4, y4, x5, y5,
    },
  });

  // 3. Each drop falls through the air in space and lands at its own spot on the gravel.
  for (let i = 0; i < n; i++) {
    const sp = spots[i]!;
    const release = start + i * interval;
    const land = release + flight;
    const weight = fx.rand.range(0.84, 1.12);
    const r = r0 * weight;
    fx.sprites({
      name: 'drops', sprite: 'drop', at: release, count: 1,
      life: falling ? flight : 0.5,
      from: { shape: 'point', at: [sp.x, h + sp.away] },
      flight: { from3d: { shape: 'sphere', at: [sp.x, h, -sp.away], r: 0.012 }, tilt: 0 },
      gravity: FALL, speed: 0, dir: -Math.PI / 2, spread: 0,
      size: r, aspect: 1.45, color: ['core', 'primary', 'accent'], glow: 0.85,
      sizeOver: keys([0, 0.7], [0.16, 1], [0.9, 1], [1, 0.86]),
      alphaOver: keys([0, 1], [0.86, 1], [1, 0.25]),
    });
    // 4. A small three-dimensional splash of droplets is kicked up where the drop hits the stones.
    if (falling) {
      fx.sprites({
        name: 'splash', sprite: 'mote', at: land, count: splash * fx.intensity,
        life: [0.16, 0.34],
        from: { shape: 'disc', r: r * 0.55, at: [sp.x, sp.away] },
        flight: { from3d: { shape: 'sphere', at: [sp.x, 0.05, -sp.away], r: 0.05 }, tilt: 0.55, dragZ: 1.3 },
        dir: Math.PI / 2, spread: 2.5, speed: [0.6 * calmScale, 1.6 * calmScale],
        gravity: 15, drag: 0.9,
        size: [0.05, 0.085], aspect: [1, 1.45],
        sizeOver: keys([0, 0.75], [0.2, 1], [0.72, 0.86], [1, 0.16]),
        color: ['core', 'primary', 'accent'], glow: 0.65,
      });
      fx.sound('splash', { at: land, volume: 0.14 + 0.05 * weight, pitch: 1.0 + 0.12 * ((i * 3) % 4) });
    }
  }
}

export default defineEffect({
  id: 'water.gravel-drops',
  title: 'Water drops darkening gravel',
  category: 'water',
  use: 'Play at ground level when falling water drops strike a bed of loose gravel and darken the stones where they land.',
  find: {
    en: ['water drops darkening gravel', 'raindrops on gravel', 'drops falling on pebbles', 'wet gravel dark patches', 'rain spots on loose stones'],
    zh: ['水滴打湿碎石', '雨滴落在砾石上', '碎石被水浸暗', '砾石上的水渍'],
  },
  events: ['water.splash'],
  kind: 'drops', objects: ['gravel'],
  timing: 'once', duration: 3.2, extent: 2.25, extentMax: 2.8, center: [0, 0.32],
  params: {
    radius: { default: 1.85, min: 1.3, max: 2.4, about: 'Half-width of the gravel patch in world units.' },
    count: { default: 4, min: 3, max: 5, about: 'Number of drops in the shower.' },
    interval: { default: 0.22, min: 0.1, max: 0.28, about: 'Seconds between successive drops.' },
    height: { default: 1.45, min: 1.05, max: 2.05, about: 'Height above the gravel where each drop starts to fall.' },
    dropSize: { default: 0.13, min: 0.09, max: 0.165, about: 'Radius of each falling drop.' },
    spread: { default: 0.52, min: 0.3, max: 0.72, about: 'Reach of the dark wet patch around each impact.' },
    soak: { default: 0.45, min: 0.22, max: 0.75, about: 'Seconds the wet front takes to spread across the stones.' },
    splash: { default: 7, min: 3, max: 12, about: 'Droplets kicked up by each impact.' },
  },
  variants: {
    downpour: {
      about: 'A fast heavy shower leaves broad dark wet patches across the whole gravel patch.',
      colors: ['#8fb6c9', '#33475c', '#d9f2ff'],
      params: { count: 5, interval: 0.1, spread: 0.7, soak: 0.28, splash: 11, height: 1.85, dropSize: 0.14 }, speed: 1.2,
    },
    drizzle: {
      about: 'Three small slow drops leave tiny damp spots on pale dusty gravel.',
      colors: ['#a9b6b0', '#56645f', '#e8f6f0'],
      params: { count: 3, interval: 0.26, dropSize: 0.095, spread: 0.34, soak: 0.66, height: 1.3, splash: 3, radius: 1.45 }, speed: 0.85,
    },
    beading: {
      about: 'Large heavy drops fall slowly and spread wide glossy dark patches on the stones.',
      colors: ['#9fc3ea', '#31426b', '#fff0b8'],
      params: { count: 4, interval: 0.27, dropSize: 0.16, spread: 0.68, soak: 0.72, height: 2.0, splash: 8 }, speed: 0.8,
    },
  },
  build(fx) { shower(fx, false); },
  reduced(fx) { shower(fx, true); },
});
