import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Vec3 } from '../../core/index.ts';

type Control = 'length' | 'girth' | 'turns' | 'width' | 'radius' | 'peelTime' | 'rootlets' | 'curl' | 'growth';
const pi = Math.PI;
const duration = 2.8;
const smooth = (v: number) => ease.inOut(clamp01(v));

function draw(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, girth, turns, width, radius, peelTime, rootlets, curl, growth } = fx.p as Record<Control, number>;
    const phase = fx.rand.next() * 2 * pi;
    const lean = (fx.rand.next() - 0.5) * 0.46;
    const mass = girth * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const time = (u: number) => duration * u;
    const weight = (u: number) => smooth(time(u) / (calm ? 0.46 : 0.24)) * (1 - smooth((time(u) - 2.02) / 0.61));
    const visible = (u: number) => weight(u) > 0 ? 1 : 0;
    const open = (u: number) => smooth((time(u) - 0.23) / peelTime);
    const spine = (s: number) => lean * s + 0.14 * Math.sin(7 * s + phase) + 0.23 * Math.sin(4.7 * s - 0.6);
    const height = (s: number) => length * (0.46 - s);
    const taper = (s: number) => (1 - s) ** 0.74 * (1 + 0.08 * Math.sin(25 * s + phase) + 0.18 * Math.exp(-90 * s * s))
      * (0.35 + 0.65 * Math.sqrt(clamp01(s * 22)));
    const grain = (s: number, u: number, bias: number, z = 0): Vec3 => [
      spine(s) + mass * taper(s) * bias * weight(u), height(s), z,
    ];

    // Each half turn meets the next edge-on. Even half-turns swing forward (+z), odd behind (-z).
    const halves = Math.round(turns * 2);
    const wind = (near: boolean) => {
      for (let i = near ? 0 : 1; i < halves; i += 2) {
        const along = (s: number) => (i + s) / halves;
        const spread = (v: number, u: number) => calm ? 0.53 + 0.13 * open(u)
          : smooth((open(u) * 1.34 - v) / 0.38);
        const coil = (s: number, u: number, lip: number): Vec3 => {
          const v = along(s);
          const knot = growth * Math.sin(pi * v) * Math.sin(16 * v + phase);
          const t = 0.04 + v * 0.73 + 0.022 * knot;
          const lift = spread(v, u);
          const flex = calm ? 0 : lift * (1 - growth) * (1 - v) * Math.sin(8 * v - 4.6 * time(u) + phase);
          const r = mass * taper(t) * 0.51 + radius * lift * (1 - 0.38 * v + 0.12 * flex);
          const a = pi * (i + s);
          const roll = Math.sin(a);
          const shift = lift * (1 - v) * (0.26 + 0.28 * flex);
          return [spine(t) - r * Math.cos(a) + shift,
            height(t) - r * (0.065 * roll + 0.18 * flex * Math.cos(a)) + lift * (1 - v) * 0.36
              + lip * width * Math.abs(roll) * weight(u),
            r * roll + (lip ? 0.025 * Math.sign(lip) : 0)];
        };
        const head = (u: number) => calm ? 1 : clamp01((1 - growth + growth * open(u)) * halves - i);
        const tail = (u: number) => calm ? 0 : clamp01(halves * smooth((time(u) - 1.94) / 0.61) - i);
        const band = (s: number) => (0.32 + 0.68 * Math.sin(pi * s) ** 0.6) * (1 - 0.45 * along(s))
          * (1 + growth * (0.28 + 0.22 * Math.sin(31 * along(s) + phase) - 0.34 * along(s)))
          * (i === 0 ? smooth(s * 3.2) : i === halves - 1 ? smooth((1 - s) * 2) : 1);
        fx.ribbon({ name: 'sheath', path: (s, u) => coil(s, u, 0), head, tail, segments: 12, alpha: visible,
          width: u => width * weight(u), taper: band, color: near ? ['primary', 'accent', 'accent', 'primary'] : 'secondary' });
        fx.ribbon({ name: 'seam', path: (s, u) => coil(s, u, near ? 0.28 : -0.26), head, tail, segments: 12, alpha: visible,
          width: u => width * 0.19 * weight(u), taper: band, color: near ? ['accent', 'core', 'accent'] : 'primary' });
      }
    };
    wind(false);

    // Feeder roots fork off the narrowing taproot in staggered pairs.
    for (let j = 0; j < Math.round(rootlets); j++) {
      const side = j % 2 ? -1 : 1;
      const join = 0.35 + 0.48 * (j + fx.rand.next() * 0.5) / rootlets;
      const reach = curl * (0.65 + 0.45 * fx.rand.next());
      const droop = Math.min(length * (1.03 - join), 0.76 + 0.74 * fx.rand.next());
      const bend = fx.rand.next() * pi;
      const zReach = (j % 4 < 2 ? 1 : -1) * 0.56 * reach;
      const toe = (s: number, u: number): Vec3 => {
        const q = s * (calm ? 1 : 0.58 + 0.42 * smooth((time(u) - join * 0.42) / 0.83));
        return [spine(join) + side * reach * (q + 0.15 * Math.sin(7.6 * q + bend) * Math.sin(pi * q)),
          height(join) - q * droop + 0.12 * Math.sin(q * 6.1),
          zReach * q * (0.6 + 0.4 * Math.sin(pi * q))];
      };
      fx.ribbon({ name: 'rootlets', segments: 12, alpha: visible, path: toe, width: u => mass * 0.37 * weight(u),
        taper: s => (1 - s) ** 0.74, color: ['secondary', 'primary', 'accent'] });
      fx.ribbon({ name: 'rootlets', segments: 5, alpha: visible, width: u => mass * 0.14 * weight(u),
        path: (s, u) => { const [x, y, z] = toe(0.49 + s * 0.34, u); return [x - side * reach * s * 0.33, y - 0.24 * s, z + 0.04 * s]; },
        taper: s => 1 - s, color: ['primary', 'secondary'] });
    }
    fx.ribbon({ name: 'root', path: (s, u) => grain(s, u, 0, 0), width: u => mass * weight(u),
      taper, color: 'secondary', segments: 25, alpha: visible });
    fx.ribbon({ name: 'root', path: (s, u) => grain(s, u, -0.12, 0.06), width: u => mass * 0.57 * weight(u),
      taper, color: ['primary', 'primary', 'secondary', 'primary'], segments: 25, alpha: visible });
    fx.ribbon({ name: 'root', path: (s, u) => grain(s, u, -0.25 + 0.07 * Math.sin(18 * s), 0.12),
      width: u => mass * 0.12 * weight(u), taper, color: ['accent', 'core', 'primary'], segments: 25, alpha: visible });
    wind(true);
    fx.sound('slash', { at: 0.23, volume: 0.22, pitch: 0.78 });
    fx.sound('whoosh', { at: 0.23 + 0.43 * peelTime, volume: 0.28, pitch: 1.3 / peelTime });
  };
}

