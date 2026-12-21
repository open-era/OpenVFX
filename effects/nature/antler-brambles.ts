import { defineEffect } from '../../core/index.ts';

type Point = [number, number, number];
type Branch = (s: number) => Point;
const tau = 2 * Math.PI;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

function beam(a: Point, b: Point, c: Point, d: Point): Branch {
  return s => {
    const t = 1 - s;
    const coord = (i: 0 | 1 | 2) => t ** 3 * a[i] + 3 * s * t * t * b[i] + 3 * s * s * t * c[i] + s ** 3 * d[i];
    return [coord(0), coord(1), coord(2)];
  };
}

// The ribbon host takes xy. Pitch the rack slightly forward and draw the two
// halves of each winding on opposite sides of the bone in painter's order.
function project([x, y, z]: Point): [number, number] {
  return [x, y * 0.98 - z * 0.2];
}

export default defineEffect({
  id: 'nature.antler-brambles', title: 'Thorny vines wrapping deer antlers', category: 'nature',
  use: 'Place between the antler bases on a stag’s brow when a woodland binding spell takes hold.',
  find: {
    en: ['thorny vines wrapping deer antlers', 'brambles coiling around a stag’s antlers', 'briar crown', 'thorns climbing antler forks'],
    zh: ['荆棘藤缠绕鹿角', '雄鹿角长出刺藤', '荆棘鹿角冠'],
  },
  kind: 'growth', objects: ['antlers'], events: ['spawn', 'levelup'], elemental: true,
  timing: 'once', duration: 2.6, center: [0, 1.18], extent: 2.38, extentMax: 3.05,
  params: {
    spread: { default: 1, min: 0.78, max: 1.22, about: 'Lateral spread of both antlers and their coils.' },
    height: { default: 1, min: 0.8, max: 1.24, about: 'Height of the rack above the brow.' },
    turns: { default: 5, min: 3, max: 6, about: 'Windings along each main beam.' },
    vine: { default: 0.108, min: 0.078, max: 0.14, about: 'Thickness of the twisting briar stems.' },
    thorn: { default: 0.29, min: 0.13, max: 0.36, about: 'Length of the curved, backward pointing barbs.' },
    leaf: { default: 0.31, min: 0.18, max: 0.41, about: 'Length of the lance-shaped leaves at the turns.' },
    climb: { default: 1.25, min: 0.8, max: 1.55, about: 'Seconds for the vines to climb to the outer tips.' },
    pollen: { default: 7, min: 3, max: 12, about: 'Grains shed as the briars tighten on each fork.' },
  },
  variants: {
    bloodBriar: { about: 'Heavy crimson briars with long hooks bind a cursed stag.', colors: ['#e63251', '#60163b', '#ff9752', '#fff1c9'], params: { thorn: 0.34, turns: 4, vine: 0.115 } },
    spring: { about: 'Slender green shoots unfurl slowly over a tall rack and scatter gold pollen.', colors: ['#54c955', '#136450', '#ffe04c', '#ffffca'], params: { height: 1.22, spread: 0.83, climb: 1.55, pollen: 12, thorn: 0.14 } },
    snare: { about: 'Tight coils snap around widely flared antlers for a sudden root spell.', params: { turns: 6, spread: 1.22, height: 0.8, climb: 0.8 }, parts: { pollen: { off: true } } },
  },
  build(fx) {
    const { spread, height, turns, vine, thorn, leaf, climb, pollen } = fx.p as Record<'spread' | 'height' | 'turns' | 'vine' | 'thorn' | 'leaf' | 'climb' | 'pollen', number>;
    const weight = Math.sqrt(fx.intensity);
    const end = (u: number) => smooth((0.955 - u) / 0.18);
    const reveal = (u: number) => smooth(u / 0.077) * end(u);
    const retreat = (u: number) => fx.reduced ? 1 : smooth((0.94 - u) / 0.23);
    for (const side of [-1, 1]) {
      const w = spread * side * fx.rand.range(0.96, 1.04);
      const h = height * fx.rand.range(0.96, 1.04);
      const p = (x: number, y: number, z: number): Point => [w * x, h * y, z];
      const rack = beam(p(0.16, 0, 0), p(0.69, 0.85, -0.38), p(2.51, 0.58, -0.28), p(1.81, 2.49, 0.25));
      const branches: [Branch, number, number, number, number][] = [
        [rack, 0, 1, 0.23, Math.round(turns)],
        [beam(rack(0.19), p(0.43, 0.83, 0.14), p(0.6, 1.05, 0.49), p(0.29, 1.55, 0.37)), 0.19, 0.43, 0.145, 2],
        [beam(rack(0.46), p(1.05, 1.19, -0.35), p(1.35, 1.67, -0.04), p(0.94, 2.24, 0.18)), 0.46, 0.46, 0.16, 2],
        [beam(rack(0.72), p(1.63, 1.63, -0.21), p(1.52, 1.91, -0.35), p(1.52, 2.17, -0.41)), 0.72, 0.28, 0.12, 1],
      ];
      for (const [axis, start, run, girth, coils] of branches) {
        const main = start === 0;
        const gauge = vine * (main ? 1 : 0.73) * weight;
        const bone = girth * weight;
        const slack = fx.rand.range(0.93, 1.08);
        const reach = main ? 0.96 : 0.88;
        const girthAt = (s: number) => (1 - s ** 1.7) ** 0.68;
        const join = start / 0.96;
        const travel = Math.min(run, 1 - join);
        const growth = (u: number) => clamp((Math.min((u * fx.duration - 0.11) / climb, retreat(u)) - join) / travel);
        const tangent = (s: number) => {
          const [x, y] = axis(s - 0.001);
          const [a, b] = axis(s + 0.001);
          return Math.atan2(b - y, a - x);
        };
        const coil: Branch = s => {
          const t = s * reach;
          const [x, y, z] = axis(t);
          const a = tangent(t);
          const r = (bone * 0.54 * girthAt(t) + gauge * 0.71) * (main ? 1 : smooth(s * 6));
          const angle = coils * s * tau;
          const shift = side * r * slack * Math.cos(angle);
          return [x - Math.sin(a) * shift, y + Math.cos(a) * shift, z + Math.sin(angle) * r];
        };
        const width = (u: number) => gauge * end(u);
        // Split at the two silhouettes: the hidden side never doubles up
        // beneath a front stroke, and each hook covers a shared endpoint.
        for (const front of [false, true]) {
          if (front) {
            fx.ribbon({ name: 'antlers', segments: main ? 14 : 7, path: s => project(axis(s)),
              head: u => clamp((smooth((0.965 - u) / 0.16) - start) / run),
              width: u => bone * reveal(u), taper: girthAt, color: ['accent', 'core', 'core'], glow: 0 });
          }
          for (let i = 0; i < coils; i++) {
            const index = 2 * i + (front ? 0 : 1);
            const along = (s: number) => (index + s) / (2 * coils);
            fx.ribbon({ name: 'vines', segments: 4, path: s => project(coil(along(s))),
              width, head: u => clamp(growth(u) * 2 * coils - index), taper: s => 1 - 0.6 * along(s) ** 6,
              color: front ? ['secondary', 'primary', 'primary', 'secondary'] : 'secondary', glow: front ? 0.08 : 0 });
          }
        }
        for (let i = 1; i < coils * 2; i++) {
          const t = i / (2 * coils);
          const [x, y, z] = coil(t);
          const a = tangent(t * reach);
          const sign = side * (i % 2 ? -1 : 1);
          const size = thorn * (main ? 1 : 0.78) * fx.rand.range(0.83, 1.12) * weight;
          const bud = (u: number) => smooth((growth(u) - t) * 9) * end(u);
          if (main ? i % 3 === 1 : i === 1) {
            const len = leaf * weight * fx.rand.range(0.85, 1.1);
            const angle = a + sign * 0.82;
            fx.ribbon({ name: 'leaves', segments: 4, head: bud, width: u => len * 0.49 * bud(u),
              path: s => {
                const curl = sign * len * 0.48 * s * (1 - s);
                return project([x + Math.cos(angle) * len * s - Math.sin(angle) * curl,
                  y + Math.sin(angle) * len * s + Math.cos(angle) * curl, z + s * len * 0.23]);
              }, taper: s => Math.sin(Math.PI * s) * (1.4 - s), color: ['secondary', 'primary', 'core'], glow: 0 });
          }
          fx.ribbon({ name: 'thorns', segments: 3, head: bud, width: u => size * 0.55 * bud(u),
            path: s => {
              const back = size * (0.78 * s * s - 0.1 * s);
              const out = sign * size * s * (1 - 0.32 * s);
              return project([x - Math.cos(a) * back - Math.sin(a) * out, y - Math.sin(a) * back + Math.cos(a) * out, z + size * s * 0.35]);
            }, color: ['primary', 'accent'], taper: s => (1 - s) ** 1.5, glow: 0 });
        }
        fx.field({ name: 'pollen', sprite: 'mote', count: Math.round(pollen * fx.intensity),
          at: 0.11 + climb * (join + travel * 0.82), emit: 0.1, life: [0.32, 0.58],
          from3d: { shape: 'sphere', at: coil(0.82), r: 0.085 }, speed: [0.25, fx.reduced ? 0.45 : 1.15],
          drag: 1.7, gravity: 1.2, size: [0.032, 0.071], sizeOver: u => (1 - u * u),
          color: ['core', 'accent', 'primary'], glow: 0.42 });
      }
    }
    fx.sound('hit', { at: 0.11 + climb, volume: 0.32, pitch: 1.32 });
  },
});
