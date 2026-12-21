import { defineEffect, fall, keys } from '../../core/index.ts';
import { sootOutlet } from '../../shapes/soot-outlet.ts';

export default defineEffect({
  id: 'vehicle.engine-soot-cough', category: 'vehicle', title: 'Engine coughs out black flakes',
  use: 'Place at the exhaust mouth facing along +x when a misfiring engine spits a short burst of carbon flakes.',
  find: {
    en: ['engine coughs out black flakes', 'tailpipe spits soot', 'exhaust sputter', 'diesel misfire', 'carbon flakes burst', 'motor coughing out ash'],
    zh: ['发动机喷出黑色碎屑', '排气管喷出积碳', '发动机失火', '尾气喷出黑灰'],
  },
  events: ['hit.miss', 'spawn'], kind: 'spray', objects: ['tailpipe'],
  timing: 'once', duration: 0.86, center: [0.94, -0.16], extent: 2.08, extentMax: 3.3,
  params: {
    count: { default: 17, min: 8, max: 29, about: 'Number of large flakes thrown from the pipe.' },
    size: { default: 0.148, min: 0.1, max: 0.19, about: 'Half-width of the largest carbon scales.' },
    speed: { default: 8.2, min: 5.2, max: 10.5, about: 'Exit speed of the fastest flakes in units per second.' },
    spread: { default: 1.12, min: 0.48, max: 1.65, about: 'Angle of the exhaust fan in radians.' },
    tumble: { default: 9, min: 3, max: 16, about: 'How quickly the thin scales flip in flight.' },
    puff: { default: 0.39, min: 0.21, max: 0.58, about: 'Radius of the brief puff behind the flakes.' },
    bore: { default: 0.52, min: 0.35, max: 0.68, about: 'Scale of the exhaust sleeve and its opening.' },
  },
  variants: {
    coldStart: { about: 'A clogged diesel throws a wide clump of heavy carbon scales.', params: { size: 0.16, count: 24, spread: 1.6, speed: 6.2, bore: 0.66 }, gravity: 1.4 },
    drySpit: { about: 'A narrow snap of dry grit leaves almost no vapour.', params: { count: 11, spread: 0.5, speed: 10.4, size: 0.105 }, parts: { exhaust: { off: true } }, speed: 1.25 },
    hotRust: { about: 'Hot rust peels off a failing pipe in a slow copper spray.', colors: ['#ad4720', '#491f19', '#f0a452'], params: { count: 13, tumble: 4, puff: 0.54 }, speed: 0.8 },
  },
  build(fx) {
    const { count, size, speed, spread, tumble, puff, bore } = fx.p as Record<'count' | 'size' | 'speed' | 'spread' | 'tumble' | 'puff' | 'bore', number>;
    const calm = fx.reduced;
    const kick = calm ? 0.56 : 1;
    const k = Math.sqrt(fx.intensity);
    const axis = 0.2 + 0.085 * Math.sin(fx.rand.angle());
    const light = fx.look.backdrop === 'light';
    const sleeve = keys([0, 0.76], [0.09, 1], [0.63, 1], [1, 0]);
    const recoil = keys([0, 0], [0.1, 0.14], [0.27, 0], [0.34, 0.06], [0.52, 0]);
    fx.shape(sootOutlet, {
      name: 'tailpipe', dur: 0.67, size: u => 1.35 * bore * sleeve(u),
      pos: u => [-bore * (0.6 * sleeve(u) + kick * recoil(u)), 0],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { patina: fx.recoloured('tailpipe') ? 0 : 1 },
    });

    // The first pressure pocket tears away; the second dies close to the mouth. In space the puffs
    // leave the bore as a sphere of gas and fan out of the plane too, while `from` keeps the flat view.
    const tinted = fx.recoloured('exhaust');
    for (const late of [false, true]) {
      const v = speed * kick * (late ? 0.26 : 0.59);
      const radius = puff * k * (late ? 0.67 : 1);
      fx.sprites({
        name: 'exhaust', sprite: 'puff', at: late ? 0.14 : 0, emit: 0.056,
        count: (late ? 4 : 8) * fx.intensity, life: late ? [0.17, 0.29] : [0.24, 0.44],
        from: { shape: 'disc', r: bore * 0.19 },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: bore * 0.19 }, tilt: 0.24, dragZ: 4.4, flowZ: 0.55 },
        dir: axis, spread: spread * 1.25, speed: [v * 0.46, v],
        drag: 4.4, gravity: -3.6 * kick, rot: [-3, 3], spin: [-2, 2],
        size: [radius * 0.54, radius], sizeOver: keys([0, 0.26], [0.32, 1], [0.57, 1.12], [1, 0]),
        color: ['secondary', 'primary', 'accent'], alpha: 0.76, alphaOver: fall(0.46), glow: 0,
        each(p) {
          if (tinted) return;
          const [r, g, b] = p.rgb;
          const grey = (r + g + b) * (0.14 + 0.2 * p.r[0]);
          p.rgb = [grey + r * 0.09, grey + g * 0.09, grey + b * 0.09];
        },
      });
    }

    // Thin flakes show a broad charred face, then a lighter edge as they turn. Both turn through a
    // spatial fan from the bore, so the scales and grit tumble at different depths around the axis.
    for (const fine of [true, false]) {
      const name = fine ? 'grit' : 'flakes';
      const dyed = fx.recoloured(name);
      const width = size * k * (fine ? 0.42 : 1 + 0.4 * fx.look.edge) / Math.sqrt(fx.look.chunk);
      const spin = tumble * (calm ? 0.18 : 1);
      const v = speed * kick * (fine ? 0.84 : 1);
      fx.sprites({
        name, sprite: fine ? 'shard' : 'triangle', at: fine ? 0.078 : 0.018, emit: fine ? 0.14 : 0.096,
        count: count * fx.intensity * (fine ? 1.4 : 1), life: fine ? [0.33, 0.57] : [0.51, 0.71],
        from: { shape: 'disc', r: bore * 0.23 },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: bore * 0.23 }, tilt: fine ? 0.3 : 0.34, dragZ: fine ? 3.6 : 2.55 },
        dir: axis, spread: spread * (fine ? 1.45 : 1),
        speed: [v * (fine ? 0.34 : 0.52), v], drag: fine ? 3.6 : 2.55, gravity: kick * (fine ? 4 : 7.2),
        size: [width * 0.58, width], aspect: [1.1, 1.72], rot: [-3.14, 3.14], spin: [-spin, spin],
        sizeOver: keys([0, 0.42], [0.12, 1], [0.74, 0.98], [1, 0]), alphaOver: fall(0.83),
        color: fine ? ['accent', 'primary'] : ['primary', 'secondary', 'accent'], glow: 0,
        each(p) {
          const face = Math.abs(Math.cos(p.r[1] * Math.PI + p.age * spin * (0.74 + p.r[2])));
          const thickness = 0.29 + 0.71 * face;
          p.size *= thickness;
          p.aspect /= thickness;
          if (dyed) return;
          const [r, g, b] = p.rgb;
          const shade = light ? 0.035 + (1 - face) * 0.14 : 0.25 + 0.72 * (1 - face * face);
          const carbon = (r + g + b) * shade / 3;
          p.rgb = [carbon + r * 0.015, carbon + g * 0.015, carbon + b * 0.015];
        },
      });
    }
    fx.feel({ shake: 0.073 });
    fx.sound('hit', { pitch: 0.61, volume: 0.67 });
    fx.sound('pop', { at: 0.14, pitch: 0.74, volume: 0.37 });
  },
});
