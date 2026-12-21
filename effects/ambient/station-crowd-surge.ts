import { clamp01, defineEffect, ease, keys, lerp, TAU } from '../../core/index.ts';
import { stationEdge, stationRow, stationTrack } from '../../shapes/station-crowd-surge.ts';

const close = { size: keys([0, 1], [0.68, 0], [1, 0]) };
const smooth = (x: number) => ease.smooth(clamp01(x));

export default defineEffect({
  id: 'ambient.station-crowd-surge',
  title: 'Station crowd surge',
  category: 'ambient',
  use: 'Place midway along a station platform to have waves of commuters gather by two boarding bays and drain onto the train.',
  find: {
    en: ['station crowds surge and recede', 'platform fills and clears', 'subway rush hour', 'commuters boarding train', 'waves of passengers'],
    zh: ['车站人潮涌来又退去', '站台人群聚散', '地铁早高峰', '乘客排队上车'],
  },
  events: ['objective'], timing: 'loop', duration: 7, release: 0.65,
  extent: 3.65, extentMax: 4.75,
  kind: 'flock', objects: ['track', 'paving'],
  params: {
    count: { default: 24, min: 12, max: 36, about: 'Commuters per wave, rounded to rows of three at each door.' },
    size: { default: 0.24, min: 0.18, max: 0.28, about: 'Shoulder radius of a traveller.' },
    length: { default: 3.25, min: 2.55, max: 4.1, about: 'Half length of the platform and spacing of its doors.' },
    spread: { default: 0.72, min: 0.55, max: 0.89, about: 'Distance between people waiting abreast.' },
    depth: { default: 2.2, min: 1.5, max: 2.9, about: 'Depth of the waiting crowd behind the platform edge.' },
    wait: { default: 0.14, min: 0.05, max: 0.23, about: 'Share of a cycle spent waiting for the doors to open.' },
    stride: { default: 0.48, min: 0.22, max: 0.77, about: 'Length of a walking step relative to shoulder width.' },
  },
  variants: {
    rushHour: { about: 'Tightly packed ranks hurry aboard as soon as the doors open.', speed: 1.3, params: { count: 36, size: 0.2, wait: 0.05, depth: 2.8 } },
    lastTrain: { about: 'A handful of late travellers wait on a short platform.', speed: 0.76, params: { count: 12, length: 2.55, wait: 0.23, size: 0.25 } },
    express: { about: 'A broad line of passengers takes long strides across a wide concourse.', params: { spread: 0.88, length: 4, stride: 0.77, depth: 1.65 }, parts: { track: { off: true } } },
  },
  build(fx) {
    const { count, size, length, spread, depth, wait, stride } = fx.p as Record<'count' | 'size' | 'length' | 'spread' | 'depth' | 'wait' | 'stride', number>;
    const calm = fx.reduced;
    fx.shape(stationTrack, {
      name: 'track', space: 'ground', pos: [0, 2.03], size: [length, 0.44], close,
      color: 'secondary', color2: 'primary', color3: 'core', p: { ties: Math.round(length * 5.5) }, glow: 0,
    });
    fx.shape(stationEdge, {
      name: 'paving', space: 'ground', pos: [0, 1.21], size: [length, 0.32], close,
      color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
    });

    // Each queue moves on the same right/away plane as the tactile strip. Hold the
    // rear ranks until the front has stepped forward, then funnel each trio to its door.
    const rows = Math.max(2, Math.min(6, Math.round(count * Math.sqrt(fx.intensity) / 6)));
    for (const side of [-1, 1]) {
      const door = side * length * 0.5;
      fx.mesh({ name: 'paving', geometry: 'column', pos: [side * (length - 0.14), 1.21, 0],
        size: 0.49, close, color: 'secondary', color2: 'accent', color3: 'core', fallback: 'none' });
      for (let row = 0; row < rows; row++) {
        const base = 0.64 - depth * row / Math.max(2, rows - 1);
        const drift = fx.rand.range(-0.14, 0.14);
        function passenger(file: number) {
          const offset = fx.rand.range(-0.085, 0.085);
          const delay = fx.rand.range(0, 0.024);
          const step = fx.rand.angle();
          const scale = fx.rand.range(0.9, 1.08);
          const place = (row * 3 + (file + 3) % 3) / (3 * rows - 1);
          const start = 0.014 + place * 0.215 + delay;
          const depart = 0.416 + wait + place * 0.175 + delay;
          const x0 = door + file * spread + offset + drift;
          const y0 = base + fx.rand.range(-0.12, 0.12) - Math.abs(file) * 0.1;
          return (u: number) => {
            const cycle = (u + (side > 0 ? 0.94 : 1)) % 1;
            const arrive = smooth((cycle - start) / 0.205);
            const leave = smooth((cycle - depart) / 0.14);
            const shown = calm ? 0.95 : smooth((cycle - start) / 0.06) * (1 - smooth((cycle - depart - 0.093) / 0.047));
            const r = size * scale * shown * Math.min(1, Math.sqrt(4 / rows));
            const crossing = calm ? 0 : 1 - arrive;
            const boarding = calm ? 0 : leave;
            const activity = calm ? 0 : Math.sin(Math.PI * (arrive + leave));
            const swing = Math.sin(TAU * 10 * cycle + step) * Math.abs(activity) * stride;
            const x = lerp(lerp(x0, side * (length - 0.42) + file * 0.22, crossing), door + file * 0.13, smooth(boarding));
            const y = lerp(lerp(y0, -depth + file * 0.38, crossing), 1.58, boarding) + r * 0.11 * swing;
            return { x, y, r, swing, angle: side * crossing * 0.94 + swing * 0.32 };
          };
        }
        const a = passenger(-1), b = passenger(0), c = passenger(1);
        const centre = (u: number) => {
          const l = a(u), m = b(u), r = c(u);
          return [(Math.min(l.x, m.x, r.x) + Math.max(l.x, m.x, r.x)) / 2,
            (Math.min(l.y, m.y, r.y) + Math.max(l.y, m.y, r.y)) / 2] as const;
        };
        const spacing = (u: number) => smooth(Math.max(a(u).r, b(u).r, c(u).r) / (size * 0.65));
        const radius = (u: number) => {
          const l = a(u), m = b(u), r = c(u);
          const reach = Math.max(l.r, m.r, r.r);
          if (!reach) return 0;
          return reach * 1.95 + spacing(u) * Math.max(
            Math.max(l.x, m.x, r.x) - Math.min(l.x, m.x, r.x),
            Math.max(l.y, m.y, r.y) - Math.min(l.y, m.y, r.y)) * 0.5;
        };
        const pose = (key: string, traveller: typeof a) => ({
          [key + 'x']: (u: number) => spacing(u) * (traveller(u).x - centre(u)[0]) / Math.max(0.001, radius(u)),
          [key + 'y']: (u: number) => spacing(u) * (traveller(u).y - centre(u)[1]) / Math.max(0.001, radius(u)),
          [key + 'r']: (u: number) => traveller(u).r / Math.max(0.001, radius(u)),
          [key + 'a']: (u: number) => traveller(u).angle,
          [key + 'swing']: (u: number) => traveller(u).swing,
        });
        fx.shape(stationRow, {
          name: side < 0 ? 'westCrowd' : 'eastCrowd', space: 'ground', close, pos: centre, size: radius,
          color: row % 2 ? 'primary' : 'accent', color2: row % 2 ? 'secondary' : 'primary', color3: 'core',
          glow: 0, p: { ...pose('a', a), ...pose('b', b), ...pose('c', c) },
        });
      }
    }
    fx.sound('rain', { loop: true, pitch: 0.67, volume: 0.09 });
  },
});
