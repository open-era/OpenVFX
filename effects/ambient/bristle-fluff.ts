import { defineEffect, keys } from '../../core/index.ts';

export default defineEffect({
  id: 'ambient.bristle-fluff',
  title: 'Cotton fluff rising off bristles',
  category: 'ambient',
  use: 'Place at the tips of a brush as a draft pulls little clumps of cotton free of the bristles.',
  find: {
    en: ['cotton fluff rising off bristles', 'lift lint off a brush', 'cotton tufts floating up', 'floss caught on brush tips', 'carding cotton'],
    zh: ['棉絮从刷毛上飘起', '刷子上的棉绒', '棉团升起', '梳棉飞絮', '绒絮脱离刷毛'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.65,
  kind: 'motes', objects: ['bristles', 'stock'],
  center: [0, 0.72], extent: 2.1, extentMax: 3.7,
  params: {
    count: { default: 7, min: 3, max: 11, about: 'Number of cotton clumps nestled along the brush.' },
    size: { default: 0.24, min: 0.16, max: 0.33, about: 'Radius of a full tuft after it springs open.' },
    rise: { default: 4.3, min: 2.7, max: 5.9, about: 'Upward acceleration of the loose cotton against air drag.' },
    drift: { default: 0.44, min: 0.12, max: 0.78, about: 'Sideways sway as a tuft turns in the draft.' },
    width: { default: 1.25, min: 0.92, max: 1.62, about: 'Half width of the row of loaded bristles.' },
    length: { default: 0.75, min: 0.46, max: 1.04, about: 'Length of the bristles below the cotton.' },
    release: { default: 0.48, min: 0.15, max: 0.63, about: 'Seconds between the first and last tufts coming free.' },
    lint: { default: 17, min: 6, max: 34, about: 'How many flecks of lint follow the cotton.' },
  },
  variants: {
    fleece: { about: 'A few heavy wads of fleece peel slowly off long teeth.',
      speed: 0.78, params: { count: 4, size: 0.33, length: 1.02, drift: 0.19, rise: 3.3 } },
    comb: { about: 'A wide short comb sheds a shower of small tufts all at once.',
      params: { width: 1.62, length: 0.48, size: 0.17, count: 11, release: 0.17, lint: 32 } },
    rawCotton: { about: 'Cream cotton rolls away from a warm wooden brush in a cross breeze.',
      colors: ['#f9e5be', '#a56742', '#dda66f', '#fffaf0'], params: { drift: 0.76, release: 0.62, count: 5 } },
  },
  build(fx) {
    const { count, size, rise, drift, width, length, release, lint } = fx.p as Record<
      'count' | 'size' | 'rise' | 'drift' | 'width' | 'length' | 'release' | 'lint', number>;
    const calm = fx.reduced ? 0.35 : 1;
    const flat = fx.look.solid > 0;
    const direction = fx.rand.sign();
    const span = 1.94;
    const base = -length;
    const show = keys([0, 0], [0.08, 1], [0.66, 1], [0.95, 0], [1, 0]);
    const groups = Math.round(7 + width * 3);
    // Each plug of bristles bends under the load, then flicks back as the draft passes.
    for (let i = 0; i < groups; i++) {
      const lane = 2 * i / (groups - 1) - 1;
      const x = lane * width;
      const delay = 0.11 + release * (1 + direction * lane) / 2;
      const lean = fx.rand.range(-0.04, 0.04) + 0.085 * lane;
      for (let j = -1; j <= 1; j++) {
        const h = length * fx.rand.range(0.9, 1.05);
        fx.ribbon({ name: 'bristles', dur: span, segments: 7, head: 1, tail: 0,
          color: j === 0 ? ['secondary', 'primary'] : ['secondary', 'accent'],
          width: u => (j === 0 ? 0.078 : 0.052) * show(u), taper: s => 1 - 0.65 * s ** 3,
          path: (s, u) => {
            const t = Math.max(0, u * span - delay);
            const flex = direction * calm * (0.11 * Math.cos(16 * t) * Math.exp(-6 * t));
            const v = s * show(u);
            return [(x * 0.93 + j * 0.034) * show(u) + (lean + j * 0.052 + flex) * v * v, base + v * h];
          },
        });
      }
    }
    for (const lip of [false, true]) {
      fx.ribbon({ name: 'stock', dur: span, head: 1, tail: 0, segments: 24,
        width: u => (lip ? 0.055 : 0.24) * show(u), taper: s => Math.min(1, Math.sqrt(s * (1 - s) * 25)),
        path: (s, u) => [(2 * s - 1) * (width + 0.16) * show(u), base + (lip ? 0.018 : -0.05)],
        color: lip ? 'accent' : 'secondary',
      });
    }

    // Keep the lobes and wispy ends of one lock in a single moving frame.
    const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
    fx.sim({ name: 'cotton',
      init(rng) {
        return Array.from({ length: n }, (_, i) => {
          const lane = ((i % 2 ? n - 1 - (i >> 1) : i >> 1) + 0.5) * 2 / n - 1;
          return { x: lane * width + direction * 0.08, y: rng.range(0.015, 0.09), vx: 0, vy: 0,
            start: 0.11 + release * (0.24 * (1 + direction * lane) + rng.range(0, 0.51)), life: rng.range(1.63, 1.88),
            r: size * rng.range(0.72, 1.17), phase: rng.angle(), tilt: rng.range(-0.5, 0.5),
            spin: rng.range(-1.25, 1.25), lift: rng.range(0.62, 1.14) };
        });
      },
      step(tufts, dt, t, _rng, io) {
        tufts.forEach(tuft => {
          const age = t - tuft.start;
          if (age <= 0 || age >= tuft.life) return;
          const current = drift * calm * (Math.sin(age * 4.2 + tuft.phase) + 0.3 * direction);
          tuft.vx += (io.wind + 3 * (current - tuft.vx)) * dt;
          tuft.vy += (rise * tuft.lift * calm * io.gravity - 2.4 * tuft.vy) * dt;
          tuft.x += tuft.vx * dt;
          tuft.y += tuft.vy * dt;
          if (io.floor && tuft.y < io.floor.y) {
            tuft.y = io.floor.y;
            if (tuft.vy < 0) {
              tuft.vy *= -io.floor.bounce;
              tuft.vx *= 1 - io.floor.friction;
            }
          }
        });
      },
      draw(tufts, pen, t, io) {
        const visible = Math.round(n * io.density);
        tufts.forEach((tuft, i) => {
          const age = Math.max(0, t - tuft.start);
          const u = age / tuft.life;
          if (i >= visible || u >= 1 || t <= 0) return;
          const gate = Math.min(1, t * 6.5, (1 - u) * 3.7);
          const r = tuft.r * gate * (0.67 + 0.33 * Math.min(1, age * 3.5));
          const angle = tuft.tilt + calm * (tuft.spin * age + 0.32 * Math.sin(4 * age + tuft.phase));
          const alpha = flat ? 1 : gate;
          for (let j = 0; j < 6; j++) {
            const a = angle + j * Math.PI / 3;
            const arm = r * (0.48 + 0.12 * Math.sin(tuft.phase + 3 * j));
            const x = tuft.x + arm * Math.cos(a), y = tuft.y + 0.79 * arm * Math.sin(a);
            pen.mark({ x, y, sprite: 'disc', size: r * (0.56 + 0.14 * Math.cos(tuft.phase + j * 2)),
              color: j === 4 ? 'accent' : j === 3 || j === 5 ? 'primary' : 'core', alpha, rot: a, aspect: 1.13 });
            if (j % 2 === 0) pen.mark({ x: x + r * 0.53 * Math.cos(a), y: y + r * 0.54 * Math.sin(a),
              sprite: 'streak', size: r * 0.099, aspect: 6.2, rot: a + 0.54, color: 'core', alpha });
          }
          pen.mark({ x: tuft.x, y: tuft.y + r * 0.1, sprite: 'puff', size: r * 0.48,
            aspect: 1.46, rot: angle, color: 'core', alpha });
        });
      },
    });
    fx.sprites({ name: 'lint', at: 0.19, emit: release + 0.24, count: lint * fx.intensity,
      from: { shape: 'box', w: 1.9 * width, h: 0.12 }, sprite: 'mote', life: [0.8, 1.54],
      speed: [0.12 * calm, drift * calm], drag: 1.8, gravity: -rise * calm, spin: [-3, 3],
      size: [0.032, 0.066], aspect: [1, 2.1], sizeOver: keys([0, 0], [0.18, 1], [0.54, 0.88], [1, 0]),
      color: ['accent', 'primary', 'core'] });
    fx.sound('wind', { volume: 0.12, at: 0.1 });
  },
});
