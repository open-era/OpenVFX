import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { furLens } from '../../shapes/water-fur-dew.ts';

export default defineEffect({
  id: 'water.fur-dew',
  title: 'Mist droplets beading on fur',
  category: 'water',
  use: 'Place on the ridge of a coat as fine mist catches in the fur and gathers into beads along the hairs.',
  find: {
    en: ['mist droplets beading on fur', 'dew on animal hair', 'fog condensing on a pelt', 'water beads clinging to whiskers', 'damp fur tips'],
    zh: ['雾气在皮毛上凝成水珠', '毛尖挂露珠', '动物绒毛沾水', '毛发上的小水滴'],
  },
  events: ['water.splash'],
  timing: 'once', duration: 2.8, extent: 2.08, extentMax: 2.6,
  kind: 'liquid', objects: ['fur'], elemental: true,
  params: {
    span: { default: 1.32, min: 0.94, max: 1.61, about: 'Half the width of the patch of fur.' },
    locks: { default: 13, min: 8, max: 17, about: 'Number of tufts that catch the mist.' },
    length: { default: 1.22, min: 0.82, max: 1.62, about: 'Length of the guard hairs above the undercoat.' },
    bend: { default: 0.43, min: 0.12, max: 0.72, about: 'Sideways curl of the tips in the passing mist.' },
    bead: { default: 0.129, min: 0.084, max: 0.18, about: 'Radius of the largest water beads before they soak in.' },
    crossing: { default: 1.02, min: 0.52, max: 1.42, about: 'Seconds for condensation to spread across the coat.' },
    mist: { default: 74, min: 32, max: 130, about: 'Number of loose droplets drifting over the guard hairs.' },
  },
  variants: {
    velvet: { about: 'Short dense velvet picks up a dusting of tiny water beads.',
      params: { locks: 17, length: 0.84, bead: 0.086, bend: 0.19, mist: 105 }, parts: { fur: { colors: ['#98634b', '#462e3b', '#e7a471'] } } },
    soaked: { about: 'A heavy wetting quickly weighs down a few long locks with plump drops.',
      params: { locks: 9, length: 1.54, bead: 0.18, crossing: 0.58, mist: 128 }, colors: ['#46bcea', '#164877', '#78e0cb', '#edffff'] },
    windswept: { about: 'Fine drizzle clings to a broad coat swept far to one side.',
      params: { span: 1.6, bend: 0.72, mist: 38, crossing: 1.39 }, speed: 0.8, parts: { fur: { colors: ['#a6a7bd', '#424962', '#cfdded'] } } },
  },
  build(fx) {
    const { span, locks, length, bend, bead, crossing, mist } = fx.p as Record<
      'span' | 'locks' | 'length' | 'bend' | 'bead' | 'crossing' | 'mist', number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.round(locks);
    const calm = fx.reduced ? 0.18 : 1;
    const life = fx.duration;
    const rand = () => fx.rand.next();
    const soft = fx.look.edge > 0.2;
    const coat = keys([0, 0.12], [0.09, 1], [0.77, 1], [0.91, 0.55], [0.972, 0]);
    const wet = (t: number) => ease.smooth(clamp01(t / 0.51));
    const step = 2 * span / n;
    const drift = 0.56 * calm * k;
    fx.sprites({
      name: 'mist', sprite: 'mote', count: mist * fx.intensity, emit: crossing + 0.19,
      from: { shape: 'box', at: [-0.32 * k, 0.46 * k], w: 2 * span * k, h: 0.92 * k },
      dir: -0.28, spread: 0.65, speed: [drift, 1.62 * drift], gravity: 0.69 * k * calm, drag: 0.65,
      life: [0.45, 0.86], size: [0.028 * k, (soft ? 0.094 : 0.052) * k],
      sizeOver: keys([0, 0], [0.22, 1], [0.64, 0.74], [1, 0]), color: ['accent', 'core', 'primary'], glow: 0.38,
      depthOffset: p => (p.r[3] - 0.5) * 0.9 * k * (0.25 + 0.75 * p.u),
    });

    const lenses: Array<() => void> = [];
    const wetLocks = Math.min(n, 10);
    // A guard hair and the shorter split tips around it flex under the same drop.
    for (let i = 0; i < n; i++) {
      const f = (i + 0.28 + 0.44 * rand()) / n;
      const x = 2 * f - 1;
      const root = x * span - bend * 0.48;
      const base = -0.65 - 0.14 * x * x + 0.16 * rand();
      const reach = length * (0.92 + rand() * 0.4 - 0.46 * x * x);
      const sweep = bend * (0.74 + rand() * 0.58) + 0.36 * x;
      const phase = rand() * 6.28;
      const arrival = 0.16 + f * crossing + 0.16 * rand();
      const radius = k * bead * (0.65 + 0.49 * rand());
      const load = (u: number) => wet(life * u - arrival) * (1 - ease.smooth(clamp01((u - 0.73) / 0.19)));
      // Depth of this lock in the coat: no new rand() draws so the 2D projection is untouched.
      const seed = (a: number) => {
        const v = Math.sin(i * 12.9898 + a * 78.233) * 43758.5453;
        return v - Math.floor(v);
      };
      const zRoot = k * ((seed(1) - 0.5) * 0.86 + 0.14 * (1 - x * x));
      const sweepZ = k * (seed(2) - 0.5) * (0.7 + 0.6 * bend);
      const hair = (s: number, u: number): [number, number, number] => {
        const curl = 0.062 * calm * Math.sin(phase + 7 * u) + 0.09 * load(u);
        const curlZ = 0.16 * calm * Math.sin(phase * 1.3 + 5.6 * u) + 0.4 * load(u) * (seed(3) - 0.5);
        return [
          k * (root + s * s * (sweep + curl)),
          k * (base + reach * s - 0.13 * s * s * load(u)),
          zRoot + s * s * (sweepZ + k * curlZ),
        ];
      };
      for (let j = 0; j < 4; j++) {
        const side = j === 0 ? 0 : (j - 2.2) * step;
        const height = j === 0 ? 1 : 0.54 + 0.39 * rand();
        const width = step * k * (j === 0 ? 0.51 : 0.66 + 0.53 * rand());
        const furEnd = 0.972;
        const zFan = j === 0 ? 0 : k * side * (0.7 + 1.1 * seed(4 + j));
        fx.ribbon({
          name: 'fur', dur: life * furEnd, segments: 4, tail: 0,
          head: u => 1 - ease.smooth(clamp01((u * furEnd - 0.85 - 0.024 * x) / 0.12)),
          path: (s, u) => {
            const [px, py, pz] = hair(s * height, u * furEnd);
            return [px + k * side * (0.28 + 0.63 * s * s), py - k * (1 - height) * 0.32 * (1 - s),
              pz + zFan * (0.3 + 0.7 * s * s)];
          },
          width: u => width * coat(u * furEnd), taper: s => (0.37 + 0.75 * Math.sin(Math.PI * s)) * (1 - s * s),
          color: j % 2 ? ['secondary', 'secondary', 'primary'] : ['secondary', 'accent', 'primary'], glow: 0,
        });
      }
      // Both beads stay on the guard hair. They slide a short way down the shaft as they swell.
      for (let j = 0; j < 2; j++) {
        const spot = j ? 0.38 + 0.19 * rand() : 0.7 + 0.29 * rand();
        const delay = arrival + j * 0.18;
        const r = radius * (j ? 0.42 + 0.21 * rand() : 1);
        const dry = 0.69 + 0.1 * rand();
        const size = (u: number) => r * ease.out(clamp01((u * life - delay) / 0.55)) *
          (1 - ease.smooth(clamp01((u - dry) / 0.16)));
        const centre = (u: number) => hair(spot - 0.087 * load(u), u);
        // Broad lenses have a moving reflection. Fine beads use a round cross-section
        // in the same ribbon batch as the hair, with the bright sky at the top.
        if (j || Math.floor((i + 1) * wetLocks / n) === Math.floor(i * wetLocks / n)) {
          const end = dry + 0.16;
          fx.ribbon({
            name: 'beads', dur: life * end, segments: 5, head: 1, tail: 0,
            path: (s, u) => {
              const [px, py, pz] = centre(u * end);
              const r = size(u * end);
              return [px, py + r * 0.79 * (2 * s - 1), pz + r * 0.58 * Math.sin(Math.PI * s)];
            },
            width: u => 1.52 * size(u * end), taper: s => 2 * Math.sqrt(Math.max(0, s * (1 - s))),
            color: ['primary', 'secondary', 'core', 'primary'], glow: 0,
          });
        } else {
          lenses.push(() => fx.shape(furLens, {
            name: 'beads', dur: life, size: u => 1.27 * size(u), pos: centre,
            color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
            p: { weight: load, gleam: u => calm * Math.sin(phase + u * 8) },
          }));
        }
      }
    }
    for (const draw of lenses) draw();
    fx.sound('rain', { volume: 0.14, pitch: 1.26 });
    fx.sound('pop', { at: 0.39 + 0.4 * crossing, volume: 0.075, pitch: 1.74 });
  },
});
