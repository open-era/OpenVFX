import { clamp01, defineEffect, ease, fall, keys } from '../../core/index.ts';
import { roofSkidTruck } from '../../shapes/roof-skid-truck.ts';

export default defineEffect({
  id: 'impact.truck-roof-skid',
  title: 'Overturned truck dust spray',
  category: 'impact',
  use: 'Place at the first roof contact as an overturned truck slides right, throwing dirt backwards and a short fan of gravel ahead.',
  find: {
    en: ['upside down truck dust projection', 'overturned dump truck', 'truck rollover dust spray', 'roof scrape', 'vehicle crash dirt plume', 'skidding wreck'],
    zh: ['卡车翻覆扬尘', '货车倒扣滑行', '翻车尘土飞扬', '车顶擦地', '撞车碎石飞溅'],
  },
  events: ['hit.heavy'],
  timing: 'once',
  duration: 1.48,
  extent: 3.25,
  extentMax: 4.45,
  center: [0, 0.65],
  kind: 'vapour',
  objects: ['truck'],
  params: {
    slide: { default: 1.22, min: 0.56, max: 1.68, about: 'Distance the roof scrapes along the road before stopping.' },
    truckSize: { default: 1.58, min: 1.22, max: 1.93, about: 'Half-length of the overturned tipper and spacing of its contact points.' },
    count: { default: 32, min: 14, max: 56, about: 'Number of rolling dust clumps in the wake.' },
    radius: { default: 0.46, min: 0.28, max: 0.63, about: 'Radius of the largest swelling dust curls.' },
    speed: { default: 6.6, min: 4.2, max: 8.4, about: 'Launch speed of the fastest dirt clumps.' },
    angle: { default: 0.54, min: 0.31, max: 0.86, about: 'Angle in radians that dirt leaves the trailing corner of the bed.' },
    gravel: { default: 21, min: 8, max: 38, about: 'Amount of flying road grit in the two sprays.' },
  },
  variants: {
    quarry: {
      about: 'A loaded quarry truck grinds to a short stop in a heavy ochre cloud.',
      colors: ['#ed983e', '#85452e', '#ffdc91', '#fff3cb'], params: { slide: 0.65, count: 51, radius: 0.59, angle: 0.8, truckSize: 1.86 },
    },
    iceRoad: {
      about: 'A long slick skid throws a low jet of blue snow past the rear axles.',
      colors: ['#77c2ef', '#375893', '#d6f9ff'], params: { speed: 8.2, angle: 0.32, slide: 1.67, gravel: 9, radius: 0.33 },
    },
    dryAsphalt: {
      about: 'A fast scrape over dry pavement scatters chips with little loose dust.',
      colors: ['#e66241', '#414560', '#ffd783'], params: { gravel: 37, count: 15, radius: 0.29, speed: 5.4 }, speed: 1.3,
    },
  },
  build(fx) {
    const { slide, truckSize, count, radius, speed, angle, gravel } = fx.p as Record<
      'slide' | 'truckSize' | 'count' | 'radius' | 'speed' | 'angle' | 'gravel', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const travel = (t: number) => slide * ease.outCubic(clamp01(t / 0.74));
    const rear = -0.61 * truckSize;
    const front = 0.55 * truckSize;
    const exit = (u: number) => 1 - ease.smooth(clamp01((u - 0.7) / 0.3));
    const cloud = radius * k * (fx.look.solid > 0 ? 1 : 1.42);
    const roll = keys([0, 0.26], [0.19, 0.91], [0.46, 1], [0.78, 0.72], [1, 0]);
    // Every planar emitter keeps its authored line for the 2D projection; in a 3D scene the
    // same burst is born through a sphere around that line's middle, so its cloud fills a
    // depth band either side of the truck instead of sitting on one card plane.
    const wakeR = cloud * 0.26;
    const fanR = cloud * 0.2;
    const chipR = 0.075 * k;
    const lowR = cloud * 0.26;

    // Stagger the throw along the slowing roof rather than trailing the airborne wheels.
    for (let i = 0; i < 4; i++) {
      const at = 0.115 * i;
      const force = speed * (1 - 0.16 * i);
      const x = rear + travel(at);
      fx.sprites({
        name: 'wake', sprite: 'puff', count: count * fx.intensity * (0.34 - i * 0.06), at, emit: 0.11,
        from: { shape: 'line', from: [x, 0.12], to: [x + 0.39, 0.07] },
        flight: { from3d: { shape: 'sphere', at: [x + 0.195, 0.12 + wakeR, 0], r: wakeR }, dragZ: 2.95, flowZ: 0.12 },
        dir: Math.PI - angle, spread: 0.58, speed: [0.52 * force, force], drag: 2.95, gravity: -0.76,
        life: [0.68, 0.98], size: [cloud * 0.58, cloud], sizeOver: roll,
        color: ['accent', 'primary', 'secondary'], alpha: fx.look.solid > 0 ? 0.78 : 1, alphaOver: fall(0.54), glow: 0,
      });
    }
    fx.ribbon({
      name: 'scrape', space: 'ground', dur: 0.92, segments: 10, color: ['secondary', 'primary', 'core'],
      path: (s, u) => [rear + s * (front - rear + travel(u * 0.92)), 0.014],
      width: u => 0.13 * k * (1 - u * u), taper: s => Math.sin(Math.PI * s) ** 0.5, glow: 0.18,
    });
    fx.shape(roofSkidTruck, {
      name: 'truck', dur: 1.35,
      pos: u => [travel(1.35 * u), truckSize * 0.32 * exit(u)],
      size: [u => truckSize * exit(u), u => truckSize * 0.52 * exit(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { spin: u => phase + 5.6 * ease.outCubic(u) },
    });
    const fanMid = front + 0.5 * travel(0.2);
    fx.sprites({
      name: 'scree', sprite: 'puff', at: 0.035, count: count * 0.32 * fx.intensity, emit: 0.16,
      from: { shape: 'line', from: [front, 0.06], to: [front + travel(0.2), 0.06] },
      flight: { from3d: { shape: 'sphere', at: [fanMid, 0.06 + fanR, 0], r: fanR }, dragZ: 3.65, flowZ: 0.1 },
      dir: 0.34, spread: 0.47, speed: [speed * 0.45, speed * 0.81], drag: 3.65, gravity: 0.58,
      life: [0.42, 0.76], size: [cloud * 0.26, cloud * 0.52], sizeOver: roll,
      color: ['core', 'accent', 'secondary'], alphaOver: fall(0.38), glow: 0,
    });
    const chipSpan = travel(0.15);
    for (const side of [-1, 1]) {
      const ahead = side > 0;
      const start = ahead ? front : rear;
      fx.sprites({
        name: 'gravel', sprite: 'shard', count: gravel * fx.intensity * (ahead ? 0.42 : 0.58), emit: 0.15,
        from: { shape: 'line', from: [start, 0.05], to: [start + travel(0.15), 0.09] },
        flight: { from3d: { shape: 'sphere', at: [start + 0.5 * chipSpan, 0.07 + chipR, 0], r: chipR }, dragZ: 2.36, flowZ: 0.05 },
        dir: ahead ? 0.57 : Math.PI - angle - 0.18, spread: 0.82,
        speed: [speed * 0.53, speed * 1.05], drag: 2.36, gravity: 10.5, life: [0.29, 0.62],
        size: [0.053 * k, 0.103 * k], sizeOver: fall(0.48), aspect: [1.1, 1.85],
        color: ['core', 'accent', 'secondary'], glow: 0.1,
      });
    }
    const lowMid = 0.5 * (rear + front + travel(0.26));
    fx.sprites({
      name: 'scree', sprite: 'puff', at: 0.08, count: count * 0.56 * fx.intensity, emit: 0.28,
      from: { shape: 'line', from: [rear, 0.04], to: [front + travel(0.26), 0.04] },
      flight: { from3d: { shape: 'sphere', at: [lowMid, 0.04 + lowR, 0], r: lowR }, dragZ: 3.2, flowZ: 0.14 },
      dir: Math.PI - 0.24, spread: 0.44, speed: [0.6, 2.4], drag: 3.2, gravity: -0.36,
      life: [0.4, 0.8], size: [cloud * 0.15, cloud * 0.38], sizeOver: roll,
      color: ['core', 'accent', 'primary'], alphaOver: fall(0.5), glow: 0,
    });
    fx.feel({ shake: 0.26 });
    fx.sound('hit', { pitch: 0.63 });
    fx.sound('hit', { at: 0.17, pitch: 0.83, volume: 0.43 });
  },
});
