import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { rainBlade } from '../../shapes/leaf-rain-splashes.ts';

const close = { size: keys([0, 1], [0.22, 0.74], [0.65, 0]), alpha: keys([0, 1], [0.47, 1], [0.65, 0]) };
const dry = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.21, 1], [0.32, 0]) };
const recoil = keys([0, 0], [0.09, 1], [0.24, -0.32], [0.39, 0.12], [0.57, 0]);
const phase = (t: number) => t - Math.floor(t);

export default defineEffect({
  id: 'weather.leaf-rain-splashes', title: 'Raindrops splashing on leaves', category: 'weather',
  use: 'Place at the fork of a leafy sprig to loop the patter of rain striking its leaves in turn.',
  find: {
    en: ['rhythmic raindrop splashes on leaves', 'rain pattering on foliage', 'raindrops hitting leaves', 'rainy canopy', 'leaf splash loop'],
    zh: ['雨滴有节奏地打在叶片上', '雨打树叶', '叶面水花飞溅', '雨中枝叶'],
  },
  events: ['weather.rain', 'weather.storm'], timing: 'loop', duration: 1, release: 0.48,
  extent: 2.35, extentMax: 3.1, center: [0, 0.32], elemental: true,
  kind: 'drops', objects: ['stem', 'leaves'],
  params: {
    length: { default: 1, min: 0.75, max: 1.24, about: 'Length of each blade relative to the stem.' },
    breadth: { default: 0.43, min: 0.28, max: 0.55, about: 'Width of the folded leaf in blade radii.' },
    flex: { default: 0.38, min: 0.12, max: 0.58, about: 'How far each tip dips before springing back.' },
    height: { default: 1.48, min: 0.7, max: 1.96, about: 'Distance above the leaf where the approaching bead appears.' },
    dropSize: { default: 0.092, min: 0.065, max: 0.13, about: 'Radius of each raindrop and scale of its spray.' },
    spread: { default: 0.41, min: 0.25, max: 0.57, about: 'Radius of the little crown on the leaf.' },
    count: { default: 8, min: 4, max: 15, about: 'Number of beads scattered by each impact.' },
    swing: { default: 0.045, min: 0, max: 0.14, about: 'Delay of the middle beat in seconds, 0 for even spacing.' },
  },
  variants: {
    mist: { about: 'Fine drizzle taps a slender twig in slow, even time.', speed: 0.72, params: { breadth: 0.3, flex: 0.17, spread: 0.28, count: 4, dropSize: 0.07, swing: 0 } },
    monsoon: { about: 'Heavy drops drum on broad leaves and throw wide fans of spray.', speed: 1.32, params: { breadth: 0.54, flex: 0.55, count: 14, dropSize: 0.12, spread: 0.56 } },
    rainforest: { about: 'Cool blue beads splash against a long spray of green leaves.', colors: ['#47bff2', '#2164ac', '#86eaff', '#ecffff'], parts: { leaves: { colors: ['#45ad58', '#135341', '#bde978'] }, stem: { colors: '#327337' } }, params: { length: 1.18, swing: 0.12 } },
  },
  build(fx) {
    const { length, breadth, flex, height, dropSize, spread, count, swing } = fx.p as Record<
      'length' | 'breadth' | 'flex' | 'height' | 'dropSize' | 'spread' | 'count' | 'swing', number>;
    const calm = fx.reduced ? 0.42 : 1;
    const power = Math.sqrt(fx.intensity);
    const stalk = (y: number) => 0.15 * Math.sin(2.5 * y + 0.4);
    const sway = (y: number, u: number) => (y + 1.64) * 0.036 * calm * Math.sin(TAU * u);
    fx.ribbon({ name: 'stem', path: (s, u) => {
      const y = -1.64 + 1.91 * s;
      return [stalk(y) + sway(y, u), y];
    }, color: ['secondary', 'primary'], width: 0.091, taper: s => 1.2 - s * 0.79, close });

    // Root height, direction, radius, slope and beat. The two left tips are staggered.
    const blades = [[0.22, -1, 0.91, 0.28, 0.19], [-0.29, 1, 1.07, 0.23, 0.52 + swing], [-0.9, -1, 0.76, 0.08, 0.85]] as const;
    for (const [root, side, radius, slope, beat] of blades) {
      const r = radius * length * (0.97 + fx.rand.int(61) / 1000);
      const cx = stalk(root) + side * 0.91 * r;
      const cy = root + 0.926 * slope * r;
      const bend = (u: number) => flex * calm * recoil(phase(u - beat));
      fx.shape(rainBlade, {
        name: 'leaves', pos: u => [cx + sway(root, u), cy], size: r, color: 'primary', color2: 'secondary', color3: 'accent',
        p: { side, bend, slope, breadth }, close,
      });

      // Solve the wet contact point on the same arched midrib as the blade.
      const dx = 0.04 + fx.rand.int(26) / 100;
      const s = 0.5 + 0.54 * dx;
      const x = cx + side * dx * r + sway(root, beat);
      const y = cy + r * (slope * dx + 0.52 * s * (1 - s) + 0.43 * breadth);
      const surface = (u: number) => y - r * s * s * bend(u);
      const age = (u: number) => phase(u - beat);
      const fall = (u: number) => clamp01(1 - phase(beat - u) / 0.36);
      const size = (u: number) => dropSize * power * ease.out(clamp01(fall(u) * 5));
      const drift = 0.5 * fx.look.wind * 0.36 ** 2;
      // The lower leaf catches a short drip from the underside of the one above.
      const gap = Math.max(0.32, 1.26 - 1.33 * breadth * length);
      const flight = (root < -0.5 ? Math.min(gap, height * 0.51) : height) * calm * fx.look.gravity;
      fx.shape(disc, {
        name: 'rain', pos: u => [x - drift * (1 - fall(u) ** 2), y + flight * (1 - fall(u) ** 2)],
        size: [u => 1.25 * size(u), u => size(u) * (1.62 + 1.68 * fall(u) * calm)], rot: Math.atan2(drift, flight),
        color: 'primary', color2: 'core', p: { hole: -0.1, radius: 0.7, bloom: 0.4 }, glow: 0.38, close: dry,
      });
      const reach = spread * power * (0.5 + 0.5 * calm);
      const wet = (u: number) => clamp01(age(u) / 0.49);
      fx.shape(ring, {
        name: 'splash', pos: u => [x, surface(u)], size: [reach * 1.5, reach * 0.465], rot: side * slope * 0.6,
        color: 'core', color2: 'primary', p: { radius: u => (0.2 + 0.65 * ease.out(wet(u))) / 1.5,
          width: u => (0.26 - 0.23 * wet(u)) / 1.5, bloom: 0.35 },
        alpha: u => 1 - wet(u) ** 2, glow: 0.3, close: dry,
      });
      // Two curved lips lift off the blade, break at the crest, then retreat to the fold.
      for (const sign of [-1, 1]) {
        const life = (u: number) => clamp01(age(u) / 0.28);
        fx.ribbon({ name: 'splash', path: (v, u) => {
          const t = life(u);
          const fan = 0.23 + 0.77 * ease.outCubic(t);
          return [x + sign * reach * fan * v, surface(u) + reach * (0.25 * v + 1.12 * v * v) * Math.sin(Math.PI * t)];
        }, width: u => dropSize * power * 1.8 * (1 - life(u) ** 2), taper: v => 1.1 - 0.75 * v,
        color: ['accent', 'core'], glow: 0.32, close: dry });
      }
      const speed = (2.9 + 3.9 * spread) * calm;
      fx.sprites({ name: 'spray', at: beat, dur: 1, sprite: 'mote', count: count * fx.intensity,
        from: { shape: 'point', at: [x, y] }, dir: TAU / 4, spread: 2.21, speed: [0.61 * speed, speed],
        gravity: 16 * calm, life: [0.24, 0.44], size: [dropSize * 0.42, dropSize * 0.83],
        sizeOver: keys([0, 0.45], [0.19, 1], [0.59, 0.83], [1, 0]), color: ['core', 'primary', 'accent'],
        glow: 0.46, close: dry });
    }
    fx.sound('rain', { loop: true, volume: 0.32 });
  },
});
