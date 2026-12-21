import { clamp01, defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { dripRime } from '../../shapes/drip-rime.ts';

export default defineEffect({
  id: 'ice.drip-frost',
  title: 'Drips freezing into frost',
  category: 'ice',
  use: 'Place at the first landing spot under a leak as each drop freezes into a patch of feathery white frost.',
  find: {
    en: ['white frost forming from drips', 'drops freezing on contact', 'frost spreading from water droplets', 'dripping water turns to ice', 'growing rime crystals'],
    zh: ['水滴落地结霜', '滴水凝成白霜', '霜花蔓延', '水滴冻结'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.15, elemental: true,
  extent: 2.25, extentMax: 3.05, center: [0, 0.38],
  kind: 'creep', objects: [],
  params: {
    drops: { default: 3, min: 2, max: 5, about: 'Number of drips that freeze in succession.' },
    height: { default: 2, min: 0.85, max: 2.65, about: 'Distance the water falls before freezing.' },
    bead: { default: 0.17, min: 0.11, max: 0.205, about: 'Radius of each plump bead of water.' },
    spacing: { default: 1.09, min: 0.67, max: 1.42, about: 'Distance from the first drop to the outer landings.' },
    radius: { default: 1.24, min: 0.85, max: 1.65, about: 'Reach of the central frost crystal.' },
    growth: { default: 0.55, min: 0.28, max: 0.82, about: 'Time in seconds for the frost to spread to its tips.' },
    barbs: { default: 0.25, min: 0.13, max: 0.34, about: 'Length of the paired side branches along each spine.' },
    thickness: { default: 0.075, min: 0.038, max: 0.096, about: 'Width of the frost veins relative to their reach.' },
  },
  variants: {
    lace: { about: 'Fine white fern tips slowly fill the gaps between two quiet drips.', colors: ['#cbefff', '#538db7', '#ebffff', '#ffffff'], params: { drops: 2, thickness: 0.038, barbs: 0.34, growth: 0.82, radius: 1.55 } },
    sleet: { about: 'Five small drops leave a quick scatter of short crystals.', speed: 1.3, params: { drops: 5, height: 2.5, bead: 0.11, radius: 0.86, growth: 0.3, spacing: 1.32 } },
    hardFreeze: { about: 'Heavy low drips lock into a thick interlocking crust.', params: { height: 1.1, bead: 0.19, spacing: 0.82, thickness: 0.082, barbs: 0.18, radius: 1.48 }, parts: { splinters: { off: true } } },
  },
  build(fx) {
    const { drops, height, bead, spacing, radius, growth, barbs, thickness } = fx.p as Record<
      'drops' | 'height' | 'bead' | 'spacing' | 'radius' | 'growth' | 'barbs' | 'thickness', number>;
    const count = Math.round(drops);
    const k = Math.sqrt(fx.intensity);
    const side = fx.rand.range(0, 1) < 0.5 ? -1 : 1;
    const flat = fx.look.solid > 0;
    for (let i = 0; i < count; i++) {
      const x = i === 0 ? 0 : spacing * side * (i % 2 ? 1 : -1) * (i > 2 ? 0.49 : 1);
      const z = i === 0 ? 0 : i > 2 ? (i === 3 ? 0.68 : -0.72) * spacing : fx.rand.range(-0.17, 0.17);
      const r = radius * k * (i === 0 ? 1 : fx.rand.range(0.63, 0.82));
      const h = height * (fx.reduced ? 0.48 : 1) * fx.rand.range(0.9, 1.04);
      const start = 0.58 * i / (count - 1);
      const fall = 0.32 * Math.sqrt(h / 2);
      const hit = start + fall;
      const size = bead * k * (flat ? 0.83 : 1) * (i === 0 ? 1 : 0.84);
      const dur = 1.89 + 0.15 * i / (count - 1) - hit;
      const freeze = growth * fx.rand.range(0.86, 1.05);
      const shrink = (u: number) => ease.smooth(clamp01((1 - u) * dur / 0.43));
      const grow = (u: number) => ease.out(clamp01(u * dur / freeze));

      // Only the first, largest drop sheds a smaller satellite as it falls.
      const beads = i === 0 ? 2 : 1;
      for (let j = 0; j < beads; j++) {
        fx.field({ name: 'drips', at: start + j * fall * 0.1, sprite: 'disc',
          from3d: { shape: 'sphere', at: [x, h, z], r: 0.006 }, count: 1,
          speed: 0, gravity: 2 * h / (fall * fall), life: fall,
          size: size * (j ? 0.46 : 1), sizeOver: keys([0, 0.38], [0.28, 1], [0.91, 1], [1, 0.68]),
          aspect: j ? 2.2 : 1.42, rot: Math.PI / 2, color: j ? 'core' : ['accent', 'primary', 'core'], glow: 0.18 });
      }
      fx.shape(ring, { name: 'ripples', space: 'ground', pos: [x, z], at: hit, dur: 0.32,
        size: r * 0.68, color: 'primary', color2: 'accent', glow: 0.2,
        p: { radius: ramp(0.13, 0.93, ease.outCubic), width: ramp(0.19, 0, ease.out), bloom: 0.35 } });
      fx.shape(dripRime, { name: 'frost', space: 'ground', pos: [x, z], at: hit, dur,
        size: u => r * shrink(u), rot: fx.rand.range(-0.52, 0.52),
        color: 'core', color2: 'primary', color3: 'secondary', material: 'ice', glow: 0.12,
        p: { front: u => 0.045 + grow(u) * 0.92, thickness, barb: barbs, salt: fx.rand.range(1, 90) } });
      if (i === 0) fx.mesh({ name: 'needles', geometry: 'spikes', pos: [x, z, 0], count: 7, at: hit, dur,
        radius: u => 0.17 * r * grow(u) * shrink(u), variation: 0.62,
        size: u => 0.32 * r * grow(u) * shrink(u),
        color: 'primary', color2: 'secondary', color3: 'core', rim: 0.8, fallback: 'none' });
      fx.sprites({ name: 'splinters', at: hit, sprite: 'shard', count: 9 * fx.intensity,
        from: { shape: 'point', at: [x, 0.01] }, dir: Math.PI / 2, spread: 2.2,
        flight: { from3d: { shape: 'sphere', at: [x, 0.01, z], r: 0.05 }, tilt: z * 0.26 },
        speed: [1.2, 3.1], gravity: 11, life: [0.18, 0.36], size: [size * 0.32, size * 0.64],
        aspect: [1.3, 2.3], sizeOver: ramp(1, 0, ease.in), color: ['core', 'accent', 'primary'], glow: 0.32 });
      fx.sound('pop', { at: hit, volume: 0.2, pitch: 1.35 + i * 0.1 });
    }
    fx.sound('sparkle', { at: 0.42, volume: 0.19, pitch: 1.18 });
  },
});
