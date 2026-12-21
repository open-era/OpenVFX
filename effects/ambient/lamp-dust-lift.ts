import { defineEffect, ease, keys } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { pleatedShade } from '../../shapes/pleated-shade.ts';

export default defineEffect({
  id: 'ambient.lamp-dust-lift',
  title: 'Dust rising off a brightening lamp',
  category: 'ambient',
  use: 'Place at the foot of a table lamp as it switches on and warm air lifts dust from the shade.',
  find: {
    en: ['dust rising off brightening lamp', 'dust floating up from lampshade', 'table lamp switching on', 'backlit motes in a warm updraft'],
    zh: ['台灯渐亮时扬起的灰尘', '灯罩浮尘升起', '开灯时的尘埃', '暖气流中的微尘'],
  },
  events: ['charge.release'],
  timing: 'once', duration: 2.8, center: [0, 1.55], extent: 2.15, extentMax: 2.85,
  kind: 'motes', objects: ['stand', 'shade'],
  params: {
    width: { default: 0.94, min: 0.69, max: 1.23, about: 'Half width of the shade and its band of rising air.' },
    neck: { default: 0.5, min: 0.36, max: 0.72, about: 'Width of the top opening relative to the hem.' },
    warmup: { default: 0.63, min: 0.32, max: 0.95, about: 'Seconds for the bulb to reach full brightness.' },
    pool: { default: 1.32, min: 0.8, max: 1.76, about: 'Radius of the light spreading across the table.' },
    count: { default: 96, min: 32, max: 164, about: 'Number of dust grains released by the warm cloth.' },
    grain: { default: 0.055, min: 0.039, max: 0.076, about: 'Radius of the larger flecks in the light.' },
    rise: { default: 2.25, min: 1.34, max: 2.98, about: 'Buoyant acceleration of the fine dust.' },
    drift: { default: 0.46, min: 0.15, max: 0.83, about: 'Speed of the eddies separating the dust into little currents.' },
  },
  variants: {
    bedside: { about: 'A small amber reading lamp warms up slowly and releases just a few flecks.',
      colors: ['#ec9544', '#753442', '#ffe793', '#fff8ca'], params: { width: 0.75, warmup: 0.94, pool: 0.9, count: 38, rise: 1.56 } },
    attic: { about: 'A wide dusty shade sheds a thick rolling cloud of coarse grains.',
      params: { width: 1.2, neck: 0.7, count: 160, grain: 0.069, drift: 0.79 }, speed: 0.86 },
    coldStart: { about: 'A blue lamp snaps on and lifts fine silver dust in a narrow column.',
      colors: ['#68c6ea', '#47418e', '#b2fffb', '#effaff'], params: { neck: 0.37, warmup: 0.33, grain: 0.042, drift: 0.19, rise: 2.91, pool: 1.73 } },
  },
  build(fx) {
    const { width, neck, warmup, pool, count, grain, rise, drift } = fx.p as Record<
      'width' | 'neck' | 'warmup' | 'pool' | 'count' | 'grain' | 'rise' | 'drift', number>;
    const dur = 2.68;
    const flat = fx.look.solid > 0;
    const calm = fx.reduced ? 0.48 : 1;
    const dim = keys([0, 1], [0.67, 1], [0.88, 0.48], [0.98, 0]);
    const show = (u: number) => ease.smooth(Math.min(1, (1 - u) / 0.24));
    const heat = (u: number) => ease.smooth(Math.min(1, u * dur / warmup)) * dim(u);
    const base = { name: 'stand', dur, glow: 0 };
    const solid = { radius: 0.87, hole: -0.12, bloom: 0 };
    const high = 1.42;
    const rim = high + 0.37;
    const opening = neck * width;
    const folds = 2 * Math.round(5 + 3 * fx.rand.next());

    // The light spreads on the tabletop before the air above the shade begins to move.
    fx.shape(flat ? disc : glow, { name: 'pool', dur, space: 'ground',
      size: [u => pool * heat(u), u => pool * (flat ? 0.31 : 0.48) * heat(u)], color: 'primary', color2: 'accent',
      p: flat ? solid : { power: 1.65 }, glow: 0.52 });
    fx.shape(disc, { ...base, space: 'ground', size: [u => 0.52 * show(u), u => 0.19 * show(u)],
      color: 'secondary', color2: 'primary', p: solid });
    fx.ribbon({ ...base, segments: 12, path: (s, u) => [0, 1.26 * s * show(u)],
      width: u => 0.125 * show(u), taper: s => 1 + 2.6 * (1 - s) ** 6,
      color: ['secondary', 'primary', 'accent', 'secondary'] });
    fx.shape(disc, { ...base, pos: u => [0, 0.26 * show(u)], size: u => 0.19 * show(u),
      color: 'secondary', color2: 'accent', p: solid });
    if (!flat) {
      fx.shape(glow, { name: 'radiance', dur, pos: u => [0, high * show(u)],
        size: u => (width + 0.77) * show(u), color: 'primary', color2: 'accent',
        alpha: u => 0.75 * heat(u), glow: 0.84 });
    }
    fx.light({ name: 'radiance', dur, pos: [0, high], radius: pool * 1.6,
      color: 'accent', intensity: u => heat(u) * fx.intensity });
    fx.shape(disc, { name: 'radiance', dur, pos: u => [0, 1.11 * show(u)],
      size: u => 0.29 * heat(u) * show(u), color: 'accent', color2: 'core', glow: 0.69, p: solid });
    fx.shape(pleatedShade, { name: 'shade', dur, pos: u => [0, high * show(u)],
      size: [u => width * show(u), u => 0.49 * show(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { neck, heat, folds }, glow: 0.06 });

    // Patches on the circular seam loosen at different times; fine grains catch more lift.
    const phase = fx.rand.angle();
    for (let i = 0; i < 8; i++) {
      const angle = phase + Math.PI * i / 4;
      const side = Math.cos(angle);
      const fine = i % 3 !== 0;
      const depth = Math.sin(angle) * opening * 0.86;
      const weight = fx.look.theme.pixel > 0 ? 0.72 : flat ? 0.98 : 0.76 + fx.look.edge;
      const r = grain * (fine ? 0.8 : 1.08) * weight;
      fx.field({ name: fine ? 'dust' : 'flecks', sprite: 'mote',
        at: warmup * (fine ? 0.34 : 0.55) + fx.rand.range(0.01, 0.15), emit: fine ? 0.74 : 0.69,
        life: fine ? [1.06, 1.5] : [0.85, 1.29], count: Math.round(count * fx.intensity / 8),
        from3d: { shape: 'sphere', at: [side * opening * 0.86, rim, depth], r: 0.078 },
        dir: Math.PI / 2 - side * 0.84, spread: 2.96, tilt: Math.sin(angle) * 0.49,
        speed: [0.13 * calm, 0.68 * calm], gravity: -rise * (fine ? 1 : 0.74) * calm, drag: 0.98,
        flow: { strength: drift * calm, scale: 0.53, scroll: 1.4 * calm, z: drift * 0.7 * calm },
        size: [0.48 * r, r], sizeOver: keys([0, 0.36], [0.18, 1], [0.56, 0.94], [1, 0]),
        color: fine ? ['accent', 'core', 'primary'] : ['primary', 'accent', 'secondary'],
        alphaOver: keys([0, 0], [0.11, 1], [0.54, 0.93], [1, 0]), glow: fine ? 0.49 : 0.21 });
    }
    fx.sound('hit', { volume: 0.13, pitch: 1.8 });
  },
});
