import { defineEffect, ease, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { lagoonHarp, lagoonMoon, lagoonSurface } from '../../shapes/moonlit-harp.ts';

const smooth = (t: number): number => ease.smooth(Math.min(1, Math.max(0, t)));

export default defineEffect({
  id: 'ambient.moonlit-harp',
  title: 'Moonlit harp emerging from a lagoon',
  category: 'ambient',
  use: 'Place at the waterline when a hidden instrument surfaces and plays a chord under the moon.',
  find: {
    en: ['moonlit harp emerging from lagoon', 'harp rising out of water', 'enchanted lake instrument', 'crescent moon and ripples', 'magical harp reveal'],
    zh: ['月光下竖琴浮出潟湖', '竖琴出水', '月下湖面', '魔法竖琴显现', '弯月水波'],
  },
  events: ['spawn', 'achievement'],
  timing: 'once', duration: 3.6,
  extent: 2.1, extentMax: 2.6, center: [0, 1.05], elemental: true,
  kind: 'figure', objects: ['harp', 'moon', 'lagoon'],
  params: {
    height: { default: 1.36, min: 1, max: 1.58, about: 'Half-height of the harp in units.' },
    strings: { default: 8, min: 4, max: 11, about: 'Number of strings swept by the chord.' },
    weight: { default: 1, min: 0.78, max: 1.24, about: 'Thickness of the carved frame and strings.' },
    rise: { default: 1.55, min: 0.95, max: 2.05, about: 'Seconds the instrument takes to clear the surface.' },
    radius: { default: 2, min: 1.52, max: 2.48, about: 'Reach of the waves around the foot in units.' },
    depth: { default: 0.49, min: 0.32, max: 0.72, about: 'Apparent front-to-back depth of the lagoon.' },
    moonSize: { default: 0.46, min: 0.29, max: 0.61, about: 'Radius of the crescent above the soundboard.' },
    drops: { default: 20, min: 8, max: 40, about: 'Number of beads scattered by the rising frame.' },
  },
  variants: {
    dawn: { about: 'A quick golden fanfare over a shallow violet pool.', colors: ['#ffb84c', '#54379c', '#ff7986', '#fff8cf'], params: { rise: 1, depth: 0.35, strings: 6, drops: 36 } },
    stillWater: { about: 'A small silver harp rises slowly beneath a broad crescent.', colors: ['#a2e6ff', '#254092', '#61afcc', '#fffdec'], params: { height: 1.07, rise: 2, moonSize: 0.6, drops: 8, strings: 5 } },
    concert: { about: 'A tall rose harp with a heavy neck and a full bank of strings.', params: { height: 1.55, strings: 11, weight: 1.2, radius: 2.4, moonSize: 0.31 }, colors: ['#fc87bf', '#52206b', '#fbb759', '#fff4da'] },
  },
  build(fx) {
    const { height, strings, weight, rise, radius, depth, moonSize, drops } = fx.p as Record<
      'height' | 'strings' | 'weight' | 'rise' | 'radius' | 'depth' | 'moonSize' | 'drops', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const h = height * Math.pow(fx.intensity, 0.17);
    const pool = (u: number) => smooth(u / 0.16) * smooth((0.976 - u) / 0.2);
    const moon = (u: number) => moonSize * smooth(u / 0.19) * smooth((0.93 - u) / 0.19);
    const emerge = (u: number) => smooth((u * fx.duration - 0.24) / rise);
    const lift = (u: number) => emerge(u) * smooth((0.904 - u) / 0.21);
    const chord = 0.24 + rise;
    fx.shape(lagoonMoon, {
      name: 'moon', pos: [0.76 * h + 0.82 * moonSize + 0.09 * fx.rand.next(), 2.48], size: moon, rot: -0.14,
      color: fx.recoloured('moon', true) ? 'primary' : 'core', color2: 'accent', glow: 0.48,
      p: { phase: 0.38 + 0.15 * fx.rand.next() },
    });
    fx.shape(lagoonSurface, {
      name: 'lagoon', size: [u => radius * pool(u), u => depth * pool(u)],
      color: 'secondary', color2: 'primary', color3: 'core', glow: 0.08,
      p: { phase: u => phase + u * (calm ? 2 : 14), chop: calm ? 0.04 : 0.11 },
    });
    // Keep the quads above the surface. Move the carving *inside* the harp
    // quad so the waves cover each tuning peg in turn on the way back down.
    const scale = (u: number) => h * (calm ? lift(u) : smooth(u / 0.1) * smooth((0.95 - u) / 0.07));
    fx.shape(lagoonHarp, {
      name: 'harp', pos: u => [0, scale(u) - 0.07], size: scale,
      color: 'primary', color2: 'accent', color3: 'core', glow: 0.24,
      p: { lift: calm ? 1 : lift, strings: Math.round(strings), weight,
        pluck: u => calm ? -1 : (u * fx.duration - chord + 0.08) / 0.54,
        phase: u => phase + u * (calm ? 0 : 24) },
    });
    // The displacement travels from the scroll to the foot as the waterline
    // crosses the soundboard, then spreads back out on the return stroke.
    for (const at of [0.38, chord - 0.36, 2.55]) {
      const wake = (u: number) => (0.32 + (calm ? 0.38 : 0.68) * ease.outCubic(u)) * smooth(u / 0.16);
      fx.shape(ring, {
        name: 'wake', at, dur: 0.89, pos: [-0.38 * h, 0.01],
        size: [u => 0.53 * radius * wake(u), u => 0.44 * depth * wake(u)],
        color: 'primary', color2: 'core', glow: 0.34, alpha: u => smooth((1 - u) / 0.44),
        p: { radius: 0.79, width: u => 0.19 - 0.11 * u, bloom: 0.22 },
      });
    }
    fx.sprites({
      name: 'spray', at: 0.32, emit: rise, count: drops * fx.intensity, sprite: 'mote',
      from: { shape: 'box', w: h * 1.28, h: 0.12 }, life: [0.35, 0.69],
      dir: Math.PI / 2, spread: 1.65, speed: calm ? [0.55, 1] : [1.55, 3.2], gravity: calm ? 3 : 8.5,
      size: [0.044, 0.088], sizeOver: keys([0, 0.38], [0.19, 1], [0.7, 0.62], [1, 0]),
      color: ['core', 'primary', 'secondary'], glow: 0.6,
    });
    fx.sound('splash', { at: 0.31, volume: 0.32 });
    fx.sound('chime', { at: chord, volume: 0.48, pitch: 0.8 });
    fx.sound('chime', { at: chord + 0.18, volume: 0.4, pitch: 1 });
    fx.sound('chime', { at: chord + 0.36, volume: 0.31, pitch: 1.2 });
  },
});
