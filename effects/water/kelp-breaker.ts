import { defineEffect, ease, keys } from '../../core/index.ts';
import { splash } from '../../shapes/matter.ts';

const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));
const lens = (s: number) => Math.sqrt(Math.max(0, Math.sin(Math.PI * s)));

export default defineEffect({
  id: 'water.kelp-breaker', title: 'Surf tossing seaweed', category: 'water',
  use: 'Place at the waterline where a breaking wave hurls loose kelp into the air.',
  find: {
    en: ['crashing surf throwing seaweed skyward', 'breaker flinging kelp', 'seaweed flying out of the waves', 'wrack tossed up in sea spray'],
    zh: ['海浪拍岸将海藻抛向空中', '浪花溅起海带', '碎浪卷起海草', '海藻腾空翻飞'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.6, elemental: true,
  kind: 'spray', objects: [], center: [0, 1.25], extent: 3.2, extentMax: 4.1,
  params: {
    span: { default: 2.15, min: 1.55, max: 2.65, about: 'Half width of the foaming wash at the waterline.' },
    crest: { default: 1.25, min: 0.8, max: 1.65, about: 'Height of the curling wave just before it breaks.' },
    count: { default: 6, min: 3, max: 9, about: 'Number of separate kelp sprays caught in the wave.' },
    speed: { default: 10.6, min: 8, max: 12.4, about: 'Upward launch speed of the leading frond in units per second.' },
    spread: { default: 1.7, min: 0.85, max: 2.2, about: 'Outward speed of the fronds at the edge of the fan.' },
    length: { default: 1, min: 0.7, max: 1.35, about: 'Length of a full kelp stem before it unfurls at the tip.' },
    spray: { default: 34, min: 12, max: 58, about: 'Droplets scattered by the breaking lip.' },
    tumble: { default: 4, min: 1.5, max: 7, about: 'Turning speed of the airborne kelp in radians per second.' },
  },
  variants: {
    tidePool: { about: 'A small wave flicks a few short strands up from a rock pool.',
      scale: 0.76, params: { span: 1.6, crest: 0.85, count: 3, length: 0.75, speed: 8.4, spray: 14 } },
    stormWrack: { about: 'A broad storm breaker pitches a thick mass of kelp high through the spindrift.',
      params: { count: 9, span: 2.6, crest: 1.6, speed: 12.3, spread: 2.1, spray: 57, tumble: 6.5 },
      colors: ['#198998', '#163559', '#9adfbc', '#e5ffff'], parts: { kelp: { colors: ['#84b650', '#134034', '#c6de6c'] } } },
    ribbonKelp: { about: 'Long golden seaweed turns slowly over a narrow turquoise plume.',
      speed: 0.8, params: { count: 4, length: 1.35, tumble: 1.6, spread: 1.15, spray: 20 },
      colors: ['#20bdd1', '#11558a', '#90ecd5', '#f1ffff'], parts: { kelp: { colors: ['#d18c23', '#804520', '#ffdb65'] } } },
  },
  build(fx) {
    const { span, crest, count, speed, spread, length, spray, tumble } = fx.p as
      Record<'span' | 'crest' | 'count' | 'speed' | 'spread' | 'length' | 'spray' | 'tumble', number>;
    const calm = fx.reduced;
    const phase = fx.rand.angle();
    const high = crest * (calm ? 0.65 : 1);
    const hit = 0.27;
    const wash = keys([0, 0.12], [0.19, 1], [0.37, 0.78], [0.75, 0.51], [0.88, 0.27], [0.97, 0], [1, 0]);
    // Thin parallel ripples race ahead of the curling lip, then drain back.
    for (let i = 0; i < 5; i++) {
      const shift = fx.rand.range(-0.13, 0.13);
      fx.ribbon({ name: 'wash', at: i * 0.034, dur: 1.53 - i * 0.04, segments: 34,
        path: (s, u) => [span * ((2 * s - 1) * (0.49 + 0.48 * ease.outCubic(Math.min(1, u * 2)))
          + shift - 0.36 * (1 - smooth(u * 2.8)) - 0.15 * u ** 3),
        0.15 - i * 0.087 + 0.047 * Math.sin(s * 16 - 9 * u + i + phase) + 0.02 * Math.sin(s * 35 + i)],
        width: u => (i % 2 ? 0.115 : 0.24) * wash(u), taper: lens,
        color: i % 2 ? ['primary', 'core', 'primary'] : ['secondary', 'primary', 'secondary'], glow: 0,
      });
    }
    // The leading edge doubles back over a hollow, then flattens into the wash.
    for (let i = 0; i < 4; i++) {
      const depth = i * 0.095;
      fx.ribbon({ name: i === 3 ? 'whitecap' : 'breaker', dur: 0.76, segments: 38,
        path: (s, u) => {
          const rise = 0.38 + 0.62 * smooth(u * 3.4);
          const crash = smooth((u - 0.29) * 2.05);
          const lip = s ** 5;
          const x = -0.94 + 1.34 * s - 0.32 * lip + depth * (s - 0.68) - 0.28 * (1 - rise) + crash * (0.76 * s - 0.16);
          const y = (1.42 * s * s * (2.5 - 1.5 * s) - 0.99 * lip + depth * (1.3 - s)) * rise;
          return [span * x, high * (y * (1 - crash) + 0.055 * Math.sin(11 * s - 5 * u + phase))];
        },
        width: u => high * (i === 3 ? 0.13 : 0.35 - 0.058 * i) * (0.4 + 0.6 * smooth(u * 4)) * (1 - smooth((u - 0.47) * 2)),
        taper: s => lens(s) * (i === 3 ? 1 + 0.3 * Math.sin(s * 64 + phase) : 1),
        color: i === 0 ? 'secondary' : i === 1 ? 'primary' : i === 2 ? 'accent' : 'core', glow: 0,
      });
    }
    // The impact is local to the lip. A wider beach widens the wash, not the flight of every drop.
    const crownSize = (u: number) => (0.83 + 0.13 * span) * (1 - smooth((u - 0.67) / 0.33));
    fx.shape(splash, { name: 'surfCrown', at: hit, dur: 0.64, pos: u => [0.08, 0.77 * crownSize(u)],
      size: crownSize,
      p: { age: u => u }, color: 'core', color2: 'primary', color3: 'secondary', glow: 0.1 });
    // The lip tears into curved fingers of foam beneath the airborne fronds.
    for (let i = -3; i <= 3; i++) {
      const lane = i / 3;
      const reach = high * (1.4 - 0.72 * Math.abs(lane)) * fx.rand.range(0.84, 1.13);
      const drift = lane * span * 0.68 + fx.rand.range(-0.12, 0.12);
      fx.ribbon({ name: 'whitecap', at: hit + 0.04 * Math.abs(lane), dur: 0.49, segments: 16,
        path: (s, u) => {
          const arc = s * ease.outCubic(Math.min(1, u * 1.75));
          return [0.1 + drift * (0.15 + 0.85 * arc ** 1.6),
            0.08 + reach * arc * (1.68 - 0.68 * arc) * (1 - smooth((u - 0.35) / 0.65))];
        },
        width: u => high * 0.18 * smooth(u * 6) * (1 - smooth((u - 0.38) / 0.6)),
        taper: s => lens(s) * (1.3 - s), color: ['primary', 'accent', 'core'], glow: 0.08,
      });
    }
    fx.sprites({ name: 'spray', at: hit, emit: 0.16, sprite: 'drop', count: spray * fx.intensity,
      from: { shape: 'line', from: [-0.48, 0.33], to: [0.52, 0.37] },
      dir: 1.48, spread: 1.26, speed: [speed * 0.42, speed * (calm ? 0.57 : 0.87)], gravity: 18, drag: 0.85,
      life: [0.29, 0.72], size: [0.033, 0.079], velocityStretch: { amount: 0.23, max: 2.7 },
      sizeOver: keys([0, 0.48], [0.17, 1], [0.68, 0.77], [1, 0]), color: ['core', 'primary', 'accent'], glow: 0.12,
    });

    // Each branching sprig shares one ballistic centre. The stem bends in flight
    // and its paired blades turn with the local tangent, even after a bounce.
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    const leafWidth = 0.55 - 0.16 * fx.look.solid;
    fx.sim({ name: 'kelp',
      init: rng => Array.from({ length: n }, (_, i) => {
        // Alternate across the centre so a reduced density keeps both sides.
        const lane = (i % 2 ? -1 : 1) * (2 * Math.floor((i + n % 2) / 2) + 1 - n % 2) / (n - 1);
        const thrust = (i % 3 === 1 ? 0.84 : 1) * rng.range(0.93, 1.03);
        const vy = speed * (1 - 0.21 * Math.abs(lane)) * thrust * (calm ? 0.55 : 1);
        return { x: lane * 0.59, y: 0.31, vx: spread * (lane + rng.range(-0.09, 0.09)) * (calm ? 0.52 : 1), vy,
          age: -hit - rng.range(0, 0.14), life: 1.11 * vy / speed * (calm ? 1.8 : 1),
          spin: rng.sign() * tumble * rng.range(0.63, 1.25) * (calm ? 0.22 : 1), angle: 1.57 - lane * 0.53,
          size: length * rng.range(0.8, 1.1), phase: rng.angle() };
      }),
      step(stems, dt, t, rng, io) {
        for (const f of stems) {
          f.age += dt;
          if (f.age > 0 && f.age < f.life) {
            f.vx += io.wind * dt;
            f.vy -= 1.92 * speed * (calm ? 0.55 : 1) * io.gravity * dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.angle += f.spin * dt;
            if (io.floor && f.y < io.floor.y && f.vy < 0) {
              f.y = io.floor.y;
              f.vy *= -io.floor.bounce;
              f.vx *= 1 - io.floor.friction;
              f.spin *= 0.6;
            }
          }
        }
      },
      draw(stems, pen, t, io) {
        for (let i = 0; i < Math.round(n * io.density); i++) {
          const f = stems[i]!;
          const u = f.age / f.life;
          const size = f.size * smooth(u * 7) * (1 - smooth((u - 0.78) / 0.22));
          const bend = f.phase - u * (calm ? 2 : 8);
          const c = Math.cos(f.angle), d = Math.sin(f.angle);
          for (let j = 0; size > 0 && j < 9; j++) {
            const s = j / 8;
            const a = s * 6 + bend;
            const off = 0.095 * Math.sin(a);
            const x = f.x + size * ((s - 0.5) * c - off * d);
            const y = f.y + size * ((s - 0.5) * d + off * c);
            const rot = f.angle + Math.atan(0.57 * Math.cos(a));
            pen.mark({ x, y, rot, size: size * 0.069, aspect: 1.9, sprite: 'disc', color: 'primary', glow: 0.07 });
            if (j >= 2 && j % 2 === 0) {
              const lean = rot + (j === 8 ? 0 : j % 4 ? 0.92 : -0.93) + 0.18 * Math.sin(a);
              const blade = size * (j === 8 ? 0.265 : 0.21);
              pen.mark({ x: x + blade * 0.8 * Math.cos(lean), y: y + blade * 0.8 * Math.sin(lean),
                rot: lean, size: blade * leafWidth, aspect: 1.1 / leafWidth, sprite: 'disc', color: 'accent', glow: 0.08 });
            }
          }
        }
      },
    });
    fx.feel({ at: hit, shake: 0.1 });
    fx.sound('splash', { at: hit, volume: 0.85, pitch: 0.84 });
  },
});
