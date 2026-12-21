import { defineEffect, keys, fall } from '../../core/index.ts';
import { scrapPress } from '../../shapes/scrap-press.ts';

export default defineEffect({
  id: 'impact.machine-litter-burst',
  title: 'Machine litter burst',
  category: 'impact',
  use: 'Place at the mouth of a jammed scrap press as it rattles open and spits out loose litter.',
  find: {
    en: ['rattling machine bursting loose litter', 'jammed shredder', 'trash compactor blowout', 'machine shaking out scraps', 'paper and washers flying out'],
    zh: ['机器震动喷出垃圾', '碎纸机卡住', '废料压缩机故障', '废纸飞散', '零件弹出'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.32, extent: 2.85, extentMax: 3.85,
  center: [0, 0.24], kind: 'spray', objects: ['machine'],
  params: {
    radius: { default: 1.19, min: 0.85, max: 1.45, about: 'Size of the press and the width of its feed gate.' },
    rattle: { default: 0.09, min: 0.025, max: 0.18, about: 'Sideways travel of the jammed housing in units.' },
    count: { default: 19, min: 8, max: 35, about: 'Number of loose pieces of paper in the two coughs.' },
    size: { default: 0.105, min: 0.065, max: 0.15, about: 'Half width of the largest scraps in units.' },
    speed: { default: 6.6, min: 5.3, max: 8.1, about: 'Top ejection speed of the paper in units per second.' },
    spread: { default: 2.28, min: 1.05, max: 2.7, about: 'Opening angle of the litter fan in radians.' },
    tumble: { default: 9, min: 3, max: 16, about: 'Maximum spin of a loose wrapper in radians per second.' },
  },
  variants: {
    shredder: { about: 'A tall double spout of narrow paper strips from an overloaded shredder.',
      params: { spread: 1.08, count: 34, size: 0.075, speed: 8 }, parts: { washers: { off: true } }, colors: ['#4fabb2', '#204366', '#ffce75', '#fcf6d6'] },
    scrapYard: { about: 'A wide, violent heave of chunky salvage from a rusty industrial press.',
      params: { radius: 1.4, size: 0.144, rattle: 0.17, spread: 2.68, count: 12 }, colors: ['#ce6034', '#453655', '#ffca49', '#e3e8d2'] },
    deskJam: { about: 'A small office machine gives a quick shiver and tosses just a few receipts.',
      scale: 0.73, speed: 1.24, params: { speed: 5.4, count: 8, tumble: 4, rattle: 0.04 }, parts: { chips: { off: true } } },
  },
  build(fx) {
    const { radius, rattle, count, size, speed, spread, tumble } = fx.p as Record<
      'radius' | 'rattle' | 'count' | 'size' | 'speed' | 'spread' | 'tumble', number>;
    const phase = fx.rand.angle();
    const force = fx.reduced ? 0.68 : 1;
    const amp = rattle * (fx.reduced ? 0.1 : 1);
    const tilt = Math.sin(phase) * 0.085;
    const jump = keys([0, 0.25], [0.16, 1], [0.25, 0.36], [0.34, 0.86], [0.52, 0.1], [0.68, 0], [1, 0]);
    const scale = keys([0, 0.66], [0.075, 1], [0.72, 1], [0.82, 0.94], [0.94, 0.36], [1, 0]);
    const gate = keys([0, 0], [0.12, 0.04], [0.20, 0.73], [0.27, 0.21], [0.34, 0.7], [0.46, 0.04], [0.53, 0.13], [0.59, 0], [1, 0]);
    fx.shape(scrapPress, {
      name: 'machine', dur: 1.14, size: u => radius * scale(u),
      pos: u => [amp * jump(u) * Math.sin(68 * u + phase), -radius * 0.43 + amp * jump(u) * Math.cos(91 * u)],
      rot: u => amp * 1.28 * jump(u) * Math.cos(55 * u + phase),
      p: { open: gate, turn: u => phase + (fx.reduced ? 0.32 : 5) * (1 - (1 - u) ** 3) },
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    });

    // Two bent vibration ticks on either side follow the first shudder and the recoil.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 2; i++) {
        fx.ribbon({ name: 'clatter', at: 0.03 + 0.21 * i, dur: 0.23,
          path: (s, u) => [side * radius * (0.88 + 0.24 * u + 0.08 * Math.sin(Math.PI * s)), radius * (-0.79 + 0.48 * s + 0.1 * i)],
          width: u => radius * (0.092 + amp * 0.41) * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
          color: i ? 'primary' : 'accent', glow: 0.18,
        });
      }
    }

    const up = Math.PI / 2 + tilt;
    const scraps = size * (1.12 + 0.38 * fx.look.edge) / Math.sqrt(fx.look.chunk);
    const spin = tumble * (fx.reduced ? 0.22 : 1);
    for (const second of [false, true]) {
      const kick = speed * force * (second ? 0.82 : 1);
      fx.sprites({
        name: second ? 'wrappers' : 'paper', sprite: 'square', at: second ? 0.345 : 0.17, emit: 0.072,
        from: { shape: 'box', w: 0.84 * radius, h: 0.12 },
        count: count * fx.intensity * (second ? 0.39 : 0.61), life: second ? [0.54, 0.81] : [0.72, 1],
        dir: up + (second ? 0.13 : -0.08), spread, speed: [0.76 * kick, kick], gravity: 9.4 * force, drag: 1.68,
        wobble: { amp: 0.105 * force, freq: 12 }, rot: [-3, 3], spin: [-spin, spin],
        size: [0.7 * scraps, scraps], aspect: second ? [1.15, 1.55] : [1.6, 2.35],
        sizeOver: fall(0.67), alphaOver: fall(0.77), glow: 0.06,
        color: second ? ['secondary', 'primary', 'accent'] : ['core', 'accent', 'primary'],
        each(p) {
          // Turn edge-on without changing the length of the strip or its trajectory.
          const face = 0.43 + 0.57 * Math.abs(Math.cos(p.r[2] * Math.PI + spin * p.age));
          p.size *= face;
          p.aspect /= face;
        },
      });
    }
    fx.sprites({ name: 'washers', sprite: 'ring', at: 0.2, emit: 0.043, count: 0.31 * count * fx.intensity,
      life: [0.54, 0.78], dir: up, spread: spread * 1.04, speed: [speed * force * 0.53, speed * force * 0.88],
      gravity: 13 * force, drag: 1.55, size: [scraps * 0.76, scraps * 1.19], sizeOver: fall(0.64),
      color: ['accent', 'secondary', 'primary'], glow: 0.08 });
    fx.sprites({ name: 'chips', sprite: 'shard', at: 0.174, emit: 0.15, count: count * 0.9 * fx.intensity,
      life: [0.31, 0.64], dir: up, spread: spread * 1.16, speed: [speed * force * 0.62, speed * force * 1.22],
      gravity: 12 * force, drag: 2.8, size: [scraps * 0.38, scraps * 0.7], aspect: [1.1, 1.8],
      rot: [-3, 3], spin: [-spin, spin], sizeOver: fall(0.46), color: ['primary', 'secondary', 'accent'], glow: 0.13 });
    fx.feel({ shake: 0.14 });
    fx.sound('hit', { at: 0.035, volume: 0.3, pitch: 1.35 });
    fx.sound('hit', { at: 0.17, volume: 0.76, pitch: 0.83 });
    fx.sound('hit', { at: 0.345, volume: 0.44, pitch: 1.18 });
  },
});
