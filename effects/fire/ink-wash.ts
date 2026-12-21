import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { wickTongue, wickWash } from '../../shapes/wick-wash.ts';

type Knob = 'radius' | 'depth' | 'bleed' | 'spreadTime' | 'height' | 'breadth' | 'drops';

export default defineEffect({
  id: 'fire.ink-wash',
  title: 'Ink wash radiating from flame',
  category: 'fire',
  use: 'Place at the foot of a magic flame when its ignition sends a wash of ink across the ground.',
  find: {
    en: ['ink wash radiating from flame', 'ink spreading from fire', 'burning ink bloom', 'watercolour flame', 'flame on wet paper'],
    zh: ['火焰向外晕染的水墨', '火苗墨迹扩散', '水墨火焰', '火焰染墨'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.8, extent: 2.45, extentMax: 3.3,
  kind: 'liquid', objects: [], elemental: true,
  params: {
    radius: { default: 2.45, min: 1.8, max: 3.3, about: 'Outer reach of the wet paper in units.' },
    depth: { default: 0.69, min: 0.42, max: 1, about: 'Depth of the stain relative to its width.' },
    bleed: { default: 1, min: 0.35, max: 1.4, about: 'How far the ink runs along individual paper fibres.' },
    spreadTime: { default: 1.05, min: 0.62, max: 1.35, about: 'Seconds for the ink to reach its full spread.' },
    height: { default: 1.58, min: 1.08, max: 2.04, about: 'Height of the central flame in units.' },
    breadth: { default: 0.64, min: 0.42, max: 0.86, about: 'Half width of the flame brush in units.' },
    drops: { default: 18, min: 6, max: 36, about: 'Number of stray ink beads thrown out at ignition.' },
  },
  variants: {
    sumi: {
      about: 'A tall vermilion flame over a slow pool of blue-black ink.',
      colors: ['#c44225', '#202336', '#667995', '#fff1bf'],
      params: { spreadTime: 1.32, height: 2, breadth: 0.49, drops: 7 },
    },
    spatter: {
      about: 'A squat flash that flings a broad spray of ragged ink across the floor.',
      params: { radius: 3.15, depth: 0.44, bleed: 1.4, spreadTime: 0.64, height: 1.15, breadth: 0.84, drops: 34 },
    },
    spirit: {
      about: 'A slender ghost light burns in a small round pool of violet dye.',
      colors: ['#51e6f2', '#322164', '#ad7cff', '#f5ffff'], speed: 0.8,
      params: { radius: 1.85, depth: 0.95, bleed: 0.5, breadth: 0.46, height: 1.8 },
    },
  },
  build(fx) {
    const { radius, depth, bleed, spreadTime, height, breadth, drops } = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const reach = radius * k;
    const spread = calm ? 1.3 : spreadTime;
    const lifetime = 1.64;
    const flat = fx.look.solid > 0;
    fx.shape(wickWash, {
      name: 'wash', space: 'ground', at: 0.09, dur: lifetime,
      size: [reach, reach * depth], color: 'secondary', color2: 'primary', color3: 'accent',
      alpha: flat ? 1 : fall(0.63),
      p: {
        front: u => 0.72 * ease.out(Math.min(1, u * lifetime / spread)),
        bleed, grain: 1, dry: keys([0, 0], [0.46, 0], [0.58, 0.32], [0.87, 0.95], [0.97, 1.38]),
      },
    });

    // The first heavy drops travel faster than the capillary front, then stop on the page.
    fx.sprites({
      name: 'spatter', space: 'ground', at: 0.13, emit: 0.18, sprite: 'mote', count: drops * fx.intensity,
      from: { shape: 'ring', r: 0.04 * reach }, speed: [2.1 * reach, 4 * reach], drag: 5,
      life: [0.52, 1.05], size: [0.017 * reach, 0.042 * reach], sizeOver: fall(0.44),
      color: ['primary', 'secondary', 'accent'], glow: 0,
    });

    const burn = keys([0, 0.04], [0.08, 1.1], [0.19, 0.93], [0.42, 1], [0.72, 0.82], [0.86, 0.48], [0.99, 0]);
    const sway = (u: number) => phase + (calm ? 1.4 : 14) * u;
    const size = (u: number) => height * k * burn(u) * (1 + (calm ? 0 : 0.055) * Math.sin(2.1 * sway(u)));
    fx.shape(wickTongue, {
      name: 'flame', dur: 1.61, pos: u => [0, 0.45 * size(u)],
      size: [u => breadth * k * burn(u), u => 0.61 * size(u)],
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.35,
      p: { bend: u => 0.22 * Math.sin(sway(u)), flick: sway },
    });
    fx.sound('hit', { volume: 0.38, pitch: 0.78 });
  },
});
