import { defineEffect, ease } from '../../core/index.ts';
import { honeybee, skep } from '../../shapes/hive-return.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'nature.hive-return',
  title: 'Bees returning to the hive',
  category: 'nature',
  use: 'Place the entrance at the nectar drop-off point when a swarm of foragers returns with pollen.',
  find: {
    en: ['amber swarm streams into hive', 'honeybees flying home', 'bees entering a beehive', 'returning foragers', 'pollen delivery'],
    zh: ['金色蜂群飞入蜂巢', '蜜蜂归巢', '蜂群回巢', '蜜蜂采蜜归来'],
  },
  events: ['pickup.item'],
  timing: 'once', duration: 2.8,
  center: [-1.15, 0.19], extent: 2.65, extentMax: 3.35,
  kind: 'flock', objects: ['hive'],
  params: {
    count: { default: 24, min: 10, max: 34, about: 'Number of bees in the returning swarm.' },
    size: { default: 0.202, min: 0.14, max: 0.25, about: 'Size of each bee including its wings.' },
    reach: { default: 3.4, min: 2.45, max: 4.1, about: 'Distance from the outermost foragers to the door.' },
    spread: { default: 1.06, min: 0.38, max: 1.44, about: 'Vertical spread of the flock before it funnels in.' },
    bend: { default: 0.47, min: 0.12, max: 0.78, about: 'Height of the rolling bend in the flight path.' },
    flight: { default: 1.12, min: 0.82, max: 1.48, about: 'Seconds a bee takes to cross the full approach.' },
    hiveSize: { default: 1.08, min: 0.8, max: 1.32, about: 'Radius of the woven hive around its entrance.' },
    pollen: { default: 22, min: 7, max: 40, about: 'Number of pollen grains shaken free at the door.' },
  },
  variants: {
    scouts: { about: 'A few large scouts take a winding route to a small nest.', params: { count: 10, size: 0.22, hiveSize: 0.82, bend: 0.76, flight: 1.44 } },
    rush: { about: 'A dense line of tiny workers races home for the harvest.', params: { count: 34, size: 0.145, spread: 0.45, reach: 4, bend: 0.17, flight: 0.86, pollen: 38 } },
    moonlit: { about: 'A loose, slow procession carries cool luminous pollen at dusk.', colors: ['#75caff', '#55478f', '#d5fff1'], speed: 0.78, params: { spread: 1.4, flight: 1.42, hiveSize: 1.24 } },
    burstOut: { about: 'The swarm bursts out of a big nest and scatters outward in every direction.', reverse: true, speed: 1.08, parts: { pollen: { off: true } }, params: { count: 32, size: 0.185, reach: 3.9, spread: 1.44, bend: 0.55, hiveSize: 1.26, flight: 0.9 } },
  },
  build(fx) {
    const { count, size, reach, spread, bend, flight, hiveSize, pollen } = fx.p as Record<
      'count' | 'size' | 'reach' | 'spread' | 'bend' | 'flight' | 'hiveSize' | 'pollen', number>;
    const calm = fx.reduced;
    const swarm = Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.53 : 1));
    const radius = (u: number) => hiveSize * smooth(u / 0.094) * smooth((0.969 - u) / 0.15);
    const dye = fx.recoloured('hive');
    fx.shape(skep, {
      name: 'hive', size: radius, pos: u => [0.2 * radius(u), 0.32 * radius(u)],
      color: dye ? 'primary' : 'gold', color2: dye ? 'secondary' : 'gold', color3: dye ? 'accent' : 'core',
      p: { warmth: u => Math.sin(Math.PI * u) ** 2 },
    });

    // Three foragers share a lane and draw call. Their formation narrows at the entrance.
    const painted = fx.recoloured('bees');
    const flights = Math.ceil(swarm / 3);
    for (let i = 0; i < flights; ++i) {
      const order = (i + 0.15 + fx.rand.next() * 0.54) / flights;
      const phase = fx.rand.next() * Math.PI * 2;
      const lane = (i % 2 ? 1 : -1) * (0.16 + 0.84 * fx.rand.next()) * spread * (calm ? 0.48 : 0.76);
      const span = reach * (0.83 + 0.17 * fx.rand.next()) * (calm ? 0.61 : 1);
      const scale = size * (0.77 + 0.44 * fx.rand.next());
      const travel = flight * (0.86 + 0.14 * fx.rand.next());
      const arrival = 0.49 + 1.78 * order;
      const at = Math.max(0.02 + 0.19 * order, arrival - travel);
      const dur = arrival - at;
      const start = 1 - dur / travel;
      const progress = (u: number) => start + (1 - start) * u;
      const envelope = (u: number) => smooth(u / 0.14) * smooth((1 - u) / 0.105)
        * (1 - 0.32 * smooth((progress(u) - 0.66) / 0.31));
      const point = (t: number): [number, number] => {
        const left = 1 - t;
        const arc = bend * Math.sin(6.28 * t - 0.53) * (calm ? 0.38 : 1);
        const dart = (calm ? 0.018 : 0.115) * Math.sin(phase + 15 * t);
        return [-span * left, left * (lane + dart + 0.22) + Math.sin(Math.PI * t) * arc];
      };
      if (i % 3 === 0) {
        fx.ribbon({
          name: 'slipstreams', at, dur, segments: 8, color: ['secondary', 'gold'], glow: 0.32,
          path: (s, u) => point(progress(u) - Math.min(0.15, u * (1 - start)) * (1 - s)),
          width: u => scale * 0.32 * envelope(u), taper: s => s * (1 - 0.25 * s),
        });
      }
      fx.shape(honeybee, {
        name: 'bees', at, dur, pos: u => point(progress(u)), size: u => 2.95 * scale * envelope(u),
        rot: u => {
          const t = progress(u);
          return Math.atan2(point(t + 0.012)[1] - point(t - 0.012)[1], 0.024 * span) * 0.74;
        },
        color: painted ? 'primary' : 'gold', color2: 'secondary', color3: painted ? 'accent' : 'core',
        p: {
          group: Math.min(3, swarm - 3 * i), side: i % 2 ? 1 : -1,
          fan: u => 0.72 + (1 - progress(u)) * (0.82 + 0.38 * Math.sin(phase + 9 * u)),
          beat: u => 0.5 + 0.5 * Math.sin(phase + u * dur * (calm ? 10 : 53)),
        },
      });
    }
    fx.sprites({
      name: 'pollen', sprite: 'mote', at: 0.49, count: pollen * fx.intensity, emit: 1.64,
      from: { shape: 'ring', r: 0.13 * hiveSize }, life: [0.24, 0.46], speed: [0.36, 1.15],
      gravity: 2.8, drag: 1.4, size: [0.033, 0.064], sizeOver: u => 1 - u * u,
      color: ['core', 'gold', 'accent'], glow: 0.54,
    });
    fx.sound('whoosh', { at: 0.09, volume: 0.19, pitch: 1.45 });
    fx.sound('sparkle', { at: 0.5, volume: 0.15, pitch: 1.24 });
  },
});
