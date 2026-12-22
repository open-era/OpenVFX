import { defineEffect } from '../../core/index.ts';
import type { Vec3 } from '../../core/types.ts';

type Point = [number, number];

// The brow divides the broad skull arc from the fine turns of the face.
// Adjacent spans share their tangent at the bridge of the nose.
const profile: Point[] = [
  [-0.96, -1.14], [-0.67, -0.91], [-0.58, -0.57], [-0.82, -0.24],
  [-0.93, 0.16], [-0.86, 0.61], [-0.62, 0.93], [-0.29, 1.10],
  [0.11, 1.13], [0.46, 1.01], [0.69, 0.76], [0.76, 0.49],
  [0.80, 0.32], [0.75, 0.20], [0.83, 0.05], [0.99, -0.14],
  [0.96, -0.20], [0.81, -0.24], [0.80, -0.32], [0.86, -0.38],
  [0.77, -0.43], [0.83, -0.49], [0.77, -0.56], [0.78, -0.70],
  [0.68, -0.79], [0.32, -0.76], [0.26, -0.94], [0.36, -1.14],
];
const ear: Point[] = [[0.03, 0.12], [-0.10, 0.22], [-0.27, 0.14], [-0.26, -0.04], [-0.12, -0.25], [-0.04, -0.20]];
const eye: Point[] = [[0.27, 0.22], [0.48, 0.13], [0.63, 0.14]];
const jaw: Point[] = [[-0.10, -0.34], [0.04, -0.56], [0.32, -0.76]];

function curve(points: Point[], t: number, w: number, h: number): Point {
  const i = Math.min(Math.floor(t), points.length - 2);
  const a = points[Math.max(0, i - 1)]!, b = points[i]!;
  const c = points[i + 1]!, d = points[Math.min(points.length - 1, i + 2)]!;
  const f = t - i;
  function axis(j: 0 | 1) {
    const m = (c[j] - a[j]) / 2, n = (d[j] - b[j]) / 2;
    const delta = c[j] - b[j];
    return b[j] + f * (m + f * (3 * delta - 2 * m - n + f * (m + n - 2 * delta)));
  }
  return [w * axis(0), h * axis(1)];
}

function smooth(x: number) {
  const s = Math.min(1, Math.max(0, x));
  return s * s * (3 - 2 * s);
}

