import { defineEffect, keys, TAU } from '../../core/index.ts';
import { eddyLeaf } from '../../shapes/leaf-eddy.ts';

export default defineEffect({
  id: 'water.leaf-eddy', title: 'Leaves circling in a water eddy', category: 'water',
  use: 'Place at a bend in a brook or beside a rock to show where the current traps fallen leaves.',
  find: {
    en: ['leaves circling in water eddy', 'fallen leaves spinning on a pond', 'floating leaves caught in a whirlpool', 'river backflow', 'leaf swirl on water'],
    zh: ['落叶在水涡里打转', '水面漂浮的树叶', '溪流回旋的落叶', '河湾回流', '池塘落叶漩涡'],
  },
  events: ['absorb'], timing: 'loop', duration: 7, release: 0.8,
  extent: 2.6, extentMax: 3.65, kind: 'vortex', objects: ['leaves'], elemental: true,
  params: {
    radius: { default: 2.5, min: 1.55, max: 3.4, about: 'Radius of the turning surface current in units.' },
    count: { default: 6, min: 3, max: 8, about: 'Number of leaves carried on the two currents.' },
    length: { default: 0.235, min: 0.19, max: 0.29, about: 'Half length of the largest leaf in eddy radii.' },
    breadth: { default: 0.47, min: 0.29, max: 0.63, about: 'Width of each leaf relative to its length.' },
    surge: { default: 0.27, min: 0.04, max: 0.56, about: 'How much the current speeds up as it rounds the bend.' },
    rock: { default: 0.65, min: 0.12, max: 1.25, about: 'Side to side swing of each leaf in radians.' },
    ripple: { default: 0.047, min: 0.025, max: 0.078, about: 'Width of the surface ripples in eddy radii.' },
    wake: { default: 0.66, min: 0.32, max: 1.05, about: 'Length of the trailing bow waves in radians.' },
  },
  variants: {
    autumn: { about: 'Copper and gold leaves crowd a broad blue river bend.', params: { count: 8, radius: 3.15, breadth: 0.59 },
      colors: ['#65baca', '#1a4869', '#96e1de', '#efffff'], parts: { leaves: { colors: ['#ffba39', '#b4481b', '#f97824', '#fff2ac'] } } },
    willow: { about: 'Slender green willow leaves meander on a sheltered pool.', speed: 0.63,
      params: { count: 5, breadth: 0.29, length: 0.28, ripple: 0.027, rock: 0.26 }, parts: { leaves: { colors: ['#b7de5d', '#397950', '#84b851', '#fff8bf'] } } },
    rapids: { about: 'A swift compact eddy whips small leaves around a curl of white water.', speed: 1.45,
      params: { radius: 1.8, count: 8, length: 0.19, surge: 0.54, wake: 1, ripple: 0.072, rock: 1.07 } },
  },
  build(fx) {
    const { radius, count, length, breadth, surge, rock, ripple, wake } = fx.p as Record<
      'radius' | 'count' | 'length' | 'breadth' | 'surge' | 'rock' | 'ripple' | 'wake', number>;
    const scale = Math.sqrt(fx.intensity);
    const R = radius * scale;
    const start = fx.rand.angle();
    const time = (u: number) => fx.reduced ? 0.046 * Math.sin(TAU * u) : TAU * u;
    const close = { size: keys([0, 1], [0.17, 0.88], [0.64, 0]), alpha: keys([0, 1], [0.45, 1], [0.64, 0]) };

    // Broken ribbons curl into an open eye; the shorter lip catches the light.
    for (let j = 0; j < 8; j++) {
      const lane = j % 3;
      const rim = 0.94 - lane * 0.29;
      const phase = start + TAU * j / 8 + 0.25 * fx.rand.next();
      const arc = 1.45 + fx.rand.next() * 0.76;
      for (const lip of [false, true]) {
        fx.ribbon({
          name: lip ? 'crests' : 'current', space: 'ground', segments: lip ? 9 : 17, close, glow: 0,
          color: lip ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'secondary'],
          width: R * ripple * (lip ? 0.54 : 1.48), taper: s => Math.sin(Math.PI * s) ** 0.72,
          path(s, u) {
            const v = lip ? 0.18 + 0.49 * s : s;
            const a = phase + (lane === 2 ? 2 : 1) * time(u) + arc * v;
            const r = R * (rim - 0.21 * v + 0.021 * Math.sin(4 * a + phase) + (lip ? ripple : 0));
            return [r * Math.cos(a), 0.81 * r * Math.sin(a)];
          },
        });
      }
    }

    // Inner leaves lap the outer ones. Each wake samples its leaf's own earlier positions.
    const n = Math.max(3, Math.min(12, Math.round(count * scale)));
    const leaves: (() => void)[] = [];
    const inner = Math.round(0.36 * n);
    const spacing = Math.min(1, 8 / n);
    const angle = (t: number) => t + surge * spacing * Math.sin(t + start);
    for (let i = 0; i < n; i++) {
      const near = i < inner;
      const slot = near ? i / inner : (i - inner) / (n - inner);
      const phase = start + slot * TAU + (near ? 0.72 : 0) + 0.23 * fx.rand.next();
      const roll = fx.rand.angle();
      const reach = (near ? 0.31 : 0.65) + 0.074 * fx.rand.next();
      const half = R * length * (near ? 0.78 : 1) * (0.82 + 0.18 * fx.rand.next()) * spacing;
      const turn = (u: number) => phase + (near ? 2 : 1) * time(u);
      const place = (t: number, side: number): [number, number] => {
        const a = angle(t);
        const r = R * (reach + 0.054 * Math.sin(2 * t + roll)) + side;
        return [r * Math.cos(a), 0.81 * r * Math.sin(a)];
      };
      for (const side of [-1, 1]) {
        fx.ribbon({
          name: 'wakes', space: 'ground', close, segments: 8, width: R * ripple * 0.56,
          color: ['secondary', 'primary', 'core'], glow: 0.07,
          taper: s => Math.sin(Math.PI * s),
          path: (s, u) => place(turn(u) - wake * spacing * (1 - s), side * half * breadth * (1.55 - 0.95 * s)),
        });
      }
      leaves.push(() => fx.shape(eddyLeaf, {
        name: 'leaves', space: 'ground', size: half * 1.18, glow: 0,
        close: { size: keys([0, 1], [0.3, 0.94], [0.83, 0]) },
        pos: u => place(turn(u), 0),
        rot: u => angle(turn(u)) + Math.PI * 0.5 + rock * Math.sin(turn(u) * 2 + roll) + (i % 3 === 0 ? Math.PI : 0),
        color: 'accent', color2: i % 3 ? 'secondary' : 'primary', color3: 'core',
        p: { bend: 0.23 * Math.cos(roll), breadth: breadth * (0.86 + 0.14 * fx.rand.next()),
          fold: u => 0.11 * Math.sin(3 * turn(u) + roll) },
      }));
    }
    // Paint all blades over the wakes, including wakes from neighbouring leaves.
    for (const draw of leaves) draw();
    fx.sound('water', { loop: true, volume: 0.19, pitch: 1.06 });
  },
});
