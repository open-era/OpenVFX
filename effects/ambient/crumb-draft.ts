import { defineEffect, keys } from '../../core/index.ts';

type Builder = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function liftCrumbs(fx: Builder, calm: boolean) {
  const { count, spread, drift, lift, flutter, stagger, size: scale } = fx.p as Record<'count' | 'spread' | 'drift' | 'lift' | 'flutter' | 'stagger' | 'size', number>;
  const size = scale * (fx.look.solid > 0 ? 0.93 : 1.42) * (calm ? 1.12 : 1);
  const motion = calm ? 0.38 : 1;
  const cross = fx.rand.range(-0.28, 0.28);
  // Start across a patch of tabletop, then let the draught fan out the lighter pieces.
  const depth = (birth: number, air: number, u: number, response: number) =>
    (birth - 0.5) * spread * 1.12 + (air - 0.5 + cross) * drift * motion * response * u;
  const grow = keys([0, 0.2], [0.1, 1], [0.65, 1], [0.86, 0.86], [1, 0]);
  const fade = keys([0, 0], [0.09, 1], [0.6, 1], [1, 0]);

  // The leading dust catches the air before the denser pieces leave the surface.
  fx.sprites({
    name: 'grains', sprite: 'mote', count: count * 1.45 * fx.intensity,
    from: { shape: 'line', from: [-spread, 0], to: [spread, 0.05] }, emit: stagger, life: [0.95, 1.48],
    dir: 0, spread: 0.12, speed: [0.36 * drift * motion, drift * motion],
    gravity: -2.25 * lift * motion, drag: 0.7,
    depthOffset: p => depth(p.r[3]!, p.r[2]!, p.u, 1.18),
    size: [0.036 * size, 0.066 * size], sizeOver: grow, alphaOver: fade,
    color: 'accent', glow: 0.14,
  });
  fx.sprites({
    name: 'crust', sprite: 'shard', count: count * 0.7 * fx.intensity,
    from: { shape: 'line', from: [-spread, 0.02], to: [spread, 0] }, at: 0.08, emit: stagger, life: [1.04, 1.44],
    dir: 0, spread: 0.09, speed: [0.2 * drift * motion, 0.76 * drift * motion],
    gravity: -1.34 * lift * motion, drag: 0.52,
    depthOffset: p => depth(p.r[3]!, p.r[2]!, p.u, 0.54),
    rot: [-3, 3], spin: [-flutter * motion, flutter * motion],
    size: [0.075 * size, 0.118 * size], aspect: [0.82, 1.48],
    sizeOver: grow, alphaOver: fade, color: 'secondary', glow: 0,
  });
  fx.sprites({
    name: 'flakes', sprite: 'shard', count: count * fx.intensity,
    from: { shape: 'line', from: [-spread, 0], to: [spread, 0.04] }, at: 0.13, emit: stagger, life: [1.16, 1.56],
    dir: 0, spread: 0.16, speed: [0.08 * drift * motion, 1.22 * drift * motion],
    gravity: -1.79 * lift * motion, drag: 0.6,
    depthOffset: p => depth(p.r[3]!, p.r[2]!, p.u, 0.92),
    wobble: { amp: 0.022 * flutter * motion, freq: 1.15 },
    rot: [-3, 3], spin: [-1.4 * flutter * motion, 1.4 * flutter * motion],
    size: [0.055 * size, 0.097 * size], aspect: [1.05, 1.66],
    sizeOver: grow, alphaOver: fade, color: 'primary', glow: 0.06,
  });
  fx.sound('whoosh', { volume: 0.12 });
}

export default defineEffect({
  id: 'ambient.crumb-draft',
  title: 'Crumbs lifting in a gentle draft',
  category: 'ambient',
  use: 'Place at the centre of loose crumbs on a sill or tabletop when a passing breeze lifts them to the right.',
  find: {
    en: ['crumbs lifting in gentle draft', 'breeze picking up breadcrumbs', 'bread flakes wafting off a table', 'loose crumbs drifting upward'],
    zh: ['微风吹起面包屑', '轻轻飘起的碎屑', '桌面碎屑随风升起'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.36, extent: 1.46, extentMax: 2.3, center: [0.36, 0.76],
  kind: 'spray', objects: [],
  params: {
    count: { default: 15, min: 8, max: 26, about: 'How many flakes lift, with grains and crust in proportion.' },
    size: { default: 1, min: 0.72, max: 1.28, about: 'Size of the pieces from fine crumbs to coarse chips.' },
    spread: { default: 0.82, min: 0.32, max: 1.16, about: 'Width of the scatter on the surface before it lifts.' },
    drift: { default: 0.88, min: 0.3, max: 1.32, about: 'Speed at which air carries the crumbs sideways.' },
    lift: { default: 1, min: 0.56, max: 1.36, about: 'Strength of the rising air under the crumbs.' },
    flutter: { default: 3.2, min: 0.6, max: 6.2, about: 'How fast the flakes tumble as they lift.' },
    stagger: { default: 0.46, min: 0.16, max: 0.66, about: 'Seconds over which each group leaves the surface.' },
  },
  variants: {
    toast: { about: 'A few heavy toasted crusts roll low over the table.', colors: ['#e6a249', '#944323', '#ffda87'], params: { count: 9, size: 1.28, lift: 0.61, drift: 1.2 } },
    flour: { about: 'A loose cloud of fine pale crumbs floats almost straight up.', colors: ['#f7e9ca', '#b89877', '#ffe6a7'], params: { count: 26, size: 0.73, drift: 0.35, lift: 1.32, stagger: 0.63 } },
    whisk: { about: 'A quick narrow puff catches a pinch of flakes all at once.', speed: 1.45, params: { spread: 0.34, flutter: 6, stagger: 0.17, drift: 1.31 }, parts: { grains: { off: true } } },
  },
  build(fx) { liftCrumbs(fx, false); },
  reduced(fx) { liftCrumbs(fx, true); },
});
