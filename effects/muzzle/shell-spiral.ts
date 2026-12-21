import { defineEffect, type Fx } from '../../core/index.ts';
import { spentCase } from '../../shapes/shell-spiral.ts';

const tau = 2 * Math.PI;
const envelope = (u: number, step: number) => {
  const t = Math.max(0, Math.min(1, (u - 0.085 * step) / 0.17, (0.97 - u - 0.11 * (1 - step)) / 0.23));
  return t * t * (3 - 2 * t);
};

export default defineEffect({
  id: 'muzzle.shell-spiral',
  title: 'Orbiting bullet shells',
  category: 'muzzle',
  use: 'Place at the weapon during a special reload to whirl spent casings into a widening spiral.',
  find: {
    en: ['orbiting bullet shells spiral', 'spent casings vortex', 'brass shell swirl', 'cartridge case orbit', 'reload spiral'],
    zh: ['弹壳螺旋环绕', '旋转的子弹壳', '退壳漩涡', '换弹特效'],
  },
  events: ['attack.shoot'],
  timing: 'once', duration: 1.8, extent: 2.65, extentMax: 3.45,
  kind: 'orbit', objects: [],
  params: {
    count: { default: 10, min: 6, max: 14, about: 'Number of spent cases along the spiral.' },
    radius: { default: 2.12, min: 1.78, max: 2.8, about: 'Reach of the outermost orbit.' },
    size: { default: 0.41, min: 0.27, max: 0.5, about: 'Half length of each cartridge case.' },
    coils: { default: 1.55, min: 1.12, max: 1.98, about: 'Turns of the spiral from hub to tip.' },
    turns: { default: 1.18, min: 0.5, max: 1.8, about: 'Revolutions swept during the reload.' },
    tumble: { default: 0.69, min: 0.12, max: 1.65, about: 'Swing of the cases away from the orbit tangent.' },
    wake: { default: 0.72, min: 0.32, max: 1.16, about: 'Angular length of each curved slipstream.' },
  },
  variants: {
    brass: { about: 'A sparse slow fan of heavy brass for a revolver reload.', colors: ['#ffb539', '#a44918', '#fff2a5'], params: { count: 6, size: 0.4, turns: 0.64, coils: 1.2 } },
    cyclone: { about: 'A fast double coil of small steel cases for a rapid reload.', colors: ['#ade2ff', '#345ba3', '#d4ffff'], params: { count: 14, size: 0.28, coils: 1.95, turns: 1.72, wake: 1.1 } },
    close: { about: 'A tight red spiral that stays near the weapon in confined spaces.', colors: ['#ff5b38', '#8d143f', '#ffdc75'], params: { radius: 1.78, count: 8, tumble: 1.4, wake: 0.38 } },
  },
  build: spiral(1),
  reduced: spiral(0.055),
});

function spiral(drift: number) {
  return function build(fx: Fx) {
    const { count, radius, size, coils, turns, tumble, wake } = fx.p as Record<'count' | 'radius' | 'size' | 'coils' | 'turns' | 'tumble' | 'wake', number>;
    const n = Math.max(3, Math.round(count * Math.sqrt(fx.intensity)));
    const phase = fx.rand.range(0, tau);
    const ribbonLife = 1.68;
    const age = (u: number) => u * ribbonLife / 1.8;
    const spin = (u: number) => phase + tau * turns * drift * u * (1.4 - 0.4 * u);
    const reach = (u: number) => radius * (1 - drift * 0.59 * Math.pow(1 - Math.min(1, u / 0.58), 3));
    // 3D-first: the spiral is a funnel in space, its hub sunk back from the viewer and its outer coils
    // sweeping forward in a gentle two-lobed wave, so the casings, their wakes and the coil share one
    // winding surface. Flat 2D hosts project the same x/y and ignore z, keeping the original picture.
    const depth = (r: number, a: number): number => {
      const q = r / radius;
      return 1.15 * (q - 0.42) + 0.65 * q * Math.sin(2 * a);
    };
    const point = (a: number, r: number): [number, number, number] => [r * Math.cos(a), r * Math.sin(a), depth(r, a)];
    fx.ribbon({
      name: 'coil', dur: ribbonLife, segments: 96, path: (s, u) => point(spin(age(u)) + s * tau * coils, reach(age(u)) * (0.265 + 0.735 * s)),
      width: u => 0.075 * envelope(age(u), 0), taper: s => Math.sin(Math.PI * s) ** 0.5,
      color: ['accent', 'secondary', 'primary'], glow: 0.35,
    });
    const cases = Array.from({ length: n }, (_, i) => {
      const s = i / (n - 1);
      const tilt = fx.rand.range(0, tau);
      const angle = (u: number) => spin(u) + s * coils * tau;
      const orbit = (u: number) => reach(u) * (0.265 + 0.735 * s);
      const roll = (u: number) => Math.sin(tilt + drift * u * tau * 1.6);
      return { s, angle, orbit, roll, length: size * (0.77 + 0.32 * s) };
    });
    for (const { s, angle, orbit, length } of cases) {
      fx.ribbon({
        name: 'wakes', dur: ribbonLife,
        path: (v, u) => point(angle(age(u)) - (1 - v) * wake, orbit(age(u)) * (0.93 + 0.07 * v)),
        width: u => length * 0.36 * envelope(u, s), taper: v => v ** 1.6,
        color: ['secondary', 'accent', 'core'], glow: 0.56,
      });
    }
    for (const { s, angle, orbit, roll, length } of cases) {
      // Each casing stands upright in the scene, its face turned a little outward from the hub in a pinwheel.
      const start = phase + s * coils * tau;
      const facing: [number, number, number] = [0.3 * Math.cos(start), 0.3 * Math.sin(start), 1];
      fx.shape(spentCase, {
        name: 'casings', pos: u => point(angle(u), orbit(u)), facing,
        rot: u => angle(u) + Math.PI / 2 + tumble * roll(u),
        size: u => 1.24 * length * envelope(u, s), p: { roll }, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      });
    }
    fx.sound('hit', { volume: 0.28 });
  };
}
