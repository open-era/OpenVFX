import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';

type Param = 'count' | 'size' | 'radius' | 'reach' | 'curl' | 'gather' | 'flutter' | 'pollen';

function build(fx: Fx<Param>) {
  const { count, size, radius, reach, curl, gather, flutter, pollen } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const travel = calm ? 0.58 : 1;
  const turn = fx.rand.sign() * curl * (calm ? 0.14 : 1);
  const open = gather + 0.13;
  const phase = fx.rand.angle();
  const width = size * (1.18 + 1.23 * fx.look.edge) / (1 + 0.32 * fx.look.solid);

  // The three whorls fold in from the outside and spring loose inside first.
  // Keep each petal on a single flight through the pause at the centre.
  const whorls = [
    { name: 'outerPetals', color: 'secondary', span: 1, scale: 1.08, delay: 0.06, weight: 0.36 },
    { name: 'petals', color: 'primary', span: 0.81, scale: 1, delay: 0.025, weight: 0.4 },
    { name: 'heartPetals', color: 'accent', span: 0.61, scale: 0.83, delay: 0, weight: 0.24 },
  ] as const;
  for (const { name, color, span, scale, delay, weight } of whorls) {
    const life = 1.55 + delay * 3;
    const start = radius * span * travel;
    const drift = reach * travel * span;
    const fold = (age: number) => ease.inOut(clamp01((age - 0.12) / (gather - 0.12 - delay)));
    const spread = (age: number) => ease.outCubic(clamp01((age - open - delay) / (calm ? 0.51 : 0.33)));
    const bind = (u: number) => (1 - 0.115 * span) * fold(u * life) * (1 - spread(u * life));
    fx.sprites({
      name, color, sprite: 'petal', count: count * weight * fx.intensity, life,
      from: { shape: 'disc', r: start }, flight: { from3d: { shape: 'sphere', r: start, at: [0, 0, 0] } },
      speed: [0.24 * drift, drift], spread: 0.85, drag: 0.78, gravity: 0.28 * travel,
      pull: { to: [0, 0], over: bind }, orbit: [turn * 0.36, turn * 0.78],
      size: [width * scale * 0.78, width * scale], aspect: [0.86, 1.24], glow: 0.32,
      sizeOver: keys([0, 0], [0.09, 1], [gather / life, 0.68], [(open + 0.16) / life, 1.12], [0.76, 1], [0.98, 0]),
      alphaOver: keys([0, 0], [0.06, 1], [0.8, 1], [0.96, 0]),
      each(p) {
        // Pull closes the projected plane; contract the depth of the bud in step.
        p.z *= 1 - bind(p.u);
        const unfurl = spread(p.age);
        const free = 1 - fold(p.age) + unfurl;
        const roll = phase + p.r[0] * Math.PI * 2 + flutter * p.age * (calm ? 0.5 : 2.8);
        const face = 1 - free * 0.44 * Math.sin(roll) ** 4;
        p.size *= face;
        p.aspect /= face;
        p.rot = Math.atan2(p.y, p.x) + free * (p.r[1] - 0.5) * 2.2 + (calm ? 0.1 : 0.7) * Math.sin(roll) * free;
      },
    });
  }

  // A short, scalloped flower opens in the packed bud, then breaks into pollen.
  fx.shape(burst, {
    name: 'blossom', at: gather - 0.14, dur: 0.47, rot: phase,
    size: keys([0, 0], [0.38, size * 1.9], [0.57, size * 1.45], [0.71, size * 2.9], [1, 0]),
    color: 'accent', color2: 'core', glow: 0.46,
    p: { spikes: 5, sharp: 0.54, inner: 0.38, jitter: 0.08 },
  });
  fx.sprites({
    name: 'pollen', sprite: 'mote', at: open, count: pollen * fx.intensity, emit: 0.055, life: [0.32, 0.68],
    from: { shape: 'disc', r: size }, flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: size } },
    speed: [2.6 * reach * travel, 6.8 * reach * travel], drag: 3.8, gravity: 1.2 * travel,
    size: [size * 0.24, size * (0.46 + 0.26 * fx.look.edge)], sizeOver: u => 1 - u * u, alphaOver: u => 1 - u * u,
    color: ['core', 'accent', 'primary'], glow: 0.75,
  });
  fx.sound('whoosh', { at: gather * 0.36, pitch: 1.53, volume: 0.2 });
  fx.sound('pop', { at: open, pitch: 1.34, volume: 0.36 });
}

export default defineEffect({
  id: 'nature.petal-gather-burst', category: 'nature', title: 'Petals gather then explode outward',
  use: 'Play at the centre of a flower spell as loose petals fold into a tight bud and burst in all directions.',
  find: {
    en: ['petals gather then explode outward', 'petal implosion and burst', 'flower petals pulled into a cluster', 'blossom scatters in all directions'],
    zh: ['花瓣聚拢后向外炸开', '花瓣汇聚成团再绽放', '花朵爆开花瓣四散'],
  },
  kind: 'spray', objects: [], events: ['hit.heavy', 'pickup.item'], timing: 'once', duration: 1.8,
  extent: 2.65, extentMax: 3.5,
  params: {
    count: { default: 36, min: 18, max: 60, about: 'Number of petals across the three whorls.' },
    size: { default: 0.175, min: 0.125, max: 0.23, about: 'Half-width of an open petal in units.' },
    radius: { default: 1.55, min: 0.95, max: 1.95, about: 'Outer radius of the loose petals before gathering.' },
    reach: { default: 1.05, min: 0.62, max: 1.44, about: 'Outward drift speed that sets how far the burst travels.' },
    curl: { default: 1.3, min: 0.2, max: 2.5, about: 'Angular speed of the curling petal paths in radians per second.' },
    gather: { default: 0.65, min: 0.46, max: 0.82, about: 'Seconds until the last petal folds into the bud.' },
    flutter: { default: 2.4, min: 0.55, max: 4.2, about: 'How quickly the petals roll edge-on in flight.' },
    pollen: { default: 32, min: 8, max: 64, about: 'Number of pollen grains thrown out as the bud opens.' },
  },
  variants: {
    cherry: { about: 'A soft pink blossom releases a flurry of small petals on a slow turn.',
      colors: ['#ff94c1', '#dd4b86', '#ffd5dc'], params: { count: 52, size: 0.135, curl: 0.48, gather: 0.79 }, speed: 0.86 },
    poppy: { about: 'A few broad scarlet petals snap apart with a dense puff of gold pollen.',
      colors: ['#fc433b', '#ba1644', '#ffba28'], params: { count: 20, size: 0.23, pollen: 60, gather: 0.48 }, speed: 1.18 },
    wildBloom: { about: 'A tight spiral unwinds into a wide spray of tumbling petals.',
      params: { radius: 1, curl: 2.47, reach: 1.43, flutter: 4, pollen: 12 }, scale: 1.16 },
  },
  build, reduced: build,
});
