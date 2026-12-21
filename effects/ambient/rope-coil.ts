import { defineEffect } from '../../core/index.ts';

const tau = Math.PI * 2;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'ambient.rope-coil',
  title: 'Coiling rope',
  category: 'ambient',
  use: 'Play at the centre of the bundle when a loose line is gathered for storage or pickup.',
  find: {
    en: ['rope winding into neat loops', 'coiling rope', 'wind up a cord', 'gather a mooring line', 'rolled up cable'],
    zh: ['绳子盘成整齐的圈', '盘绳', '收绳', '缆绳卷起', '绕线'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.6, extent: 2.15, extentMax: 3.35,
  kind: 'cord', objects: [],
  params: {
    turns: { default: 4, min: 2, max: 5, about: 'Number of complete loops laid around the open centre.' },
    eye: { default: 0.46, min: 0.32, max: 0.75, about: 'Radius of the first bend in the rope.' },
    pitch: { default: 0.32, min: 0.24, max: 0.4, about: 'Distance between successive turns.' },
    gauge: { default: 0.8, min: 0.55, max: 0.93, about: 'Rope thickness as a fraction of the turn spacing.' },
    tail: { default: 0.85, min: 0.48, max: 1.24, about: 'Length of the loose end beyond the last bend.' },
    depth: { default: 0.79, min: 0.56, max: 1, about: 'Projected depth of the loops seen from above.' },
    winding: { default: 0.7, min: 0.54, max: 0.79, about: 'Share of the play spent winding before the bundle settles.' },
  },
  variants: {
    hawser: { about: 'A thick dock line laid slowly in three broad loops.', params: { turns: 3, pitch: 0.4, gauge: 0.92, eye: 0.63, depth: 0.6 }, colors: ['#cb8945', '#633c24', '#ffdb90'], speed: 0.85 },
    twine: { about: 'Five close turns of fine twine gathered into a small round hank.', params: { turns: 5, pitch: 0.24, gauge: 0.62, depth: 0.97, eye: 0.33, tail: 0.52 }, speed: 1.24 },
    rescueLine: { about: 'A bright rescue cord with two open loops and a long free end.', params: { eye: 0.75, turns: 2, tail: 1.22, pitch: 0.38 }, colors: ['#ff5729', '#852538', '#ffedab'] },
    wetMooring: {
      about: 'A soaked dark mooring line laid slowly in three broad loops with cool wet glints on its strands.',
      colors: { primary: '#4c3f33', secondary: '#18120e', accent: '#38a9ee', core: '#c8f1ff' },
      params: { turns: 3, pitch: 0.4, gauge: 0.93, eye: 0.58, depth: 0.56, tail: 1.16, winding: 0.78 },
      speed: 0.62, intensity: 1.05,
      parts: {
        rope: { brightness: 0.88 },
        strand: { brightness: 0.95 },
        braid: { brightness: 1.12, saturation: 1.3 },
        binding: { brightness: 1.08 },
      },
    },
  },
  build(fx) {
    const { turns, eye, pitch, gauge, tail, depth, winding } = fx.p as Record<'turns' | 'eye' | 'pitch' | 'gauge' | 'tail' | 'depth' | 'winding', number>;
    const count = Math.round(turns);
    const angle = fx.rand.range(-2.1, -1.67);
    const lay = fx.rand.range(0, tau);
    const diameter = pitch * gauge;
    const size = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const scale = (u: number) => size * (1 - smooth((u - 0.84) / 0.15)) *
      (calm ? 0.92 + 0.08 * smooth(u / winding) : 1);
    const alpha = (u: number) => 1 - smooth((u - 0.88) / 0.1);
    const width = (u: number) => diameter * scale(u) * smooth(u / (calm ? 0.22 : 0.06));
    // Advance by rope length rather than angle so the outer turns take longer.
    const wound = (u: number) => {
      const t = Math.min(1, u / winding);
      if (calm) return count - 0.09 * (1 - smooth(t));
      const length = t * (1.5 - 0.5 * t * t);
      const outer = eye + count * pitch;
      return (Math.sqrt(eye * eye + (outer * outer - eye * eye) * length) - eye) / pitch;
    };
    const point = (turn: number, u: number, offset: number, loose = 0): [number, number] => {
      const a = angle + turn * tau;
      const c = Math.cos(a), s = Math.sin(a);
      const bend = (calm ? 0 : 1 - smooth(u / winding)) * 0.14 * Math.sin(a + lay);
      const r = eye + pitch * turn + offset * diameter + loose * loose * (0.1 + bend);
      const along = tail * loose;
      const k = scale(u);
      return [k * (r * c - along * s), k * depth * (r * s + along * c)];
    };
    // Use a continuous path for the laid line; the tracer crosses its crown once per twist.
    const head = (u: number) => wound(u) / count;
    const twist = (s: number) => tau * count * (4 * s + 2 * s * s) + lay;
    const profile = (s: number) => {
      const a = angle + tau * count * s;
      return depth / Math.hypot(Math.sin(a), depth * Math.cos(a));
    };
    const course = { head, alpha, segments: 28 * count, taper: profile, glow: 0 };
    fx.ribbon({ ...course, name: 'rope', path: (s, u) => point(count * s, u, 0), width, color: 'secondary' });
    fx.ribbon({ ...course, name: 'strand', path: (s, u) => point(count * s, u, 0.045),
      width: u => width(u) * 0.69, color: 'primary' });
    fx.ribbon({ ...course, name: 'braid', path: (s, u) => point(count * s, u, 0.23 * Math.sin(twist(s))),
      taper: s => profile(s) * Math.max(0, 0.25 + 0.75 * Math.cos(twist(s))), width: u => width(u) * 0.56, color: 'accent' });
    // A short length runs tangent to the last turn; the end is whipped to keep it from fraying.
    const tip = (s: number, u: number) => point(wound(u), u, 0, s);
    const endWidth = (u: number) => {
      const a = angle + tau * wound(u);
      return width(u) * depth / Math.hypot(Math.sin(a), depth * Math.cos(a));
    };
    const end = { segments: 5, alpha, taper: () => 1, glow: 0, path: tip };
    fx.ribbon({ ...end, name: 'rope', width: endWidth, color: 'secondary' });
    fx.ribbon({ ...end, name: 'strand', width: u => endWidth(u) * 0.69, color: 'primary' });
    fx.ribbon({ ...end, name: 'binding', tail: 0.65, head: 0.95, width: u => endWidth(u) * 1.22, color: 'accent' });
    fx.ribbon({ ...end, name: 'binding', tail: 0.75, head: 0.83, width: u => endWidth(u) * 1.23, color: 'core' });
    fx.sound('whoosh', { volume: 0.21, pitch: 0.76 });
    fx.sound('hit', { at: winding * fx.duration, volume: 0.13, pitch: 0.84 });
  },
});
