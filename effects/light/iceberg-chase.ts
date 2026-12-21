import { defineEffect } from '../../core/index.ts';
import { iceberg, iceEcho, iceStar } from '../../shapes/iceberg-chase.ts';

function smooth(t: number) {
  const v = Math.min(1, Math.max(0, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.iceberg-chase', title: 'Light chasing across icebergs', category: 'light',
  use: 'Centre on an icy crossing to lead the eye from one floating peak to the next.',
  find: {
    en: ['blue light chasing across icebergs', 'glacial peaks lighting up in sequence', 'iceberg chain glint', 'polar light sweep'],
    zh: ['蓝光依次掠过冰山', '冰山连环闪光', '极地浮冰反光'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2, elemental: true,
  extent: 3.1, extentMax: 4.1, center: [0, 0.27], kind: 'sweep', objects: ['icebergs', 'reflections'],
  params: {
    count: { default: 4, min: 3, max: 6, about: 'Number of separate icebergs in the chain.' },
    span: { default: 5.8, min: 4.6, max: 7.4, about: 'Width of the crossing in world units.' },
    height: { default: 1.25, min: 0.85, max: 1.65, about: 'Height scale of the ice cliffs.' },
    stagger: { default: 0.28, min: 0.08, max: 0.48, about: 'Vertical separation of nearer and more distant ice.' },
    travel: { default: 1.09, min: 0.78, max: 1.26, about: 'Seconds between the first and last summit catching the light.' },
    breadth: { default: 0.83, min: 0.45, max: 1.32, about: 'Width of the leading band across each face.' },
    glint: { default: 0.53, min: 0.3, max: 0.78, about: 'Radius of the star on each summit.' },
    depth: { default: 0.32, min: 0.17, max: 0.46, about: 'Length of broken reflections below the waterline.' },
  },
  variants: {
    blue: { about: 'Deep blue ice with a broad electric blue chase and long reflections.', colors: ['#178aff', '#133584', '#73dcff', '#ecffff'], params: { breadth: 1.24, depth: 0.45, glint: 0.72 } },
    spires: { about: 'Three towering peaks catch the light in slow succession.', speed: 0.8, params: { count: 3, height: 1.65, travel: 1.26, stagger: 0.43 } },
    floes: { about: 'A quick run along six low floes under a pale aurora.', colors: ['#32cec3', '#2251a3', '#94fbd9'], params: { count: 6, height: 0.86, travel: 0.8, glint: 0.35, depth: 0.18 } },
  },
  build(fx) {
    const { count, span, height, stagger, travel, breadth, glint, depth } = fx.p as Record<
      'count' | 'span' | 'height' | 'stagger' | 'travel' | 'breadth' | 'glint' | 'depth', number>;
    const n = Math.round(count);
    const pitch = span / n;
    const calm = !!fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const step = travel / (n - 1);
    for (let i = 0; i < n; i++) {
      const phase = fx.rand.angle();
      const lean = -0.34 + 0.43 * fx.rand.next();
      const shoulder = 0.24 + 0.36 * fx.rand.next();
      const x = (i - (n - 1) * 0.5) * pitch;
      const depthMix = (i % 2 ? 0.64 : -0.64) + 0.26 * Math.sin(phase);
      const y = -0.31 + stagger * depthMix;
      // Separate nearer and farther icebergs along Z and angle each cliff face slightly in space.
      const z = -depthMix * (1.05 + 1.65 * stagger);
      const yaw = (i % 2 ? -0.22 : 0.22) + (fx.rand.next() - 0.5) * 0.16;
      const nx = Math.sin(yaw);
      const nz = Math.cos(yaw);
      const face: [number, number, number] = [nx, 0, nz];
      const w = pitch * (0.43 + 0.062 * fx.rand.next());
      const h = height * (0.59 + 0.37 * fx.rand.next()) * (0.78 + 0.22 * pitch / 1.45);
      const hit = 0.32 + (calm ? 0.48 * travel : i * step);
      const hold = calm ? 0.58 : 0.76 * step;
      const pulse = (u: number) => smooth(1 - Math.abs(2*u - hit) / hold);
      const show = (u: number) => smooth((2*u - 0.025*i) / 0.21) * smooth((1.93 - 2*u - 0.045*(n-1-i)) / 0.32);
      const front = (u: number) => calm ? 0 : lean + (2*u - hit) * 2 / step;
      const size = (u: number) => w * show(u);
      const rise = (u: number) => h * show(u);
      const pos = (u: number): [number, number, number] => [x, y + 0.36 * rise(u), z];
      fx.shape(iceEcho, {
        name: 'reflections', dur: 2, facing: face, size: [u => 1.32 * size(u), u => 1.32 * depth * show(u)],
        pos: (u): [number, number, number] => [x, y - depth * show(u), z],
        color: 'secondary', color2: 'primary', color3: 'core', glow: 0.16,
        p: { phase, light: pulse },
      });
      fx.shape(iceberg, {
        name: 'icebergs', dur: 2, pos, facing: face, size: [size, rise], material: 'ice',
        color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
        p: { lean, shoulder },
      });
      fx.shape(iceberg, {
        name: 'chase', dur: 2, pos: (u): [number, number, number] => [x + 0.02 * nx, y + 0.36 * rise(u), z + 0.02 * nz],
        facing: face, size: [size, rise], color: 'primary', color2: 'accent', color3: 'core',
        glow: 0.82, p: { lean, shoulder, front, breadth: calm ? 1.6 : breadth, lit: 1 },
        alpha: u => calm ? 0.5 * pulse(u) : smooth((2*u - hit + step) / (step * 0.4)) * smooth((hit + 1.2*step - 2*u) / (0.45*step)),
      });
      fx.shape(iceStar, {
        name: 'glints', dur: 2, pos: (u): [number, number, number] => [x + lean * size(u) * nz, y + 1.18 * rise(u), z - lean * size(u) * nx],
        size: u => glint * k * (calm ? 0.4 : 1) * pulse(u) * show(u),
        color: 'primary', color2: 'core', glow: 0.94,
      });
    }
    fx.sound('sweep', { at: 0.17, volume: 0.26, pitch: 1.13 });
  },
});
