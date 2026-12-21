import { defineEffect, fade, keys, TAU } from '../../core/index.ts';
import { autumnBlur } from '../../shapes/autumn-blur.ts';

const period = 4;
const close = { size: keys([0, 1], [0.33, 0.62], [0.76, 0]), alpha: keys([0, 1], [0.68, 0]) };

// Axes of the two sprays in camera space: right, up, depth, tip angle.
const tips = [
  [-1.82, 1.33, 0.63, -2.62], [1.74, -1.48, 0.88, 0.62],
  [-1.05, 1.74, 0.24, -2.02], [1.98, -0.52, 0.32, 1.18],
  [-1.97, 0.38, 0.46, -1.88], [0.87, -1.91, 0.51, 0.97],
  [-0.48, 1.91, 0.14, -2.75], [1.34, -0.97, 0.2, 0.28],
  [-1.24, 0.89, 0.54, -2.32], [2.01, 0.32, 0.18, 1.74],
] as const;

type Controls = 'count' | 'radius' | 'opening' | 'blur' | 'sway' | 'glints' | 'aperture';

export default defineEffect({
  id: 'ambient.autumn-bokeh', category: 'ambient', title: 'Autumn foliage bokeh',
  use: 'Place between the camera and a woodland scene to frame a subject with soft autumn leaves and dappled sunlight.',
  find: {
    en: ['warm autumn foliage foreground bokeh', 'out of focus fall leaves', 'blurred maple leaves framing a shot', 'soft golden canopy', 'sunlight through autumn foliage'],
    zh: ['暖色秋叶前景虚化', '秋日散景', '失焦的枫叶', '金色树叶光斑', '透过秋叶的阳光'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: period, attack: 0.35, release: 0.85,
  extent: 3.2, extentMax: 4.2, kind: 'glow', objects: [],
  params: {
    count: { default: 8, min: 4, max: 10, about: 'Number of leaf tips framing the opening.' },
    radius: { default: 1.02, min: 0.69, max: 1.35, about: 'Half size of the blurred leaf clusters.' },
    opening: { default: 1, min: 0.68, max: 1.22, about: 'Distance of the sprays from the clear centre.' },
    blur: { default: 0.27, min: 0.12, max: 0.38, about: 'Softness of the defocused leaf edges.' },
    sway: { default: 0.15, min: 0.03, max: 0.32, about: 'Amount of wind rocking the two sprays.' },
    glints: { default: 7, min: 3, max: 12, about: 'Sun spots visible through each cluster.' },
    aperture: { default: 0.32, min: 0.17, max: 0.49, about: 'Radius of the sunlight discs.' },
  },
  variants: {
    copper: { about: 'Large copper leaves close around a narrow portrait.', colors: ['#e47624', '#8f2918', '#ffd563', '#fff3ce'], params: { opening: 0.76, radius: 1.28, blur: 0.34, glints: 4 } },
    morning: { about: 'Pale yellow sun flecks sparkle through a sparse canopy.', colors: ['#edb732', '#a7641a', '#ffe68e', '#fffbd9'], params: { count: 4, radius: 0.79, glints: 12, aperture: 0.22 } },
    still: { about: 'A quiet, hazy fringe for a wide landscape shot.', speed: 0.65, params: { sway: 0.03, blur: 0.38, opening: 1.17, aperture: 0.46, count: 10 } },
  },
  build(fx) {
    const { count, radius, opening, blur, sway, glints, aperture } = fx.p as Record<Controls, number>;
    const soft = fx.look.edge > 0.2;
    const breeze = sway * (fx.reduced ? 0.15 : 1);
    const scale = Math.sqrt(fx.intensity);
    const start = fx.rand.range(0, TAU);
    const n = Math.round(count);
    for (let i = 0; i < n; ++i) {
      const [tx, ty, z, angle] = tips[i]!;
      const x = tx * opening + fx.rand.range(-0.13, 0.13);
      const y = ty * opening + fx.rand.range(-0.12, 0.12);
      const phase = start + (i % 2) * 1.9 + fx.rand.range(-0.65, 0.65);
      const size = radius * (0.63 + 0.5*z) * scale;
      const rock = (u: number) => breeze * (0.55 + z) * Math.sin(TAU*u + phase);
      const dyed = fx.recoloured('leaves');
      fx.shape(autumnBlur, {
        name: 'leaves', size, close, rot: u => angle + rock(u),
        pos: u => [x + rock(u), y + 0.38*rock(u + 0.18)],
        color: dyed ? 'primary' : 'gold', color2: dyed ? 'secondary' : 'bad', color3: dyed ? 'accent' : 'gold',
        alpha: soft ? 0.79 : 1, glow: 0.05,
        p: { blur: blur*(0.75 + 0.36*z), turn: u => 0.12 + 0.46*rock(u), light: u => 0.62 + 0.28*Math.sin(TAU*u + phase) },
      });
    }
    // Round highlights come from gaps at two depths, not from the leaf centres.
    for (let i = 0; i < Math.min(n, 6); ++i) {
      const [x, y, z] = tips[i]!;
      const near = i < 2;
      const name = near ? 'sunDiscs' : 'dapple';
      const r = aperture * (near ? 1.48 : 0.85) * scale * (soft ? 1 : 0.59);
      const dyed = fx.recoloured(name);
      fx.field({
        name, close, sprite: near || !soft ? 'disc' : 'glow', rate: glints * fx.intensity / period, life: period,
        from3d: { shape: 'sphere', at: [x*opening*0.86, y*opening*0.82, z], r: radius*0.83 },
        speed: [0.01, breeze*0.6], drag: 1.5, size: [r*0.34, r], sizeOver: fade(0.26, 0.35),
        color: dyed ? ['secondary', 'accent', 'primary'] : ['gold', 'gold', 'light', 'gold', 'gold'],
        alpha: soft ? (near ? 0.46 : 0.71) : 0.82, alphaOver: fade(0.23, 0.34), glow: 0.34,
      });
    }
    fx.sound('wind', { loop: true, volume: 0.12 + 0.26*sway, pitch: 1.17 });
  },
});
