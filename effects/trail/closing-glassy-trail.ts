import { defineEffect, ease, keys, bump } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'trail.closing-glassy-trail',
  title: 'Closing glassy trail',
  category: 'trail',
  use: 'Place the origin at the latch of a closing spell so two trails of cut glass zip together there.',
  find: {
    en: ['closing glassy trail', 'crystal trails snapping shut', 'glass ribbon seal', 'converging prism streaks'],
    zh: ['闭合玻璃拖尾', '水晶轨迹合拢', '棱镜光带收束', '玻璃弧光封口'],
  },
  events: ['charge.release', 'shield.break'],
  kind: 'sweep', objects: [], elemental: true,
  timing: 'once', duration: 0.88, center: [-1.45, 0], extent: 1.98, extentMax: 2.75,
  params: {
    reach: { default: 3, min: 2.3, max: 3.85, about: 'Distance from the split in the trail to its clasp.' },
    bow: { default: 0.78, min: 0.38, max: 1.24, about: 'Height of each arch before the two pull together.' },
    width: { default: 0.31, min: 0.18, max: 0.46, about: 'Thickness of the beveled glass bands.' },
    closure: { default: 0.49, min: 0.36, max: 0.57, about: 'Seconds until the leading edges touch.' },
    facets: { default: 5, min: 3, max: 8, about: 'Number of slanted reflections along each cut edge.' },
    gleam: { default: 0.42, min: 0.26, max: 0.64, about: 'Radius of the glint where the bands lock.' },
  },
  variants: {
    hairline: { about: 'A fine, quick silver thread closes a small gap.', colors: ['#a3cee8', '#556ba2', '#edffff'], params: { width: 0.18, bow: 0.41, reach: 2.5, closure: 0.37 } },
    stainedGlass: { about: 'Broad jewel panes fold together for a heavy magical seal.', colors: ['#29c5bd', '#5331ae', '#ffad47'], params: { width: 0.45, facets: 8, bow: 1.17, closure: 0.56 } },
    longClasp: { about: 'A long shallow arc ends in a bright snap for a distant catch.', params: { reach: 3.8, bow: 0.5, facets: 3, gleam: 0.62 }, speed: 1.2 },
  },
  build(fx) {
    const { reach, bow, width, closure, facets, gleam } = fx.p as Record<'reach' | 'bow' | 'width' | 'closure' | 'facets' | 'gleam', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = !!fx.reduced;
    const flat = fx.look.solid > 0;
    const skew = fx.rand.range(-0.14, 0.14);
    const span = closure + 0.2;
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    const progress = (u: number) => clamp(u * span / closure);
    const head = (u: number) => 1 - (calm ? 0.22 : 1) * (1 - progress(u)) ** 1.3;
    const tail = (u: number) => calm ? 0 : ease.inOut(clamp((u * span - closure) / (span - closure)));
    const fold = (u: number) => ease.inOut(clamp((u * span - closure * 0.88) / (span - closure * 0.88)));
    const breadth = (u: number) => width * k * ease.out(clamp(u * 5)) * (1 - fold(u));
    const taper = (s: number) => Math.sqrt(Math.max(0, Math.sin(Math.PI * s))) * 0.86 + 0.14;
    const cuts = Math.round(facets);

    for (const side of [-1, 1]) {
      // The two bevels share one spine. Offset each reflection across it, not along the screen.
      const point = (s: number, u: number, offset: number): [number, number, number] => {
        const arch = Math.sin(Math.PI * s);
        const height = bow * (calm ? 0.68 : 1 - 0.95 * fold(u));
        const lift = height * (1 + skew * (2 * s - 1));
        const slope = Math.PI * Math.cos(Math.PI * s) * lift / reach;
        const d = offset * breadth(u) * taper(s) / Math.hypot(1, slope);
        return [(s - 1) * reach - slope * d, side * (arch * lift + d),
          side * arch * lift * 0.9 + offset * breadth(u) * 0.25];
      };
      const band = { dur: span, head, tail, taper, segments: 36 };
      fx.ribbon({ ...band, name: 'glass', path: (s, u) => point(s, u, 0),
        width: breadth, color: ['secondary', 'primary', 'secondary', 'primary'], alpha: flat ? 1 : 0.66, glow: 0.12 });
      fx.ribbon({ ...band, name: 'bevel', path: (s, u) => point(s, u, 0.39),
        width: u => breadth(u) * 0.25, color: ['accent', 'core', 'accent', 'core'], glow: 0.64 });
      fx.ribbon({ ...band, name: 'bevel', path: (s, u) => point(s, u, -0.43),
        width: u => breadth(u) * 0.16, color: ['primary', 'accent', 'secondary'], glow: 0.25 });

      for (let i = 0; i < cuts; i++) {
        const start = (i + fx.rand.range(0.1, 0.31)) / cuts;
        const length = fx.rand.range(0.32, 0.63) / cuts;
        fx.ribbon({ name: 'facets', dur: span, segments: 5,
          path: (s, u) => point(start + s * length, u, 0.34 - s * 0.68),
          head: u => clamp((head(u) - start) / length), tail: u => clamp((tail(u) - start) / length),
          width: u => breadth(u) * (flat ? 0.46 : 0.37), taper: s => taper(start + s * length) * (1 - 0.94 * s),
          color: i % 2 ? ['core', 'accent'] : ['accent', 'secondary'], glow: 0.32 });
      }
      fx.shape(burst, { name: 'tips', dur: closure, pos: u => point(head(u * closure / span), u * closure / span, 0),
        size: u => width * k * (calm ? 0.45 : 0.84) * bump(0.6)(u), rot: side * 0.15,
        color: 'accent', color2: 'core', glow: 0.7, p: { spikes: 4, sharp: 1.8, inner: 0.3, jitter: 0 } });
    }
    const lock = keys([0, 0], [0.16, 1], [0.42, 0.76], [0.72, 0.32], [1, 0]);
    fx.shape(burst, { name: 'clasp', at: closure - 0.04, dur: 0.32,
      size: u => gleam * k * lock(u) * (calm ? 0.7 : 1), rot: skew,
      color: 'primary', color2: 'core', glow: 0.78, p: { spikes: 4, sharp: 2.25, inner: 0.29, jitter: 0 } });
    fx.signal('closed', closure);
    fx.sound('pop', { at: closure, pitch: 1.45, volume: 0.48 });
  },
});
