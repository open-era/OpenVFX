import { defineEffect, keys, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { catchTin, hangingBead, rainPillow } from '../../shapes/raincloud-can.ts';

const period = 3;
const close = { size: keys([0, 1], [0.12, 1.035], [0.65, 0.12], [0.82, 0]) };
const drain = { size: keys([0, 1], [0.29, 0]) };

export default defineEffect({
  id: 'weather.raincloud-can',
  title: 'Raincloud over a tin can',
  category: 'weather',
  use: 'Place the origin at the mouth of a tin can to show a small cloud dripping water into it.',
  find: {
    en: ['small raincloud dripping into can', 'tin can catching rain', 'rainwater collector', 'cloud dripping into a tin', 'raindrops plopping into water'],
    zh: ['小雨云往罐头盒里滴水', '铁罐接雨水', '收集雨水', '云朵滴水'],
  },
  kind: 'drops', objects: ['can'], events: ['weather.rain'], elemental: true,
  timing: 'loop', duration: period, release: 0.56,
  center: [0, 0.38], extent: 2.04, extentMax: 2.68,
  params: {
    cloud: { default: 1.26, min: 0.92, max: 1.6, about: 'Half width of the cloud bank including its soft edge.' },
    gap: { default: 1.15, min: 0.8, max: 1.55, about: 'Distance from the water to the underside of the cloud.' },
    radius: { default: 0.82, min: 0.65, max: 1.03, about: 'Width of the open can measured from its centre to either side.' },
    height: { default: 0.93, min: 0.72, max: 1.15, about: 'Half height of the tin including its rolled edges.' },
    count: { default: 9, min: 6, max: 15, about: 'Number of drops shed during each three second cycle.' },
    bead: { default: 0.115, min: 0.085, max: 0.155, about: 'Size of each bead of rain.' },
    fallTime: { default: 0.48, min: 0.35, max: 0.62, about: 'Seconds a detached drop takes to reach the water at normal gravity.' },
    spread: { default: 0.34, min: 0.12, max: 0.5, about: 'How much of the opening receives rain, from a narrow trickle to a scattered shower.' },
  },
  variants: {
    drizzle: { about: 'A slow trickle of fat beads into a tall narrow can.', speed: 0.8, params: { count: 6, spread: 0.14, bead: 0.15, radius: 0.66, height: 1.1, cloud: 1.04 } },
    downpour: { about: 'A wide storm cloud rains quickly into a short broad tin.', params: { count: 15, cloud: 1.56, radius: 1, height: 0.76, spread: 0.48, fallTime: 0.36 }, colors: ['#67dafa', '#285db4', '#abc6dd'] },
    pocket: { about: 'A tiny close-set cloud and can for a collection icon.', scale: 0.72, params: { cloud: 0.96, gap: 0.82, height: 0.74, radius: 0.7, count: 7 }, colors: ['#5acaff', '#285693', '#ffc263'] },
  },
  build(fx) {
    const { cloud, gap, radius, height, count, bead, fallTime, spread } = fx.p as Record<
      'cloud' | 'gap' | 'radius' | 'height' | 'count' | 'bead' | 'fallTime' | 'spread', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next();
    const bob = (u: number) => calm ? 0 : 0.043 * Math.sin(TAU * (u + phase));
    fx.shape(catchTin, {
      name: 'can', size: [radius, height], pos: [0, -0.634 * height], close,
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
    });

    // Derive both the flight and its contact from one trajectory. A gust can carry a drop past the rim.
    const n = Math.max(1, Math.round(count * Math.sqrt(fx.intensity) * (calm ? 0.56 : 1)));
    const grow = 0.16;
    for (let i = 0; i < n; i++) {
      const start = (i + 0.16 * fx.rand.next()) / n;
      const x = (i % 2 === 0 ? -1 : 1) * (0.3 + 0.7 * fx.rand.next()) * spread * radius;
      const y = gap + bob(start + grow / period);
      const r = bead * (0.86 + 0.32 * fx.rand.next());
      const flight = fallTime * (calm ? 1.23 : 1) * (0.94 + 0.12 * fx.rand.next());
      const g = 2 * y * fx.look.gravity / (flight * flight) - fx.look.lift;
      const landing = g > 0 ? Math.sqrt(2 * y / g) : Infinity;
      const travel = Math.min(landing, flight * 1.28);
      const age = (u: number) => ((u + 1 - start) % 1) * period;
      const drift = (t: number) => x + 0.5 * fx.look.wind * t * t;
      const hit = drift(travel);
      const caught = landing <= travel && Math.abs(hit) < radius * 0.61;
      const width = (u: number) => {
        const a = age(u);
        return r * Math.max(0, Math.min(1, a / grow, (travel + grow - a) / (caught ? 0.04 : 0.14)));
      };
      fx.shape(hangingBead, {
        name: 'drops', color: 'primary', color2: 'secondary', color3: 'core', close: drain,
        pos: u => {
          const t = Math.max(0, Math.min(travel, age(u) - grow));
          return [drift(t), y - 0.5 * g * t * t];
        },
        size: [width, u => width(u) * (1.35 + 0.38 * Math.max(0, age(u) - grow) / travel)],
      });
      if (caught) {
        const reach = Math.min(radius * 0.45, radius * 0.7 - Math.abs(hit));
        const ripple = (u: number) => Math.max(0, Math.min(1, (age(u) - grow - travel + 0.035) / 0.31));
        const wave = (u: number) => 1.45 * reach * (1 - (1 - ripple(u)) ** 3);
        fx.shape(ring, {
          name: 'ripples', color: 'core', color2: 'primary', pos: [hit, 0], close: drain,
          size: [wave, u => wave(u) * 0.37], alpha: u => 1 - ripple(u) ** 3,
          p: { radius: 0.49, width: u => 0.36 - 0.22 * ripple(u), bloom: 0 },
        });
      }
    }
    fx.shape(rainPillow, {
      name: 'cloud', color: 'primary', color2: 'secondary', color3: 'core', close,
      pos: u => [0, gap + 0.34 * cloud + bob(u)], size: [cloud, cloud * 0.68],
      p: { roll: u => (calm ? 0 : 0.042) * Math.cos(TAU * (u + phase)) },
    });
    fx.sound('rain', { loop: true, volume: 0.025 * count });
  },
});
