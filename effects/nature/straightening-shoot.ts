import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role, Vec2, Vec3 } from '../../core/index.ts';

type Params = 'height' | 'bend' | 'thickness' | 'length' | 'breadth' | 'spread' | 'opening';
const smooth = (x: number) => ease.smooth(clamp01(x));

function grow(fx: Fx<Params>, calm: boolean) {
  const { height, bend, thickness, length, breadth, spread, opening } = fx.p;
  const side = fx.rand.sign();
  const weight = Math.pow(fx.intensity, 0.25);
  const life = (u: number) => ease.outCubic(clamp01(u / 0.115)) * (1 - smooth((u - 0.77) / 0.2));
  const alpha = (u: number) => smooth(life(u) * (1 + 2 * fx.look.solid));
  const rise = (u: number) => smooth((u - 0.13) / opening);
  const turn = (u: number) => side * (calm ? 0.28 : 1) * bend * (1 - rise(u));

  // The stem starts upright, then follows a circular arc. Straightening preserves its arc length.
  function stemXy(s: number, u: number): Vec2 {
    const h = height * life(u) * (1 - (calm ? 0.12 : 0.42) * (1 - smooth(u / (opening + 0.18))));
    const a = turn(u);
    if (s <= 0.32 || Math.abs(a) < 0.0001) return [0, h * s];
    const r = 0.68 * h / a;
    const angle = a * (s - 0.32) / 0.68;
    return [r * (1 - Math.cos(angle)), h * 0.32 + r * Math.sin(angle)];
  }
  // Depth of the stalk: the base stays planted at z = 0, the upright shoot leans gently off the camera
  // plane, and the drooping arc swings back through depth in step with its sideways bow.
  function stemZ(s: number, u: number): number {
    const lean = side * 0.3 * s * s * (0.9 - 0.5 * s);
    return lean + 0.85 * stemXy(s, u)[0];
  }
  function stem(s: number, u: number): Vec3 {
    const [x, y] = stemXy(s, u);
    return [x, y, stemZ(s, u)];
  }

  fx.ribbon({
    name: 'stem', dur: fx.duration, path: stem, segments: 24, head: 1, tail: 0,
    width: u => life(u) * thickness * weight, taper: s => 1.18 - 0.4 * s,
    color: ['secondary', 'primary', 'accent'], alpha, glow: 0.15,
  });

  function leaf(node: number, direction: number, scale: number, tilt: number, delay: number, color: Role, sweep: number) {
    const size = scale * fx.rand.range(0.94, 1.06);
    const open = (u: number) => smooth((u - delay) / (opening * 0.7));
    const mass = (u: number) => size * life(u) * (0.61 + 0.39 * open(u));
    const path = (s: number, u: number): Vec3 => {
      const joint = node === 1 ? 0.965 : node;
      const [x, y] = stemXy(joint, u);
      const folded = node === 1 ? 0.56 : 0.36;
      const angle = turn(u) * (node - 0.32) / 0.68 + direction * tilt * spread * (folded + (1 - folded) * open(u));
      const along = s * mass(u) * length;
      const arch = direction * 0.47 * along * (1 - s);
      return [x + along * Math.sin(angle) - arch * Math.cos(angle),
        y + along * Math.cos(angle) + arch * Math.sin(angle),
        stemZ(joint, u) + sweep * along * (0.72 + 0.28 * (1 - s)) * (0.55 + 0.45 * open(u))];
    };
    const name = node === 1 ? 'crown' : 'leaves';
    fx.ribbon({
      name, dur: fx.duration, path, segments: 18, head: 1, tail: 0,
      width: u => mass(u) * breadth * (0.8 + 0.2 * open(u)) * weight,
      taper: s => Math.sin(Math.PI * (0.04 + 0.96 * s)) * (1.35 - 0.7 * s),
      color: ['secondary', color, color], alpha, glow: 0.1,
    });
    fx.ribbon({
      name, dur: fx.duration, path, segments: 12, head: 0.88, tail: 0,
      width: u => mass(u) * breadth * 0.17 * weight,
      taper: s => 1 - 0.85 * s, color: 'core', alpha, glow: 0.15,
    });
  }

  leaf(0.44, -side, 1.05, 1.22, 0.10, 'primary', -0.58);
  leaf(0.61, side, 0.95, 1.18, 0.22, 'accent', 0.52);
  leaf(1, -side, 0.93, 0.83, 0.32, 'accent', -0.72);
  leaf(1, side, 0.79, 0.71, 0.39, 'primary', 0.66);

  fx.sound('rise', { at: 0.13 * fx.duration, volume: 0.28 });
  fx.sound('pop', { at: (opening + 0.13) * fx.duration, pitch: 1.3, volume: 0.22 });
}

