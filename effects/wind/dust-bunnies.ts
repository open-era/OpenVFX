import { defineEffect, keys } from '../../core/index.ts';
import { lintKnot, lintTread } from '../../shapes/dust-bunnies.ts';

const duration = 3.1;

export default defineEffect({
  id: 'wind.dust-bunnies', title: 'Dust bunnies tumbling downstairs', category: 'wind',
  use: 'Centre on a short flight of stairs when a draught sends little knots of lint rolling down from the left.',
  find: {
    en: ['dust bunnies tumbling downstairs', 'fluffy lint clumps rolling down stairs', 'dust balls bouncing down steps', 'tufts of fur caught in a draught'],
    zh: ['灰尘团滚下楼梯', '毛絮团沿台阶翻滚', '风吹绒毛球下楼', '尘团在楼梯上弹跳'],
  },
  events: ['land'], timing: 'once', duration, kind: 'debris', objects: ['stairs'],
  extent: 2.38, extentMax: 2.92, center: [0, 0.24],
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of separate dust bunnies in the procession.' },
    radius: { default: 0.32, min: 0.23, max: 0.39, about: 'Radius of the largest lint clump before it flattens on landing.' },
    run: { default: 1.04, min: 0.9, max: 1.22, about: 'Horizontal spacing of the four treads.' },
    rise: { default: 0.62, min: 0.42, max: 0.79, about: 'Height lost on each step.' },
    bounce: { default: 0.17, min: 0.06, max: 0.32, about: 'Lift as the fluff springs off a tread.' },
    stagger: { default: 0.96, min: 0.79, max: 1.14, about: 'Seconds separating the first and last departure.' },
    fuzz: { default: 1, min: 0.8, max: 1.06, about: 'Reach of curly hairs sticking out of the clumps.' },
    shedding: { default: 5, min: 2, max: 9, about: 'Loose fibres shaken off on each landing.' },
  },
  variants: {
    petHair: { about: 'Two large tufts of tawny pet hair roll lazily over broad stairs.',
      params: { count: 2, radius: 0.39, fuzz: 1.06, run: 1.19, bounce: 0.09 }, speed: 0.82,
      colors: ['#d39b61', '#614137', '#ffecc0'] },
    dryerLint: { about: 'A quick string of smaller grey lint balls skips down steep steps.',
      params: { count: 4, radius: 0.24, rise: 0.77, bounce: 0.29, stagger: 1.12 }, speed: 1.19,
      colors: ['#a59fa9', '#514b65', '#e5dde9'] },
    dandelion: { about: 'Pale seed fluff bobs high and scatters wisps over shallow steps.',
      params: { rise: 0.43, bounce: 0.32, shedding: 9, stagger: 0.82 },
      colors: ['#c3d890', '#537278', '#fffbd5'], parts: { fibres: { size: 1.45 } } },
  },
  build(fx) {
    const { count, radius, run, rise, bounce, stagger, fuzz, shedding } = fx.p as Record<
      'count' | 'radius' | 'run' | 'rise' | 'bounce' | 'stagger' | 'fuzz' | 'shedding', number>;
    const calm = fx.reduced;
    const n = Math.round(count);
    const beat = 0.46;
    const travel = beat * 3.7;
    const stepX = (i: number) => (i - 1.5) * run;
    const top = (i: number) => (1.5 - i) * rise;
    const reveal = keys([0, 0.38], [0.055, 1], [0.9, 1], [0.98, 0]);
    for (let i = 0; i < 4; i++) {
      fx.shape(lintTread, {
        name: 'stairs', dur: duration, pos: u => [stepX(i), top(i) - 0.795 * rise * reveal(u) / 1.38],
        size: [u => run * 0.6 * reveal(u), u => rise * reveal(u) / 1.38], glow: 0,
        color: 'primary', color2: 'secondary', color3: 'accent', p: { drop: 0.69, last: i === 3 ? 1 : 0 },
      });
    }

    for (let i = 0; i < n; i++) {
      const at = 0.055 + stagger * i / (n - 1);
      const r = radius * (i === 0 ? 1 : fx.rand.range(0.68, 0.92)) * Math.pow(fx.intensity, 0.18);
      const phase = fx.rand.range(0, 6.28);
      const spring = bounce * fx.rand.range(0.82, 1.14);
      const body = keys([0, 0], [0.08, 1], [0.81, 1], [0.9, 0.84], [1, 0]);
      const home = Math.round(3 * i / (n - 1));
      const progress = (u: number) => u * 3.7;
      const squash = (u: number) => {
        const t = progress(u);
        return calm || t < 1 ? 0 : Math.max(0, 1 - (t % 1) * 5) * 0.29;
      };
      // The knot rolls along the lip before dropping; the next tread catches it just left of centre.
      const position = (u: number): [number, number] => {
        const t = progress(u);
        const step = Math.floor(t);
        const f = t - step;
        const flight = Math.max(0, (f - 0.52) / 0.48);
        const x = stepX(step) + run * (step === 3 ? 0.53 * f - 0.055 : f - 0.055);
        const y = top(step) + (step === 3 ? 0 : spring * 4 * flight * (1 - flight) - rise * flight * flight);
        const loft = r * body(u) * (1 - squash(u));
        if (calm) return [stepX(home) + (u - 0.5) * 0.22 * run, top(home) + loft];
        return [x, y + loft];
      };
      fx.shape(lintKnot, {
        name: 'fluff', at, dur: travel, pos: position, glow: 0,
        size: [u => 1.65 * r * body(u) * (1 + squash(u)), u => 1.65 * r * body(u) * (1 - squash(u))],
        color: 'primary', color2: 'secondary', color3: 'accent',
        p: { phase, fuzz, turn: u => phase + (position(u)[0] - stepX(0)) / r },
      });
      // A rolling nap wraps the drawn curls. Its offsets follow the same squash and
      // rotation as the knot while leaving wind and lift on the individual strands.
      fx.sprites({
        name: 'fluff', sprite: 'mote', at, count: 36 * fx.intensity, life: travel,
        from: { shape: 'disc', r: 0.78 * r * fuzz },
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 1.12 * r * fuzz } },
        speed: 0, drag: 8, size: [0.065 * r, 0.14 * r], aspect: [1.6, 2.8], sizeOver: body,
        color: ['secondary', 'primary', 'accent'], glow: 0,
        each(p) {
          const u = p.u;
          const [x, y] = position(u);
          const angle = phase + (x - stepX(0)) / r;
          const reach = r * body(u) * fuzz;
          p.x += x + 0.16 * reach * Math.sin(angle);
          p.y += y + 0.16 * reach * Math.cos(angle) * (1 - squash(u));
        },
      });
      for (let j = 1; j <= 3; j++) {
        const contact = at + j * beat;
        const site = calm ? home : j;
        fx.sprites({
          name: 'fibres', sprite: 'mote', at: contact, count: shedding * fx.intensity,
          from: { shape: 'point', at: [stepX(site) - 0.16 * run, top(site) + 0.12 * r] },
          flight: { from3d: { shape: 'sphere', at: [stepX(site) - 0.16 * run, top(site) + 0.12 * r, 0], r: 0.13 * r },
            tilt: 0.4 * Math.sin(phase + j), dragZ: 2.5 },
          dir: 2.15, spread: 1.08, speed: calm ? [0.18, 0.52] : [0.64, 1.72], drag: 2.5, gravity: 3.1,
          size: [0.09 * r, 0.19 * r], aspect: [1.15, 2.4], life: [0.21, 0.39],
          sizeOver: keys([0, 0.53], [0.2, 1], [1, 0]), color: ['accent', 'primary', 'secondary'], glow: 0,
        });
        if (i === 0) fx.sound('hit', { at: contact, volume: 0.065, pitch: 1.38 + j * 0.09 });
      }
    }
  },
});
