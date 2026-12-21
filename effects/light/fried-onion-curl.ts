import { defineEffect, ease, keys } from '../../core/index.ts';
import { onionCurl } from '../../shapes/fried-onion-curl.ts';

type Controls = 'radius' | 'thickness' | 'curl' | 'depth' | 'crispness' | 'rim' | 'count' | 'travel';

export default defineEffect({
  id: 'light.fried-onion-curl',
  title: 'Fried onion rim highlights',
  category: 'light',
  use: 'Centre on a freshly fried onion strip as it curls up and catches the light on its crisp edges.',
  find: {
    en: ['curling fried onion rim highlights', 'crispy onion ring glints', 'fried shallot curl', 'golden batter sheen', 'oil on a crisp onion edge'],
    zh: ['炸洋葱卷边高光', '洋葱圈油光', '酥炸洋葱丝', '金黄酥皮反光'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 1.4, extent: 1.65, extentMax: 2.25,
  kind: 'sweep', objects: ['onion'],
  params: {
    radius: { default: 1.5, min: 1, max: 2.1, about: 'Half-size in units of the space for the curl.' },
    thickness: { default: 0.145, min: 0.09, max: 0.185, about: 'Half-width of the battered strip relative to its radius.' },
    curl: { default: 7.6, min: 5.6, max: 8.8, about: 'Final bend in radians from the thick end to the tip.' },
    depth: { default: 0.8, min: 0.55, max: 1, about: 'Vertical foreshortening of the onion ring.' },
    crispness: { default: 1, min: 0.25, max: 1.6, about: 'Relief of the blisters breaking up the fried edge.' },
    rim: { default: 1, min: 0.55, max: 1.55, about: 'Breadth of the two oily ridges catching light.' },
    count: { default: 5, min: 2, max: 9, about: 'Number of separate light catches along the rim.' },
    travel: { default: 0.74, min: 0.48, max: 0.95, about: 'Fraction of the play taken by the gliding reflection.' },
  },
  variants: {
    shallot: { about: 'A small tight shallot spiral with a fine, fast sheen.', scale: 0.78, speed: 1.25, params: { thickness: 0.093, curl: 8.8, depth: 0.94, count: 8 } },
    battered: { about: 'A broad, craggy and darkly toasted onion ring with fat beads of oil.', colors: ['#e08020', '#813010', '#ffcc54', '#fff3ae'], params: { thickness: 0.185, crispness: 1.6, rim: 1.42, count: 3, curl: 6.35 } },
    sliver: { about: 'A shallow half-open crisp with a slow reflection along its length.', params: { depth: 0.55, curl: 5.6, travel: 0.95, rim: 0.72, thickness: 0.12 }, speed: 0.86 },
  },
  build(fx) {
    const { radius, thickness, curl, depth, crispness, rim, count, travel } = fx.p as Record<Controls, number>;
    const grain = 3 * fx.rand.next();
    const tilt = 0.16 + 0.46 * fx.rand.next();
    const calm = fx.reduced;
    const open = (u: number) => ease.outCubic(Math.min(1, u / 0.48));
    const size = keys([0, 0], [0.09, 0.87], [0.19, 1], [0.75, 1], [0.84, 0.89], [0.96, 0]);
    const pose = {
      size: (u: number) => radius * Math.sqrt(fx.intensity) * size(u),
      rot: (u: number) => tilt - (calm ? 0 : 0.42 * (1 - open(u))),
    };
    const p = {
      band: thickness, depth, grain, rough: crispness, rim, count: Math.round(count),
      turn: (u: number) => curl * (calm ? 1 : 0.68 + 0.32 * open(u)),
      sweep: (u: number) => calm ? 0.42 : 0.02 + 0.98 * ease.smooth(Math.min(1, u / travel)),
    };
    // The curl stands upright in space: the blistered strip in the origin plane, its oily ridges a
    // little in front and the travelling glints proud of both, so the floor view has real thickness
    // and parallax while 2D hosts still project the same drawing.
    const facing = 'upright' as const;
    const layerPos = (gap: number) => (u: number): [number, number, number] => [0, 0, gap * pose.size(u)];
    const coloured = fx.recoloured('onion');
    fx.shape(onionCurl, { ...pose, pos: [0, 0, 0], facing, name: 'onion', color: coloured ? 'primary' : 'gold',
      color2: coloured ? 'secondary' : 'gold', color3: coloured ? 'accent' : 'gold', glow: 0, p: { ...p, pass: 0 } });
    fx.shape(onionCurl, { ...pose, pos: layerPos(0.06), facing, name: 'oilRim', color: fx.recoloured('oilRim') ? 'secondary' : 'gold',
      color2: fx.recoloured('oilRim') ? 'accent' : 'gold', glow: 0.12, p: { ...p, pass: 1 } });
    fx.shape(onionCurl, { ...pose, pos: layerPos(0.125), facing, name: 'glints', color: fx.recoloured('glints') ? 'accent' : 'gold',
      color2: fx.recoloured('glints') ? 'core' : 'gold', glow: 0.38, p: { ...p, pass: 2 } });
    fx.sound('hit', { at: 0.12, pitch: 1.7, volume: 0.13 });
  },
});