export default defineEffect({
  id: 'nature.root-sheath-peel', title: 'Spiral sheath peeling from a root', category: 'nature',
  use: 'Play at the middle of a harvested taproot as its skin splits and unwinds from crown to tip.',
  find: {
    en: ['spiral sheath peeling from root', 'root skin uncoiling', 'peel bark off a taproot', 'unwrapping root husk'],
    zh: ['根鞘螺旋剥落', '树根脱皮', '主根外皮卷开', '根皮剥离'],
  },
  kind: 'peel', objects: ['rootlets', 'root'], events: ['pickup.item'], elemental: true,
  timing: 'once', duration, extent: 2.65, extentMax: 3.15,
  params: {
    length: { default: 4.1, min: 3.4, max: 4.7, about: 'Length from the root crown to its tip.' },
    girth: { default: 0.78, min: 0.48, max: 1, about: 'Thickness of the taproot under the skin.' },
    turns: { default: 3, min: 2, max: 4, about: 'Number of turns in the winding sheath, in half-turn steps.' },
    width: { default: 0.46, min: 0.23, max: 0.55, about: 'Width of the strip of peeling bark.' },
    radius: { default: 1.24, min: 0.38, max: 1.65, about: 'Distance the free edge springs away from the root.' },
    peelTime: { default: 1.38, min: 0.85, max: 1.7, about: 'Seconds for the split to travel down the root.' },
    rootlets: { default: 6, min: 3, max: 9, about: 'Number of forked feeder roots.' },
    curl: { default: 1.16, min: 0.65, max: 1.58, about: 'Sideways reach of the curling feeder roots.' },
    growth: { default: 0, min: 0, max: 1, about: 'Fraction of the coil that grows into view; 0 starts fully wrapped.' },
  },
  variants: {
    windingRoots: { about: 'Thin woody roots wind down the central root as new forks spread out.',
      colors: ['#bc793a', '#663623', '#e6b66a', '#fff2b9'],
      params: { growth: 1, width: 0.26, radius: 0.52, turns: 4, girth: 0.56, rootlets: 9, curl: 1.54 } },
    birch: { about: 'A broad pale strip of bark curls away in two loose turns.',
      colors: ['#e1c298', '#795141', '#ffedc2', '#fff9ed'], params: { turns: 2, radius: 1.62, width: 0.55, peelTime: 1.68 } },
    sprout: { about: 'A short green sprout sheds its fine skin in a quick flick.',
      scale: 0.78, colors: ['#60be53', '#26654c', '#d4ed70'], params: { length: 3.4, girth: 0.5, rootlets: 3, peelTime: 0.87, curl: 0.7 } },
    barkCamouflage: { about: 'Broad camouflage-patterned bark strips curl off and open up to uncover what lies beneath.',
      colors: ['#3e5624', '#473321', '#7e964a', '#dad3a4'], objects: false,
      params: { turns: 2, width: 0.55, radius: 1.6, girth: 0.86, peelTime: 1.12 } },
  },
  build: draw(false), reduced: draw(true),
});
