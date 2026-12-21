import { defineEffect, keys } from '../../core/index.ts';
import { asteroidBasin } from '../../shapes/asteroid-basin.ts';

export default defineEffect({
  id: 'cosmic.asteroid-crater-pulse',
  title: 'Asteroid crater pulse',
  category: 'cosmic',
  use: 'Place at the center of an active asteroid crater to show power building below its rocky rim.',
  find: {
    en: ['asteroid crater throbs with light', 'pulsating meteorite crater', 'glowing asteroid fissures', 'breathing lava pit'],
    zh: ['小行星陨石坑脉动发光', '陨石坑光脉冲', '发光岩缝', '搏动的熔岩池'],
  },
  events: ['charge.gather'],
  timing: 'loop', duration: 2, release: 0.48,
  extent: 2, extentMax: 2.6,
  kind: 'glow', objects: ['asteroid'], elemental: true,
  params: {
    radius: { default: 2, min: 1.35, max: 2.6, about: 'Half-width of the rock and its surrounding margin.' },
    pit: { default: 0.4, min: 0.3, max: 0.48, about: 'Width of the crater relative to the stone.' },
    dip: { default: 0.65, min: 0.48, max: 0.82, about: 'Foreshortening of the crater mouth.' },
    roughness: { default: 1, min: 0.5, max: 1.35, about: 'Ruggedness of the rock silhouette and inner lip.' },
    veins: { default: 9, min: 4, max: 15, about: 'Number of faults radiating from the hot pool.' },
    reach: { default: 0.74, min: 0.48, max: 0.97, about: 'Distance the glowing cracks run across the rock.' },
    beats: { default: 2, min: 1, max: 4, about: 'Whole pulses per two-second cycle.' },
    strength: { default: 0.95, min: 0.48, max: 1.15, about: 'Peak expansion and illumination of the molten floor.' },
  },
  variants: {
    magma: { about: 'Broad orange lava wells slowly through a heavily fractured crust.',
      colors: ['#ff5a1c', '#562537', '#ffc43d', '#fff8ce'], params: { pit: 0.48, veins: 14, beats: 1, reach: 0.96 } },
    icePocket: { about: 'A shallow blue ice pocket glimmers through a few long splits.',
      colors: ['#36daff', '#284272', '#aefcfb', '#f2ffff'], params: { dip: 0.49, veins: 5, roughness: 0.55, reach: 0.89 } },
    warning: { about: 'A compact violet vent beats rapidly to warn of an unstable asteroid.',
      colors: ['#fa39bc', '#50216f', '#ff9558', '#fff7ae'], params: { radius: 1.5, pit: 0.32, dip: 0.8, beats: 4, strength: 1.12 } },
  },
  build(fx) {
    const { radius, pit, dip, roughness, veins, reach, beats, strength } = fx.p as
      Record<'radius' | 'pit' | 'dip' | 'roughness' | 'veins' | 'reach' | 'beats' | 'strength', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const relief = { salt: 1 + 8 * fx.rand.next(), pit, dip, rough: roughness, veins: Math.round(veins), reach };
    const close = { size: keys([0, 1], [0.3, 0.78], [0.75, 0], [1, 0]) };
    const count = fx.reduced ? 1 : Math.round(beats);
    const beat = (u: number, lag: number) => {
      const phase = 2 * Math.PI * (count * u - lag);
      const wave = 0.5 - 0.5 * Math.cos(phase + 0.42 * (1 - Math.cos(phase)));
      return fx.reduced ? 0.41 + 0.23 * wave : 0.1 + 0.9 * wave * wave;
    };
    const pulse = (u: number, lag: number) => strength * beat(u, lag);
    const lip = pit * size;
    // The fracture mask follows the highest exposed ledge at each point.
    const ledges = [0, 1, 2, 3].map(shelf => ({
      shelf, space: 'ground' as const, facing: 'floor' as const,
      height: lip * (0.012 + 0.092 * shelf * (0.65 + 0.35 * roughness)),
    }));
    for (const { shelf, height, space, facing } of ledges) fx.shape(asteroidBasin, {
      name: 'asteroid', space, facing, pos: [0, 0, height], size, close, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { ...relief, shelf, layer: 0, heat: u => pulse(u, 0.075) },
    });
    for (const { shelf, height, space, facing } of ledges) fx.shape(asteroidBasin, {
      name: 'faults', space, facing, pos: [0, 0, height + 0.006 * lip], size, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.62,
      p: { ...relief, shelf, layer: 2, heat: u => pulse(u, 0.12) },
    });
    fx.shape(asteroidBasin, {
      name: 'pool', space: 'ground', facing: 'floor', pos: u => [0, 0, lip * (0.035 + 0.12 * pulse(u, 0))],
      size, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.35,
      p: { ...relief, layer: 1, heat: u => pulse(u, 0) },
    });
    // Faceted rock boulders stand half-buried in a ring on the rock shoulder around the crater, so
    // the rim rises above the glowing basin and its facets catch the pool's pulsing light in
    // three.js, while the drawn lip and mouth stay clear beneath them. High drag keeps the standing
    // rim rock in place when a game adds wind.
    const breathe = (u: number) => 0.9 + 0.18 * beat(u, 0.075);
    fx.mesh({
      name: 'asteroid', geometry: 'chunks',
      count: Math.max(7, Math.round(6 + 4 * roughness)), radius: lip * 1.42, variation: 0.3,
      speed: 0, lift: 0, gravity: 0, spin: 0, drag: 300,
      size: u => size * 0.15 * (0.78 + 0.22 * roughness) * breathe(u),
      color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.1,
      emissive: 0.05, close, fallback: 'none',
    });
    // The fissures are raised glowing ridges radiating across the rock from the pool, reaching out as
    // each beat swells and drawing back between beats.
    fx.mesh({
      name: 'faults', geometry: 'cracks',
      count: Math.max(3, Math.round(veins * 0.6)), radius: lip * 0.34, variation: 0.32,
      size: u => size * reach * 0.75 * (0.62 + 0.38 * beat(u, 0.12)),
      color: 'accent', color2: 'primary', color3: 'core', rim: 0.3,
      emissive: 0.72, close, fallback: 'none',
    });
    fx.light({ name: 'pool', color: 'primary', radius: size * 0.95, intensity: u => pulse(u, 0) * fx.intensity });
    fx.sound('shield', { pitch: 0.6, volume: 0.24, loop: true });
  },
});
