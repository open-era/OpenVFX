import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { branchScreen, fogSpill, lampStem, pathLamp } from '../../shapes/branch-lamplight.ts';

export default defineEffect({
  id: 'light.branch-lamplight',
  title: 'Misty lamplight through branches',
  category: 'light',
  use: 'Place at the glass of a woodland path lamp when it lights up and reveals nearby branches in the fog.',
  find: {
    en: ['misty lamplight spreading through branches', 'foggy street lamp', 'tree limbs silhouetted in a lantern halo', 'woodland lamp glow', 'lamp lighting up mist'],
    zh: ['雾中灯光透过树枝扩散', '树影斑驳的路灯', '林间灯光照亮薄雾', '雾夜灯晕'],
  },
  events: ['checkpoint', 'level.start'],
  timing: 'once', duration: 3.2,
  extent: 3.3, extentMax: 4.4,
  kind: 'glow', objects: ['branches', 'lamp'],
  params: {
    radius: { default: 3.2, min: 2.4, max: 4.25, about: 'Radius of the illuminated patch of woodland.' },
    lampSize: { default: 0.68, min: 0.48, max: 0.91, about: 'Half-height of the lantern housing in units.' },
    spread: { default: 1.42, min: 0.72, max: 2.05, about: 'Seconds for light to reach the outer branches.' },
    girth: { default: 1, min: 0.62, max: 1.56, about: 'Thickness of the branches and the shadows they cast.' },
    haze: { default: 1, min: 0.38, max: 1.5, about: 'Contrast between dense mist and clear pockets of air.' },
    drift: { default: 1.8, min: 0.5, max: 3.5, about: 'Distance the fog texture drifts across the lamp.' },
    count: { default: 24, min: 9, max: 46, about: 'Number of floating droplets that catch the light.' },
  },
  variants: {
    gaslight: { about: 'A large amber lamp burns slowly through a thick bank of fog.',
      colors: ['#ffb64d', '#753335', '#ffdf92', '#fff8d9'], params: { lampSize: 0.9, haze: 1.45, spread: 2, drift: 0.6 } },
    frost: { about: 'A wide blue halo picks out fine frost on bare twigs.',
      colors: ['#7bcaff', '#343568', '#b3edff', '#faffff'], params: { radius: 4.1, count: 44, girth: 0.68, haze: 0.57 } },
    thicket: { about: 'A small green light catches a tangle of heavy boughs in fast moving mist.',
      colors: ['#84df9a', '#194655', '#d3ff96'], params: { radius: 2.47, girth: 1.52, spread: 0.78, drift: 3.4, count: 12 } },
    waterfall: { about: 'A cool blue lamp wavers behind a fast, streaked sheet of falling water while spray catches the light.',
      colors: ['#86e0ff', '#174e6e', '#e8fcff', '#ffffff'], speed: 1.5, glow: 1.2,
      parts: { branches: { off: true } },
      params: { radius: 3.4, spread: 0.8, girth: 0.62, haze: 1.25, drift: 3.5, count: 46 } },
  },
  build(fx) {
    const { radius, lampSize, spread, girth, haze, drift, count } = fx.p as Record<
      'radius' | 'lampSize' | 'spread' | 'girth' | 'haze' | 'drift' | 'count', number>;
    const seed = fx.rand.range(0, 19);
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const dur = fx.duration;
    const heat = (u: number) => 1 + (fx.reduced ? 0.01 : 0.045) * Math.sin(seed + 15 * u);
    const power = (u: number) => ease.smooth(clamp01(u / 0.11)) * ease.smooth(clamp01((0.955 - u) / 0.21));
    const front = (u: number) => ease.out(clamp01((u * dur - 0.08) / spread)) * ease.smooth(clamp01((0.92 - u) / 0.29));
    const field = (u: number) => k * radius * power(u);
    const frame = (u: number) => k * lampSize * power(u);
    const glass = (u: number) => frame(u) * heat(u);
    fx.shape(fogSpill, {
      name: 'mist', dur, size: field, color: 'primary', color2: 'secondary', color3: 'accent', glow: flat ? 0 : 0.5,
      p: { front, girth, seed, haze, drift: u => u * drift * (fx.reduced ? 0.15 : 1) },
    });
    fx.shape(branchScreen, {
      name: 'branches', dur, size: field, color: 'secondary', color2: 'primary', glow: 0,
      p: { front, girth, seed },
    });
    fx.shape(flat ? disc : glow, {
      name: 'halo', dur, size: u => glass(u) * (flat ? 1.92 : 2.28), color: 'accent', color2: 'core',
      glow: flat ? 0 : 0.81, p: flat ? { radius: 0.55, hole: -0.2, bloom: 0 } : {},
    });
    const stem = (u: number) => field(u) * 0.305 * front(u);
    fx.shape(lampStem, { name: 'lamp', dur, pos: u => [0, -0.54 * frame(u) - stem(u)],
      size: [u => frame(u) * 0.21, u => stem(u) * 1.25], color: 'secondary', glow: 0 });
    fx.shape(pathLamp, { name: 'lamp', dur, size: frame, color: 'secondary', color2: 'primary', color3: 'core',
      p: { heat }, glow: 0.08 });
    fx.shape(disc, { name: 'wick', dur, size: [u => glass(u) * 0.35, u => glass(u) * 0.65],
      color: 'accent', color2: fx.recoloured('wick', true) ? 'primary' : 'core', p: { radius: 0.5, hole: -0.25, bloom: 0.35 }, glow: 0.8 });
    fx.sprites({ name: 'droplets', sprite: 'mote', at: 0.25 + spread * 0.25, emit: 0.93, count: Math.round(count * fx.intensity),
      from: { shape: 'disc', r: radius * k * 0.51 }, life: [0.49, 0.85], speed: [0.055, 0.2], gravity: 0.14,
      size: [0.032 * k, 0.071 * k], sizeOver: u => Math.sin(Math.PI * u), color: ['primary', 'core', 'accent'], glow: 0.73 });
    fx.sound('sparkle', { at: 0.16, volume: 0.16, pitch: 0.72 });
  },
});
