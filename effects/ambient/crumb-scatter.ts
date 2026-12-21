import { clamp01, defineEffect, ease, keys, type Fx } from '../../core/index.ts';

type Param = 'count' | 'size' | 'radius' | 'speed' | 'twist' | 'packing' | 'hold' | 'tumble';

function build(fx: Fx<Param>) {
  const { count, size, radius, speed, twist, packing, hold, tumble } = fx.p as Record<Param, number>;
  const calm = fx.reduced;
  const reach = calm ? 0.62 : 1;
  const turn = fx.rand.sign() * fx.rand.range(0.88, 1.12) * twist * (calm ? 0.18 : 1);
  const release = 0.68 + hold;
  // Each crumb has one flight. Tighten the cloud around its moving particles,
  // then let the same pieces spring free, with the finer grit escaping first.
  const cuts = [
    { name: 'grit', sprite: 'disc', color: 'secondary', amount: 0.48, width: 0.65, lag: 0, life: 1.46 },
    { name: 'crust', sprite: 'square', color: 'primary', amount: 0.22, width: 1.15, lag: 0.065, life: 1.66 },
    { name: 'flakes', sprite: 'triangle', color: 'accent', amount: 0.3, width: 1, lag: 0.032, life: 1.56 },
  ] as const;
  for (const { name, sprite, color, amount, width, lag, life } of cuts) {
    const r = size * width * (1 + 0.93 * fx.look.edge);
    const spin = tumble * (calm ? 0.15 : 1) / width;
    const velocity = reach * speed / width;
    const pull = (u: number) => {
      const t = u * life;
      const gather = clamp01((t - 0.17 - lag) / 0.45);
      const scatter = clamp01((t - release - lag) / (calm ? 0.47 : 0.36));
      return packing * gather * gather * (3 - 2 * gather) * (1 - ease.outCubic(scatter));
    };
    fx.sprites({
      name, color, sprite, count: count * amount * fx.intensity, life, emit: 0.055,
      from: { shape: 'disc', r: radius * reach },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: radius * reach } },
      speed: [velocity * 0.24, velocity], spread: 1.65 / width,
      drag: 0.38, gravity: 0.18 * width * reach,
      orbit: [turn * 0.24, turn], wobble: { amp: 0.075 * reach, freq: 1.35 },
      pull: { to: [0, 0], over: pull },
      // The planar pull leaves depth untouched; close the bunch on all three axes.
      each(p) { p.z *= 1 - pull(p.u); },
      rot: [0, Math.PI * 2], spin: [-spin, spin],
      aspect: name === 'crust' ? [0.48, 1.36] : [0.68, 1.24],
      size: [r * 0.58, r], glow: 0.1,
      alphaOver: keys([0, 0], [0.065, 1], [0.79, 1], [0.97, 0]),
      sizeOver: keys([0, 0], [0.09, 1], [0.43, 0.85], [0.62, 1], [0.78, 0.89], [0.98, 0]),
    });
  }
  fx.sound('whoosh', { at: 0.2, volume: 0.16, pitch: 1.4 });
  fx.sound('pop', { at: release + 0.04, volume: 0.25, pitch: 1.65 });
}

export default defineEffect({
  id: 'ambient.crumb-scatter', title: 'Floating crumbs bunch then scatter', category: 'ambient',
  use: 'Play at the centre of a hovering cloud of crumbs when a brief pull gathers them and suddenly lets go.',
  find: {
    en: ['floating crumbs bunch then scatter', 'breadcrumbs clump and burst apart', 'hovering flakes gather then disperse', 'food scraps pulled in and flung out'],
    zh: ['漂浮的面包屑聚拢后散开', '碎屑聚成一团再炸散', '饼干碎屑先聚后散'],
  },
  events: ['pickup.item', 'hit.light'], timing: 'once', duration: 1.75,
  extent: 2.45, extentMax: 3.7, kind: 'debris', objects: [],
  params: {
    count: { default: 54, min: 24, max: 88, about: 'Number of crumbs shared between grit, crust and flakes.' },
    size: { default: 0.13, min: 0.095, max: 0.175, about: 'Half-width of a full-sized flake in units.' },
    radius: { default: 1.45, min: 0.82, max: 1.95, about: 'Radius of the floating cloud before it gathers.' },
    speed: { default: 0.52, min: 0.18, max: 0.92, about: 'Outward drift speed that sets how far the crumbs fly apart.' },
    twist: { default: 0.78, min: 0.08, max: 1.85, about: 'Turn of the cloud in radians per second.' },
    packing: { default: 0.76, min: 0.56, max: 0.88, about: 'Fraction of each path pulled into the bunch.' },
    hold: { default: 0.14, min: 0.03, max: 0.29, about: 'Extra seconds spent packed together before release.' },
    tumble: { default: 4.2, min: 0.5, max: 9, about: 'Spin of individual chips in radians per second.' },
  },
  variants: {
    breadcrumbs: {
      about: 'A handful of chunky golden crusts bunch briefly and jump apart.',
      colors: ['#de8431', '#994923', '#ffcf73'], params: { count: 28, size: 0.17, hold: 0.04, speed: 0.85 },
    },
    sugarDust: {
      about: 'Many tiny sugar grains hang in a loose cloud and drift apart slowly.',
      colors: ['#f8ecd7', '#bc96bf', '#ffbbd1'], speed: 0.77, params: { count: 86, size: 0.098, packing: 0.61, speed: 0.25, twist: 0.2 },
    },
    slingshot: {
      about: 'A tight whirling knot holds still for a beat before flinging the pieces wide.',
      speed: 1.2, params: { radius: 1.05, speed: 0.91, packing: 0.86, hold: 0.27, twist: 1.8, tumble: 8 },
    },
  },
  build, reduced: build,
});
