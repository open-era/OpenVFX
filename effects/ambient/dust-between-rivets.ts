import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { rivetedPlate, rivetDust, rivetHeads } from '../../shapes/riveted-plate.ts';

type Knob = 'count' | 'haze' | 'grain' | 'speed' | 'sway' | 'width' | 'depth' | 'ring' | 'rivet' | 'rivets' | 'height' | 'pile';

const DUR = 4.8;

/** Seconds for a grain to fall `s0` units under gravity `g` against linear drag. */
function fallTime(s0: number, g: number, drag: number): number {
  const vt = g / drag;
  const fallen = (t: number): number => vt * (t - (1 - Math.exp(-drag * t)) / drag);
  let lo = 0.02;
  let hi = 9;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (fallen(mid) < s0) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export default defineEffect({
  id: 'ambient.dust-between-rivets',
  title: 'Dust settles between rivets',
  category: 'ambient',
  use: 'Place on a riveted cover plate on the floor as airborne dust drifts down and collects in the spaces between the rivet heads.',
  find: {
    en: ['dust settling between rivets', 'dust collecting around rivet heads', 'powder settling on a riveted plate', 'dust gathering between bolts', 'fine dust on a metal hatch'],
    zh: ['灰尘落在铆钉之间', '铆钉间积灰', '灰尘在铆钉缝隙堆积', '铆接板上的积尘', '铁板上落灰'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DUR,
  center: [0, 0.5],
  extent: 1.68,
  extentMax: 2.2,
  kind: 'motes',
  objects: ['plate', 'rivets'],
  params: {
    count: { default: 300, min: 120, max: 480, about: 'Falling dust grains that drift down onto the plate.' },
    haze: { default: 460, min: 160, max: 640, about: 'Fine motes drifting slowly through the air above.' },
    grain: { default: 1, min: 0.65, max: 1.45, about: 'Size of the dust grains, airborne and settled.' },
    speed: { default: 1, min: 0.65, max: 1.5, about: 'How quickly the dust settles down onto the plate.' },
    sway: { default: 0.3, min: 0.05, max: 0.62, about: 'Strength of the slow air currents that carry the dust sideways.' },
    width: { default: 1.44, min: 1.14, max: 1.74, about: 'Half width of the riveted plate.' },
    depth: { default: 1.14, min: 1.1, max: 1.36, about: 'Half depth of the plate on the ground.' },
    ring: { default: 0.68, min: 0.46, max: 0.72, about: 'Distance of the rivet heads from the middle of the plate.' },
    rivet: { default: 0.22, min: 0.14, max: 0.25, about: 'Radius and height of each domed rivet head.' },
    rivets: { default: 5, min: 3, max: 5, about: 'Rivet heads arranged around the plate.' },
    height: { default: 2.05, min: 1.45, max: 2.6, about: 'Top of the suspended dust above the plate.' },
    pile: { default: 1, min: 0.45, max: 1.45, about: 'Thickness of the dust collected between the rivet heads.' },
  },
  variants: {
    workshop: {
      about: 'Warm ochre dust piles thick on a brass-toned plate after a long job.',
      colors: ['#d9a441', '#7a4f1f', '#f6d98a', '#fff4d6'],
      params: { pile: 1.35, grain: 1.18, count: 420, haze: 580, height: 2.2, sway: 0.22 },
    },
    hatch: {
      about: 'A small three-rivet hatch takes a light dusting from high above.',
      colors: ['#8a98a8', '#39424f', '#c6d3e0', '#f3f8ff'],
      params: { rivets: 3, width: 1.16, depth: 1.12, ring: 0.5, rivet: 0.18, count: 160, haze: 240, pile: 0.65, height: 1.62, grain: 0.82 },
    },
    draft: {
      about: 'A brisk draught sweeps the falling dust sideways across the plate.',
      params: { sway: 0.6, speed: 1.4, count: 470, haze: 620, pile: 0.8, grain: 0.88 },
    },
    heavy: {
      about: 'Slow, heavy grit settles into deep drifts between large rivet heads.',
      colors: ['#b8ab98', '#55493d', '#e8dcc6', '#fffaf0'],
      params: { count: 470, haze: 630, grain: 1.38, speed: 0.72, sway: 0.12, pile: 1.42, rivet: 0.25, ring: 0.62 },
    },
  },
  build(fx) {
    const p = fx.p as Record<Knob, number>;
    const k = Math.sqrt(fx.intensity);
    const air = fx.reduced ? 0.45 : 1;
    const rot = -Math.PI / 2 + fx.rand.range(-0.08, 0.08);
    const roll = fx.rand.next();
    const n = Math.max(3, Math.min(5, Math.round(p.rivets)));
    const hasRivets = !fx.partOff('rivets');
    const W = p.width;
    const D = p.depth;
    const R = p.ring;
    const rv = p.rivet;
    // The plate, its rivets and the settled dust come in together and leave together as the moment ends.
    const show = (u: number): number => ease.smooth(clamp01(u / 0.075)) * ease.smooth(clamp01((0.975 - u) / 0.115));
    const halfW = (u: number): number => W * show(u);
    const halfD = (u: number): number => D * show(u);
    const ringAt = (u: number): number => R * show(u);
    const rivetAt = (u: number): number => rv * show(u);

    // 1. The riveted cover plate lying on the floor.
    fx.shape(rivetedPlate, {
      name: 'plate', space: 'ground', dur: DUR,
      size: [halfW, halfD],
      color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    });

    // 2. Dust gathering on the plate between the rivet heads: clear around each head, thickest in the gaps.
    fx.shape(rivetDust, {
      name: 'settled', space: 'ground', dur: DUR,
      size: [halfW, halfD],
      color: 'core', color2: 'primary', color3: 'accent', glow: 0,
      p: {
        w: halfW, d: halfD, ring: ringAt, rivet: rivetAt,
        count: hasRivets ? n : 0, rot,
        scale: 8.5 / Math.sqrt(p.grain), roll, pile: p.pile,
        cover: keys([0, 0], [0.1, 0.06], [0.32, 0.46], [0.55, 0.85], [0.74, 0.98], [0.82, 1], [1, 1]),
      },
    });

    // 3. The domed rivet heads standing up from the plate.
    fx.mesh({
      name: 'rivets', geometry: 'dome', count: n, radius: ringAt, size: rivetAt,
      pos: [0, 0, 0], rot, variation: 0,
      color: 'primary', color2: 'secondary', color3: 'accent',
      rim: 0.78, emissive: 0.2,
      fallback: {
        shape: rivetHeads,
        spec: {
          space: 'ground', dur: DUR, size: [halfW, halfD],
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
          p: { w: halfW, d: halfD, ring: ringAt, rivet: rivetAt, count: hasRivets ? n : 0, rot },
        },
      },
    });

    // 4. Coarser grains drifting down through the volume of air in front of the plate and settling on it.
    const drag = 1.1;
    const g = 2.75 * p.speed * (p.height / 2.05);
    const drop = p.height - 0.3;
    const land = fallTime(drop, g, drag);
    fx.sprites({
      name: 'fall', sprite: 'mote', material: 'earth',
      count: Math.round(p.count * fx.intensity),
      emit: 0.55,
      life: [land * 0.86, land * 0.995],
      from: { shape: 'box', at: [0, drop], w: W * 1.7, h: 0.52 },
      flight: { from3d: { shape: 'sphere', at: [0, drop, 0], r: 0.62 }, tilt: 0, dragZ: drag, flowZ: 0.12 * air },
      dir: -Math.PI / 2, spread: 1.6,
      speed: [0.04, 0.34 * p.speed],
      gravity: g, drag,
      wobble: { amp: 0.24 * p.sway * air, freq: 2.4 },
      size: [0.042 * p.grain * k, 0.085 * p.grain * k],
      sizeOver: keys([0, 0.45], [0.1, 1], [0.85, 0.95], [1, 0.8]),
      alphaOver: keys([0, 0], [0.07, 0.92], [0.6, 0.85], [0.83, 0.48], [1, 0]),
      color: ['core', 'primary', 'accent', 'secondary'],
      glow: 0.16,
    });

    // 5. Fine motes hanging and drifting through the volume of air over the plate.
    fx.sprites({
      name: 'drift', sprite: 'mote', material: 'earth',
      count: Math.round(p.haze * fx.intensity),
      emit: 1.5,
      life: [1.25, 2.15],
      from: { shape: 'box', at: [0, p.height * 0.52], w: W * 1.66, h: p.height * 0.84 },
      flight: { from3d: { shape: 'sphere', at: [0, p.height * 0.52, 0], r: 0.95 }, tilt: 0, dragZ: 1.35, flowZ: 0.5 * p.sway * air },
      dir: -Math.PI / 2, spread: 3.4,
      speed: [0.04, 0.42 * p.speed],
      gravity: 0.4 * p.speed * (p.height / 2.05), drag: 1.35,
      wobble: { amp: 0.72 * p.sway * air, freq: 1.7 },
      size: [0.022 * p.grain * k, 0.05 * p.grain * k],
      sizeOver: keys([0, 0.6], [0.12, 1], [0.9, 0.92], [1, 0.7]),
      alphaOver: keys([0, 0], [0.12, 0.7], [0.6, 0.58], [0.86, 0.3], [1, 0]),
      color: ['core', 'primary', 'accent'],
      glow: 0.22,
    });

    fx.sound('whoosh', { at: 0.14, volume: 0.05 });
  },
});
