import { defineEffect, fall, keys } from '../../core/index.ts';
import { hayBale } from '../../shapes/tumbling-hay-bales.ts';

type Settings = 'radius' | 'travel' | 'turns' | 'flight' | 'cord' | 'count' | 'spread' | 'cloud';

export default defineEffect({
  id: 'earth.tumbling-hay-bales',
  title: 'Hay bales tumbling into dust',
  category: 'earth',
  use: 'Place between the landing spots when two bound bales tumble off a cart and burst into chaff and dust.',
  find: {
    en: ['hay bales tumbling into dust', 'rolling straw bales', 'hay cart spill', 'bundles of hay breaking apart', 'threshing chaff cloud'],
    zh: ['干草捆翻滚化为尘土', '草捆滚落扬尘', '稻草包摔散', '干草车翻倒', '麦秸碎屑飞扬'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.92,
  extent: 2.12, extentMax: 2.65, center: [0, 0.71],
  kind: 'vapour', objects: ['bales'],
  params: {
    radius: { default: 0.84, min: 0.61, max: 1.02, about: 'Half size of the leading bale before the bindings give way.' },
    travel: { default: 1.76, min: 1.14, max: 2.1, about: 'Horizontal distance the leading bale tumbles.' },
    turns: { default: 0.93, min: 0.46, max: 1.42, about: 'Turns in the air before the first impact.' },
    flight: { default: 0.67, min: 0.49, max: 0.8, about: 'Seconds until the leading bale breaks.' },
    cord: { default: 0.057, min: 0.032, max: 0.095, about: 'Width of each twine binding relative to the bale.' },
    count: { default: 17, min: 7, max: 30, about: 'Loose stems flung from each broken bundle.' },
    spread: { default: 1, min: 0.65, max: 1.26, about: 'Outward speed of the dust and straw fans.' },
    cloud: { default: 0.32, min: 0.2, max: 0.45, about: 'Size of the largest rolling clumps of dust.' },
  },
  variants: {
    harvest: { about: 'Slow golden bundles cast long fans of dry straw at harvest time.',
      colors: ['#edad39', '#8f4d21', '#fff2aa'], params: { turns: 0.52, flight: 0.8, count: 29, spread: 1.18 } },
    windfall: { about: 'Small, fast-spinning bales skid farther and shed only a little dust.',
      params: { radius: 0.63, travel: 2.1, turns: 1.39, flight: 0.55, cloud: 0.21 } },
    powder: { about: 'Heavy bleached bales collapse in place under thick clouds of pale dust.',
      colors: ['#e3c193', '#a0765d', '#fff7d9'], params: { radius: 1, travel: 1.15, cloud: 0.45, count: 10, spread: 0.73 } },
  },
  build(fx) {
    const { radius, travel, turns, flight, cord, count, spread, cloud } = fx.p as Record<Settings, number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const throwSpeed = spread * (calm ? 0.44 : 1);
    const dust = cloud * k * (1 + 0.72 * fx.look.edge - 0.2 * fx.look.solid);
    const grain = 0.055 * k * (1 + 0.32 * fx.look.edge);
    for (let i = 0; i < 2; i++) {
      const first = i === 0;
      const start = first ? 0 : 0.255;
      const impact = start + flight;
      const x = (first ? 0.74 : -0.59) + fx.rand.range(-0.075, 0.075);
      const r = radius * (first ? 1 : 0.83) * Math.sqrt(k);
      const run = travel * (first ? 1 : 0.50) * (calm ? 0.24 : 1);
      const tilt = fx.rand.range(-0.29, 0.26);
      const spin = 2 * Math.PI * turns * (first ? 1 : 0.77) * (calm ? 0.07 : 1);
      const duration = flight + 0.14;
      const air = (u: number) => Math.min(1, u * duration / flight);
      const breakUp = (u: number) => Math.max(0, (u * duration - flight) / 0.14);
      const scale = (u: number) => r * Math.min(1, 0.32 + u * 6) * (1 - breakUp(u) ** 2);
      // A low cart-wheel bounce precedes the hard landing. Both releases
      // use the same world point and clock as the bale's final contact.
      fx.sprites({
        name: 'dust', sprite: 'puff', at: start + 0.57 * flight,
        from: { shape: 'point', at: [x - run * 0.43, 0.08] }, count: count * 0.37 * fx.intensity,
        dir: 2.87, spread: 0.8, speed: [0.72 * throwSpeed, 2.3 * throwSpeed],
        gravity: -0.8, drag: 4, life: [0.18, 0.32], size: [dust * 0.3, dust * 0.62],
        color: ['gold', 'secondary'], sizeOver: fall(0.3), alphaOver: fall(0.21), glow: 0,
      });
      fx.shape(hayBale, {
        name: 'bales', at: start, dur: duration, glow: 0,
        pos: u => {
          const t = air(u);
          const hop = t < 0.57 ? 1 - (t / 0.57) ** 2 : 0.48 * 4 * (t - 0.57) * (1 - t) / 0.43 ** 2;
          return [x - run * (1 - t), r * (0.55 - 0.37 * breakUp(u)) + hop * (calm ? 0.19 : 1.16)];
        },
        rot: u => tilt + spin * (1 - air(u)),
        size: [scale, u => scale(u) * (1 - 0.57 * breakUp(u))],
        color: 'gold', color2: 'secondary', color3: 'accent', p: { cord, split: breakUp },
      });
      fx.sprites({
        name: 'billow', sprite: 'puff', at: impact + 0.025, emit: 0.12,
        from: { shape: 'disc', r: 0.27 * r, at: [x, 0.23] }, count: count * 0.66 * fx.intensity,
        dir: Math.PI * 0.5, spread: 2.5, speed: [0.43 * throwSpeed, 2.1 * throwSpeed],
        gravity: -0.65, drag: 3, life: [0.39, 0.68], size: [dust * 0.52, dust * 1.18],
        sizeOver: keys([0, 0.2], [0.32, 1], [0.58, 0.92], [1, 0]),
        color: ['gold', 'accent', 'accent', 'primary'], alphaOver: fall(0.29), glow: 0,
      });
      // Dust in two opposed low fans; the outer edges outlive the stalks.
      for (const side of [-1, 1]) {
        fx.sprites({
          name: 'dust', sprite: 'puff', at: impact, emit: 0.08,
          from: { shape: 'point', at: [x + side * r * 0.25, 0.12] },
          count: 0.53 * count * fx.intensity, life: [0.45, 0.74],
          dir: side < 0 ? Math.PI - 0.49 : 0.49, spread: 0.96,
          speed: [1.25 * throwSpeed, 3.68 * throwSpeed], drag: 3.6, gravity: -0.75,
          size: [dust * 0.46, dust], sizeOver: keys([0, 0.26], [0.29, 1], [0.61, 0.83], [1, 0]),
          color: ['gold', 'secondary', 'secondary', 'gold'], alphaOver: fall(0.4), glow: 0,
        });
      }
      fx.sprites({
        name: 'chaff', sprite: 'shard', at: impact + 0.018, count: count * fx.intensity,
        from: { shape: 'disc', at: [x, r * 0.32], r: 0.27 * r }, life: [0.31, 0.56],
        dir: Math.PI * 0.5, spread: 2.16, speed: [2.9 * throwSpeed, 5.3 * throwSpeed],
        gravity: 10.5 * (calm ? 0.42 : 1), drag: 1.95, rot: [-1.5, 1.5], spin: calm ? [-1, 1] : [-9, 9],
        size: [grain * 0.74, grain * 1.33], aspect: [2.7, 4.7], sizeOver: fall(0.53),
        color: ['accent', 'gold', 'secondary'], glow: 0,
      });
      fx.sound('hit', { at: impact, pitch: first ? 0.73 : 0.92, volume: first ? 0.63 : 0.49 });
    }
  },
});
