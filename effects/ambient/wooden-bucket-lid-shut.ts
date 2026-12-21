import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { cooperage } from '../../shapes/cooperage.ts';

export default defineEffect({
  id: 'ambient.wooden-bucket-lid-shut',
  title: 'Wooden bucket lid slides shut',
  category: 'ambient',
  use: 'Place at the foot of a pail when its wooden lid slides across the opening and seats on the rim.',
  find: {
    en: ['wooden bucket lid slides shut', 'slide cover onto a pail', 'seal a wooden bucket', 'planked lid clunks closed'],
    zh: ['木桶盖滑动合上', '盖紧木桶', '木盖滑到桶沿', '木桶封口'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.5,
  center: [-0.52, 0.88], extent: 1.95, extentMax: 2.75,
  kind: 'sweep', objects: ['bucket', 'shadow'],
  params: {
    radius: { default: 0.91, min: 0.72, max: 1.08, about: 'Radius of the opening and its matching cover.' },
    height: { default: 1.56, min: 1.1, max: 1.93, about: 'Height of the staves in bucket radii.' },
    staves: { default: 16, min: 10, max: 24, about: 'Number of wooden staves around the pail.' },
    hoop: { default: 0.13, min: 0.072, max: 0.22, about: 'Width of the two riveted bands in bucket radii.' },
    travel: { default: 1.39, min: 0.78, max: 1.77, about: 'Initial sideways offset of the lid in radii.' },
    slide: { default: 0.61, min: 0.38, max: 0.79, about: 'Seconds spent sliding before the final seating drop.' },
    thickness: { default: 0.17, min: 0.10, max: 0.29, about: 'Thickness of the planked lid in radii.' },
    grip: { default: 0.44, min: 0.26, max: 0.64, about: 'Half length of the wooden pull in lid radii.' },
    flecks: { default: 10, min: 4, max: 19, about: 'Wood flecks knocked loose as the rim meets the lid.' },
  },
  variants: {
    oak: { about: 'A heavy oak lid slides slowly onto a tall, brass-bound pail.', colors: ['#c37c3a', '#512711', '#ffd286'], params: { height: 1.84, hoop: 0.19, thickness: 0.26, slide: 0.77 } },
    washTub: { about: 'A squat, wide wash tub closes with a short shove.', colors: ['#e9ad66', '#5d3926', '#89c3c8'], params: { radius: 1.05, height: 1.12, travel: 0.91, staves: 21, grip: 0.58 } },
    teaPail: { about: 'A small lacquered tea pail snaps shut with hardly a speck of dust.', colors: ['#bb3725', '#421733', '#f7b954'], params: { radius: 0.74, staves: 11, thickness: 0.11, slide: 0.39, flecks: 4 } },
  },
  build(fx) {
    const { radius, height, staves, hoop, travel, slide, thickness, grip, flecks } = fx.p as Record<
      'radius' | 'height' | 'staves' | 'hoop' | 'travel' | 'slide' | 'thickness' | 'grip' | 'flecks', number>;
    const phase = fx.rand.range(0, 1);
    const angle = fx.rand.range(-0.23, -0.09);
    const depth = 0.41;
    const cs = Math.sqrt(1 - depth * depth);
    const rim = height * cs;
    const lidR = 1.035;
    const calm = fx.reduced;
    const start = 0.15;
    const seat = start + slide + 0.085;
    const scale = (u: number) => radius * ease.outCubic(clamp01(u / 0.085)) * (1 - ease.smooth(clamp01((u - 0.762) / 0.20)));
    const open = (u: number) => 1 - ease.smooth(clamp01((u * fx.duration - start) / slide));
    const gap = (u: number) => {
      const t = u * fx.duration - seat;
      return t < 0 ? 0.065 * ease.out(clamp01(-t / 0.085)) : calm ? 0 : 0.032 * Math.sin(Math.PI * clamp01(t / 0.12));
    };
    fx.shape(disc, { name: 'shadow', space: 'ground', size: [u => 1.12 * scale(u), u => 0.45 * scale(u)],
      color: 'secondary', color2: 'secondary', alpha: 0.34, p: { hole: -0.1, radius: 0.85, bloom: 0 } });
    fx.shape(cooperage, { name: 'bucket', pos: u => [0, rim * 0.5 * scale(u)],
      size: [u => 1.09 * scale(u), u => (rim * 0.5 + depth + 0.12) * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { height, depth, boards: Math.round(staves), taper: 0.22, phase, hoop,
        closed: u => ease.smooth(clamp01((u * fx.duration - seat + 0.15) / 0.15)) } });
    fx.shape(cooperage, { name: 'lid',
      pos: u => [-travel * (calm ? 0.44 : 1) * open(u) * scale(u),
        (rim + cs * (thickness * 0.5 + gap(u)) + depth * open(u) * 0.11) * scale(u)],
      size: [u => lidR * 1.09 * scale(u), u => (cs * thickness * 0.5 + lidR * (depth + 0.12)) * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { lid: 1, height: thickness / lidR, depth, boards: 5, taper: 0, phase, grip,
        turn: u => angle - (calm ? 0 : 0.24 * open(u)) } });
    for (const side of [-1, 1]) {
      fx.field({ name: 'flecks', at: seat, sprite: 'shard', count: Math.ceil(flecks * fx.intensity / 2),
        from3d: { shape: 'sphere', at: [side * 1.01 * radius, (rim - 0.04) * radius, 0.16 * radius], r: 0.045 * radius },
        dir: side === 1 ? 0.48 : Math.PI - 0.48, tilt: side * 0.31, spread: 1.45,
        speed: [0.6 * radius, 2.25 * radius], gravity: 7, drag: 2.2, spin: [-7, 7], life: [0.13, 0.29],
        size: [0.052 * radius, 0.095 * radius], sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'] });
    }
    fx.signal('shut', seat);
    fx.sound('hit', { at: seat, volume: 0.44, pitch: 0.79 });
  },
});