export default defineEffect({
  id: 'nature.straightening-shoot',
  title: 'Straightening shoot',
  category: 'nature',
  use: 'Place at the soil line when watering revives a drooping seedling and its stem grows upright.',
  find: {
    en: ['bent plant shoot growing straight', 'wilting seedling perks up', 'sprout unfurls leaves', 'stem straightens'],
    zh: ['弯曲的嫩芽长直', '幼苗挺立', '嫩叶展开', '植物复苏'],
  },
  events: ['pickup.health'],
  timing: 'once',
  duration: 2.6,
  extent: 1.85,
  extentMax: 2.5,
  center: [0, 1.52],
  elemental: true,
  kind: 'growth',
  objects: [],
  params: {
    height: { default: 2.45, min: 1.95, max: 2.94, about: 'Length of the upright stem before the top leaves.' },
    bend: { default: 2.35, min: 1.55, max: 2.82, about: 'Initial turn of the drooping tip in radians.' },
    thickness: { default: 0.19, min: 0.1, max: 0.27, about: 'Width of the stalk near its base.' },
    length: { default: 1.02, min: 0.74, max: 1.28, about: 'Length of the largest leaf blade.' },
    breadth: { default: 0.46, min: 0.27, max: 0.61, about: 'Width across the unfolded leaves.' },
    spread: { default: 1, min: 0.69, max: 1.29, about: 'How far the leaves fan away from the stem.' },
    opening: { default: 0.46, min: 0.31, max: 0.57, about: 'Fraction of the play spent straightening the stem.' },
  },
  variants: {
    clover: {
      about: 'A squat green shoot spreads broad leaves for a small heal.',
      colors: ['#65db52', '#157450', '#d5f753'], params: { height: 1.98, breadth: 0.59, spread: 1.24 },
    },
    willow: {
      about: 'A tall silver sapling raises slender leaves slowly for a woodland blessing.',
      colors: ['#a1edd2', '#417d91', '#d0ffe9'], params: { height: 2.88, thickness: 0.1, breadth: 0.28, opening: 0.56 },
    },
    sunward: {
      about: 'Broad green leaves unfurl one by one toward the sunlight, their tips catching gold.',
      colors: ['#84d843', '#207344', '#c4e84c'], speed: 0.84, glow: 1.25,
      parts: { crown: { colors: ['#ffda54', '#dbcc38', '#fff395'] } },
      params: { height: 2.36, bend: 1.65, thickness: 0.14, length: 1.21, breadth: 0.52, spread: 0.9, opening: 0.56 },
    },
    ember: {
      about: 'A curled red sprout snaps upright for a quick revival.',
      colors: ['#ff622e', '#912756', '#ffd661'], speed: 1.3, params: { opening: 0.32, bend: 2.8, spread: 0.75 },
    },
    quill: {
      about: 'A slender ink-blue quill whose pale gold leaves unfurl one by one from its tip.',
      colors: ['#36738c', '#111f47', '#e9da92'], speed: 0.8, glow: 1.3,
      parts: { crown: { colors: ['#c9b36a', '#f5e8a8', '#fff8d8'] } },
      params: { height: 2.7, bend: 2.6, thickness: 0.1, length: 1.26, breadth: 0.36, spread: 1.2, opening: 0.56 },
    },
  },
  build(fx) { grow(fx, false); },
  reduced(fx) { grow(fx, true); },
});
