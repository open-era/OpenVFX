import { defineEffect } from '../../core/index.ts';
import { curlingWall } from '../../shapes/curling-wall.ts';

function smooth(t: number): number {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'shield.dome-wall-curl',
  title: 'Dome wall curling open',
  category: 'shield',
  use: 'Place at the centre of a barrier’s footprint when the dome splits at its crown and rolls back to let someone pass.',
  find: {
    en: ['dome wall curling open', 'shield peeling back', 'force field rolls apart', 'hemisphere barrier opening', 'dome retracts into scrolls'],
    zh: ['穹顶墙卷曲打开', '护盾向两侧卷起', '半球屏障开启', '力场穹顶展开'],
  },
  events: ['shield.break'],
  timing: 'once', duration: 1.6,
  extent: 2.65, extentMax: 3.95, center: [0, 0.85],
  kind: 'peel', objects: [], elemental: true,
  params: {
    radius: { default: 1.85, min: 1.2, max: 2.65, about: 'Half the span of the closed dome in units.' },
    height: { default: 1, min: 0.75, max: 1.22, about: 'Crown height as a fraction of the radius.' },
    ribs: { default: 5, min: 3, max: 9, about: 'Number of curved panels on each side of the split.' },
    depth: { default: 0.22, min: 0.12, max: 0.31, about: 'Foreshortening of the elliptical threshold.' },
    opening: { default: 0.66, min: 0.46, max: 0.77, about: 'Fraction of the play spent uncurling the wall.' },
    curl: { default: 0.185, min: 0.12, max: 0.235, about: 'Outer radius of each scroll relative to the dome.' },
    hem: { default: 0.075, min: 0.045, max: 0.11, about: 'Thickness of the rolled edge and its bright binding.' },
  },
  variants: {
    observatory: { about: 'A tall, many-ribbed blue vault slowly winds itself into two tight scrolls.',
      colors: ['#659fff', '#212879', '#79ffe5', '#eeffff'], params: { height: 1.22, ribs: 9, opening: 0.77, curl: 0.12 } },
    sunGate: { about: 'A low gold canopy pulls apart quickly with thick rolled edges.',
      colors: ['#ffb635', '#b14319', '#ffed8b', '#fff8db'], params: { height: 0.76, ribs: 3, hem: 0.11, curl: 0.23, opening: 0.48 } },
    pocket: { about: 'A compact personal ward with a shallow footprint and a fine seam.',
      params: { radius: 1.2, depth: 0.12, hem: 0.048, ribs: 4 }, speed: 1.3 },
    coralReef: { about: 'A wide, many-ribbed coral wall slowly parts into two thick, rolled halves.',
      colors: ['#ff7a5c', '#8e2f5a', '#7dffd4', '#fff6ea'],
      params: { radius: 2.2, height: 1.08, ribs: 8, depth: 0.26, opening: 0.6, curl: 0.205, hem: 0.095 }, speed: 0.85 },
  },
  build(fx) {
    const { radius, height, ribs, depth, opening, curl, hem } = fx.p as Record<
      'radius' | 'height' | 'ribs' | 'depth' | 'opening' | 'curl' | 'hem', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const h = r * height;
    const calm = fx.reduced;
    const phase = fx.rand.next();
    const travel = calm ? 0.81 : opening;
    const progress = (u: number) => smooth((u - 0.065) / travel);
    const angle = (u: number) => Math.PI * 0.5 * progress(u);
    const release = (u: number) => 1 - smooth((u - 0.72) / 0.23);
    const taperOut = (u: number) => 1 - smooth((progress(u) - 0.86) / 0.14);
    const roll = (u: number) => curl * (calm ? 0.68 : 1) * smooth(progress(u) * 5) * release(u);

    const foot = (u: number) => {
      const a = angle(u);
      const slope = 0.19 * Math.sin(2 * a);
      const lean = slope * depth;
      return Math.asin((Math.sin(a) - slope * Math.cos(a)) / Math.sqrt(1 + lean * lean)) - Math.atan(lean);
    };
    // The closed vault has a curved inner skin. Dissolve it at the first
    // pull on the binding so it never spans the open doorway.
    const arch = h / (1 + depth);
    const sill = arch * depth;
    const dissolve = (u: number) => smooth(progress(u) / 0.23);
    // Inset the skin so its projected near edge stays inside the threshold.
    const vault = Math.min(r, h);
    fx.mesh({ name: 'wall', geometry: 'dome', dur: 1.6, size: 0.72 * vault,
      pos: [0, 0, 0.32 * vault],
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.65, emissive: 0.24, erode: dissolve, alpha: u => 0.42 * (1 - dissolve(u)), fallback: 'none' });

    // Both lips stay on the floor as the two wall panels retract.
    for (const side of [-1, 1]) {
      fx.ribbon({
        name: 'threshold', space: 'ground', dur: 1.6, segments: 24, alpha: taperOut,
        path: (s, u) => {
          const a = angle(u) * (1 - s) + s * Math.PI * 0.5;
          return [side * r * Math.sin(a), h * depth * Math.cos(a)];
        },
        width: u => r * hem * 0.46 * (1 - progress(u) ** 6), color: 'secondary', glow: 0.18,
      });
    }
    fx.shape(curlingWall, {
      name: 'wall', dur: 1.6, size: [1.08 * r, 0.75 * arch], pos: [0, sill + 0.4 * arch],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.13,
      alpha: u => 1 - smooth((progress(u) - 0.95) / 0.05),
      p: { angle, depth, hem, ribs: Math.round(ribs), phase },
    });

    // Each scroll leaves the shoulder tangent to the dome, turns outwards and winds in.
    for (const side of [-1, 1]) {
      fx.ribbon({ name: 'threshold', space: 'ground', dur: 1.6, segments: 24, alpha: taperOut,
        path: (s, u) => {
          const a = foot(u) * (1 - s) + s * Math.PI * 0.5;
          return [side * r * Math.sin(a), -h * depth * Math.cos(a)];
        },
        width: u => r * hem * 0.87 * taperOut(u),
        color: ['core', 'accent', 'primary', 'secondary'], glow: 0.2 });
      // Stitch the lower edge of the upright panel to the tip of its seam.
      fx.ribbon({ name: 'binding', dur: 1.6, segments: 24, alpha: taperOut,
        path: (s, u) => {
          const a = foot(u) * (1 - s) + s * Math.PI * 0.5;
          return [side * r * Math.sin(a), sill * (1 - Math.cos(a))];
        },
        width: u => r * hem * 0.58 * taperOut(u),
        color: ['accent', 'primary', 'core', 'accent'], glow: 0.28 });
      fx.ribbon({ name: 'binding', dur: 1.6, segments: 8, alpha: taperOut,
        path: (s, u) => {
          const a = angle(u), b = foot(u);
          return [side * r * ((1 - s) * Math.sin(b) + s * Math.sin(a)),
            sill + arch * (s * Math.cos(a) - (1 - s) * depth * Math.cos(b))];
        },
        width: u => r * hem * (0.34 + 0.31 * smooth(progress(u) * 9)) * taperOut(u),
        color: ['accent', 'primary', 'core', 'accent'], glow: 0.38 });
      const path = (s: number, u: number): [number, number] => {
        const a = angle(u);
        const turn = a + s * (calm ? 5.2 : 5.6 + 3.8 * progress(u) + 0.45 * phase);
        const inner = 1 - 0.86 * s;
        const c = roll(u);
        const overlap = 0.37 * hem * (1 - smooth(s * 8)) * (1 - smooth((progress(u) - 0.8) / 0.16));
        return [side * r * (Math.sin(a) * (1 + c) - inner * c * Math.sin(turn) + overlap * Math.sin(a)),
          sill + arch * (Math.cos(a) * (1 + c) - inner * c * Math.cos(turn) - overlap)];
      };
      const width = (u: number) => r * Math.min(hem * 1.58, curl * 0.77) * smooth(progress(u) * 6) * release(u);
      fx.ribbon({ name: 'scrolls', dur: 1.6, path, segments: 52, alpha: release, width, taper: s => 1 - 0.67 * s,
        color: ['secondary', 'primary', 'accent', 'secondary'], glow: 0.15 });
      fx.ribbon({ name: 'binding', dur: 1.6, path, segments: 52, alpha: release, width: u => width(u) * 0.34,
        taper: s => 1 - 0.7 * s, color: ['accent', 'core', 'accent'], glow: 0.55 });
    }
    fx.sound('shield', { volume: 0.52 });
    fx.sound('pop', { at: 1.6 * (0.065 + opening), volume: 0.32 });
  },
});
