import type { Fx } from '../../core/types.ts';
import { defineEffect } from '../../core/index.ts';
import { punchStock } from '../../shapes/punch-stock.ts';

const duration = 2.1;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};

type Joint = [number, number, number, number];

// Integrate the tangent of each card rather than interpolating its position:
// even where the last turn releases, the stock cannot stretch between folds.
function chain(u: number, count: number, step: number, curl: number, bend: number,
  feed: number, phase: number, quiet: boolean): Joint[] {
  const joints: Joint[] = [];
  let x = 0, y = 0, z = 0, lowX = 0, highX = 0, lowY = 0, highY = 0, lowZ = 0, highZ = 0;
  for (let i = 0; i < count; i++) {
    const s = i / (count - 1);
    const released = quiet ? 0.96 + 0.04 * smooth(u / feed) : smooth((u / feed - s * 0.39) / 0.61);
    const wave = bend * Math.sin(6.28 * s + phase - u * (quiet ? 0.25 : 3.2));
    const turn = i * curl * (1 - 0.21 * s);
    const angle = (1 - released) * (turn - 0.62) + released * (wave + 0.22);
    joints.push([x, y, z, angle]);
    x += step * Math.cos(angle);
    y += step * Math.sin(angle);
    z += step * 0.24 * ((1 - released) * 0.72 + released * Math.cos(6.28 * s + phase - u * (quiet ? 0.25 : 3.2)));
    lowX = Math.min(x, lowX); highX = Math.max(x, highX);
    lowY = Math.min(y, lowY); highY = Math.max(y, highY);
    lowZ = Math.min(z, lowZ); highZ = Math.max(z, highZ);
  }
  joints.push([x, y, z, 0]);
  for (const point of joints) {
    point[0] -= (lowX + highX) / 2;
    point[1] -= (lowY + highY) / 2;
    point[2] -= (lowZ + highZ) / 2;
  }
  return joints;
}

function cardBuilder(quiet: boolean) {
  return function build(fx: Fx) {
    const { count, length, depth, curl, bend, feed, punch } = fx.p as Record<'count' | 'length' | 'depth' | 'curl' | 'bend' | 'feed' | 'punch', number>;
    const n = Math.round(count);
    const pitch = length * Math.sqrt(fx.intensity);
    const phase = fx.rand.range(-0.35, 0.35);
    const size = (u: number) => smooth(u / 0.12) * smooth((0.97 - u) / 0.23);
    let lastAge = -1;
    let pointsAtAge: Joint[] = [];
    const joints = (u: number) => {
      if (u !== lastAge) {
        pointsAtAge = chain(u, n, pitch * size(u), curl, bend, feed, phase, quiet);
        lastAge = u;
      }
      return pointsAtAge;
    };
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        fx.ribbon({ name: 'hinges', dur: duration, color: 'secondary', alpha: size,
          width: u => pitch * depth * 0.55 * size(u),
          path: (s, u) => {
            const points = joints(u);
            const [x, y, z, a] = points[i]!;
            const dir = s < 0.5 ? points[i - 1]![3] : a;
            const offset = (s - 0.5) * pitch * size(u) * 0.18;
            return [x + Math.cos(dir) * offset, y + Math.sin(dir) * offset, z];
          },
        });
      }
      fx.shape(punchStock, {
        name: i % 2 ? 'oddCards' : 'evenCards', dur: duration, facing: 'upright',
        pos: u => {
          const points = joints(u);
          const [x, y, z] = points[i]!;
          const [xx, yy, zz] = points[i + 1]!;
          return [(x + xx) / 2, (y + yy) / 2, (z + zz) / 2];
        },
        rot: u => joints(u)[i]![3], size: u => pitch * 0.67 * size(u),
        color: i % 2 ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
        p: { code: i + 1, depth, punch, shine: u => smooth(1 - Math.abs(u / feed - i / n) * 4) },
      });
    }
    fx.sound('hit', { volume: 0.22, pitch: 1.35 });
  };
}

export default defineEffect({
  id: 'tech.punched-card-ribbon',
  title: 'Punched cards uncoiling in a ribbon',
  category: 'tech',
  use: 'Centre this on a mechanical reader as it feeds out a linked program of punched cards.',
  find: {
    en: ['punched cards uncoiling in ribbon', 'punch card chain', 'perforated paper tape unwinding', 'computer card feed'],
    zh: ['穿孔卡片展开成带', '打孔卡片链', '穿孔纸带展开', '读卡机送卡'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration, extent: 4.6, extentMax: 6.6,
  kind: 'peel', objects: [],
  params: {
    count: { default: 6, min: 4, max: 8, about: 'Number of cards joined end to end.' },
    length: { default: 1.46, min: 1.1, max: 1.65, about: 'Distance between successive paper hinges.' },
    depth: { default: 0.53, min: 0.39, max: 0.7, about: 'Height of a card relative to its length.' },
    curl: { default: 1.32, min: 1.02, max: 1.64, about: 'Turn per hinge in the initial roll, in radians.' },
    bend: { default: 0.68, min: 0.26, max: 1, about: 'Bend left in the strip after it unwinds.' },
    feed: { default: 0.61, min: 0.39, max: 0.74, about: 'Fraction of the play spent releasing the roll.' },
    punch: { default: 1, min: 0.7, max: 1.32, about: 'Size of the rectangular data holes in the stock.' },
  },
  variants: {
    archive: { about: 'Wide buff cards open slowly for an archive reveal.', colors: ['#ffda95', '#9e5438', '#dc8032'], params: { count: 4, depth: 0.69, feed: 0.73, bend: 0.34 } },
    telegraph: { about: 'A long narrow punched tape snaps straight out of a telegraph.', colors: ['#e4f6d4', '#357669', '#73cfaf'], params: { count: 8, depth: 0.4, length: 1.2, feed: 0.4, bend: 0.26 }, speed: 1.25 },
    cipher: { about: 'A tightly wound violet cipher strip keeps a deep wave as it opens.', colors: ['#bb9cff', '#5836bd', '#ff87ac'], params: { curl: 1.62, bend: 1, punch: 1.3 }, speed: 0.84 },
  },
  build: cardBuilder(false),
  reduced: cardBuilder(true),
});
