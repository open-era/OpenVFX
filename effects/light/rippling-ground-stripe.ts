import { defineEffect, keys, TAU } from '../../core/index.ts';

export default defineEffect({
  id: 'light.rippling-ground-stripe',
  title: 'Rippling ground stripe',
  category: 'light',
  use: 'Place at the midpoint of a lane to send a continuous stripe of rippling light along the floor toward the exit.',
  find: {
    en: ['rippling bright ground stripe', 'wavy light strip on the floor', 'undulating luminous lane', 'flowing ground line'],
    zh: ['地面波动亮带', '起伏的地面光条', '波浪形引路光带', '地板流光线'],
  },
  events: ['ambient.fireflies'],
  kind: 'pathpulse', objects: [], elemental: true,
  timing: 'loop', duration: 3, release: 0.42,
  extent: 4.35, extentMax: 5.7,
  params: {
    length: { default: 8, min: 6, max: 10.5, about: 'End to end span of the stripe in ground units.' },
    width: { default: 0.38, min: 0.24, max: 0.56, about: 'Width of the lit band across the path.' },
    amplitude: { default: 0.68, min: 0.25, max: 0.95, about: 'Sideways reach of each ripple on the floor.' },
    waves: { default: 1.8, min: 0.85, max: 2.65, about: 'Number of undulations visible along the lane.' },
    speed: { default: 2, min: 1, max: 4, about: 'Whole wave crests passing a point every three seconds.' },
    spill: { default: 1.7, min: 1.22, max: 2.3, about: 'Spread of reflected light in stripe widths.' },
    gleam: { default: 0.26, min: 0.13, max: 0.44, about: 'Fraction of a wavelength picked out by each moving highlight.' },
  },
  variants: {
    runway: { about: 'A long, fine guide with a shallow bend for a straight runway.', params: { length: 10.5, width: 0.27, amplitude: 0.29, waves: 1.1, spill: 1.4 } },
    tidal: { about: 'One broad slow swell marks a shoreline crossing.', params: { waves: 0.9, amplitude: 0.92, speed: 1, width: 0.54, gleam: 0.4 }, hue: 38 },
    urgent: { about: 'Tight hot ripples race down a short lane to warn of danger.', params: { length: 6.8, speed: 4, waves: 2.6, amplitude: 0.46, gleam: 0.17 }, colors: ['#ff771e', '#b02c48', '#ffcd52'] },
  },
  build(fx) {
    const { length, width, amplitude, waves, speed, spill, gleam } = fx.p as Record<
      'length' | 'width' | 'amplitude' | 'waves' | 'speed' | 'spill' | 'gleam', number>;
    const phase = fx.rand.next();
    const calm = fx.reduced;
    const slide = (u: number) => phase + (calm ? 0.035 * Math.sin(TAU * u) : Math.round(speed) * u);
    const depth = amplitude * (calm ? 0.55 : 1);
    const body = width * Math.sqrt(fx.intensity);
    const path = (s: number, u: number): [number, number] => {
      const a = TAU * (waves * s - slide(u));
      const envelope = 0.74 + 0.26 * Math.sin(Math.PI * s);
      return [(s - 0.5) * length, depth * envelope * (Math.sin(a) + 0.12 * Math.sin(2 * a))];
    };
    const taper = (s: number) => Math.sqrt(Math.max(0, Math.min(1, s * 12, (1 - s) * 12)));
    const finish = fx.look.theme.pixel > 0 ? 0.64 : 0.78;
    const floor = {
      space: 'ground' as const,
      close: {
        size: keys([0, 1], [0.26, 0.78], [finish, 0]),
        alpha: keys([0, 1], [finish * 0.62, 1], [finish, 0]),
      },
    };
    const band = { ...floor, path, taper, segments: Math.ceil(32 * waves) };
    const flat = fx.look.solid > 0;
    const haloWidth = body * (flat ? 1 + (spill - 1) * 0.62 : spill);
    fx.ribbon({ ...band, name: 'spill', width: haloWidth, color: ['secondary', 'primary', 'secondary'],
      alpha: flat ? 1 : 0.38, glow: 0.48 });
    fx.ribbon({ ...band, name: 'stripe', width: body, color: ['secondary', 'primary', 'primary', 'accent', 'primary'], glow: 0.45 });
    fx.ribbon({ ...band, name: 'thread', width: body * 0.42, color: ['accent', 'core', 'core', 'accent'], glow: 0.82 });

    // A glint rides the leading slope of each crest, wrapping only outside the tapered ends.
    const slots = Math.ceil(waves) + 2;
    for (let i = 0; i < slots; i++) {
      const at = (u: number) => ((i + slide(u) + 0.32) % slots - 1) / waves;
      const edge = (u: number, side: number) => Math.max(0, Math.min(1, at(u) + side * 0.5 * gleam / waves));
      fx.ribbon({ ...floor, name: 'crests', segments: 14,
        path: (s, u) => path(edge(u, -1) * (1 - s) + edge(u, 1) * s, u),
        width: u => body * 0.88 * taper(at(u)), taper: s => Math.sin(Math.PI * s),
        color: ['accent', 'core', 'core', 'accent'], glow: 1,
      });
    }
    fx.sound('sweep', { pitch: 0.85, volume: 0.24 });
  },
});
