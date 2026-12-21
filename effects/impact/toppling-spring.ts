import { defineEffect, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

type Controls = 'height' | 'radius' | 'turns' | 'wire' | 'wobble' | 'release' | 'bounce' | 'sparks';

function smooth(x: number) {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx<Controls>) {
  const { height, radius, turns, wire, wobble, release, bounce, sparks } = fx.p as Record<Controls, number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(-0.36, 0.36);
  const pitch = fx.rand.range(0.96, 1.04);
  const n = Math.round(turns);
  const gauge = wire * Math.pow(fx.intensity, 0.22);
  const hit = release + 0.215;
  const at = hit * fx.duration;
  const exit = (u: number) => 1 - smooth((u - 0.815) / 0.14);
  const life = (u: number) => smooth(u / 0.055) * exit(u);
  const rest = radius + 0.5 * height;
  const drop = (u: number) => Math.min(1, Math.max(0, (u - release) / (hit - release)));
  const landing = (u: number) => Math.max(0, u - hit);
  const angle = (u: number) => {
    const t = drop(u), v = landing(u);
    const kick = Math.abs(Math.sin(48 * v)) * Math.exp(-22 * v);
    return Math.PI * 0.5 * (calm ? smooth(t) : t * (0.35 + 0.65 * t)) - bounce * kick * (calm ? 0.1 : 1);
  };

  // Bend the centreline progressively towards the free end. The bottom turn
  // pivots around its rightmost point; the whole winding rests on that tangent.
  function coil(q: number, u: number): Vec2 {
    const a = angle(u), c = Math.cos(a), s = Math.sin(a);
    const h = (q - 0.7 * Math.min(1, q) - 0.7 * Math.max(0, q - n + 1)) / (n - 1.4);
    const t = u / release;
    const sway = Math.sin(TAU * (calm ? 1 : 2.12) * t + phase - 0.62 * h);
    const bend = wobble * (calm ? 0.23 : 1) * (0.48 + 0.52 * Math.min(t, 1)) * (1 - smooth(drop(u) * 1.5));
    const bow = bend * sway * h * h;
    const slope = Math.atan(2 * h * bend * sway);
    const length = height * h * (1 - 0.45 * bow * bow - 0.09 * Math.abs(bow) + 0.05 * Math.sin(62 * landing(u)) * Math.exp(-18 * landing(u)));
    const radial = radius * Math.cos(TAU * q);
    const z = radius * Math.sin(TAU * q);
    const x = radius * (1 - c) + length * s + height * bow * c + radial * Math.cos(a + slope);
    const y = radius * s + length * c - height * bow * s - radial * Math.sin(a + slope);
    // Ribbon paths are two-dimensional. Project the depth of each half-turn
    // obliquely so its hollow centre stays open even when the axis is horizontal.
    return [rest * (1 - exit(u)) + (x + 0.29 * z) * life(u), (0.5 * gauge + y + 0.27 * z) * life(u)];
  }

  const spread = (u: number) => smooth((drop(u) - 0.78) / 0.22);
  const pivot = (u: number) => radius * smooth(drop(u) * 2.8);
  fx.shape(disc, {
    name: 'contact', space: 'ground', color: 'secondary', glow: 0,
    pos: u => [pivot(u) + (rest - pivot(u)) * spread(u), 0],
    size: [u => (radius * (1 - 0.56 * Math.sin(angle(u))) + 0.53 * height * spread(u)) * life(u), u => 0.15 * radius * life(u)],
    p: { radius: 0.94, hole: -0.1, bloom: 0 },
  });

  // Lay the far halves down first so the near faces occlude them at crossings.
  for (let side = 0; side < 2; side++) {
    for (let i = 0; i < n; i++) {
      const start = i + side * 0.5;
      const path = (s: number, u: number) => coil(start + 0.5 * s, u);
      const end = i === 0 || i === n - 1;
      const weight = gauge * (end ? 1.16 : 1) * (side ? 1 : 0.85);
      fx.ribbon({
        name: 'wire', segments: 18, path, taper: () => 1, alpha: exit,
        width: u => weight * life(u), glow: 0,
        color: side ? ['secondary', 'primary', 'primary', 'accent', 'secondary'] : ['secondary', 'secondary', 'accent', 'secondary'],
      });
      if (side) {
        fx.ribbon({
          name: 'polish', segments: 16, alpha: exit, taper: s => Math.sin(Math.PI * s) ** 0.5,
          path: (s, u) => {
            const [x, y] = path(s, u);
            return [x + Math.sin(angle(u)) * weight * 0.19 * life(u), y + Math.cos(angle(u)) * weight * 0.19 * life(u)];
          },
          width: u => weight * 0.34 * life(u), glow: 0.28,
          color: ['primary', 'core', 'accent', 'core', 'primary'],
        });
      }
    }
  }

  fx.field({
    name: 'sparks', sprite: 'spark', at, count: Math.round(sparks * fx.intensity),
    from3d: { shape: 'box', w: 0.82 * height, h: 0.06, d: 0.55 * radius, at: [radius + height * 0.53, 0.08, 0] },
    dir: 1.72, spread: 2.46, speed: calm ? [0.8, 1.7] : [2.4, 5.3], gravity: 11, drag: 2.6,
    size: [0.045, 0.078], aspect: [1.7, 3.2], life: [0.19, 0.38], sizeOver: u => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.6,
  });
  fx.sound('hit', { at, volume: 0.56, pitch: pitch * 1.22 });
  fx.feel({ at, shake: 0.065 });
}

export default defineEffect({
  id: 'impact.toppling-spring', title: 'Toppling spring', category: 'impact',
  use: 'Place at the foot of a loose coil spring that wobbles, tips to the right and lands on its side.',
  find: {
    en: ['spring wobbling before tipping', 'coil spring falling over', 'metal spring topples sideways', 'wobbly wire spring', 'spring loses balance'],
    zh: ['弹簧摇晃后倾倒', '螺旋弹簧侧翻', '金属弹簧左右晃动', '弹簧倒地'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.1, kind: 'rings', objects: ['wire', 'polish'],
  center: [0.88, 1.1], extent: 2.22, extentMax: 3.04,
  params: {
    height: { default: 2.35, min: 1.85, max: 2.85, about: 'Length of the standing spring in units.' },
    radius: { default: 0.54, min: 0.38, max: 0.69, about: 'Radius of each wire loop.' },
    turns: { default: 6, min: 4, max: 8, about: 'Number of turns including the tighter end windings.' },
    wire: { default: 0.118, min: 0.078, max: 0.155, about: 'Thickness of the metal wire in units.' },
    wobble: { default: 0.32, min: 0.13, max: 0.43, about: 'Sideways flex of the free end relative to the spring length.' },
    release: { default: 0.46, min: 0.33, max: 0.52, about: 'Fraction of the play spent swaying before the base tips.' },
    bounce: { default: 0.23, min: 0.06, max: 0.42, about: 'Angular recoil of the far end when it strikes the floor.' },
    sparks: { default: 9, min: 4, max: 24, about: 'Metal flecks kicked out on contact.' },
  },
  variants: {
    stubby: { about: 'A broad four-turn spring lands with a short heavy clank.', params: { turns: 4, height: 1.85, radius: 0.68, wire: 0.15, bounce: 0.09 } },
    spindly: { about: 'A tall thin spring bends nearly double before it falls.', params: { turns: 8, height: 2.8, radius: 0.39, wire: 0.086, wobble: 0.43 } },
    lively: { about: 'A loose spring tips early and kicks back with a shower of sparks.', speed: 1.24, params: { release: 0.33, bounce: 0.42, sparks: 24, turns: 5 } },
  },
  build, reduced: build,
});
