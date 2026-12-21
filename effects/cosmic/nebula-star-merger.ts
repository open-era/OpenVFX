import { defineEffect, ease, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { nebularMantle, stellarHeart } from '../../shapes/nebular-merger.ts';

export default defineEffect({
  id: 'cosmic.nebula-star-merger',
  title: 'Twin stars merging in a nebula',
  category: 'cosmic',
  use: 'Play at the centre of a nebula when a binary system spirals together and ignites as one star.',
  find: {
    en: ['twin stars merge inside nebula', 'binary star merger', 'stellar collision', 'two suns fuse in a gas cloud', 'inspiral and coalescence'],
    zh: ['星云中双星合并', '双星并合', '恒星相撞', '两颗太阳融合', '螺旋靠近的双星'],
  },
  events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 2.8, extent: 3.25, extentMax: 4.1,
  kind: 'glow', objects: [],
  params: {
    separation: { default: 1.52, min: 1.1, max: 1.9, about: 'Starting distance of each star from the centre.' },
    radius: { default: 0.86, min: 0.65, max: 1.06, about: 'Reach of each sun’s diffraction rays.' },
    turns: { default: 0.66, min: 0.22, max: 1.08, about: 'Revolutions the binary completes before contact.' },
    contact: { default: 1.53, min: 1.22, max: 1.72, about: 'Seconds before the two stellar centres coincide.' },
    cloud: { default: 2.95, min: 2.3, max: 3.65, about: 'Outer radius of the folded nebula.' },
    twist: { default: 1.25, min: 0.4, max: 2.15, about: 'Bend in the glowing gas fronts around the binary.' },
    count: { default: 74, min: 24, max: 140, about: 'Number of fragments expelled from the new star.' },
    tail: { default: 0.16, min: 0.07, max: 0.26, about: 'Thickness of the tidal stream shed by each star.' },
  },
  variants: {
    redNova: { about: 'A broad copper nebula flares into a shower of golden fragments.', colors: ['#ff8742', '#a82e56', '#ffcd60', '#fff6da'], params: { count: 136, cloud: 3.5, radius: 1 } },
    closeBinary: { about: 'A tight pair winds through thick streams before a fast collision.', params: { separation: 1.18, turns: 1.03, contact: 1.27, tail: 0.25, cloud: 2.4 }, speed: 1.18 },
    blueGiants: { about: 'Two distant blue giants drift together slowly through a loose violet cloud.', colors: ['#60cfff', '#634fc6', '#e0a6ff'], params: { separation: 1.86, turns: 0.27, radius: 1.05, twist: 0.52, count: 30 }, speed: 0.8 },
  },
  build(fx) {
    const { separation, radius, turns, contact, cloud, twist, count, tail } = fx.p as Record<
      'separation' | 'radius' | 'turns' | 'contact' | 'cloud' | 'twist' | 'count' | 'tail', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const start = fx.rand.range(-0.46, 0.46);
    const inclination = fx.rand.range(0.44, 0.76);
    const azimuth = fx.rand.range(-0.45, 0.45);
    const spin = turns * Math.PI * 2 * (calm ? 0.12 : 1);
    const end = fx.duration - contact;
    const lit = contact / fx.duration;
    const gas = cloud * k;
    const reach = radius * k;
    const open = (u: number) => ease.outCubic(Math.min(1, u * 9));
    const shock = (u: number) => ease.outCubic(Math.max(0, (u - lit) / (1 - lit)));

    // The far and near banks sit on opposite sides of the inclined orbit.
    for (const side of [-1, 1]) {
      fx.sprites({ name: 'nebula', sprite: 'puff', count: 46 * fx.intensity,
        from: { shape: 'disc', at: [side * gas * 0.39, side * gas * 0.16], r: gas * 0.34 },
        flight: { from3d: { shape: 'sphere', at: [side * gas * 0.39, side * gas * 0.16, side * gas * 0.27], r: gas * 0.34 }, flowZ: 0.09 },
        life: [2.1, 2.64], size: [gas * 0.07, gas * 0.21], speed: [0.04, calm ? 0.09 : 0.28], drag: 5.2,
        sizeOver: keys([0, 0.24], [0.16, 1], [0.64, 1.06], [1, 0]),
        alpha: flat ? 0.1 : 0.14, alphaOver: keys([0, 0], [0.14, 1], [0.62, 0.86], [1, 0]),
        color: ['secondary', 'secondary', 'primary'], glow: 0.12 });
    }
    fx.shape(nebularMantle, { name: 'fronts', dur: fx.duration, size: gas, rot: azimuth + 0.77,
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.32,
      alpha: keys([0, 0], [0.13, 1], [lit, 1], [0.78, 0.75], [0.95, 0], [1, 0]),
      p: { twist, wave: u => shock(u) * (calm ? 0.22 : 1), grain: fx.rand.range(0, 6), dissolve: u => shock(u) ** 3 } });
    fx.sprites({ name: 'stardust', sprite: 'mote', count: 94 * fx.intensity,
      from: { shape: 'disc', r: gas * 0.87 }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: gas * 0.87 } },
      life: [1.53, 2.56], size: [0.014 * k, 0.054 * k],
      speed: [0.04, 0.32], drag: 5.2, sizeOver: keys([0, 0], [0.13, 1], [0.73, 0.84], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.84 });

    for (const side of [-1, 1]) {
      const hue = side === 1 ? 'primary' : 'accent';
      // Project an orbit tipped about x. Depth also sets apparent stellar size.
      const angle = (u: number) => start + spin * (0.42 * u + 0.58 * u ** 3);
      const distance = (u: number) => side * separation * k * (1 - u ** 1.64);
      const depth = (u: number) => distance(u) * Math.sin(angle(u)) * Math.sin(inclination);
      const magnify = (u: number) => 1 / (1 - depth(u) * 0.095);
      const position = (u: number): [number, number] => {
        const r = distance(u) * magnify(u);
        return [r * Math.cos(angle(u)), r * Math.sin(angle(u)) * Math.cos(inclination)];
      };
      fx.ribbon({ name: 'streams', dur: contact, segments: 36,
        path: (s, u) => position(Math.max(0, u - (1 - s) * 0.42)),
        taper: s => s ** 0.62, width: u => k * tail * 1.42 * open(u) * (1 - u ** 15),
        color: ['secondary', hue, 'core'], glow: 0.55 });
      const size = (u: number) => reach * magnify(u) * open(u) * (1 + 0.13 * u);
      if (!flat) fx.shape(glow, { name: 'corona', dur: contact, pos: position,
        size: u => 1.32 * size(u), color: hue, color2: 'core', glow: 0.85, alpha: 0.74 });
      fx.shape(stellarHeart, { name: 'twins', dur: contact, pos: position, size,
        rot: u => side * 0.1 + (calm ? 0 : u * 0.21), color: hue, color2: hue, color3: 'core',
        p: { phase: u => side * u * 1.8, flare: u => 0.83 + 0.17 * u }, glow: 0.48 });
    }

    fx.field({ name: 'ejecta', at: contact, sprite: 'spark', count: count * fx.intensity,
      from3d: { shape: 'sphere', r: 0.22 * reach }, speed: [2.5 * k, (calm ? 3.2 : 7.4) * k],
      drag: 2.6, dragZ: 1.8, life: [end * 0.38, end * 0.82], size: [0.046 * k, 0.09 * k],
      sizeOver: u => (0.24 + 0.76 * Math.min(1, u * 3.6)) * (1 - u ** 1.7),
      aspect: [1.8, 3.8], color: ['core', 'accent', 'primary'], glow: 0.84 });
    const settle = keys([0, 0.8], [0.11, calm ? 1 : 1.38], [0.38, 1], [0.62, 0.91], [0.95, 0], [1, 0]);
    const remnant = (u: number) => reach * (calm ? 1.28 : 1.46) * settle(u);
    if (!flat) fx.shape(glow, { name: 'corona', at: contact, dur: end, size: u => remnant(u) * 1.53,
      color: 'primary', color2: 'accent', alpha: u => 0.86 * (1 - u * u), glow: 0.88 });
    fx.shape(stellarHeart, { name: 'remnant', at: contact, dur: end, size: remnant, rot: 0.07,
      color: 'accent', color2: 'primary', color3: 'core', glow: 0.72,
      p: { phase: u => 1.8 + u, flare: u => 1 - 0.33 * u } });
    fx.signal('merge', contact);
    fx.sound('rise', { volume: 0.27, pitch: 0.76 });
    fx.sound('sparkle', { at: contact, volume: 0.48, pitch: 0.73 });
    fx.feel({ at: contact, shake: 0.13 });
  },
});