export default defineEffect({
  id: 'light.cooling-head-outline',
  title: 'Glowing head outline cooling solid',
  category: 'light',
  use: 'Place at the centre of a portrait as a glowing profile cools into a solid outline to mark a character materialising.',
  find: {
    en: ['glowing head outline cooling solid', 'human profile rim light', 'molten face contour hardens', 'portrait glow settles into a solid line'],
    zh: ['发光头部轮廓冷却凝固', '侧脸光边', '人像轮廓成形', '头部描边发光消退'],
  },
  events: ['spawn'],
  timing: 'once', duration: 1.8, extent: 1.48, extentMax: 1.9,
  kind: 'rim', objects: ['features'], elemental: true,
  params: {
    height: { default: 1, min: 0.74, max: 1.24, about: 'Scale the head and neck together.' },
    breadth: { default: 1, min: 0.82, max: 1.16, about: 'Stretch the profile from nape to nose.' },
    width: { default: 0.077, min: 0.048, max: 0.104, about: 'Set the weight of the cooled contour.' },
    bloom: { default: 0.24, min: 0.12, max: 0.35, about: 'Spread the hot fringe around the uncooled line.' },
    cooling: { default: 0.59, min: 0.36, max: 0.73, about: 'Fraction of the play before the last heat leaves the chin.' },
    glints: { default: 5, min: 2, max: 8, about: 'Number of bright seams within the hot rim.' },
    detail: { default: 0.049, min: 0.027, max: 0.08, about: 'Weight of the ear, eyelid and jaw marks.' },
  },
  variants: {
    bronze: { about: 'A heavy copper edge cools slowly for a forged portrait.', colors: ['#ff9639', '#a04629', '#ffdc73'], params: { cooling: 0.73, width: 0.1, glints: 8 } },
    frost: { about: 'A slender ice blue profile sets quickly for a freeze spell.', colors: ['#78edff', '#4677cb', '#befaff'], params: { breadth: 0.87, width: 0.053, cooling: 0.37, bloom: 0.15 }, speed: 1.25 },
    cameo: { about: 'A small violet silhouette without facial marks for a portrait badge.', scale: 0.72, colors: ['#dc9cff', '#7649bc', '#ffbdd8'], parts: { features: { off: true } }, params: { breadth: 1.13, glints: 2 } },
  },
  build(fx) {
    const { height, breadth, width, bloom, cooling, glints, detail } = fx.p;
    const h = height * Math.sqrt(fx.intensity), w = h * breadth;
    const flat = fx.look.solid > 0;
    const stroke = h * width * (flat ? 2.15 : 1.85);
    const envelope = (u: number) => smooth(0.35 + u * 12) * smooth((0.95 - u) / 0.2);
    const front = (u: number) => smooth((u - 0.09) / (cooling - 0.09));
    const heat = (u: number) => envelope(u) * (1 - smooth((u - 0.12) / (cooling - 0.12)));
    const spans = [0, 13, 27];
    const release = (u: number) => smooth((0.95 - u) / 0.13);
    for (let i = 1; i < spans.length; i++) {
      const start = spans[i - 1]!, length = spans[i]! - start;
      const pathAt = (z: number) => (s: number): Vec3 => {
        const [x, y] = curve(profile, start + s * length, w, h);
        return [x, y, z * h];
      };
      const tail = (u: number) => Math.min(1, Math.max(0, (front(u) * 27 - start) / length));
      const taper = (s: number) => 1 - 0.29 * smooth((start + s * length - 11) / 3) * smooth((25 - start - s * length) / 2);
      fx.ribbon({ name: 'halo', path: pathAt(0.08), tail, taper, dur: 1.8, color: 'primary', glow: 0.95,
        width: u => (stroke + h * bloom * (flat ? 0.46 : 0.68)) * heat(u), alpha: flat ? release : u => 0.58 * heat(u) });
      fx.ribbon({ name: 'outline', path: pathAt(-0.12), taper, dur: 1.8, alpha: release, color: 'secondary',
        width: u => stroke * envelope(u) });
      fx.ribbon({ name: 'outline', path: pathAt(0.12), taper, dur: 1.8, alpha: release, color: i % 2 ? ['primary', 'accent'] : ['accent', 'primary'],
        width: u => stroke * 0.56 * envelope(u) });
      fx.ribbon({ name: 'heat', path: pathAt(0.13), tail, taper, dur: 1.8, alpha: release, color: 'core', glow: 0.85,
        width: u => stroke * 0.7 * heat(u) });
    }
    for (const line of [ear, eye, jaw]) {
      const weight = line === ear ? 1 : 0.68;
      const depthOf = (s: number) => line === ear
        ? h * (0.44 + 0.12 * Math.sin(s * Math.PI))
        : line === eye
          ? h * (0.34 - 0.18 * s)
          : h * (0.38 - 0.25 * s);
      fx.ribbon({ name: 'features', dur: 1.8, alpha: release, color: ['secondary', 'primary', 'accent'],
        path: (s): Vec3 => { const [x, y] = curve(line, s * (line.length - 1), w, h); return [x, y, depthOf(s)]; },
        taper: s => Math.sin(Math.PI * s) ** 0.6,
        width: u => h * detail * weight * (flat ? 2.35 : 2.1) * smooth((u - 0.1) / (cooling * 0.7)) * envelope(u) });
    }
    const count = Math.round(glints);
    for (let i = 0; i < count; i++) {
      const point = 1 + (i + fx.rand.range(0, 0.52)) * 24 / count;
      const length = fx.rand.range(0.45, 1.1);
      fx.ribbon({ name: 'seams', dur: 1.8, alpha: release, color: 'accent', glow: 0.9,
        path: (s): Vec3 => { const [x, y] = curve(profile, point + s * length, w, h); return [x, y, 0.14 * h]; },
        taper: s => Math.sin(Math.PI * s),
        width: u => h * width * 1.6 * envelope(u) * smooth((point + 1 - front(u) * 27) / 3) });
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.04 });
  },
});
