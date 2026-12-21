import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { patBed, patGlove } from '../../shapes/soil-pat.ts';

function smooth(x: number) {
  return ease.smooth(Math.max(0, Math.min(1, x)));
}

export default defineEffect({
  id: 'earth.soil-pat', title: 'Patting loose soil crumbs', category: 'earth',
  use: 'Place at the base of loose topsoil when a gardener pats it down twice around newly sown seeds.',
  find: {
    en: ['patting loose soil crumbs', 'pat down dirt by hand', 'tamp garden soil', 'gloved hand packing earth', 'crumbs scattering from a seed bed'],
    zh: ['轻拍松散的泥土', '手掌拍实土壤', '园艺手套压土', '碎土飞溅', '播种后拍土'],
  },
  events: ['hit.light'], kind: 'grains', objects: ['glove', 'bed'], elemental: true,
  timing: 'once', duration: 1.32, extent: 1.85, extentMax: 2.55, center: [0, 0.76],
  params: {
    radius: { default: 1.18, min: 0.9, max: 1.5, about: 'Half-width of the loose bed before the first pat.' },
    depth: { default: 0.82, min: 0.58, max: 1.03, about: 'Height of the loose soil at the crown.' },
    press: { default: 0.48, min: 0.28, max: 0.63, about: 'Fraction of the original height pressed out by both pats.' },
    lift: { default: 0.94, min: 0.42, max: 1.25, about: 'Height the glove lifts clear of the soil.' },
    interval: { default: 0.4, min: 0.3, max: 0.5, about: 'Time in seconds between the two pats.' },
    count: { default: 20, min: 8, max: 40, about: 'Number of crumbs thrown out on the first pat.' },
    grainSize: { default: 0.108, min: 0.055, max: 0.15, about: 'Radius of the largest loose clods.' },
    speed: { default: 2.85, min: 1.95, max: 3.65, about: 'Launch speed of crumbs escaping under the palm.' },
  },
  variants: {
    seedTray: { about: 'A small green glove gently firms a narrow bed of dark potting mix.',
      colors: ['#996341', '#4c302b', '#e5b37a'], parts: { glove: { colors: ['#67bb8c', '#244a52', '#e4f799'] } },
      params: { radius: 0.91, lift: 0.52, count: 12, speed: 2.1, press: 0.31 } },
    dryLoam: { about: 'Two quick slaps scatter fine sandy grains across a wide bed.',
      colors: ['#d68a44', '#924331', '#ffe7a6'], params: { interval: 0.31, radius: 1.44, count: 38, grainSize: 0.055, speed: 3.54 } },
    stickyClay: { about: 'A slow, firm press flattens a tall bank of red clay and frees a few large lumps.',
      colors: ['#bd5136', '#662733', '#ffad66'], params: { depth: 1, press: 0.62, count: 9, grainSize: 0.125, interval: 0.49 },
      parts: { dust: { off: true } } },
  },
  build(fx) {
    const { radius, depth, press, lift, interval, count, grainSize, speed } = fx.p as Record<
      'radius' | 'depth' | 'press' | 'lift' | 'interval' | 'count' | 'grainSize' | 'speed', number>;
    const k = Math.sqrt(fx.intensity);
    const first = 0.24, second = first + interval;
    const salt = fx.rand.range(1, 29);
    const offset = fx.rand.range(-0.055, 0.055);
    const travel = lift * (fx.reduced ? 0.23 : 1);
    const pack = (t: number) => 0.58 * smooth((t - first) / 0.074) + 0.42 * smooth((t - second) / 0.074);
    const crown = (t: number) => depth * (1 - press * pack(t));
    const leave = fall(0.74, ease.smooth);
    const bedScale = (u: number) => k * smooth(u / 0.082) * leave(u);
    const halfDepth = (u: number) => crown(u * fx.duration) * bedScale(u) / 1.45;
    const compression = (u: number) => pack(u * fx.duration);
    fx.shape(patBed, {
      name: 'bed', pos: u => [0, 0.74 * halfDepth(u)],
      size: [u => radius * (1 + 0.43 * press * compression(u)) * bedScale(u) / 0.92, halfDepth],
      p: { packed: compression, salt }, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });

    // The bottom of the palm tracks the shrinking crown during each contact, before lifting away.
    const end = second + 0.33;
    const gap = (t: number) => travel * (1 - smooth((t - 0.07) / (first - 0.07))
      + 0.76 * (smooth((t - first - 0.075) / (interval * 0.39)) - smooth((t - first - interval * 0.64) / (interval * 0.36)))
      + smooth((t - second - 0.08) / 0.23));
    const hand = (u: number) => k * smooth(u * end / 0.106) * (1 - smooth((u * end - second - 0.15) / 0.18));
    fx.shape(patGlove, {
      name: 'glove', dur: end, size: [u => radius * 0.81 * hand(u), u => 0.69 * hand(u)],
      pos: u => [k * radius * (offset - 0.05 + 0.21 * smooth((u * end - first - 0.08) / (interval * 0.56))),
        k * (crown(u * end) + gap(u * end)) + 0.30 * hand(u)],
      rot: u => -0.19 * gap(u * end), color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    });

    for (const at of [first, second]) {
      const strength = at === first ? 1 : 0.81;
      const launch = speed * k * strength * (fx.reduced ? 0.56 : 1);
      const r = grainSize * k * (fx.look.solid > 0 ? 0.85 : 1.18);
      for (const side of [-1, 1]) {
        const x = radius * k * (offset + side * (at === first ? 0.61 : 0.73));
        const y = k * crown(at + 0.05) * 0.76;
        fx.sprites({
          name: 'dust', sprite: 'puff', at: at + 0.04, count: 0.21 * count * fx.intensity, emit: 0.06,
          from: { shape: 'point', at: [x, y] }, dir: side > 0 ? 0.24 : Math.PI - 0.24, spread: 0.52,
          speed: [0.32 * launch, 0.68 * launch], drag: 3, gravity: -0.48 * k, life: [0.21, 0.4],
          size: [r * 0.82, r * (fx.look.solid > 0 ? 1.38 : 2.2)], sizeOver: keys([0, 0.2], [0.36, 1], [1, 0]),
          color: ['primary', 'secondary'], alpha: 0.51, alphaOver: fall(0.39), glow: 0,
        });
        fx.sprites({
          name: 'crumbs', sprite: 'shard', aspect: [0.86, 1.22], at, count: 0.5 * count * strength * fx.intensity, emit: 0.054,
          from: { shape: 'box', w: 0.32 * radius * k, h: 0.13 * k, at: [x, y + 0.07 * k] },
          dir: side > 0 ? 0.93 : Math.PI - 0.93, spread: 1.14, speed: [launch * 0.66, launch * 1.18],
          gravity: 11.6 * k, drag: 0.54, life: [0.29, 0.46], spin: [-9, 9], size: [0.46 * r, r],
          sizeOver: fall(0.55, ease.smooth), color: ['accent', 'primary', 'secondary'], glow: 0,
        });
      }
      fx.sound('hit', { at, pitch: at === first ? 0.74 : 0.86, volume: strength * 0.51 });
      fx.feel({ at, shake: 0.045 * strength });
    }
  },
});
