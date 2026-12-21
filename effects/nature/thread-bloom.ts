import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Vec2, Vec3 } from '../../core/types.ts';

const arch = (s: number) => Math.sin(Math.PI * s);
const smooth = (t: number) => {
  const f = clamp01(t);
  return f * f * (3 - 2 * f);
};
// Ribbons take XY only. Tilt the crown towards the viewer, keeping the root at zero.
const view = (x: number, y: number, z: number): Vec2 => [x, y + z * .24];
const petal = (s: number) => Math.sqrt(arch(s)) * (.36 + .85 * s);

export default defineEffect({
  id: 'nature.thread-bloom', category: 'nature', title: 'Threads blooming tree buds',
  use: 'Play at the roots of a dormant tree when strands of magic wake its buds one by one.',
  find: {
    en: ['threads blooming tree buds', 'silk strands opening blossoms', 'magic threads reaching flower buds', 'tree awakened by threads of light'],
    zh: ['光丝催开树上花苞', '丝线触碰花蕾绽放', '魔法丝线唤醒花树', '枝头花苞依次开放'],
  },
  kind: 'growth', objects: ['tree', 'leaves'], elemental: true, events: ['spell.cast', 'spawn'],
  timing: 'once', duration: 3.2, center: [0, 1.72], extent: 2.56, extentMax: 3.18,
  params: {
    spread: { default: 1.68, min: 1.32, max: 2.08, about: 'Distance from the trunk to the outermost buds.' },
    girth: { default: 1, min: .68, max: 1.44, about: 'Thickness of trunk, roots and boughs.' },
    width: { default: .088, min: .053, max: .125, about: 'Thickness of the silken threads.' },
    curl: { default: .38, min: .12, max: .63, about: 'Radius of the winding paths around the tree.' },
    travel: { default: .94, min: .58, max: 1.26, about: 'Seconds the first thread takes to reach its bud.' },
    radius: { default: .42, min: .29, max: .5, about: 'Reach of a petal after the flower opens.' },
    count: { default: 5, min: 4, max: 7, about: 'Number of petals unfolding on each branch.' },
    pollen: { default: 9, min: 4, max: 16, about: 'Pollen grains released as each bud opens.' },
  },
  variants: {
    cherry: { about: 'Broad pink cherry flowers open in a rush on fine gold silk.', colors: ['#ff849a', '#663350', '#ffc258', '#fff7d4'], params: { travel: .59, radius: .5, spread: 2, width: .056 } },
    moonSilk: { about: 'Loose silver threads slowly unfold four pale blue petals in the moonlight.', colors: ['#65beff', '#4845a2', '#95ffe0', '#fafaff'], params: { count: 4, travel: 1.25, curl: .61, pollen: 4 } },
    wildwood: { about: 'Thick vines feed small many-petalled flowers on a stout woodland tree.', colors: ['#ffc644', '#285950', '#84df53', '#fff9bf'], params: { girth: 1.38, spread: 1.4, width: .12, radius: .32, count: 7, pollen: 16 } },
  },
  build(fx) {
    const { spread, girth, width, curl, travel, radius, count, pollen } = fx.p as Record<
      'spread' | 'girth' | 'width' | 'curl' | 'travel' | 'radius' | 'count' | 'pollen', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration * .935;
    const weight = keys([0, 0], [.08, 1], [.86, 1], [.95, .47], [1, 0]);
    const trunk = (s: number) => .145 * Math.sin(7 * s) - .12 * s;
    const roots = fx.rand.angle();
    for (let i = 0; i < 5; i++) {
      const a = roots + i * Math.PI * .4;
      fx.ribbon({ name: 'tree', space: 'ground', dur, head: 1, segments: 4,
        path: s => [.74 * s * Math.cos(a + .34 * s), .52 * s * Math.sin(a + .34 * s)],
        width: u => .225 * girth * k * weight(u), taper: s => (1 - s) ** 1.4, color: ['secondary', 'primary'] });
    }
    fx.ribbon({ name: 'tree', dur, head: 1, segments: 14,
      path: s => view(trunk(s), 2.56 * s, .17 * arch(s)), width: u => .32 * k * girth * weight(u),
      taper: s => .22 + .78 * (1 - s) ** 1.65, color: ['secondary', 'secondary', 'primary'] });
    const tips: Vec3[] = [[-spread, 1.96, -.24], [spread, 2.12, .23], [-spread * .53, 2.87, .36],
      [spread * .51, 3.08, -.42], [.04, 3.58, .12]];
    for (let i = 0; i < tips.length; i++) {
      const [tx, ty, tz] = tips[i]!;
      const side = i % 2 ? 1 : -1;
      const x = tx + fx.rand.range(-.06, .06);
      const y = ty + fx.rand.range(-.075, .075);
      const z = tz + fx.rand.range(-.1, .1);
      const joint = [.36, .46, .64, .73, .94][i]!;
      const branch = (s: number): Vec2 => view(trunk(joint) * (1 - s) + x * s + side * .105 * Math.sin(2 * Math.PI * s),
        joint * 2.56 * (1 - s) + y * s - .21 * arch(s), .17 * arch(joint) * (1 - s) + z * s);
      fx.ribbon({ name: 'tree', dur, head: 1, segments: 9, path: branch,
        width: u => .144 * girth * k * weight(u), taper: s => 1 - .8 * s, color: ['secondary', 'primary', 'secondary'] });
      for (const sign of [-1, 1]) {
        const [lx, ly] = branch(sign === 1 ? .68 : .48);
        fx.ribbon({ name: 'leaves', dur, head: 1, segments: 5,
          path: s => [lx + side * (.32 * sign * s + .065 * arch(s)), ly + .32 * s - .075 * sign * arch(s)],
          width: u => .167 * k * weight(u), taper: s => arch(s) ** .8, color: ['secondary', 'accent', 'primary'] });
      }
      const at = .14 + .12 * i;
      const flight = travel + .048 * i;
      const touch = at + flight;
      const phase = fx.rand.range(-.34, .34);
      const strand = (s: number): Vec2 => {
        const angle = 2.65 * Math.PI * s + phase;
        const coil = curl * arch(s) * (fx.reduced ? .36 : 1);
        return view(x * s + side * ((.65 + i * .24) * (1 - s) + coil * Math.sin(angle)),
          .04 + (y - .04) * s, z * s + coil * Math.cos(angle));
      };
      const life = flight + .58;
      const advance = (u: number) => clamp01(u * life / flight);
      const head = (u: number) => fx.reduced ? .7 + .3 * advance(u) : advance(u);
      fx.ribbon({ name: 'threads', at, dur: life, segments: 21, path: strand, head,
        tail: u => smooth((u * life - flight + .2) / .77), width: u => width * k * smooth(u * 9),
        taper: s => .8 + .35 * s, color: ['accent', 'core', 'accent'], glow: .3 });
      fx.ribbon({ name: 'threads', at, dur: life, segments: 4, head: 1,
        path: (s, u) => { const [hx, hy] = strand(head(u)); return [hx, hy + (s - .5) * .24 * k]; },
        width: u => .19 * k * smooth(u * 10) * smooth((flight + .14 - u * life) / .14),
        taper: s => arch(s) ** .58, color: ['accent', 'core', 'core'], glow: .75 });

      // Fold all the petals up into one bud. Their hinges release only at thread contact.
      const n = Math.round(count);
      const rotation = fx.rand.angle();
      const open = (u: number) => smooth((u * dur - touch) / .36);
      const size = (u: number) => k * radius * smooth(u / .08) * smooth((.98 - u) / .17);
      for (let j = 0; j < n; j++) {
        const a = rotation + j * 2 * Math.PI / n;
        const dx = Math.cos(a), dy = Math.sin(a);
        fx.ribbon({ name: 'flowers', dur, head: 1, segments: 5,
          path: (s, u) => {
            const f = open(u), r = size(u) * s;
            return view(x + r * (dx * (.18 + .82 * f) + .09 * side * (1 - f)),
              y + r * (.69 * (1 - f) + dy * f * .92), z + r * (.36 * dy + .35 * (1 - s)));
          },
          width: u => size(u) * (.36 + .37 * open(u)), taper: petal,
          color: j % 2 ? ['secondary', 'primary', 'accent'] : ['accent', 'primary', 'core'], glow: .09 });
      }
      fx.ribbon({ name: 'hearts', dur, head: 1, segments: 5,
        path: (s, u) => view(x, y + (s - .5) * .55 * size(u), z),
        width: u => .53 * size(u) * open(u), taper: s => Math.sqrt(4 * s * (1 - s)), color: ['accent', 'core', 'accent'], glow: .36 });
      const [px, py] = view(x, y, z);
      fx.field({ name: 'pollen', at: touch + .1, count: Math.round(pollen * fx.intensity), emit: .1,
        from3d: { shape: 'sphere', at: [px, py, z], r: radius * .62 }, sprite: 'mote',
        life: [.36, .67], speed: [1.14, 1.87], gravity: -.54, drag: 1.9, size: [.055, .088],
        sizeOver: keys([0, .2], [.36, 1], [.6, .78], [1, 0]), color: ['core', 'accent', 'primary'], glow: .6 });
    }
    fx.sound('rise', { at: .14, volume: .3, pitch: .86 });
    fx.sound('sparkle', { at: .14 + travel, volume: .38 });
    fx.sound('sparkle', { at: .812 + travel, volume: .27, pitch: 1.3 });
  },
});
