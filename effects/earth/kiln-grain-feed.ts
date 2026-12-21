import { defineEffect, fade, keys } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { kilnMouth } from '../../shapes/kiln-grain-feed.ts';

export default defineEffect({
  id: 'earth.kiln-grain-feed',
  title: 'White grains streak into a kiln',
  category: 'earth',
  use: 'Place at the kiln mouth when a batch of mineral grains is drawn in for firing.',
  find: {
    en: ['white grains streak into kiln', 'kiln feed', 'sand drawn into furnace', 'ceramic powder rush', 'mineral pellets into oven'],
    zh: ['白色颗粒飞入窑炉', '窑炉进料', '矿砂入炉', '陶瓷粉末流', '白砂拖尾'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.65,
  extent: 2.55, extentMax: 3.45, center: [-1.25, 0.42],
  kind: 'grains', objects: ['kiln'],
  params: {
    count: { default: 110, min: 48, max: 175, about: 'Number of grains carried into the chamber.' },
    grain: { default: 0.055, min: 0.035, max: 0.083, about: 'Half width of the larger grains.' },
    streak: { default: 2.9, min: 1.4, max: 4.8, about: 'Length of the fastest grains in grain widths.' },
    reach: { default: 3.45, min: 2.55, max: 4.25, about: 'Distance from the feed hopper to the kiln.' },
    spread: { default: 0.65, min: 0.28, max: 1.04, about: 'Radius of the incoming fan before it narrows.' },
    flight: { default: 0.43, min: 0.3, max: 0.58, about: 'Seconds for a grain to cross to the hearth.' },
    radius: { default: 1.22, min: 0.87, max: 1.54, about: 'Half height of the brickwork and scale of the hearth.' },
    heat: { default: 0.8, min: 0.35, max: 1, about: 'Strength of the hot coal bed and its reflected light.' },
  },
  variants: {
    porcelain: { about: 'Fine white powder pours in a broad fan toward a terracotta kiln.',
      colors: ['#e68044', '#632d30', '#ffc657', '#fffdfa'], params: { count: 170, grain: 0.038, spread: 1, flight: 0.56 } },
    pellets: { about: 'Heavy, widely spaced pellets tumble into a large iron furnace.',
      colors: ['#8a9bad', '#36415c', '#ff762a', '#fff9da'], params: { grain: 0.082, count: 48, streak: 1.45, radius: 1.51 } },
    jet: { about: 'A narrow jet of long streaks shoots into a white-hot furnace.',
      colors: ['#c04725', '#462539', '#ffd34a', '#fffdee'], params: { spread: 0.29, reach: 4.1, flight: 0.31, streak: 4.6, heat: 1 } },
  },
  build(fx) {
    const { count, grain, streak, reach, spread, flight, radius, heat } = fx.p as
      Record<'count' | 'grain' | 'streak' | 'reach' | 'spread' | 'flight' | 'radius' | 'heat', number>;
    const phase = fx.rand.angle();
    const travel = fx.reduced ? 0.58 : flight;
    const start = 0.12;
    const impact = start + travel;
    const batch = 0.63;
    const scale = keys([0, 0], [0.11, 1], [0.84, 1], [0.96, 0]);
    const firing = keys([0, 0.4], [impact / fx.duration, 0.55], [(impact + 0.1) / fx.duration, 1],
      [(impact + batch) / fx.duration, 0.89], [1, 0.2]);
    fx.shape(disc, {
      name: 'reflection', space: 'ground', pos: u => [0, -0.60 * radius * scale(u)],
      size: [u => radius * scale(u) * (0.57 + 0.62 * heat * firing(u)), u => radius * 0.22 * scale(u)],
      color: 'primary', color2: 'accent', glow: 0.58, alpha: u => heat * firing(u), p: { hole: -0.1, radius: 0.83 },
    });
    fx.shape(kilnMouth, {
      name: 'kiln', pos: u => [0, 0.32 * radius * scale(u)], size: u => radius * scale(u),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.04,
      p: { heat: u => heat * firing(u) * (0.94 + 0.06 * Math.sin(23 * u + phase)) },
    });

    // A tilted ring of feed ports aims through one aperture. The z velocity cancels
    // each port's depth by arrival, even for an oblique view of the stream.
    const weight = grain * (1 + 0.38 * fx.look.edge) * (fx.reduced ? 1.2 : 1);
    const ports = 7;
    for (let i = 0; i < ports; i++) {
      const a = phase + i * Math.PI * 2 / ports;
      const x = -reach * (fx.reduced ? 0.75 : 1) * (0.94 + 0.06 * Math.cos(3 * a));
      const y = 0.78 + spread * Math.cos(a);
      const z = spread * Math.sin(a);
      const dy = -y + 0.5 * 2.4 * travel * travel;
      const speed = Math.hypot(x, dy, z) / travel;
      const fast = i % 2 === 0;
      fx.field({
        name: fast ? 'streaks' : 'grains', at: start + i * 0.009, emit: batch,
        count: count * fx.intensity / ports, life: travel,
        from3d: { shape: 'sphere', at: [x, y, z], r: spread * 0.23 },
        dir: Math.atan2(dy, -x), tilt: Math.atan2(-z, Math.hypot(x, dy)), spread: 0.075,
        speed: [speed * 0.94, speed * 1.04], gravity: 2.4,
        pull: { to: [0, 0], over: u => u ** 5 },
        sprite: fast ? 'spark' : 'mote', size: [weight * 0.76, weight * 1.25],
        rot: 'velocity', aspect: fast && !fx.reduced ? [streak * 0.58, streak * 1.12] : [1, 1.35],
        sizeOver: fade(0.11, 0.13), color: fast ? ['primary', 'core', 'core', 'core', 'accent'] : 'core', glow: 0.36,
      });
    }
    fx.field({
      name: 'cinders', at: impact - 0.04, emit: batch, count: count * 0.34 * fx.intensity,
      from3d: { shape: 'sphere', at: [0, -0.14 * radius, 0], r: 0.16 * radius },
      sprite: 'spark', life: [0.12, 0.28], dir: 1.76, spread: 2.45, tilt: 0.24,
      speed: [0.55, 2.5 * heat], gravity: 4, size: [0.035, 0.072], aspect: [1.1, 2.3],
      sizeOver: fade(0.08, 0.67), color: ['core', 'accent', 'primary'], glow: 0.86,
    });
    fx.sound('hit', { at: impact, volume: 0.28 });
  },
});
