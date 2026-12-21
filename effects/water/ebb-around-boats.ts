import { defineEffect } from '../../core/index.ts';
import { ebbSheet, ebbSkiff } from '../../shapes/ebb-around-boats.ts';

function smooth(x: number): number {
  const v = Math.max(0, Math.min(1, x));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'water.ebb-around-boats',
  title: 'Ebb around boats',
  category: 'water',
  use: 'Place between two grounded skiffs as the tide pulls to the right and leaves forked streams around their hulls.',
  find: {
    en: ['receding tide branches around boats', 'ebb tide splitting around hulls', 'water draining around beached skiffs', 'low tide backwash'],
    zh: ['退潮时海水绕船分流', '海水退去露出小船', '船身两侧的回流', '落潮水道'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 3.6, extent: 3.4, extentMax: 4.15,
  kind: 'liquid', objects: ['boats'], elemental: true,
  params: {
    reach: { default: 3.2, min: 2.7, max: 3.9, about: 'Half the length of the draining shoal.' },
    spacing: { default: 0.91, min: 0.77, max: 1.15, about: 'Distance of each boat from the middle of the shoal.' },
    hull: { default: 0.83, min: 0.59, max: 0.98, about: 'Half-length of each skiff and its fork in the flow.' },
    width: { default: 0.32, min: 0.18, max: 0.44, about: 'Width of the streams beside the boats.' },
    chop: { default: 1, min: 0.32, max: 1.55, about: 'Scallop depth at the waterline and sway of the streams.' },
    retreat: { default: 0.79, min: 0.57, max: 0.93, about: 'Fraction of the play taken for the sea to withdraw.' },
    foam: { default: 3, min: 1, max: 5, about: 'Number of foam trains tracing each side of a hull.' },
  },
  variants: {
    springTide: { about: 'A rough fast ebb leaves broad foaming channels.', params: { width: 0.44, chop: 1.55, retreat: 0.59, foam: 5 }, speed: 1.25 },
    quietCove: { about: 'Sheltered shallows drain slowly in thin glassy streams.', params: { hull: 0.65, width: 0.19, chop: 0.35, foam: 1, retreat: 0.92 }, speed: 0.8 },
    tidalFlats: { about: 'Long silver channels drain across an open flat without the skiffs.', objects: false, params: { reach: 3.9, spacing: 1.1, hull: 0.94 }, colors: ['#4fbdbb', '#1c5377', '#a2e6cd', '#f0ffff'] },
  },
  build(fx) {
    const { reach, spacing, hull, width, chop, retreat, foam } = fx.p as Record<
      'reach' | 'spacing' | 'hull' | 'width' | 'chop' | 'retreat' | 'foam', number>;
    const dur = fx.duration;
    const stream = { dur: dur * 0.94, space: 'ground' as const };
    const oars = { dur: dur * 0.92, space: 'ground' as const };
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const motion = calm ? 0.22 : 1;
    const strength = Math.sqrt(fx.intensity);
    const open = (u: number) => smooth(u / 0.085);
    const drain = (u: number) => smooth((u - 0.15) / 0.78);
    const sea = (u: number) => open(u) * (1 - smooth((u - retreat) / 0.055));
    fx.shape(ebbSheet, {
      name: 'tide', dur, space: 'ground', size: [u => reach * sea(u), u => (spacing + 1.48) * sea(u)],
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { phase, age: u => u * motion, chop: chop * motion,
        edge: u => -1.09 + 2.25 * smooth(u / retreat) },
    });

    for (const row of [-1, 1]) {
      const length = hull * (row === 1 ? 0.92 : 1.04);
      const cx = -row * reach * 0.135;
      const cy = row * spacing;
      const angle = row * (0.1 + 0.065 * Math.sin(phase + row));
      const settle = (u: number) => open(u) * (1 - smooth((u - 0.73 - row * 0.016) / 0.17));
      const keel = (x: number) => cy + Math.tanh((x - cx) / length) * length * angle;
      for (const side of [-1, 1]) {
        const seed = fx.rand.angle();
        const branch = (s: number, u: number, offset: number): [number, number] => {
          const x = reach * (2 * s - 1) * 0.96;
          const along = (x - cx) / length;
          const fork = 1 - smooth((Math.abs(along - 0.06) - 0.21) / 1.33);
          const ripple = Math.sin(14 * s - 9 * u * motion + phase + row) + 0.36 * Math.sin(29 * s - 18 * u * motion + seed);
          const bend = 0.13 * chop * ripple * (1 - fork);
          const gap = fork * (0.42 * length + 0.4 * width) + 0.018;
          return [x, keel(x) + side * (gap + offset) + bend];
        };
        const tail = (u: number) => 0.99 * smooth((u - 0.29 - 0.04 * row) / 0.66);
        const flow = (u: number) => width * strength * smooth(u / 0.12) * (1 - 0.54 * drain(u)) * (1 - smooth((u - 0.79) / 0.15));
        const taper = (s: number) => Math.pow(Math.max(0, Math.sin(Math.PI * s)), 0.45);
        fx.ribbon({ name: 'channels', ...stream, segments: 27, head: 1, tail,
          path: (s, u) => branch(s, u, 0), width: flow, taper, glow: 0,
          color: ['primary', 'accent', 'primary', 'secondary'] });
        fx.ribbon({ name: 'shallows', ...stream, segments: 27, head: 1, tail,
          path: (s, u) => branch(s, u, 0.27 * flow(u)), width: u => 0.31 * flow(u), taper,
          color: ['accent', 'primary', 'core', 'primary'], glow: 0.06 });

        const count = Math.max(1, Math.round(foam * strength * (calm ? 0.5 : 1)));
        for (let j = 0; j < count; j++) {
          const start = (j + 0.45 + 0.28 * Math.sin(seed + 3 * j)) / count;
          const span = 0.065 + 0.046 * Math.cos(seed + 2 * j) ** 2;
          const advance = (u: number) => start + (u - 0.37) * (calm ? 0.19 : 0.86);
          const end = (u: number) => Math.min(1, Math.max(0, advance(u)));
          fx.ribbon({ name: 'foam', ...stream, segments: 5, head: end,
            tail: u => Math.min(end(u), Math.max(tail(u), advance(u) - span)),
            path: (s, u) => branch(s, u, -0.17 * flow(u)), width: u => flow(u) * 0.23,
            taper: s => Math.sin(Math.PI * s), color: 'core', glow: 0.18 });
        }
      }
      const heading = (u: number) => angle + 0.055 * motion * Math.sin(13 * u + phase + row) * (1 - drain(u));
      fx.shape(ebbSkiff, { name: 'boats', space: 'ground', dur, pos: [cx, cy],
        size: [u => length * settle(u), u => 0.43 * length * settle(u)],
        rot: heading, color: 'accent', color2: 'secondary', color3: 'core', glow: 0 });
      for (const side of [-1, 1]) {
        fx.ribbon({ name: 'boats', ...oars, segments: 8, head: 1, tail: 0,
          path: (s, u) => {
            const a = heading(u * 0.92);
            const r = length * settle(u * 0.92);
            const x = -0.22 + 0.66 * s;
            const y = side * (0.05 + 0.74 * s);
            return [cx + r * (x * Math.cos(a) - y * Math.sin(a)), cy + r * (x * Math.sin(a) + y * Math.cos(a))];
          },
          width: u => 0.093 * length * settle(u * 0.92),
          taper: s => (1 + 1.24 * smooth((s - 0.63) / 0.14)) * (1 - smooth((s - 0.93) / 0.07)),
          color: ['accent', 'core', 'core'], glow: 0 });
      }
    }
    fx.sound('water', { volume: 0.58, pitch: 0.84 });
  },
});
