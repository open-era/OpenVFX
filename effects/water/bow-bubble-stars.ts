import { defineEffect, ease, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'water.bow-bubble-stars',
  title: 'Bow bubbles pop into stars',
  category: 'water',
  use: 'Place at the bow on the waterline to send up a fan of bubbles that burst into stars one after another.',
  find: {
    en: ['bow bubbles pop into stars', 'star bubbles at the bow', 'sparkling bow wave', 'boat wake bubble star burst', 'bubbles turning into stars'],
    zh: ['船头气泡爆成星星', '船首星光浪花', '泡泡变星星', '船头泡沫闪星'],
  },
  events: ['spell.cast', 'victory'],
  timing: 'once', duration: 1.92, center: [0, 0.42], extent: 1.92, extentMax: 2.65,
  kind: 'bubbles', objects: [], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of bubbles in the bow wave.' },
    radius: { default: 0.34, min: 0.23, max: 0.43, about: 'Radius of the largest bubble before it pops.' },
    spread: { default: 1.08, min: 0.78, max: 1.4, about: 'Half-width of the fan at the bow.' },
    height: { default: 1.32, min: 0.9, max: 1.64, about: 'Height of the middle bubble above the water.' },
    cadence: { default: 0.68, min: 0.4, max: 0.84, about: 'Seconds from the first pop to the last.' },
    stars: { default: 5, min: 3, max: 9, about: 'Small stars thrown off each bubble.' },
    speed: { default: 2.6, min: 1.5, max: 3.5, about: 'Launch speed of the stars in units per second.' },
    starSize: { default: 0.32, min: 0.21, max: 0.43, about: 'Peak radius of the star revealed inside a bubble.' },
  },
  variants: {
    skipping: { about: 'Three bold pops skip low across the water.', speed: 1.18, params: { count: 3, height: 0.9, radius: 0.42, starSize: 0.4, cadence: 0.48, stars: 4 } },
    moonrise: { about: 'Large blue bubbles open slowly into broad silver stars.', colors: ['#6cceff', '#536ad5', '#c6faff'], speed: 0.8, params: { radius: 0.43, starSize: 0.43, speed: 1.6, height: 1.6 } },
    regatta: { about: 'A wide wake throws showers of golden stars from pink bubbles.', colors: ['#ff8195', '#d23fa5', '#ffdb4a'], params: { count: 5, spread: 1.4, stars: 9, radius: 0.34, cadence: 0.84 } },
  },
  build(fx) {
    const { count, radius, spread, height, cadence, stars, speed, starSize } = fx.p as Record<
      'count' | 'radius' | 'spread' | 'height' | 'cadence' | 'stars' | 'speed' | 'starSize', number>;
    const n = Math.round(count);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const scale = 1.14 * k / Math.sqrt(fx.look.chunk);
    const starScale = scale * 1.42;
    const swell = keys([0, 0.05], [0.27, 0.8], [0.48, 1], [0.78, 0.95], [0.91, 1.09], [1, 1.15]);
    const twinkle = keys([0, 0.25], [0.15, 1.16], [0.32, 0.91], [0.52, 1], [0.83, 0.38], [1, 0]);

    // Port and starboard pairs recede from the prow. The tallest bubble caps the sequence.
    for (let i = 0; i < n; i++) {
      const lane = i % 2 === 0 ? Math.floor(i / 2) : n - 1 - Math.floor(i / 2);
      const side = 2 * lane / (n - 1) - 1;
      const outer = Math.abs(side);
      const x = spread * side + (fx.rand.next() - 0.5) * 0.09;
      const y = height * (1 - 0.62 * outer) + (fx.rand.next() - 0.5) * 0.13;
      const z = height * (0.64 - 0.74 * outer) + (fx.rand.next() - 0.5) * 0.22;
      const r = radius * (1 - 0.24 * outer) * (0.93 + 0.13 * fx.rand.next());
      const at = cadence * i / (n - 1);
      const life = 0.44;
      const pop = at + life;
      // The two arms of the wake meet just under the last pop.
      fx.shape(ring, { name: 'wake', space: 'ground', at, dur: 0.36, pos: [x, z - 0.32],
        size: [r * k * 1.64, r * k * 0.64], color: 'secondary', color2: 'primary',
        p: { radius: ramp(0.15, 0.71, ease.outCubic), width: ramp(0.21, 0.015) },
        alpha: keys([0, 0.48], [0.18, 0.88], [0.7, 0.53], [1, 0]) });
      const source = { shape: 'sphere', at: [x, y, z], r: 0.015 * r } as const;
      const shell = { name: 'bubbles', at, life, count: 1, from3d: source, speed: 0, sizeOver: swell } as const;
      fx.field({ ...shell, sprite: 'ring', size: r * scale, color: ['secondary', 'primary', 'primary'], glow: 0.32 });
      fx.field({ ...shell, sprite: 'disc', size: 0.25 * r * scale, color: 'accent', glow: 0.56,
        from3d: { shape: 'sphere', at: [x - 0.32 * r, y + 0.35 * r, z + 0.43 * r], r: 0.01 * r } });

      // A large star takes the exact place of the film. Smaller stars break away in all directions.
      fx.field({ name: 'stars', at: pop - 0.04, life: 0.53, count: 1, sprite: 'star', from3d: source,
        speed: 0, rot: [-0.22, 0.22], spin: calm ? 0 : [-0.64, 0.64], size: starSize * starScale * (1 - 0.23 * outer),
        sizeOver: twinkle, color: ['accent', 'accent', 'secondary', 'secondary'], glow: 0.45 });
      const launch = speed * (calm ? 0.44 : 1);
      fx.field({ name: 'starSpray', at: pop, count: Math.round(stars * fx.intensity), life: [0.38, 0.58],
        sprite: 'star', from3d: { ...source, r: 0.64 * r }, speed: [0.72 * launch, launch], drag: 3.45,
        gravity: 1.55, dragZ: 2.7, rot: [-0.5, 0.5], spin: calm ? 0 : [-2.3, 2.3],
        size: [0.26 * starSize * starScale, 0.49 * starSize * starScale], sizeOver: twinkle,
        color: ['accent', 'core', 'primary', 'secondary'], glow: 0.62 });
      fx.sound('sparkle', { at: pop, pitch: 0.82 + 0.65 * i / (n - 1), volume: 0.19 });
    }
  },
});
