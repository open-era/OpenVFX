import { clamp01, defineEffect, ease, fall, keys, ramp, type Fx } from '../../core/index.ts';
import { dewWave, dripLeaf, hangingDew } from '../../shapes/water-leaf-drip.ts';

function drip(fx: Fx, calm: boolean) {
  const { breadth = 0.39, height = 1.68, radius = 1.86, bead = 0.235, count = 10, flight = 0.36, width = 0.135 } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const tip = height * (calm ? 0.72 : 1) * k;
  const onLeaf = Math.round(fx.p.onLeaf ?? 0) === 1;
  const release = onLeaf ? 0.09 : 0.32;
  const hit = release + flight;
  const drop = bead * k;
  const flex = fx.rand.range(0.11, 0.19) * (calm ? 0.35 : 1);
  const leafLife = hit + (onLeaf ? 0.85 : 0.48);
  const bend = keys([0, 0.07], [release / leafLife, 0], [(release + 0.1) / leafLife, flex],
    [(release + 0.22) / leafLife, 0.03], [1, 0.08]);
  const blade = (u: number) => k * (1 - ease.smooth(clamp01((u - 0.77) / 0.23)));
  fx.shape(dripLeaf, {
    name: 'leaf', dur: leafLife, size: [u => 0.94 * blade(u), blade],
    pos: onLeaf ? [0, -0.14 * k] : [-0.865 * k, tip + 0.26 * k],
    color: 'accent', color2: 'secondary', color3: 'primary',
    p: { breadth, bend: onLeaf ? keys([0, 0], [hit / leafLife, 0], [(hit + 0.07) / leafLife, -flex], [1, 0]) : bend },
    glow: 0.04,
  });

  // Keep the neck attached while it swells. The flight ends exactly on the splash cue.
  const hang = release / hit;
  const growth = (u: number) => drop * (0.47 + 0.53 * ease.out(clamp01(u / hang)));
  const length = keys([0, 0.9], [hang, 1.32], [hang + 0.11, 0.96], [0.93, 1.27], [1, 0.73]);
  fx.shape(hangingDew, {
    name: 'droplet', dur: hit, size: [growth, u => growth(u) * length(u)],
    pos: u => {
      const f = clamp01((u - hang) / (1 - hang));
      const y = tip + k * bend(Math.min(release, u * hit) / leafLife) - 0.76 * growth(u) * length(Math.min(hang, u));
      return [0, y * (1 - f * f)];
    },
    p: { pull: keys([0, 0.55], [hang, 1], [hang + 0.16, 0.08], [1, 0.2]) },
    color: 'primary', color2: 'secondary', color3: 'core', glow: 0.18,
  });

  const pixel = fx.look.theme.pixel > 0;
  for (let i = 0; i < (pixel ? 2 : 3); i++) {
    const reach = radius * k * (1 - i * (pixel ? 0.36 : 0.22)) * (calm ? 0.8 : 1) * (onLeaf ? 0.5 : 1);
    fx.shape(dewWave, {
      name: 'ripples', space: 'ground', at: hit + i * 0.108, dur: 0.75 - i * (pixel ? 0.21 : 0.11),
      size: [reach, reach * 0.38], color: i === 1 ? 'accent' : 'secondary',
      color2: i === 1 ? 'core' : 'primary', glow: 0.15, alpha: fall(0.54, ease.in),
      p: { radius: ramp(0.07, 0.89, ease.out), width: ramp(width, 0.02) },
    });
  }
  fx.sprites({
    name: 'spray', at: hit, count: count * fx.intensity, sprite: 'mote',
    dir: Math.PI / 2, spread: 1.86, speed: calm ? [1.8, 2.9] : [3.6, 5.7], gravity: 23,
    size: [0.063 * k, 0.115 * k], sizeOver: fall(0.46), life: [0.22, 0.39],
    color: ['core', 'primary', 'accent'], glow: 0.22,
  });
  fx.sound('pop', { at: hit, pitch: 1.46, volume: 0.45 });
}

export default defineEffect({
  id: 'water.leaf-drip',
  title: 'Leaf drip',
  category: 'water',
  use: 'Place at the pond surface where a bead of dew falls from a leaf and sends out ripples.',
  find: {
    en: ['leaf droplet water ripple', 'dew dripping off leaf', 'raindrop splashes into pond'],
    zh: ['树叶滴水', '露珠落水', '水面涟漪'],
  },
  events: ['water.splash'],
  kind: 'drops',
  objects: ['leaf'],
  timing: 'once',
  duration: 1.62,
  center: [0, 0.91],
  extent: 1.95,
  extentMax: 2.45,
  elemental: true,
  params: {
    onLeaf: { default: 0, min: 0, max: 1, about: 'Set to 1 for rain landing on the leaf or 0 for dew falling from it.' },
    breadth: { default: 0.39, min: 0.23, max: 0.53, about: 'Width of the leaf blade across its midrib.' },
    height: { default: 1.68, min: 1.1, max: 2.15, about: 'Height of the leaf tip above the water.' },
    bead: { default: 0.235, min: 0.15, max: 0.32, about: 'Size of the hanging drop.' },
    flight: { default: 0.36, min: 0.25, max: 0.48, about: 'Seconds from release to impact.' },
    radius: { default: 1.86, min: 0.94, max: 2.42, about: 'Reach of the leading ripple.' },
    width: { default: 0.135, min: 0.08, max: 0.21, about: 'Initial thickness of the wave crests.' },
    count: { default: 10, min: 4, max: 22, about: 'Number of splash droplets.' },
  },
  variants: {
    wetLeaf: {
      about: 'A raindrop splashes onto the wet face of a broad leaf.',
      parts: { leaf: { colors: ['#b9eb85', '#1c7058', '#53be6b'] } },
      params: { onLeaf: 1, breadth: 0.53, radius: 1.35, count: 17, flight: 0.42 },
    },
    morningDew: {
      about: 'A tiny dewdrop falls slowly into a still pool.',
      params: { bead: 0.16, count: 4, flight: 0.47, width: 0.09, radius: 1.28 },
      colors: ['#70ddfe', '#3366ae', '#98e491'],
    },
    downpour: {
      about: 'A heavy drop makes a wide splash in driving rain.',
      params: { count: 22, bead: 0.31, radius: 2.3, width: 0.19, height: 1.26 },
      speed: 1.3,
    },
    tumbleDew: {
      about: 'A dry straw-coloured leaf sags low under a heavy dewdrop.',
      colors: ['#bfe8f4', '#3d6f9c', '#d9c48e'],
      parts: { leaf: { colors: ['#d2ae62', '#7e5626', '#ead9a6'] } },
      params: { breadth: 0.23, height: 1.1, bead: 0.32, flight: 0.48, radius: 1.15, width: 0.2, count: 5 },
      speed: 0.82,
    },
  },
  build: fx => drip(fx, false),
  reduced: fx => drip(fx, true),
});
